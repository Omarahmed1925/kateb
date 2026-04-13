/**
 * Authentication Middleware
 * Ensures requests are authenticated and authorized
 */

import { NextRequest, NextResponse } from 'next/server';
import { verifyApiToken } from '@/lib/auth/api-auth';
import { canUserAccessWorkspace, getUserRoleInWorkspace } from '@/lib/services/workspace.service';

export interface AuthContext {
  userId: string;
  workspaceId?: string;
  role?: 'owner' | 'admin' | 'member' | null;
}

/**
 * Verify user is authenticated
 * Returns userId or throws error
 */
export async function requireAuth(req: NextRequest): Promise<string> {
  const authHeader = req.headers.get('authorization');

  if (!authHeader) {
    throw new Error('Missing authorization header');
  }

  try {
    const userId = await verifyApiToken(authHeader);
    return userId;
  } catch (error: any) {
    throw new Error('Invalid or expired token');
  }
}

/**
 * Verify user has access to workspace
 */
export async function requireWorkspaceAccess(
  userId: string,
  workspaceId: string
): Promise<void> {
  const hasAccess = await canUserAccessWorkspace(userId, workspaceId);

  if (!hasAccess) {
    throw new Error('Access denied to this workspace');
  }
}

/**
 * Verify user has admin/owner role in workspace
 */
export async function requireWorkspaceAdmin(
  userId: string,
  workspaceId: string
): Promise<void> {
  const role = await getUserRoleInWorkspace(userId, workspaceId);

  if (role !== 'owner' && role !== 'admin') {
    throw new Error('Admin access required');
  }
}

/**
 * Verify user is workspace owner
 */
export async function requireWorkspaceOwner(
  userId: string,
  workspaceId: string
): Promise<void> {
  const role = await getUserRoleInWorkspace(userId, workspaceId);

  if (role !== 'owner') {
    throw new Error('Owner access required');
  }
}

/**
 * Complete authentication middleware with workspace access check
 */
export async function authenticateRequest(
  req: NextRequest,
  options: {
    requireWorkspace?: boolean;
    requireAdmin?: boolean;
    requireOwner?: boolean;
    workspaceId?: string;
  } = {}
): Promise<AuthContext> {
  // Verify authentication
  const userId = await requireAuth(req);

  const context: AuthContext = { userId };

  // Check workspace access if required
  if (options.workspaceId) {
    context.workspaceId = options.workspaceId;

    if (options.requireWorkspace !== false) {
      await requireWorkspaceAccess(userId, options.workspaceId);
    }

    // Get user role in workspace
    context.role = await getUserRoleInWorkspace(userId, options.workspaceId);

    // Check admin access if required
    if (options.requireAdmin) {
      await requireWorkspaceAdmin(userId, options.workspaceId);
    }

    // Check owner access if required
    if (options.requireOwner) {
      await requireWorkspaceOwner(userId, options.workspaceId);
    }
  }

  return context;
}

/**
 * Create error response for authentication failures
 */
export function createAuthErrorResponse(error: Error, status: number = 401): NextResponse {
  return NextResponse.json(
    {
      error: error.message || 'Authentication failed',
      code: 'AUTH_ERROR',
    },
    { status }
  );
}

/**
 * Wrapper for API routes with authentication
 */
export function withAuth(
  handler: (req: NextRequest, context: AuthContext) => Promise<NextResponse>,
  options: {
    requireWorkspace?: boolean;
    requireAdmin?: boolean;
    requireOwner?: boolean;
  } = {}
) {
  return async (req: NextRequest, routeParams?: any): Promise<NextResponse> => {
    try {
      // Extract workspaceId from route params if available
      const workspaceId = routeParams?.params?.workspaceId;

      // Authenticate request
      const context = await authenticateRequest(req, {
        ...options,
        workspaceId,
      });

      // Call handler with context
      return await handler(req, context);
    } catch (error: any) {
      console.error('Authentication error:', error.message);
      return createAuthErrorResponse(error);
    }
  };
}
