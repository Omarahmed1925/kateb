/**
 * Invitation Service
 * Clean business logic for workspace invitations
 */

import { createClient } from '@supabase/supabase-js';
import { v4 as uuidv4 } from 'uuid';
import { sendInvitationEmail, sendWelcomeEmail } from '@/lib/email/invitation';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export interface Invitation {
  id: string;
  workspace_id: string;
  email: string;
  token: string;
  role: string;
  status: 'pending' | 'accepted' | 'expired' | 'revoked';
  created_by: string;
  created_at: string;
  expires_at: string;
  accepted_at?: string;
  accepted_by?: string;
}

/**
 * Create and send a workspace invitation
 */
export async function createInvitation(
  workspaceId: string,
  email: string,
  invitedByUserId: string,
  role: string = 'member'
): Promise<Invitation> {
  // Validate email format
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    throw new Error('Invalid email address');
  }

  // Get workspace details
  const { data: workspace, error: workspaceError } = await supabase
    .from('workspaces')
    .select('id, name, owner_id, max_members')
    .eq('id', workspaceId)
    .single();

  if (workspaceError || !workspace) {
    throw new Error('Workspace not found');
  }

  // Check if inviter has permission (owner or admin)
  const { data: inviterMember, error: inviterError } = await supabase
    .from('workspace_members')
    .select('role')
    .eq('workspace_id', workspaceId)
    .eq('user_id', invitedByUserId)
    .single();

  if (inviterError || !inviterMember) {
    throw new Error('You are not a member of this workspace');
  }

  if (inviterMember.role !== 'owner' && inviterMember.role !== 'admin') {
    throw new Error('Only workspace owners and admins can invite members');
  }

  // Check seat limit
  const { data: members, error: membersError } = await supabase
    .from('workspace_members')
    .select('id')
    .eq('workspace_id', workspaceId)
    .eq('status', 'active');

  if (membersError) {
    throw new Error('Failed to check workspace capacity');
  }

  if (members && members.length >= workspace.max_members) {
    throw new Error(`Workspace has reached maximum capacity (${workspace.max_members} members)`);
  }

  // Check if email is already a member
  const { data: existingUser } = await supabase
    .from('users')
    .select('id')
    .eq('email', email)
    .single();

  if (existingUser) {
    const { data: existingMember } = await supabase
      .from('workspace_members')
      .select('id')
      .eq('workspace_id', workspaceId)
      .eq('user_id', existingUser.id)
      .single();

    if (existingMember) {
      throw new Error('This user is already a member of the workspace');
    }
  }

  // Check for existing pending invitation
  const { data: existingInvite } = await supabase
    .from('workspace_invitations')
    .select('id, status, expires_at')
    .eq('workspace_id', workspaceId)
    .eq('email', email)
    .eq('status', 'pending')
    .gt('expires_at', new Date().toISOString())
    .single();

  if (existingInvite) {
    throw new Error('An invitation has already been sent to this email');
  }

  // Create invitation with UUID token (24-hour expiration)
  const token = uuidv4();
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours

  const { data: invitation, error: inviteError } = await supabase
    .from('workspace_invitations')
    .insert({
      workspace_id: workspaceId,
      email: email.toLowerCase(),
      token,
      role,
      created_by: invitedByUserId,
      expires_at: expiresAt.toISOString(),
      status: 'pending',
    })
    .select()
    .single();

  if (inviteError) {
    throw new Error(`Failed to create invitation: ${inviteError.message}`);
  }

  // Get inviter details for email
  const { data: inviter } = await supabase
    .from('users')
    .select('name, email')
    .eq('id', invitedByUserId)
    .single();

  const inviterName = inviter?.name || inviter?.email || 'A team member';

  // Send invitation email (non-blocking)
  sendInvitationEmail({
    recipientEmail: email,
    workspaceName: workspace.name,
    invitedByName: inviterName,
    invitationToken: token,
    expiresAt,
  }).catch((error) => {
    console.error('Failed to send invitation email:', error);
  });

  return invitation;
}

/**
 * Accept an invitation and add user to workspace
 */
