/**
 * SECURED Workspaces API Route
 * Example of fully secured API endpoint with all security layers
 */

import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createWorkspace, getUserWorkspaces } from '@/lib/services/workspace.service';
import { authenticateRequest } from '@/lib/security/auth-middleware';
import { rateLimitMiddleware } from '@/lib/security/rate-limit';
import { validateData, createWorkspaceSchema, formatZodError } from '@/lib/validation/schemas';
import { sanitizeString } from '@/lib/security/sanitize';
import { logSuccess, logFailure } from '@/lib/security/audit-log';

/**
 * GET /api/workspaces
 * Get all workspaces for authenticated user
 */
export async function GET(req: NextRequest) {
  try {
    // LAYER 1: Rate limiting
    const rateLimitResponse = await rateLimitMiddleware(req, 'api');
    if (rateLimitResponse) return rateLimitResponse;

    // LAYER 2: Authentication
    const context = await authenticateRequest(req);

    // LAYER 3: Business logic
    const workspaces = await getUserWorkspaces(context.userId);

    // LAYER 4: Audit logging
    await logSuccess('workspace.list', {
      userId: context.userId,
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
      details: { count: workspaces.length },
    });

    return NextResponse.json(workspaces);
  } catch (error: any) {
    console.error('GET /api/workspaces error:', error.message);

    // Log failure
    await logFailure('workspace.list', error, {
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
    });

    return NextResponse.json(
      { error: 'Failed to fetch workspaces' },
      { status: error.message.includes('token') ? 401 : 500 }
    );
  }
}

/**
 * POST /api/workspaces
 * Create a new workspace
 */
export async function POST(req: NextRequest) {
  try {
    // LAYER 1: Rate limiting
    const rateLimitResponse = await rateLimitMiddleware(req, 'api');
    if (rateLimitResponse) return rateLimitResponse;

    // LAYER 2: Authentication
    const context = await authenticateRequest(req);

    // LAYER 3: Parse request body
    const body = await req.json();

    // LAYER 4: Input validation
    let validatedData;
    try {
      validatedData = validateData(createWorkspaceSchema, body);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return NextResponse.json(
          { error: 'Validation failed', details: formatZodError(error) },
          { status: 400 }
        );
      }
      throw error;
    }

    // LAYER 5: Input sanitization (additional layer)
    const sanitizedName = sanitizeString(validatedData.name, 255);
    const sanitizedSlug = validatedData.slug
      ? sanitizeString(validatedData.slug, 100)
      : undefined;
    const sanitizedDescription = validatedData.description
      ? sanitizeString(validatedData.description, 1000)
      : undefined;

    // LAYER 6: Business logic
    const workspace = await createWorkspace(
      context.userId,
      sanitizedName,
      sanitizedSlug,
      sanitizedDescription,
      (validatedData.subscriptionTier as 'free' | 'starter' | 'pro' | undefined) || 'free'
    );

    // LAYER 7: Audit logging
    await logSuccess('workspace.create', {
      userId: context.userId,
      workspaceId: workspace.id,
      resourceId: workspace.id,
      resourceType: 'workspace',
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
      details: {
        name: workspace.name,
        tier: workspace.subscription_tier,
      },
    });

    return NextResponse.json(workspace, { status: 201 });
  } catch (error: any) {
    console.error('POST /api/workspaces error:', error.message);

    // Log failure
    await logFailure('workspace.create', error, {
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
    });

    // Return generic error message (don't expose internal details)
    return NextResponse.json(
      { error: 'Failed to create workspace' },
      { status: error.message.includes('token') ? 401 : 500 }
    );
  }
}
