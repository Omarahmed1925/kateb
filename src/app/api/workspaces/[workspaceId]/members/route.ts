import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  getWorkspaceMembers,
  removeMember,
  updateMemberRole,
} from '@/lib/services/workspace.service';
import { authenticateRequest } from '@/lib/security/auth-middleware';
import { rateLimitMiddleware } from '@/lib/security/rate-limit';
import { validateData, updateMemberRoleSchema, removeMemberSchema, formatZodError } from '@/lib/validation/schemas';
import { logSuccess, logFailure } from '@/lib/security/audit-log';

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

    // Business logic
    const members = await getWorkspaceMembers(workspaceId);

    // Audit log
    await logSuccess('member.list', {
      userId: context.userId,
      workspaceId,
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
      details: { count: members.length },
    });

    return NextResponse.json(members);
  } catch (error: any) {
    console.error('GET /api/workspaces/[id]/members error:', error.message);

    await logFailure('member.list', error, {
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
    });

    return NextResponse.json(
      { error: 'Failed to fetch members' },
      { status: error.message.includes('token') || error.message.includes('Access denied') ? 401 : 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    // Rate limiting
    const rateLimit = await rateLimitMiddleware(req, 'api');
    if (rateLimit) return rateLimit;

    const { workspaceId } = await params;

    // Authentication with admin access
    const context = await authenticateRequest(req, {
      workspaceId,
      requireAdmin: true,
    });

    // Parse body
    const body = await req.json();

    // Validation
    let validatedData;
    try {
      validatedData = validateData(removeMemberSchema, body);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return NextResponse.json(
          { error: 'Validation failed', details: formatZodError(error) },
          { status: 400 }
        );
      }
      throw error;
    }

    const targetUserId = validatedData.userId || context.userId;

    // Business logic
    await removeMember(workspaceId, targetUserId);

    // Audit log
    await logSuccess('member.remove', {
      userId: context.userId,
      workspaceId,
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
      details: { removedUserId: targetUserId },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('DELETE /api/workspaces/[id]/members error:', error.message);

    await logFailure('member.remove', error, {
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
    });

    return NextResponse.json(
      { error: 'Failed to remove member' },
      { status: error.message.includes('Admin access required') ? 403 : 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    // Rate limiting
    const rateLimit = await rateLimitMiddleware(req, 'api');
    if (rateLimit) return rateLimit;

    const { workspaceId } = await params;

    // Authentication with admin access
    const context = await authenticateRequest(req, {
      workspaceId,
      requireAdmin: true,
    });

    // Parse body
    const body = await req.json();

    // Validation
    let validatedData;
    try {
      validatedData = validateData(updateMemberRoleSchema, body);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return NextResponse.json(
          { error: 'Validation failed', details: formatZodError(error) },
          { status: 400 }
        );
      }
      throw error;
    }

    // Business logic
    await updateMemberRole(workspaceId, validatedData.userId, validatedData.role);

    // Audit log
    await logSuccess('member.update', {
      userId: context.userId,
      workspaceId,
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
      details: { targetUserId: validatedData.userId, newRole: validatedData.role },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('PATCH /api/workspaces/[id]/members error:', error.message);

    await logFailure('member.update', error, {
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
    });

    return NextResponse.json(
      { error: 'Failed to update member role' },
      { status: error.message.includes('Admin access required') ? 403 : 500 }
    );
  }
}
