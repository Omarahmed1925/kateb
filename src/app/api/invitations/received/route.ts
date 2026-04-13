import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { authenticateRequest } from '@/lib/security/auth-middleware';
import { rateLimitMiddleware } from '@/lib/security/rate-limit';
import { logSuccess, logFailure } from '@/lib/security/audit-log';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

/**
 * GET /api/invitations/received
 * Get all pending invitations for the authenticated user
 */
export async function GET(req: NextRequest) {
  try {
    // Rate limiting
    const rateLimit = await rateLimitMiddleware(req, 'api');
    if (rateLimit) return rateLimit;

    // Authentication
    const context = await authenticateRequest(req);

    // Get user's email
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('email')
      .eq('id', context.userId)
      .single();

    if (userError || !userData) {
      console.error('User lookup error:', userError);
      throw new Error('User not found');
    }

    console.log('Fetching invitations for email:', userData.email);

    // Get pending invitations for this email (case-insensitive)
    const { data: invitations, error: invitationsError } = await supabase
      .from('workspace_invitations')
      .select(`
        id,
        workspace_id,
        role,
        token,
        created_at,
        expires_at,
        email,
        status,
        workspaces!workspace_invitations_workspace_id_fkey (
          name
        ),
        users!workspace_invitations_created_by_fkey (
          name
        )
      `)
      .ilike('email', userData.email)
      .eq('status', 'pending')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false });

    console.log('Invitations query result:', { 
      count: invitations?.length || 0, 
      error: invitationsError,
      invitations: invitations 
    });

    if (invitationsError) {
      console.error('Invitations query error:', invitationsError);
      throw invitationsError;
    }

    // Format response
    const formattedInvitations = (invitations || []).map((inv: any) => ({
      id: inv.id,
      workspace_id: inv.workspace_id,
      workspace_name: inv.workspaces?.name || 'Unknown Workspace',
      invited_by_name: inv.users?.name || 'Unknown User',
      role: inv.role,
      token: inv.token,
      created_at: inv.created_at,
      expires_at: inv.expires_at,
    }));

    // Audit log
    await logSuccess('invitation.list', {
      userId: context.userId,
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
      details: { count: formattedInvitations.length },
    });

    return NextResponse.json(formattedInvitations);
  } catch (error: any) {
    console.error('GET /api/invitations/received error:', error.message);

    await logFailure('invitation.list', error, {
      ipAddress: req.headers.get('x-forwarded-for') || 'unknown',
      userAgent: req.headers.get('user-agent') || 'unknown',
    });

    return NextResponse.json(
      { error: 'Failed to fetch invitations' },
      { status: error.message.includes('token') ? 401 : 500 }
    );
  }
}
