import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { acceptInvitation } from '@/lib/services/invite.service';
import { authenticateRequest } from '@/lib/security/auth-middleware';
import { rateLimitMiddleware } from '@/lib/security/rate-limit';
import { validateData, acceptInvitationSchema, formatZodError } from '@/lib/validation/schemas';
import { sanitizeString } from '@/lib/security/sanitize';
import { logSuccess, logFailure } from '@/lib/security/audit-log';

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
      validatedData = validateData(acceptInvitationSchema, body);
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
    const sanitizedToken = sanitizeString(validatedData.invitationToken, 500);

    // Business logic
    await acceptInvitation(sanitizedToken, context.userId);

    // Audit log
    await logSuccess('invitation.accept', {
      userId: context.userId,
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
      details: { token: sanitizedToken.substring(0, 10) + '...' },
    });

    return NextResponse.json({ success: true, message: 'Invitation accepted' });
  } catch (error: any) {
    console.error('POST /api/invitations/accept error:', error.message);

    await logFailure('invitation.accept', error, {
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
    });

    return NextResponse.json(
      { error: 'Failed to accept invitation' },
      { status: 400 }
    );
  }
}
