import { createClient } from '@supabase/supabase-js';
import { v4 as uuidv4 } from 'uuid';
import { sendInvitationEmail, sendWelcomeEmail } from '@/lib/email/invitation';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export interface Workspace {
  id: string;
  name: string;
  owner_id: string;
  subscription_tier: 'free' | 'starter' | 'pro';
  credits_balance: number;
  max_members: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface WorkspaceMember {
  id: string;
  workspace_id: string;
  user_id: string;
  role: 'owner' | 'admin' | 'member';
  joined_at: string;
}

export interface WorkspaceInvitation {
  id: string;
  workspace_id: string;
  email: string;
  token: string;
  role: 'admin' | 'member';
  status: 'pending' | 'accepted' | 'expired';
  created_at: string;
  expires_at: string;
  accepted_at?: string;
}

// ============ WORKSPACE MANAGEMENT ============

export async function createWorkspace(
  userId: string,
  name: string,
  slug?: string,
  description?: string,
  subscriptionTier: 'free' | 'starter' | 'pro' = 'free'
): Promise<Workspace> {
  const maxMembers = subscriptionTier === 'free' ? 5 : subscriptionTier === 'starter' ? 10 : 15;
  const creditsBalance = subscriptionTier === 'free' ? 10000 : subscriptionTier === 'starter' ? 50000 : 200000;

  const workspaceSlug = slug || `workspace-${userId.substring(0, 8)}`;

  const { data, error } = await supabase
    .from('workspaces')
    .insert({
      name,
      slug: workspaceSlug,
      description: description || null,
      owner_id: userId,
      subscription_tier: subscriptionTier,
      credits_balance: creditsBalance,
      max_members: maxMembers,
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to create workspace: ${error.message}`);

  // Add owner as member
  await supabase.from('workspace_members').insert({
    workspace_id: data.id,
    user_id: userId,
    role: 'owner',
  });

  return data;
}

export async function getWorkspace(workspaceId: string): Promise<Workspace> {
  const { data, error } = await supabase
    .from('workspaces')
    .select('*')
    .eq('id', workspaceId)
    .single();

  if (error) throw new Error(`Failed to fetch workspace: ${error.message}`);
  return data;
}

export async function getUserWorkspaces(userId: string): Promise<Workspace[]> {
  // First get workspaces where user is owner
  const { data: ownedWorkspaces, error: ownedError } = await supabase
    .from('workspaces')
    .select('*')
    .eq('owner_id', userId)
    .eq('is_active', true);

  if (ownedError) throw new Error(`Failed to fetch owned workspaces: ${ownedError.message}`);

  // Then get workspaces where user is a member
  const { data: memberWorkspaces, error: memberError } = await supabase
    .from('workspace_members')
    .select('workspace_id')
    .eq('user_id', userId);

  if (memberError) throw new Error(`Failed to fetch member workspaces: ${memberError.message}`);

  // Get workspace details for member workspaces
  const memberWorkspaceIds = memberWorkspaces?.map(m => m.workspace_id) || [];
  let memberWorkspaceDetails: Workspace[] = [];

  if (memberWorkspaceIds.length > 0) {
    const { data, error } = await supabase
      .from('workspaces')
      .select('*')
      .in('id', memberWorkspaceIds)
      .eq('is_active', true);

    if (error) throw new Error(`Failed to fetch workspace details: ${error.message}`);
    memberWorkspaceDetails = data || [];
  }

  // Combine and deduplicate
  const allWorkspaces = [...(ownedWorkspaces || []), ...memberWorkspaceDetails];
  const uniqueWorkspaces = Array.from(
    new Map(allWorkspaces.map(w => [w.id, w])).values()
  );

  return uniqueWorkspaces;
}

// ============ MEMBERSHIP MANAGEMENT ============

export async function getWorkspaceMembers(workspaceId: string): Promise<WorkspaceMember[]> {
  const { data, error } = await supabase
    .from('workspace_members')
    .select(`
      *,
      users!workspace_members_user_id_fkey (
        id,
        name,
        email,
        avatar_url
      )
    `)
    .eq('workspace_id', workspaceId);

  if (error) throw new Error(`Failed to fetch members: ${error.message}`);
  return data || [];
}

export async function removeMember(workspaceId: string, userId: string): Promise<void> {
  const { error } = await supabase
    .from('workspace_members')
    .delete()
    .eq('workspace_id', workspaceId)
    .eq('user_id', userId);

  if (error) throw new Error(`Failed to remove member: ${error.message}`);
}

export async function updateMemberRole(
  workspaceId: string,
  userId: string,
  role: 'admin' | 'member'
): Promise<void> {
  const { error } = await supabase
    .from('workspace_members')
    .update({ role })
    .eq('workspace_id', workspaceId)
    .eq('user_id', userId);

  if (error) throw new Error(`Failed to update member role: ${error.message}`);
}

// ============ INVITATION SYSTEM ============

export async function inviteUserToWorkspace(
  workspaceId: string,
  email: string,
  invitedByUserId: string,
  role: 'admin' | 'member' = 'member'
): Promise<WorkspaceInvitation> {
  // Validate workspace exists and user is admin/owner
  const workspace = await getWorkspace(workspaceId);
  const members = await getWorkspaceMembers(workspaceId);
  const inviter = members.find(m => m.user_id === invitedByUserId);

  if (!inviter || (inviter.role !== 'owner' && inviter.role !== 'admin')) {
    throw new Error('Only admins can invite users');
  }

  // Check seat limit
  const activeMembers = members.length;
  if (activeMembers >= workspace.max_members) {
    throw new Error(`Workspace has reached maximum members (${workspace.max_members})`);
  }

  // Check if email already invited or is member
  const { data: existingInvite } = await supabase
    .from('workspace_invitations')
    .select('*')
    .eq('workspace_id', workspaceId)
    .eq('email', email)
    .eq('status', 'pending')
    .single();

  if (existingInvite) {
    throw new Error('This email has already been invited');
  }

  // Check if already a member
  const { data: existingMember } = await supabase
    .from('workspace_members')
    .select('*')
    .eq('workspace_id', workspaceId)
    .eq('user_id', email) // This would need to be joined with auth.users
    .single();

  if (existingMember) {
    throw new Error('This user is already a member of the workspace');
  }

  // Create invitation with token
  const token = uuidv4();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

  const { data, error } = await supabase
    .from('workspace_invitations')
    .insert({
      workspace_id: workspaceId,
      email,
      token,
      role,
      created_by: invitedByUserId,
      expires_at: expiresAt.toISOString(),
    })
    .select()
    .single();

  if (error) throw new Error(`Failed to create invitation: ${error.message}`);

  // Send invitation email with inviter's name
  try {
    const { data: inviterUser } = await supabase
      .from('users')
      .select('name, email')
      .eq('id', invitedByUserId)
      .single();

    const inviterName = inviterUser?.name || inviterUser?.email || 'A team member';

    await sendInvitationEmail({
      recipientEmail: email,
      workspaceName: workspace.name,
      invitedByName: inviterName,
      invitationToken: token,
      expiresAt: expiresAt,
    });
  } catch (emailError) {
    console.error('Failed to send invitation email:', emailError);
    // Don't throw - invitation was created successfully
  }

  return data;
}

export async function getInvitationByToken(token: string): Promise<WorkspaceInvitation> {
  const { data, error } = await supabase
    .from('workspace_invitations')
    .select('*')
    .eq('token', token)
    .single();

  if (error) throw new Error(`Invitation not found: ${error.message}`);

  // Check expiry
  if (new Date(data.expires_at) < new Date()) {
    throw new Error('Invitation has expired');
  }

  if (data.status !== 'pending') {
    throw new Error('Invitation has already been used');
  }

  return data;
}

export async function acceptInvitation(token: string, userId: string): Promise<void> {
  const invitation = await getInvitationByToken(token);

  // Add user to workspace
  const { error: memberError } = await supabase
    .from('workspace_members')
    .insert({
      workspace_id: invitation.workspace_id,
      user_id: userId,
      role: invitation.role,
    });

  if (memberError) throw new Error(`Failed to add member: ${memberError.message}`);

  // Mark invitation as accepted
  const { error: updateError } = await supabase
    .from('workspace_invitations')
    .update({
      status: 'accepted',
      accepted_at: new Date().toISOString(),
      accepted_by: userId,
    })
    .eq('id', invitation.id);

  if (updateError) throw new Error(`Failed to update invitation: ${updateError.message}`);

  // Send welcome email
  try {
    const workspace = await getWorkspace(invitation.workspace_id);
    await sendWelcomeEmail(invitation.email, workspace.name);
  } catch (emailError) {
    console.error('Failed to send welcome email:', emailError);
  }
}

export async function getPendingInvitations(workspaceId: string): Promise<WorkspaceInvitation[]> {
  const { data, error } = await supabase
    .from('workspace_invitations')
    .select('*')
    .eq('workspace_id', workspaceId)
    .eq('status', 'pending')
    .gt('expires_at', new Date().toISOString());

  if (error) throw new Error(`Failed to fetch invitations: ${error.message}`);
  return data || [];
}

// ============ CREDITS MANAGEMENT ============

export async function deductCredits(
  workspaceId: string,
  userId: string,
  amount: number,
  contentId?: string
): Promise<void> {
  // Use transaction to prevent double-spending
  const { error } = await supabase.rpc('deduct_workspace_credits', {
    p_workspace_id: workspaceId,
    p_user_id: userId,
    p_amount: amount,
    p_content_id: contentId,
  });

  if (error) throw new Error(`Failed to deduct credits: ${error.message}`);
}

export async function getWorkspaceCreditsBalance(workspaceId: string): Promise<number> {
  const workspace = await getWorkspace(workspaceId);
  return workspace.credits_balance;
}

export async function getCreditsUsageHistory(
  workspaceId: string,
  limit: number = 50
): Promise<any[]> {
  const { data, error } = await supabase
    .from('credits_usage')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) throw new Error(`Failed to fetch usage history: ${error.message}`);
  return data || [];
}

// ============ PERMISSION CHECKS ============

export async function canUserAccessWorkspace(userId: string, workspaceId: string): Promise<boolean> {
  const { data, error } = await supabase
    .from('workspace_members')
    .select('id')
    .eq('workspace_id', workspaceId)
    .eq('user_id', userId)
    .single();

  return !error && !!data;
}

export async function getUserRoleInWorkspace(
  userId: string,
  workspaceId: string
): Promise<'owner' | 'admin' | 'member' | null> {
  const { data, error } = await supabase
    .from('workspace_members')
    .select('role')
    .eq('workspace_id', workspaceId)
    .eq('user_id', userId)
    .single();

  if (error) return null;
  return data?.role || null;
}

export async function canUserManageWorkspace(userId: string, workspaceId: string): Promise<boolean> {
  const role = await getUserRoleInWorkspace(userId, workspaceId);
  return role === 'owner' || role === 'admin';
}
