import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import {
  createInvitation,
  getPendingInvitations,
} from '@/lib/services/invite.service';
import { authenticateRequest } from '@/lib/security/auth-middleware';
import { rateLimitMiddleware } from '@/lib/security/rate-limit';
import { validateData, createInvitationSchema, formatZodError } from '@/lib/validation/schemas';
import { sanitizeString } from '@/lib/security/sanitize';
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
    const invitations = await getPendingInvitations(workspaceId);

    // Audit log
    await logSuccess('invitation.list', {
      userId: context.userId,
      workspaceId,
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
      details: { count: invitations.length },
    });

    return NextResponse.json(invitations);
  } catch (error: any) {
    console.error('GET /api/workspaces/[id]/invitations error:', error.message);

    await logFailure('invitation.list', error, {
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
    });

    return NextResponse.json(
      { error: 'Failed to fetch invitations' },
      { status: error.message.includes('token') || error.message.includes('Access denied') ? 401 : 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string }> }
) {
  try {
    // Rate limiting (stricter for invitations)
    const rateLimit = await rateLimitMiddleware(req, 'invitation');
    if (rateLimit) return rateLimit;

    const { workspaceId } = await params;

    // Authentication with admin access required
    const context = await authenticateRequest(req, {
      workspaceId,
      requireAdmin: true,
    });

    // Parse body
    const body = await req.json();

    // Validation
    let validatedData;
    try {
      validatedData = validateData(createInvitationSchema, body);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return NextResponse.json(
          { error: 'Validation failed', details: formatZodError(error) },
          { status: 400 }
        );
      }
      throw error;
    }

    // Sanitization
    const sanitizedEmail = sanitizeString(validatedData.email, 255).toLowerCase().trim();

    // Business logic
    const invitation = await createInvitation(
      workspaceId,
      sanitizedEmail,
      context.userId,
      validatedData.role || 'member'
    );

    // Audit log
    await logSuccess('invitation.create', {
      userId: context.userId,
      workspaceId,
      resourceId: invitation.id,
      resourceType: 'invitation',
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
      details: { email: sanitizedEmail, role: validatedData.role || 'member' },
    });

    return NextResponse.json(invitation, { status: 201 });
  } catch (error: any) {
    console.error('POST /api/workspaces/[id]/invitations error:', error.message);

    await logFailure('invitation.create', error, {
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
    });

    return NextResponse.json(
      { error: 'Failed to create invitation' },
      { status: error.message.includes('Admin access required') ? 403 : 400 }
    );
  }
}
