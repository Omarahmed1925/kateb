import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@supabase/supabase-js';
import { rateLimitMiddleware } from '@/lib/security/rate-limit';
import { validateData, createUserSchema, formatZodError } from '@/lib/validation/schemas';
import { sanitizeString } from '@/lib/security/sanitize';
import { logSuccess, logFailure } from '@/lib/security/audit-log';

/**
 * POST /api/auth/create-user
 * Creates a new user in the database with a default workspace
 * Uses server-side Supabase client to bypass RLS
 */
export async function POST(request: NextRequest) {
  try {
    // Rate limiting (strict for auth endpoints)
    const rateLimit = await rateLimitMiddleware(request, 'auth');
    if (rateLimit) return rateLimit;

    // Parse body
    const body = await request.json();

    // Validation
    let validatedData;
    try {
      validatedData = validateData(createUserSchema, body);
    } catch (error: any) {
      if (error instanceof z.ZodError) {
        return NextResponse.json(
          { error: 'Validation failed', details: formatZodError(error) },
          { status: 400 }
        );
      }
      throw error;
    }

    const { uid, email, name, emailVerified } = validatedData;

    // Sanitization
    const normalizedEmail = sanitizeString(email, 255).trim().toLowerCase();
    const sanitizedName = name ? sanitizeString(name, 255) : null;

    // Create Supabase client (server-side, bypasses RLS)
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    if (!supabaseUrl || !supabaseKey) {
      return NextResponse.json(
        { error: 'Missing Supabase configuration' },
        { status: 500 }
      );
    }

    const supabase = createClient(supabaseUrl, supabaseKey);

    // Check if user already exists by ID (use maybeSingle to avoid error)
    const { data: existingUser, error: checkError } = await supabase
      .from('users')
      .select('id, email, name, status')
      .eq('id', uid)
      .maybeSingle();

    // Handle actual database errors (not "no rows")
    if (checkError) {
      console.error('Check existing user error:', checkError);
      return NextResponse.json(
        { error: checkError.message || 'Failed to check existing user', code: 'CHECK_FAILED' },
        { status: 500 }
      );
    }

    if (existingUser) {
      console.log('User already exists (by ID), returning existing user data:', uid);
      
      // Audit log
      await logSuccess('user.login', {
        userId: existingUser.id,
        ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
        userAgent: request.headers.get('user-agent') || 'unknown',
        details: { method: 'existing_user' },
      });
      
      return NextResponse.json({
        success: true,
        user: {
          id: existingUser.id,
          email: existingUser.email,
          name: existingUser.name,
          status: existingUser.status,
        },
        code: 'USER_EXISTS',
      });
    }

    // Also check by email (in case UID mismatch)
    const { data: existingByEmail, error: emailCheckError } = await supabase
      .from('users')
      .select('id, email, name, status')
      .eq('email', normalizedEmail)
      .maybeSingle();

    if (emailCheckError) {
      console.error('Check existing user by email error:', emailCheckError);
      return NextResponse.json(
        { error: emailCheckError.message || 'Failed to check existing user', code: 'CHECK_FAILED' },
        { status: 500 }
      );
    }

    if (existingByEmail) {
      console.log('User already exists (by email), returning existing user data:', existingByEmail.id);
      console.warn('UID MISMATCH: Firebase UID', uid, 'but DB has', existingByEmail.id);
      return NextResponse.json({
        success: true,
        user: {
          id: existingByEmail.id,
          email: existingByEmail.email,
          name: existingByEmail.name,
          status: existingByEmail.status,
        },
        code: 'USER_EXISTS',
        warning: 'UID mismatch detected',
      });
    }

    console.log('Creating user:', { uid, email: normalizedEmail, name: sanitizedName });

    // Try to insert user - if duplicate, fetch existing
    const { data: insertedUsers, error: userError } = await supabase
      .from('users')
      .insert({
        id: uid,
        email: normalizedEmail,
        name: sanitizedName,
        email_verified: emailVerified ? new Date().toISOString() : null,
        status: 'active',
      })
      .select();

    // Handle duplicate key error (23505) - user already exists
    if (userError) {
      console.error('User insert error:', userError);
      
      // Check if it's a duplicate key error
      if (userError.code === '23505') {
        console.log('Duplicate key error - user already exists, fetching existing user');
        
        // Try to fetch by ID first
        let { data: existingUserRetry, error: retryError } = await supabase
          .from('users')
          .select('id, email, name, status')
          .eq('id', uid)
          .maybeSingle();
        
        // If not found by ID, try by email (in case UID mismatch)
        if (!existingUserRetry && !retryError) {
          const result = await supabase
            .from('users')
            .select('id, email, name, status')
            .eq('email', normalizedEmail)
            .maybeSingle();
          existingUserRetry = result.data;
          retryError = result.error;
        }
        
        if (!retryError && existingUserRetry) {
          console.log('Found existing user, returning with 200:', existingUserRetry.id);
          // CRITICAL: Return 200, not 500
          return NextResponse.json({
            success: true,
            user: {
              id: existingUserRetry.id,
              email: existingUserRetry.email,
              name: existingUserRetry.name,
              status: existingUserRetry.status,
            },
            code: 'USER_EXISTS',
          }, { status: 200 }); // Explicitly set 200
        }
        
        console.error('Failed to fetch existing user after duplicate error');
      }
      
      // Only return 500 for non-duplicate errors
      console.error('Non-duplicate error, returning 500');
      return NextResponse.json(
        { error: userError.message || 'Failed to create user', code: 'CREATION_FAILED' },
        { status: 500 }
      );
    }

    const newUser = insertedUsers && insertedUsers.length > 0 ? insertedUsers[0] : null;
    
    if (!newUser) {
      console.error('Insert succeeded but no user returned, fetching...');
      // Fetch user if insert didn't return data
      const { data: fetchedUser } = await supabase
        .from('users')
        .select('id, email, name, status')
        .eq('id', uid)
        .maybeSingle();
      
      if (fetchedUser) {
        return NextResponse.json({
          success: true,
          user: {
            id: fetchedUser.id,
            email: fetchedUser.email,
            name: fetchedUser.name,
            status: fetchedUser.status,
          },
          code: 'USER_EXISTS',
        }, { status: 200 });
      }
      
      // This should never happen
      console.error('Insert succeeded but cannot fetch user');
      return NextResponse.json(
        { error: 'User created but cannot be retrieved', code: 'FETCH_FAILED' },
        { status: 500 }
      );
    }

    // Create default workspace AFTER user exists
    const workspaceName = sanitizeString(`${sanitizedName || 'My'}'s Workspace`, 255);
    const workspaceSlug = `workspace-${uid.substring(0, 8)}`;

    const { data: workspace, error: workspaceError } = await supabase
      .from('workspaces')
      .insert({
        name: workspaceName,
        slug: workspaceSlug,
        owner_id: uid,
        subscription_tier: 'free',
        subscription_status: 'active',
        credits_balance: 10000,
        max_members: 5,
        is_active: true,
      })
      .select()
      .single();

    if (workspaceError) {
      console.error('Workspace creation error:', workspaceError);
      // Don't fail user creation if workspace fails
      // User can create workspace later
      return NextResponse.json({
        success: true,
        user: {
          id: newUser.id,
          email: newUser.email,
          name: newUser.name,
          status: newUser.status,
        },
        warning: 'User created but workspace creation failed',
      });
    }

    // Add user as workspace owner
    const { error: memberError } = await supabase
      .from('workspace_members')
      .insert({
        workspace_id: workspace.id,
        user_id: uid,
        role: 'owner',
        status: 'active',
      });

    if (memberError) {
      console.error('Member creation error:', memberError);
    }

    // Audit log
    await logSuccess('user.register', {
      userId: newUser.id,
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown',
      details: { workspaceId: workspace.id },
    });

    return NextResponse.json({
      success: true,
      user: {
        id: newUser.id,
        email: newUser.email,
        name: newUser.name,
        status: newUser.status,
      },
      workspace: {
        id: workspace.id,
        name: workspace.name,
      },
    });
  } catch (error: any) {
    console.error('===== CREATE USER API ERROR =====');
    console.error('Error:', error);
    console.error('=================================');
    
    // Audit log failure
    await logFailure('user.register', error, {
      ipAddress: request.headers.get('x-forwarded-for') || 'unknown',
      userAgent: request.headers.get('user-agent') || 'unknown',
    });
    
    return NextResponse.json(
      { error: 'Failed to create user', code: 'SERVER_ERROR' },
      { status: 500 }
    );
  }
}
