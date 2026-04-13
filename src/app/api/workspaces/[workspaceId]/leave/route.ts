import { NextRequest, NextResponse } from 'next/server';
import { authenticateRequest } from '@/lib/security/auth-middleware';
import { rateLimitMiddleware } from '@/lib/security/rate-limit';
import { getUserRoleInWorkspace, removeMember } from '@/lib/services/workspace.service';
import { logSuccess, logFailure } from '@/lib/security/audit-log';

/**
 * DELETE /api/workspaces/[workspaceId]/leave
 * Allow member/admin to leave workspace
 * SECURITY: Owner cannot leave (must transfer ownership first)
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

    // Authentication - get current user
    const context = await authenticateRequest(req, {
      workspaceId,
      requireWorkspace: true,
    });

    const userId = context.userId;

    // CRITICAL SECURITY CHECK 1: Get user's role in workspace
    const userRole = await getUserRoleInWorkspace(userId, workspaceId);

    if (!userRole) {
      await logFailure('workspace.leave', new Error('User not in workspace'), {
        userId,
        workspaceId,
        ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
        userAgent: req.headers.get('user-agent') || 'unknown',
      });

      return NextResponse.json(
        { error: 'You are not a member of this workspace' },
        { status: 403 }
      );
    }

    // CRITICAL SECURITY CHECK 2: Owner cannot leave workspace
    if (userRole === 'owner') {
      await logFailure('workspace.leave', new Error('Owner cannot leave'), {
        userId,
        workspaceId,
        ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
        userAgent: req.headers.get('user-agent') || 'unknown',
        details: { role: userRole },
      });

      return NextResponse.json(
        { 
          error: 'Workspace owner cannot leave. Please transfer ownership first or delete the workspace.',
          code: 'OWNER_CANNOT_LEAVE'
        },
        { status: 400 }
      );
    }

    // All checks passed - remove user from workspace
    await removeMember(workspaceId, userId);

    // Audit log success
    await logSuccess('workspace.leave', {
      userId,
      workspaceId,
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
      details: {
        role: userRole,
        action: 'self_leave',
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Successfully left workspace',
    });
  } catch (error: any) {
    console.error('DELETE /api/workspaces/[workspaceId]/leave error:', error);

    await logFailure('workspace.leave', error, {
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
    });

    // Return appropriate error status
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
      { error: 'Failed to leave workspace' },
      { status: 500 }
    );
  }
}
