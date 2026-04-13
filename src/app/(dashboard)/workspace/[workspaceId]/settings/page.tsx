'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useEnhancedAuth } from '@/lib/auth/auth-context-enhanced';
import { useTranslation } from '@/hooks/useTranslation';
import { Button } from '@/components/ui/button';
import { 
  Settings, 
  Edit2, 
  Save, 
  X, 
  AlertTriangle, 
  Trash2,
  LogOut,
  Crown,
  Shield,
  User as UserIcon,
  Calendar,
  CreditCard,
  Users,
  Loader2
} from 'lucide-react';
import Link from 'next/link';

interface WorkspaceData {
  id: string;
  name: string;
  description: string | null;
  slug: string;
  owner_id: string;
  subscription_tier: 'free' | 'starter' | 'pro';
  subscription_status: string;
  credits_balance: number;
  max_members: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  userRole: 'owner' | 'admin' | 'member';
}

export default function WorkspaceSettingsPage() {
  const { firebaseUser } = useEnhancedAuth();
  const { t } = useTranslation();
  const router = useRouter();
  const params = useParams();
  const workspaceId = params.workspaceId as string;

  const [workspace, setWorkspace] = useState<WorkspaceData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [authToken, setAuthToken] = useState<string>('');

  // Edit mode
  const [isEditing, setIsEditing] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [saving, setSaving] = useState(false);

  // Confirmation dialogs
  const [showLeaveConfirm, setShowLeaveConfirm] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => {
    if (firebaseUser) {
      fetchWorkspace();
    }
  }, [firebaseUser, workspaceId]);

  const fetchWorkspace = async () => {
    try {
      const token = await firebaseUser?.getIdToken();
      if (!token) return;

      setAuthToken(token);

      const response = await fetch(`/api/workspaces/${workspaceId}`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        setWorkspace(data);
        setEditName(data.name);
        setEditDescription(data.description || '');
      } else {
        setError('Failed to load workspace');
      }
    } catch (error) {
      console.error('Failed to fetch workspace:', error);
      setError('Failed to load workspace');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveChanges = async () => {
    if (!editName.trim()) {
      setError('Workspace name is required');
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const response = await fetch(`/api/workspaces/${workspaceId}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({
          name: editName,
          description: editDescription || null,
        }),
      });

      if (response.ok) {
        const { workspace: updated } = await response.json();
        setWorkspace({ ...workspace!, ...updated });
        setIsEditing(false);
      } else {
        const data = await response.json();
        setError(data.error || 'Failed to update workspace');
      }
    } catch (error) {
      console.error('Failed to update workspace:', error);
      setError('Failed to update workspace');
    } finally {
      setSaving(false);
    }
  };

  const handleLeaveWorkspace = async () => {
    setActionLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/workspaces/${workspaceId}/leave`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });

      if (response.ok) {
        router.push('/dashboard');
      } else {
        const data = await response.json();
        setError(data.error || 'Failed to leave workspace');
        setShowLeaveConfirm(false);
      }
    } catch (error) {
      console.error('Failed to leave workspace:', error);
      setError('Failed to leave workspace');
      setShowLeaveConfirm(false);
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteWorkspace = async () => {
    setActionLoading(true);
    setError(null);

    try {
      const response = await fetch(`/api/workspaces/${workspaceId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${authToken}` },
      });

      if (response.ok) {
        router.push('/dashboard');
      } else {
        const data = await response.json();
        setError(data.error || 'Failed to delete workspace');
        setShowDeleteConfirm(false);
      }
    } catch (error) {
      console.error('Failed to delete workspace:', error);
      setError('Failed to delete workspace');
      setShowDeleteConfirm(false);
    } finally {
      setActionLoading(false);
    }
  };

  const getRoleIcon = (role: string) => {
    switch (role) {
      case 'owner':
        return <Crown className="w-4 h-4" />;
      case 'admin':
        return <Shield className="w-4 h-4" />;
      default:
        return <UserIcon className="w-4 h-4" />;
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

  const getTierBadgeStyles = (tier: string) => {
    switch (tier) {
      case 'pro':
        return 'bg-gradient-to-r from-purple-500/20 to-pink-500/20 text-purple-600 dark:text-purple-400 border border-purple-500/30';
      case 'starter':
        return 'bg-gradient-to-r from-green-500/20 to-emerald-500/20 text-green-600 dark:text-green-400 border border-green-500/30';
      default:
        return 'bg-gradient-to-r from-gray-500/20 to-slate-500/20 text-gray-600 dark:text-gray-400 border border-gray-500/30';
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <Loader2 className="w-10 h-10 animate-spin text-primary" />
          <p className="text-muted-foreground">{t('loading')}...</p>
        </div>
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <p className="text-destructive mb-4">{error || 'Workspace not found'}</p>
          <Link href="/dashboard">
            <Button>{t('backToDashboard')}</Button>
          </Link>
        </div>
      </div>
    );
  }

  const canEdit = workspace.userRole === 'owner' || workspace.userRole === 'admin';
  const isOwner = workspace.userRole === 'owner';

  return (
    <div className="min-h-screen bg-background gradient-mesh">
      {/* Leave Confirmation Modal */}
      {showLeaveConfirm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl p-6 max-w-md w-full shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-full bg-orange-500/10 flex items-center justify-center">
                <LogOut className="w-6 h-6 text-orange-500" />
              </div>
              <div>
                <h3 className="text-lg font-semibold">{t('leaveWorkspaceAction')}</h3>
                <p className="text-sm text-muted-foreground">{t('thisActionCannotBeUndone')}</p>
              </div>
            </div>

            <p className="text-sm text-muted-foreground mb-6">
              {t('areYouSureLeave').replace('{name}', workspace.name)}
            </p>

            <div className="flex gap-3">
              <Button
                onClick={() => setShowLeaveConfirm(false)}
                variant="outline"
                className="flex-1"
                disabled={actionLoading}
              >
                {t('cancel')}
              </Button>
              <Button
                onClick={handleLeaveWorkspace}
                className="flex-1 bg-orange-500 hover:bg-orange-600 text-white"
                disabled={actionLoading}
              >
                {actionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : t('leaveWorkspaceAction')}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div className="bg-card border border-border rounded-2xl p-6 max-w-md w-full shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-12 h-12 rounded-full bg-destructive/10 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6 text-destructive" />
              </div>
              <div>
                <h3 className="text-lg font-semibold">{t('deleteWorkspaceAction')}</h3>
                <p className="text-sm text-muted-foreground">{t('thisActionCannotBeUndone')}</p>
              </div>
            </div>

            <p className="text-sm text-muted-foreground mb-6">
              {t('areYouSureDelete').replace('{name}', workspace.name)}
            </p>

            <div className="flex gap-3">
              <Button
                onClick={() => setShowDeleteConfirm(false)}
                variant="outline"
                className="flex-1"
                disabled={actionLoading}
              >
                {t('cancel')}
              </Button>
              <Button
                onClick={handleDeleteWorkspace}
                className="flex-1 bg-destructive hover:bg-destructive/90 text-destructive-foreground"
                disabled={actionLoading}
              >
                {actionLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : t('deleteWorkspaceAction')}
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        {/* Header */}
        <div className="mb-8">
          <Link href="/dashboard" className="text-sm text-muted-foreground hover:text-foreground mb-4 inline-block">
            ← {t('backToDashboard')}
          </Link>
          <div className="flex items-center gap-3 mb-2">
            <Settings className="w-8 h-8 text-primary" />
            <h1 className="text-3xl font-black">{t('workspaceSettings')}</h1>
          </div>
          <p className="text-muted-foreground">{t('manageConfiguration')}</p>
        </div>

        {error && (
          <div className="bg-destructive/10 border border-destructive/20 rounded-lg p-4 mb-6 flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-destructive shrink-0" />
            <p className="text-sm text-destructive">{error}</p>
            <button onClick={() => setError(null)} className="ml-auto text-destructive hover:text-destructive/80">
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        <div className="space-y-6">
          {/* Workspace Information */}
          <div className="card-modern rounded-2xl p-6">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-bold">{t('workspaceInformation')}</h2>
              {canEdit && !isEditing && (
                <Button
                  onClick={() => setIsEditing(true)}
                  variant="outline"
                  size="sm"
                  className="gap-2"
                >
                  <Edit2 className="w-4 h-4" />
                  {t('edit')}
                </Button>
              )}
            </div>

            {isEditing ? (
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">{t('workspaceName')}</label>
                  <input
                    type="text"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full px-4 py-2 border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary"
                    placeholder={t('enterWorkspaceName')}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">{t('description')}</label>
                  <textarea
                    value={editDescription}
                    onChange={(e) => setEditDescription(e.target.value)}
                    rows={3}
                    className="w-full px-4 py-2 border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                    placeholder={t('enterWorkspaceDescription')}
                  />
                </div>

                <div className="flex gap-3">
                  <Button
                    onClick={handleSaveChanges}
                    disabled={saving}
                    className="gap-2"
                  >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    {t('saveChanges')}
                  </Button>
                  <Button
                    onClick={() => {
                      setIsEditing(false);
                      setEditName(workspace.name);
                      setEditDescription(workspace.description || '');
                    }}
                    variant="outline"
                    disabled={saving}
                  >
                    {t('cancel')}
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground mb-1">{t('name')}</p>
                  <p className="font-semibold text-lg">{workspace.name}</p>
                </div>

                {workspace.description && (
                  <div>
                    <p className="text-sm text-muted-foreground mb-1">{t('description')}</p>
                    <p className="text-foreground">{workspace.description}</p>
                  </div>
                )}

                <div>
                  <p className="text-sm text-muted-foreground mb-1">{t('workspaceId')}</p>
                  <p className="font-mono text-sm text-muted-foreground">{workspace.slug}</p>
                </div>

                <div>
                  <p className="text-sm text-muted-foreground mb-1">{t('created')}</p>
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-muted-foreground" />
                    <p className="text-sm">{new Date(workspace.created_at).toLocaleDateString('en-US', {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}</p>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Subscription & Limits */}
          <div className="card-modern rounded-2xl p-6">
            <h2 className="text-xl font-bold mb-6">{t('subscriptionAndLimits')}</h2>

            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground mb-2">{t('plan')}</p>
                  <div className="flex items-center gap-2">
                    <CreditCard className="w-4 h-4 text-muted-foreground" />
                    <span className={`text-sm px-3 py-1 rounded-full font-medium capitalize ${getTierBadgeStyles(workspace.subscription_tier)}`}>
                      {workspace.subscription_tier}
                    </span>
                  </div>
                </div>

                <div>
                  <p className="text-sm text-muted-foreground mb-2">{t('status')}</p>
                  <span className="text-sm px-3 py-1 rounded-full bg-green-500/20 text-green-600 dark:text-green-400 border border-green-500/30 capitalize">
                    {workspace.subscription_status}
                  </span>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <p className="text-sm text-muted-foreground mb-2">{t('creditsBalanceLabel')}</p>
                  <p className="text-2xl font-bold text-primary">{workspace.credits_balance.toLocaleString()}</p>
                </div>

                <div>
                  <p className="text-sm text-muted-foreground mb-2">{t('teamCapacity')}</p>
                  <div className="flex items-center gap-2">
                    <Users className="w-4 h-4 text-muted-foreground" />
                    <p className="text-sm">{t('upToMembers').replace('{count}', workspace.max_members.toString())}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Your Role */}
          <div className="card-modern rounded-2xl p-6">
            <h2 className="text-xl font-bold mb-6">{t('yourRole')}</h2>

            <div className="flex items-center gap-4 p-4 bg-muted rounded-xl">
              <div className={`w-12 h-12 rounded-full flex items-center justify-center ${
                workspace.userRole === 'owner' ? 'bg-amber-500/20' :
                workspace.userRole === 'admin' ? 'bg-blue-500/20' : 'bg-gray-500/20'
              }`}>
                {getRoleIcon(workspace.userRole)}
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <p className="font-semibold capitalize">{t(workspace.userRole)}</p>
                  <span className={`text-xs px-3 py-1 rounded-full font-medium capitalize ${getRoleBadgeStyles(workspace.userRole)}`}>
                    {t(workspace.userRole)}
                  </span>
                </div>
                <p className="text-sm text-muted-foreground">
                  {workspace.userRole === 'owner' && t('fullControl')}
                  {workspace.userRole === 'admin' && t('canManageSettings')}
                  {workspace.userRole === 'member' && t('canViewAndContribute')}
                </p>
              </div>
            </div>
          </div>

          {/* Danger Zone */}
          <div className="card-modern rounded-2xl p-6 border-destructive/20">
            <h2 className="text-xl font-bold mb-2 text-destructive">{t('dangerZone')}</h2>
            <p className="text-sm text-muted-foreground mb-6">{t('irreversibleActions')}</p>

            <div className="space-y-3">
              {!isOwner && (
                <div className="flex items-center justify-between p-4 border border-border rounded-lg">
                  <div>
                    <p className="font-medium">{t('leaveWorkspace')}</p>
                    <p className="text-sm text-muted-foreground">{t('leaveWorkspaceDesc')}</p>
                  </div>
                  <Button
                    onClick={() => setShowLeaveConfirm(true)}
                    variant="outline"
                    className="text-orange-500 border-orange-500/30 hover:bg-orange-500/10"
                  >
                    <LogOut className="w-4 h-4 mr-2" />
                    {t('leave')}
                  </Button>
                </div>
              )}

              {isOwner && (
                <div className="flex items-center justify-between p-4 border border-destructive/30 rounded-lg bg-destructive/5">
                  <div>
                    <p className="font-medium text-destructive">{t('deleteWorkspace')}</p>
                    <p className="text-sm text-muted-foreground">{t('deleteWorkspaceDesc')}</p>
                  </div>
                  <Button
                    onClick={() => setShowDeleteConfirm(true)}
                    variant="outline"
                    className="text-destructive border-destructive/30 hover:bg-destructive/10"
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    {t('delete')}
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
