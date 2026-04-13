import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { authenticateRequest } from '@/lib/security/auth-middleware';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

/**
 * DEBUG ENDPOINT - Remove in production
 * GET /api/invitations/debug
 */
export async function GET(req: NextRequest) {
  try {
    const context = await authenticateRequest(req);

    // Get user's email
    const { data: userData } = await supabase
      .from('users')
      .select('id, email, name')
      .eq('id', context.userId)
      .single();

    // Get ALL invitations (no filters)
    const { data: allInvitations } = await supabase
      .from('workspace_invitations')
      .select('*')
      .order('created_at', { ascending: false });

    // Get invitations for this user's email
    const { data: userInvitations } = await supabase
      .from('workspace_invitations')
      .select('*')
      .ilike('email', userData?.email || '')
      .order('created_at', { ascending: false });

    // Get pending invitations for this user's email
    const { data: pendingInvitations } = await supabase
      .from('workspace_invitations')
      .select('*')
      .ilike('email', userData?.email || '')
      .eq('status', 'pending')
      .order('created_at', { ascending: false });

    // Get non-expired pending invitations
    const { data: activeInvitations } = await supabase
      .from('workspace_invitations')
      .select('*')
      .ilike('email', userData?.email || '')
      .eq('status', 'pending')
      .gt('expires_at', new Date().toISOString())
      .order('created_at', { ascending: false });

    return NextResponse.json({
      user: userData,
      currentTime: new Date().toISOString(),
      counts: {
        allInvitations: allInvitations?.length || 0,
        userInvitations: userInvitations?.length || 0,
        pendingInvitations: pendingInvitations?.length || 0,
        activeInvitations: activeInvitations?.length || 0,
      },
      allInvitations: allInvitations?.map(inv => ({
        ...inv,
        isExpired: new Date(inv.expires_at) < new Date(),
        emailMatch: inv.email.toLowerCase() === userData?.email?.toLowerCase(),
      })),
      userInvitations,
      pendingInvitations,
      activeInvitations,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message },
      { status: 500 }
    );
  }
}
