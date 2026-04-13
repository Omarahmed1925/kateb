import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { revokeInvitation } from '@/lib/services/invite.service';
import { authenticateRequest } from '@/lib/security/auth-middleware';
import { rateLimitMiddleware } from '@/lib/security/rate-limit';
import { validateData, invitationIdSchema, formatZodError } from '@/lib/validation/schemas';
import { logSuccess, logFailure } from '@/lib/security/audit-log';

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    // Rate limiting
    const rateLimit = await rateLimitMiddleware(req, 'api');
    if (rateLimit) return rateLimit;

    // Authentication
    const context = await authenticateRequest(req);

    const { id } = await params;

    // Validation
    let validatedData;
    try {
      validatedData = validateData(invitationIdSchema, { id });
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
    await revokeInvitation(validatedData.id, context.userId);

    // Audit log
    await logSuccess('invitation.revoke', {
      userId: context.userId,
      resourceId: validatedData.id,
      resourceType: 'invitation',
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
      details: { invitationId: validatedData.id },
    });

    return NextResponse.json({ 
      success: true, 
      message: 'Invitation revoked successfully' 
    });
  } catch (error: any) {
    console.error('DELETE /api/invitations/[id] error:', error.message);

    await logFailure('invitation.revoke', error, {
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
    });

    return NextResponse.json(
      { error: 'Failed to revoke invitation' },
      { status: 400 }
    );
  }
}
