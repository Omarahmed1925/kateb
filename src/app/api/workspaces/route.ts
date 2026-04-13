import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@supabase/supabase-js';
import { createWorkspace, getUserWorkspaces } from '@/lib/services/workspace.service';
import { authenticateRequest } from '@/lib/security/auth-middleware';
import { rateLimitMiddleware } from '@/lib/security/rate-limit';
import { validateData, createWorkspaceSchema, formatZodError } from '@/lib/validation/schemas';
import { sanitizeString } from '@/lib/security/sanitize';
import { logSuccess, logFailure } from '@/lib/security/audit-log';

export async function GET(req: NextRequest) {
  try {
    // Rate limiting
    const rateLimit = await rateLimitMiddleware(req, 'api');
    if (rateLimit) return rateLimit;

    // Authentication
    const context = await authenticateRequest(req);

    // Business logic
    const workspaces = await getUserWorkspaces(context.userId);

    // Audit log
    await logSuccess('workspace.list', {
      userId: context.userId,
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
      details: { count: workspaces.length },
    });

    return NextResponse.json(workspaces);
  } catch (error: any) {
    console.error('GET /api/workspaces error:', error.message);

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

export async function POST(req: NextRequest) {
  try {
    // Rate limiting
    const rateLimit = await rateLimitMiddleware(req, 'api');
    if (rateLimit) return rateLimit;

    // Authentication
    const context = await authenticateRequest(req);

    // Parse body
    const body = await req.json();

    // Validation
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

    // Sanitization
    const sanitizedName = sanitizeString(validatedData.name, 255);
    const sanitizedSlug = validatedData.slug
      ? sanitizeString(validatedData.slug, 100)
      : undefined;
    const sanitizedDescription = validatedData.description
      ? sanitizeString(validatedData.description, 1000)
      : undefined;

    // Ensure user exists in database before creating workspace
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
    );

    const { data: existingUser, error: userCheckError } = await supabase
      .from('users')
      .select('id, email, name')
      .eq('id', context.userId)
      .maybeSingle();

    if (userCheckError) {
      console.error('Error checking user:', userCheckError);
      return NextResponse.json(
        { error: 'Failed to verify user' },
        { status: 500 }
      );
    }

    // If user doesn't exist, try to get their info from Firebase and create them
    if (!existingUser) {
      try {
        const admin = await import('firebase-admin');
        const auth = admin.auth();
        const firebaseUser = await auth.getUser(context.userId);

        const { error: createUserError } = await supabase
          .from('users')
          .insert({
            id: context.userId,
            email: firebaseUser.email!,
            name: firebaseUser.displayName || null,
            email_verified: firebaseUser.emailVerified ? new Date().toISOString() : null,
            status: 'active',
          });

        if (createUserError) {
          console.error('Failed to auto-create user:', createUserError);
          return NextResponse.json(
            { 
              error: 'User not found in database. Please sign out and sign in again to complete registration.',
              code: 'USER_NOT_FOUND'
            },
            { status: 400 }
          );
        }

        console.log('Auto-created user in database:', context.userId);
      } catch (autoCreateError) {
        console.error('Failed to auto-create user:', autoCreateError);
        return NextResponse.json(
          { 
            error: 'User not found in database. Please sign out and sign in again to complete registration.',
            code: 'USER_NOT_FOUND'
          },
          { status: 400 }
        );
      }
    }

    // Business logic
    const workspace = await createWorkspace(
      context.userId,
      sanitizedName,
      sanitizedSlug,
      sanitizedDescription,
      validatedData.subscriptionTier || 'free'
    );

    // Audit log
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

    await logFailure('workspace.create', error, {
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
    });

    return NextResponse.json(
      { error: 'Failed to create workspace' },
      { status: error.message.includes('token') ? 401 : 500 }
    );
  }
}
