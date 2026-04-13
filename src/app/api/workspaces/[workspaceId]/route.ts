import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@supabase/supabase-js';
import { authenticateRequest } from '@/lib/security/auth-middleware';
import { rateLimitMiddleware } from '@/lib/security/rate-limit';
import { getUserRoleInWorkspace, getWorkspace } from '@/lib/services/workspace.service';
import { sanitizeString } from '@/lib/security/sanitize';
import { logSuccess, logFailure } from '@/lib/security/audit-log';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

// Validation schema for workspace updates
const updateWorkspaceSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  description: z.string().max(1000).optional().nullable(),
  logo_url: z.string().url().max(500).optional().nullable(),
});

/**
 * GET /api/workspaces/[workspaceId]
 * Get workspace details
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    // Rate limiting
    const rateLimit = await rateLimitMiddleware(req, 'api');
    if (rateLimit) return rateLimit;

    const { workspaceId } = await params;

    // Authentication with workspace access
    const context = await authenticateRequest(req, {
      workspaceId,
      requireWorkspace: true,
    });

    // Get workspace details
    const workspace = await getWorkspace(workspaceId);

    // Get user's role
    const userRole = await getUserRoleInWorkspace(context.userId, workspaceId);

    // Audit log
    await logSuccess('workspace.list', {
      userId: context.userId,
      workspaceId,
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
    });

    return NextResponse.json({
      ...workspace,
      userRole,
    });
  } catch (error: any) {
    console.error('GET /api/workspaces/[workspaceId] error:', error);

    await logFailure('workspace.list', error, {
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
    });

    return NextResponse.json(
      { error: 'Failed to fetch workspace' },
      { status: error.message.includes('token') ? 401 : 500 }
    );
  }
}

/**
 * PATCH /api/workspaces/[workspaceId]
 * Update workspace details
 * SECURITY: Only owner and admin can edit
 */
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    // Rate limiting
    const rateLimit = await rateLimitMiddleware(req, 'api');
    if (rateLimit) return rateLimit;

    const { workspaceId } = await params;

    // Authentication with workspace access
    const context = await authenticateRequest(req, {
      workspaceId,
      requireWorkspace: true,
    });

    // CRITICAL SECURITY CHECK: Get user's role
    const userRole = await getUserRoleInWorkspace(context.userId, workspaceId);

    if (!userRole) {
      return NextResponse.json(
        { error: 'You are not a member of this workspace' },
        { status: 403 }
      );
    }

    // CRITICAL SECURITY CHECK: Only owner and admin can edit
    if (userRole !== 'owner' && userRole !== 'admin') {
      await logFailure('workspace.update', new Error('Insufficient permissions'), {
        userId: context.userId,
        workspaceId,
        ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
        userAgent: req.headers.get('user-agent') || 'unknown',
        details: { role: userRole },
      });

      return NextResponse.json(
        { error: 'Only workspace owner and admins can edit workspace details' },
        { status: 403 }
      );
    }

    // Parse and validate body
    const body = await req.json();
    const validationResult = updateWorkspaceSchema.safeParse(body);

    if (!validationResult.success) {
      return NextResponse.json(
        { 
          error: 'Validation failed', 
          details: validationResult.error.issues.map((e: any) => e.message).join(', ')
        },
        { status: 400 }
      );
    }

    const updates = validationResult.data;

    // Sanitize inputs
    const sanitizedUpdates: any = {};
    if (updates.name !== undefined) {
      sanitizedUpdates.name = sanitizeString(updates.name, 255);
    }
    if (updates.description !== undefined) {
      sanitizedUpdates.description = updates.description 
        ? sanitizeString(updates.description, 1000) 
        : null;
    }
    if (updates.logo_url !== undefined) {
      sanitizedUpdates.logo_url = updates.logo_url 
        ? sanitizeString(updates.logo_url, 500) 
        : null;
    }

    // Add updated_at timestamp
    sanitizedUpdates.updated_at = new Date().toISOString();

    // Update workspace in database
    const { data, error } = await supabase
      .from('workspaces')
      .update(sanitizedUpdates)
      .eq('id', workspaceId)
      .select()
      .single();

    if (error) {
      console.error('Database update error:', error);
      throw new Error(`Failed to update workspace: ${error.message}`);
    }

    // Audit log success
    await logSuccess('workspace.update', {
      userId: context.userId,
      workspaceId,
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
      details: {
        role: userRole,
        updatedFields: Object.keys(sanitizedUpdates),
      },
    });

    return NextResponse.json({
      success: true,
      workspace: data,
    });
  } catch (error: any) {
    console.error('PATCH /api/workspaces/[workspaceId] error:', error);

    await logFailure('workspace.update', error, {
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
    });

    if (error.message.includes('token') || error.message.includes('authorization')) {
      return NextResponse.json(
        { error: 'Authentication required' },
        { status: 401 }
      );
    }

    if (error.message.includes('Access denied') || error.message.includes('permission')) {
      return NextResponse.json(
        { error: 'You do not have permission to perform this action' },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { error: 'Failed to update workspace' },
      { status: 500 }
    );
  }
}

/**
 * DELETE /api/workspaces/[workspaceId]
 * Delete workspace (owner only)
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    // Rate limiting
    const rateLimit = await rateLimitMiddleware(req, 'api');
    if (rateLimit) return rateLimit;

    const { workspaceId } = await params;

    // Authentication with owner requirement
    const context = await authenticateRequest(req, {
      workspaceId,
      requireOwner: true,
    });

    // Soft delete - mark as inactive
    const { error } = await supabase
      .from('workspaces')
      .update({ 
        is_active: false,
        updated_at: new Date().toISOString(),
      })
      .eq('id', workspaceId);

    if (error) {
      throw new Error(`Failed to delete workspace: ${error.message}`);
    }

    // Audit log
    await logSuccess('workspace.delete', {
      userId: context.userId,
      workspaceId,
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
    });

    return NextResponse.json({
      success: true,
      message: 'Workspace deleted successfully',
    });
  } catch (error: any) {
    console.error('DELETE /api/workspaces/[workspaceId] error:', error);

    await logFailure('workspace.delete', error, {
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
    });

    return NextResponse.json(
      { error: 'Failed to delete workspace' },
      { status: error.message.includes('Owner access required') ? 403 : 500 }
    );
  }
}