export async function acceptInvitation(token: string, userId: string): Promise<void> {
  // Get invitation by token
  const { data: invitation, error: inviteError } = await supabase
    .from('workspace_invitations')
    .select('*')
    .eq('token', token)
    .single();

  if (inviteError || !invitation) {
    throw new Error('Invalid invitation token');
  }

  // Check if already accepted
  if (invitation.status === 'accepted') {
    throw new Error('This invitation has already been accepted');
  }

  // Check if revoked
  if (invitation.status === 'revoked') {
    throw new Error('This invitation has been revoked');
  }

  // Check if expired
  if (new Date(invitation.expires_at) < new Date()) {
    // Mark as expired
    await supabase
      .from('workspace_invitations')
      .update({ status: 'expired' })
      .eq('id', invitation.id);

    throw new Error('This invitation has expired');
  }

  // Get user email to verify
  const { data: user, error: userError } = await supabase
    .from('users')
    .select('email')
    .eq('id', userId)
    .single();

  if (userError || !user) {
    throw new Error('User not found');
  }

  // Verify email matches
  if (user.email.toLowerCase() !== invitation.email.toLowerCase()) {
    throw new Error('This invitation was sent to a different email address');
  }

  // Check if user is already a member
  const { data: existingMember } = await supabase
    .from('workspace_members')
    .select('id')
    .eq('workspace_id', invitation.workspace_id)
    .eq('user_id', userId)
    .single();

  if (existingMember) {
    // Mark invitation as accepted anyway
    await supabase
      .from('workspace_invitations')
      .update({
        status: 'accepted',
        accepted_at: new Date().toISOString(),
        accepted_by: userId,
      })
      .eq('id', invitation.id);

    throw new Error('You are already a member of this workspace');
  }

  // Add user to workspace
  const { error: memberError } = await supabase
    .from('workspace_members')
    .insert({
      workspace_id: invitation.workspace_id,
      user_id: userId,
      role: invitation.role,
      status: 'active',
      invited_by: invitation.created_by,
      invited_at: invitation.created_at,
      joined_at: new Date().toISOString(),
    });

  if (memberError) {
    throw new Error(`Failed to add member: ${memberError.message}`);
  }

  // Mark invitation as accepted
  const { error: updateError } = await supabase
    .from('workspace_invitations')
    .update({
      status: 'accepted',
      accepted_at: new Date().toISOString(),
      accepted_by: userId,
    })
    .eq('id', invitation.id);

  if (updateError) {
    console.error('Failed to update invitation status:', updateError);
  }

  // Send welcome email (non-blocking)
  const { data: workspace } = await supabase
    .from('workspaces')
    .select('name')
    .eq('id', invitation.workspace_id)
    .single();

  if (workspace) {
    sendWelcomeEmail(user.email, workspace.name).catch((error) => {
      console.error('Failed to send welcome email:', error);
    });
  }
}

/**
 * Resend an invitation email
 */
export async function resendInvitation(invitationId: string, userId: string): Promise<void> {
  // Get invitation
  const { data: invitation, error: inviteError } = await supabase
    .from('workspace_invitations')
    .select('*')
    .eq('id', invitationId)
    .single();

  if (inviteError || !invitation) {
    throw new Error('Invitation not found');
  }

  // Check if user has permission
  const { data: member } = await supabase
    .from('workspace_members')
    .select('role')
    .eq('workspace_id', invitation.workspace_id)
    .eq('user_id', userId)
    .single();

  if (!member || (member.role !== 'owner' && member.role !== 'admin')) {
    throw new Error('Only workspace owners and admins can resend invitations');
  }

  // Check if invitation is still valid
  if (invitation.status !== 'pending') {
    throw new Error('Cannot resend an invitation that has been accepted or revoked');
  }

  // Check if expired
  if (new Date(invitation.expires_at) < new Date()) {
    throw new Error('Cannot resend an expired invitation. Please create a new one.');
  }

  // Get workspace and inviter details
  const { data: workspace } = await supabase
    .from('workspaces')
    .select('name')
    .eq('id', invitation.workspace_id)
    .single();

  const { data: inviter } = await supabase
    .from('users')
    .select('name, email')
    .eq('id', userId)
    .single();

  if (!workspace) {
    throw new Error('Workspace not found');
  }

  const inviterName = inviter?.name || inviter?.email || 'A team member';

  // Resend email
  await sendInvitationEmail({
    recipientEmail: invitation.email,
    workspaceName: workspace.name,
    invitedByName: inviterName,
    invitationToken: invitation.token,
    expiresAt: new Date(invitation.expires_at),
  });
}

/**
 * Revoke/delete an invitation
 */
export async function revokeInvitation(invitationId: string, userId: string): Promise<void> {
  // Get invitation
  const { data: invitation, error: inviteError } = await supabase
    .from('workspace_invitations')
    .select('workspace_id, status')
    .eq('id', invitationId)
    .single();

  if (inviteError || !invitation) {
    throw new Error('Invitation not found');
  }

  // Check if user has permission
  const { data: member } = await supabase
    .from('workspace_members')
    .select('role')
    .eq('workspace_id', invitation.workspace_id)
    .eq('user_id', userId)
    .single();

  if (!member || (member.role !== 'owner' && member.role !== 'admin')) {
    throw new Error('Only workspace owners and admins can revoke invitations');
  }

  // Check if already accepted
  if (invitation.status === 'accepted') {
    throw new Error('Cannot revoke an invitation that has already been accepted');
  }

  // Mark as revoked (soft delete)
  const { error: updateError } = await supabase
    .from('workspace_invitations')
    .update({ status: 'revoked' })
    .eq('id', invitationId);

  if (updateError) {
    throw new Error(`Failed to revoke invitation: ${updateError.message}`);
  }
}

/**
 * Get pending invitations for a workspace
 */
export async function getPendingInvitations(workspaceId: string): Promise<Invitation[]> {
  const { data, error } = await supabase
    .from('workspace_invitations')
    .select('*')
    .eq('workspace_id', workspaceId)
    .eq('status', 'pending')
    .gt('expires_at', new Date().toISOString())
    .order('created_at', { ascending: false });

  if (error) {
    throw new Error(`Failed to fetch invitations: ${error.message}`);
  }

  return data || [];
}

/**
 * Get invitation by token (for validation)
 */
export async function getInvitationByToken(token: string): Promise<Invitation | null> {
  const { data, error } = await supabase
    .from('workspace_invitations')
    .select('*')
    .eq('token', token)
    .single();

  if (error) {
    return null;
  }

  return data;
}
