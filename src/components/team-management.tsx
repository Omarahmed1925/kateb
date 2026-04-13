'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Trash2, Mail, Copy, Check, Send, X, AlertTriangle } from 'lucide-react';
import { useTranslation } from '@/hooks/useTranslation';

interface Member {
  id: string;
  user_id: string;
  role: 'owner' | 'admin' | 'member';
  joined_at: string;
  users?: {
    id: string;
    name: string | null;
    email: string;
    avatar_url: string | null;
  };
}

interface Invitation {
  id: string;
  email: string;
  token: string;
  role: string;
  status: string;
  created_at: string;
  expires_at: string;
}

interface TeamManagementProps {
  workspaceId: string;
  maxMembers: number;
  authToken: string;
  currentUserId: string;
}

export function TeamManagement({ workspaceId, maxMembers, authToken, currentUserId }: TeamManagementProps) {
  const { t } = useTranslation();
  const [members, setMembers] = useState<Member[]>([]);
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviting, setInviting] = useState(false);
  const [copiedToken, setCopiedToken] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ userId: string; userName: string } | null>(null);
  const [deleting, setDeleting] = useState(false);

  // Get current user's role
  const currentUserMember = members.find(m => m.user_id === currentUserId);
  const currentUserRole = currentUserMember?.role || null;
  const isOwner = currentUserRole === 'owner';

  const seatUsage = members.length;
  const seatsAvailable = maxMembers - seatUsage;

  useEffect(() => {
    fetchMembers();
    fetchInvitations();
  }, [workspaceId]);

  const fetchMembers = async () => {
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/members`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      if (response.ok) {
        setMembers(await response.json());
      }
    } catch (error) {
      console.error('Failed to fetch members:', error);
    }
  };

  const fetchInvitations = async () => {
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/invitations`, {
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });
      if (response.ok) {
        setInvitations(await response.json());
      }
    } finally {
      setLoading(false);
    }
  };

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail) return;

    setInviting(true);
    setError(null);
    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/invitations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ email: inviteEmail, role: 'member' }),
      });

      if (response.ok) {
        setInviteEmail('');
        await fetchInvitations();
      } else {
        const data = await response.json();
        setError(data.error || 'Failed to send invitation');
      }
    } catch (error) {
      console.error('Failed to send invitation:', error);
      setError('Failed to send invitation');
    } finally {
      setInviting(false);
    }
  };

  const handleRemoveMember = async (userId: string, userName: string) => {
    setDeleteConfirm({ userId, userName });
  };

  const confirmDelete = async () => {
    if (!deleteConfirm) return;

    setDeleting(true);
    setError(null);

    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/members/${deleteConfirm.userId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      if (response.ok) {
        await fetchMembers();
        setDeleteConfirm(null);
      } else {
        const data = await response.json();
        setError(data.error || 'Failed to remove member');
      }
    } catch (error) {
      console.error('Failed to remove member:', error);
      setError('Failed to remove member');
    } finally {
      setDeleting(false);
    }
  };

  const cancelDelete = () => {
    setDeleteConfirm(null);
  };

  const copyInviteLink = async (token: string) => {
    const link = `${window.location.origin}/invite?token=${token}`;
    await navigator.clipboard.writeText(link);
    setCopiedToken(token);
    setTimeout(() => setCopiedToken(null), 2000);
  };

  const handleResendInvite = async (invitationId: string) => {
    try {
      const response = await fetch(`/api/invitations/${invitationId}/resend`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      if (response.ok) {
        setError(null);
        // Show success message briefly
        const successMsg = 'Invitation resent successfully';
        setError(successMsg);
        setTimeout(() => setError(null), 3000);
      } else {
        const data = await response.json();
        setError(data.error || 'Failed to resend invitation');
      }
    } catch (error) {
      console.error('Failed to resend invitation:', error);
      setError('Failed to resend invitation');
    }
  };

  const handleRevokeInvite = async (invitationId: string) => {
    if (!confirm('Are you sure you want to revoke this invitation?')) return;

    try {
      const response = await fetch(`/api/invitations/${invitationId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${authToken}`,
        },
      });

      if (response.ok) {
        await fetchInvitations();
        setError(null);
      } else {
        const data = await response.json();
        setError(data.error || 'Failed to revoke invitation');
      }
    } catch (error) {
      console.error('Failed to revoke invitation:', error);
      setError('Failed to revoke invitation');
    }
  };

  const getRoleBadgeStyles = (role: 'owner' | 'admin' | 'member') => {
    switch (role) {
      case 'owner':
        return 'bg-gradient-to-r from-amber-500/20 to-yellow-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30';
      case 'admin':
        return 'bg-gradient-to-r from-blue-500/20 to-indigo-500/20 text-blue-600 dark:text-blue-400 border border-blue-500/30';
      case 'member':
        return 'bg-gradient-to-r from-gray-500/20 to-slate-500/20 text-gray-600 dark:text-gray-400 border border-gray-500/30';
    }
  };

  if (loading) {
    return <div className="text-center py-8">{t('loading')}...</div>;
  }

  return (
    <div className="space-y-8">
      {/* Delete Confirmation Modal */}
      {deleteConfirm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl p-6 max-w-md w-full shadow-2xl animate-fade-in-up">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-destructive" />
              </div>
              <div>
                <h3 className="text-lg font-semibold">{t('removeTeamMember')}</h3>
                <p className="text-sm text-muted-foreground">{t('thisActionCannotBeUndone')}</p>
              </div>
            </div>

            <p className="text-sm text-muted-foreground mb-6">
              {t('areYouSureRemove').replace('{name}', deleteConfirm.userName)}
            </p>

            <div className="flex gap-3">
              <Button
                onClick={cancelDelete}
                variant="outline"
                className="flex-1"
                disabled={deleting}
              >
                {t('cancel')}
              </Button>
              <Button
                onClick={confirmDelete}
                className="flex-1 bg-destructive hover:bg-destructive/90 text-destructive-foreground"
                disabled={deleting}
              >
                {deleting ? (
                  <div className="flex items-center justify-center gap-2">
                    <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                    {t('removing')}...
                  </div>
                ) : (
                  t('removeMemberAction')
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
      {error && (
        <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 flex items-center gap-3">
          <p className="text-sm text-destructive">{error}</p>
          <button
            onClick={() => setError(null)}
            className="ml-auto text-destructive hover:text-destructive/80"
          >
            ✕
          </button>
        </div>
      )}

      <div className="bg-card rounded-lg p-6 border border-border">
        <h3 className="text-lg font-semibold mb-4">{t('seatUsage')}</h3>
        <div className="flex items-center justify-between">
          <div>
            <p className="text-3xl font-bold text-primary">{seatUsage}/{maxMembers}</p>
            <p className="text-sm text-muted-foreground">{t('membersInWorkspace')}</p>
          </div>
          <div className="w-32 h-32 rounded-full bg-muted flex items-center justify-center">
            <div className="text-center">
              <p className="text-2xl font-bold">{Math.round((seatUsage / maxMembers) * 100)}%</p>
              <p className="text-xs text-muted-foreground">{t('used')}</p>
            </div>
          </div>
        </div>
      </div>

      {seatsAvailable > 0 && (
        <div className="bg-card rounded-lg p-6 border border-border">
          <h3 className="text-lg font-semibold mb-4">{t('inviteTeamMember')}</h3>
          <form onSubmit={handleInvite} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-2">{t('emailAddress')}</label>
              <input
                type="email"
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                placeholder="colleague@example.com"
                className="w-full px-4 py-2 border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                required
              />
            </div>
            <Button
              type="submit"
              disabled={inviting || !inviteEmail}
              className="w-full btn-modern-primary"
            >
              {inviting ? `${t('sending')}...` : t('sendInvitation')}
            </Button>
          </form>
        </div>
      )}

      {seatsAvailable === 0 && (
        <div className="bg-yellow-50 dark:bg-yellow-950 border border-yellow-200 dark:border-yellow-800 rounded-lg p-4">
          <p className="text-sm text-yellow-800 dark:text-yellow-200">
            You've reached the maximum number of members for your plan.
          </p>
        </div>
      )}

      {invitations.length > 0 && (
        <div className="bg-card rounded-lg p-6 border border-border">
          <h3 className="text-lg font-semibold mb-4">{t('pendingInvitations')} ({invitations.length})</h3>
          <div className="space-y-3">
            {invitations.map((inv) => (
              <div key={inv.id} className="flex items-center justify-between p-3 bg-muted rounded-lg gap-2">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <Mail className="w-4 h-4 text-muted-foreground shrink-0" />
                  <div className="min-w-0">
                    <p className="font-medium truncate">{inv.email}</p>
                    <p className="text-xs text-muted-foreground">
                      {t('expires')} {new Date(inv.expires_at).toLocaleDateString()} at {new Date(inv.expires_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => copyInviteLink(inv.token)}
                    className="p-2 rounded-lg hover:bg-background transition-colors"
                    title={t('copyInviteLink')}
                  >
                    {copiedToken === inv.token ? (
                      <Check className="w-4 h-4 text-green-500" />
                    ) : (
                      <Copy className="w-4 h-4 text-muted-foreground" />
                    )}
                  </button>
                  <button
                    onClick={() => handleResendInvite(inv.id)}
                    className="p-2 rounded-lg hover:bg-background transition-colors"
                    title={t('resendInvitation')}
                  >
                    <Send className="w-4 h-4 text-blue-500" />
                  </button>
                  <button
                    onClick={() => handleRevokeInvite(inv.id)}
                    className="p-2 rounded-lg hover:bg-background transition-colors"
                    title={t('revokeInvitation')}
                  >
                    <X className="w-4 h-4 text-destructive" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="bg-card rounded-lg p-6 border border-border">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold">{t('members')} ({members.length})</h3>
          {!isOwner && (
            <p className="text-xs text-muted-foreground">{t('owner')} only</p>
          )}
        </div>
        <div className="space-y-3">
          {members.map((member) => {
            const userName = member.users?.name || member.users?.email || t('unknownUser');
            const canDelete = isOwner && member.role !== 'owner' && member.user_id !== currentUserId;

            return (
              <div key={member.id} className="flex items-center justify-between p-4 bg-muted rounded-xl hover:bg-muted/80 transition-colors">
                <div className="flex items-center gap-4 flex-1 min-w-0">
                  {member.users?.avatar_url ? (
                    <img 
                      src={member.users.avatar_url} 
                      alt={userName}
                      className="w-12 h-12 rounded-full ring-2 ring-border"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary/20 to-primary/10 flex items-center justify-center text-primary font-bold text-lg ring-2 ring-border">
                      {userName.charAt(0).toUpperCase()}
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <p className="font-semibold truncate">{userName}</p>
                      <span className={`text-xs px-3 py-1 rounded-full font-medium capitalize ${getRoleBadgeStyles(member.role)}`}>
                        {member.role}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground truncate">{member.users?.email || t('noEmail')}</p>
                    <p className="text-xs text-muted-foreground mt-1">
                      {t('joined')} {new Date(member.joined_at).toLocaleDateString('en-US', { 
                        year: 'numeric', 
                        month: 'short', 
                        day: 'numeric' 
                      })}
                    </p>
                  </div>
                </div>
                {canDelete && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleRemoveMember(member.user_id, userName)}
                    className="text-destructive hover:bg-destructive/10 hover:text-destructive shrink-0"
                    title={t('removeMember')}
                  >
                    <Trash2 className="w-4 h-4" />
                  </Button>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
