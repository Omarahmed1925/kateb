import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { createClient } from '@supabase/supabase-js';
import { authenticateRequest } from '@/lib/security/auth-middleware';
import { rateLimitMiddleware } from '@/lib/security/rate-limit';
import { validateData, formatZodError } from '@/lib/validation/schemas';
import { sanitizeString } from '@/lib/security/sanitize';
import { logSuccess, logFailure } from '@/lib/security/audit-log';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const updateProfileSchema = z.object({
  name: z.string().min(1).max(255).trim().optional(),
});

/**
 * GET /api/user/profile
 * Get current user's profile
 */
export async function GET(req: NextRequest) {
  try {
    // Rate limiting
    const rateLimit = await rateLimitMiddleware(req, 'api');
    if (rateLimit) return rateLimit;

    // Authentication
    const context = await authenticateRequest(req);

    // Get user profile
    const { data: profile, error } = await supabase
      .from('users')
      .select('id, email, name, email_verified, status, created_at')
      .eq('id', context.userId)
      .single();

    if (error) {
      throw new Error('Profile not found');
    }

    // Audit log
    await logSuccess('user.profile.view', {
      userId: context.userId,
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
    });

    return NextResponse.json(profile);
  } catch (error: any) {
    console.error('GET /api/user/profile error:', error.message);

    await logFailure('user.profile.view', error, {
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
    });

    return NextResponse.json(
      { error: 'Failed to fetch profile' },
      { status: error.message.includes('token') ? 401 : 500 }
    );
  }
}

/**
 * PATCH /api/user/profile
 * Update current user's profile
 */
export async function PATCH(req: NextRequest) {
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
      validatedData = validateData(updateProfileSchema, body);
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
    const updates: any = {};
    if (validatedData.name !== undefined) {
      updates.name = sanitizeString(validatedData.name, 255);
    }

    // Update profile
    const { data: profile, error } = await supabase
      .from('users')
      .update(updates)
      .eq('id', context.userId)
      .select('id, email, name, email_verified, status, created_at')
      .single();

    if (error) {
      throw new Error('Failed to update profile');
    }

    // Audit log
    await logSuccess('user.profile.update', {
      userId: context.userId,
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
      details: updates,
    });

    return NextResponse.json(profile);
  } catch (error: any) {
    console.error('PATCH /api/user/profile error:', error.message);

    await logFailure('user.profile.update', error, {
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
    });

    return NextResponse.json(
      { error: 'Failed to update profile' },
      { status: error.message.includes('token') ? 401 : 500 }
    );
  }
}
