import { NextRequest, NextResponse } from 'next/server';
import { authenticateRequest } from '@/lib/security/auth-middleware';
import { rateLimitMiddleware } from '@/lib/security/rate-limit';
import { removeMember, getUserRoleInWorkspace } from '@/lib/services/workspace.service';
import { logSuccess, logFailure } from '@/lib/security/audit-log';

/**
 * DELETE /api/workspaces/[workspaceId]/members/[userId]
 * Remove a member from workspace
 * SECURITY: Only workspace OWNER can delete members
 */
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ workspaceId: string; userId: string }> }
) {
  try {
    // Rate limiting
    const rateLimit = await rateLimitMiddleware(req, 'api');
    if (rateLimit) return rateLimit;

    const { workspaceId, userId: targetUserId } = await params;

    // Authentication - get current user
    const context = await authenticateRequest(req, {
      workspaceId,
      requireWorkspace: true,
    });

    const currentUserId = context.userId;

    // CRITICAL SECURITY CHECK 1: Get current user's role
    const currentUserRole = await getUserRoleInWorkspace(currentUserId, workspaceId);

    if (!currentUserRole) {
      await logFailure('member.remove', new Error('User not in workspace'), {
        userId: currentUserId,
        workspaceId,
        ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
        userAgent: req.headers.get('user-agent') || 'unknown',
      });

      return NextResponse.json(
        { error: 'You are not a member of this workspace' },
        { status: 403 }
      );
    }

    // CRITICAL SECURITY CHECK 2: Only OWNER can delete members
    if (currentUserRole !== 'owner') {
      await logFailure('member.remove', new Error('Not owner'), {
        userId: currentUserId,
        workspaceId,
        ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
        userAgent: req.headers.get('user-agent') || 'unknown',
        details: { currentRole: currentUserRole, targetUserId },
      });

      return NextResponse.json(
        { error: 'Only the workspace owner can remove members' },
        { status: 403 }
      );
    }

    // CRITICAL SECURITY CHECK 3: Prevent owner from deleting themselves
    if (currentUserId === targetUserId) {
      await logFailure('member.remove', new Error('Owner self-delete attempt'), {
        userId: currentUserId,
        workspaceId,
        ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
        userAgent: req.headers.get('user-agent') || 'unknown',
      });

      return NextResponse.json(
        { error: 'You cannot remove yourself as the owner. Transfer ownership first.' },
        { status: 400 }
      );
    }

    // CRITICAL SECURITY CHECK 4: Verify target user exists in workspace
    const targetUserRole = await getUserRoleInWorkspace(targetUserId, workspaceId);

    if (!targetUserRole) {
      return NextResponse.json(
        { error: 'User is not a member of this workspace' },
        { status: 404 }
      );
    }

    // CRITICAL SECURITY CHECK 5: Prevent deleting another owner (if multiple owners exist)
    if (targetUserRole === 'owner') {
      await logFailure('member.remove', new Error('Attempt to delete owner'), {
        userId: currentUserId,
        workspaceId,
        ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
        userAgent: req.headers.get('user-agent') || 'unknown',
        details: { targetUserId, targetRole: targetUserRole },
      });

      return NextResponse.json(
        { error: 'Cannot remove another owner from the workspace' },
        { status: 403 }
      );
    }

    // All security checks passed - proceed with deletion
    await removeMember(workspaceId, targetUserId);

    // Audit log success
    await logSuccess('member.remove', {
      userId: currentUserId,
      workspaceId,
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
      details: {
        removedUserId: targetUserId,
        removedUserRole: targetUserRole,
        performedBy: currentUserId,
        performedByRole: currentUserRole,
      },
    });

    return NextResponse.json({
      success: true,
      message: 'Member removed successfully',
    });
  } catch (error: any) {
    console.error('DELETE /api/workspaces/[workspaceId]/members/[userId] error:', error);

    await logFailure('member.remove', error, {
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
      { error: 'Failed to remove member' },
      { status: 500 }
    );
  }
}
