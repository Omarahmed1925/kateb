'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEnhancedAuth } from '@/lib/auth/auth-context-enhanced';
import { useTranslation } from '@/hooks/useTranslation';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme-toggle';
import { LocaleToggle } from '@/components/locale-toggle';
import { TeamManagement } from '@/components/team-management';
import { 
  ChevronDown, 
  Plus, 
  Loader2, 
  Mail, 
  User,
  Settings as SettingsIcon
} from 'lucide-react';

interface Workspace {
  id: string;
  name: string;
  owner_id: string;
  subscription_tier: string;
  credits_balance: number;
  max_members: number;
  is_active: boolean;
}

export default function DashboardPage() {
  const { firebaseUser, authUser, loading } = useEnhancedAuth();
  const { t } = useTranslation();
  const router = useRouter();
  const [workspaceId, setWorkspaceId] = useState<string | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [authToken, setAuthToken] = useState<string>('');
  const [workspaceLoading, setWorkspaceLoading] = useState(true);
  const [showWorkspaceMenu, setShowWorkspaceMenu] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [creatingWorkspace, setCreatingWorkspace] = useState(false);

  useEffect(() => {
    if (!loading && !firebaseUser) {
      router.push('/login');
    }
  }, [firebaseUser, loading, router]);

  useEffect(() => {
    if (firebaseUser) {
      fetchWorkspaces();
    }
  }, [firebaseUser]);

  const fetchWorkspaces = async () => {
    try {
      const token = await firebaseUser?.getIdToken();
      if (!token) return;

      setAuthToken(token);
      const response = await fetch('/api/workspaces', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const data = await response.json();
        setWorkspaces(data);
        // Use stored preference or default to first workspace
        const stored = localStorage.getItem('current_workspace_id');
        const found = data.find((w: Workspace) => w.id === stored);
        setWorkspaceId(found?.id || data[0]?.id || null);
      }
    } catch (error) {
      console.error('Failed to fetch workspaces:', error);
    } finally {
      setWorkspaceLoading(false);
    }
  };

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkspaceName.trim()) return;

    setCreatingWorkspace(true);
    try {
      const token = await firebaseUser?.getIdToken();
      const response = await fetch('/api/workspaces', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name: newWorkspaceName, subscriptionTier: 'free' }),
      });

      if (response.ok) {
        const created = await response.json();
        setWorkspaces([...workspaces, created]);
        setWorkspaceId(created.id);
        setNewWorkspaceName('');
        setShowCreateForm(false);
      }
    } catch (error) {
      console.error('Failed to create workspace:', error);
    } finally {
      setCreatingWorkspace(false);
    }
  };

  const currentWorkspace = workspaces.find(w => w.id === workspaceId);

  if (loading || workspaceLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-3 border-primary/30 border-t-primary rounded-full animate-spin" />
          <p className="text-muted-foreground text-sm font-medium">{t('loading')}...</p>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background gradient-mesh">
      <header className="sticky top-0 z-40 border-b border-border/50 bg-background/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex h-16 items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/" className="text-2xl font-black gradient-text">
              كاتب
            </Link>

            {/* Workspace Switcher */}
            {!workspaceLoading && workspaces.length > 0 && (
              <div className="relative">
                <button
                  onClick={() => {
                    setShowWorkspaceMenu(!showWorkspaceMenu);
                    setShowCreateForm(false);
                  }}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl bg-muted/50 hover:bg-muted transition-colors text-sm"
                >
                  <span className="font-medium max-w-32 truncate">
                    {currentWorkspace?.name || t('selectWorkspace')}
                  </span>
                  <ChevronDown className="w-4 h-4 text-muted-foreground" />
                </button>

                {showWorkspaceMenu && (
                  <>
                    <div
                      className="fixed inset-0 z-10"
                      onClick={() => setShowWorkspaceMenu(false)}
                    />
                    <div className="absolute top-full left-0 mt-2 w-72 card-modern rounded-xl shadow-modern-lg z-20 overflow-hidden">
                      <div className="p-2 max-h-64 overflow-y-auto">
                        {workspaces.map((ws) => (
                          <button
                            key={ws.id}
                            onClick={() => {
                              setWorkspaceId(ws.id);
                              localStorage.setItem('current_workspace_id', ws.id);
                              setShowWorkspaceMenu(false);
                            }}
                            className={`w-full px-3 py-2 rounded-lg text-left transition-colors ${
                              ws.id === workspaceId
                                ? 'bg-primary/10 text-primary'
                                : 'hover:bg-muted'
                            }`}
                          >
                            <p className="font-medium text-sm truncate">{ws.name}</p>
                            <div className="flex items-center justify-between text-xs text-muted-foreground mt-1">
                              <span className="capitalize">{ws.subscription_tier}</span>
                              <span>{ws.credits_balance?.toLocaleString()} {t('credits')}</span>
                            </div>
                          </button>
                        ))}
                      </div>

                      <div className="border-t border-border p-2">
                        <button
                          onClick={() => setShowCreateForm(true)}
                          className="w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm text-primary hover:bg-primary/5 transition-colors"
                        >
                          <Plus className="w-4 h-4" />
                          {t('createWorkspace')}
                        </button>
                      </div>

                      {showCreateForm && (
                        <div className="border-t border-border p-3">
                          <form onSubmit={handleCreateWorkspace}>
                            <input
                              type="text"
                              value={newWorkspaceName}
                              onChange={(e) => setNewWorkspaceName(e.target.value)}
                              placeholder={t('workspaceName')}
                              className="w-full px-3 py-2 text-sm border border-border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 mb-2"
                              autoFocus
                            />
                            <div className="flex gap-2">
                              <Button
                                type="submit"
                                disabled={creatingWorkspace || !newWorkspaceName.trim()}
                                size="sm"
                                className="flex-1"
                              >
                                {creatingWorkspace ? (
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                ) : (
                                  t('create')
                                )}
                              </Button>
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setShowCreateForm(false);
                                  setNewWorkspaceName('');
                                }}
                              >
                                {t('cancel')}
                              </Button>
                            </div>
                          </form>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-3">
            {workspaceId && (
              <Link href={`/workspace/${workspaceId}/settings`}>
                <Button
                  variant="outline"
                  size="icon"
                  className="rounded-xl w-10 h-10"
                  title="Workspace Settings"
                >
                  <SettingsIcon className="w-5 h-5" />
                </Button>
              </Link>
            )}
            <Link href="/invitations">
              <Button
                variant="outline"
                size="icon"
                className="rounded-xl w-10 h-10"
                title={t('receivedInvitations')}
              >
                <Mail className="w-5 h-5" />
              </Button>
            </Link>
            <Link href="/profile">
              <Button
                variant="outline"
                size="icon"
                className="rounded-xl w-10 h-10"
                title={t('profile')}
              >
                <User className="w-5 h-5" />
              </Button>
            </Link>
            <LocaleToggle />
            <ThemeToggle />
            <Link href="/generate">
              <Button className="btn-modern-primary rounded-xl px-6 font-semibold">
                {t('generate')}
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-10">
          <h1 className="text-4xl font-black tracking-tight">{t('dashboard')}</h1>
          <p className="text-muted-foreground mt-2 text-lg">
            {t('welcomeBack')}, {firebaseUser?.displayName || firebaseUser?.email || authUser?.name}!
          </p>
          {currentWorkspace && (
            <div className="flex items-center gap-4 mt-3 text-sm text-muted-foreground">
              <span className="px-2 py-1 rounded-md bg-muted">
                {currentWorkspace.name}
              </span>
              <span>•</span>
              <span className="capitalize">{currentWorkspace.subscription_tier} {t('plan')}</span>
              <span>•</span>
              <span>{currentWorkspace.credits_balance?.toLocaleString()} {t('credits')} {t('remaining')}</span>
            </div>
          )}
        </div>

        <div className="grid md:grid-cols-3 gap-6 mb-10">
          {/* Credits Card */}
          <div className="card-modern rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-lg">
                💎
              </div>
              <h3 className="font-bold text-lg">{t('creditsBalance')}</h3>
            </div>
            <p className="text-3xl font-bold text-primary">
              {currentWorkspace?.credits_balance?.toLocaleString() ?? '—'}
            </p>
            <p className="text-muted-foreground text-sm mt-1">
              {currentWorkspace?.subscription_tier === 'free' ? '10K' : currentWorkspace?.subscription_tier === 'starter' ? '50K' : currentWorkspace?.subscription_tier === 'pro' ? '200K' : '—'} {t('monthly')}
            </p>
          </div>

          {/* Team Card */}
          <div className="card-modern rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-lg">
                👥
              </div>
              <h3 className="font-bold text-lg">{t('teamMembers')}</h3>
            </div>
            <p className="text-3xl font-bold">
              {currentWorkspace ? `${currentWorkspace.max_members}` : '—'}
            </p>
            <p className="text-muted-foreground text-sm mt-1">
              {t('maxMembers')} {currentWorkspace?.subscription_tier ?? '—'} {t('plan')}
            </p>
          </div>

          {/* Quick Actions Card */}
          <div className="card-modern rounded-2xl p-6">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center text-lg">
                ⚡
              </div>
              <h3 className="font-bold text-lg">{t('quickActions')}</h3>
            </div>
            <div className="space-y-2">
              <Link href="/generate">
                <Button variant="outline" className="w-full rounded-lg text-sm">
                  {t('generate')}
                </Button>
              </Link>
              <Button
                variant="outline"
                className="w-full rounded-lg text-sm"
                onClick={() => {
                  setShowWorkspaceMenu(true);
                  setShowCreateForm(true);
                }}
              >
                <Plus className="w-4 h-4 mr-2" />
                {t('newWorkspace')}
              </Button>
            </div>
          </div>
        </div>

        {workspaceId && authToken && firebaseUser ? (
          <div className="card-modern rounded-2xl p-8">
            <h2 className="text-xl font-bold mb-6">{t('teamManagement')}</h2>
            <TeamManagement
              workspaceId={workspaceId}
              maxMembers={currentWorkspace?.max_members || 5}
              authToken={authToken}
              currentUserId={firebaseUser.uid}
            />
          </div>
        ) : (
          <div className="card-modern rounded-2xl p-12 text-center">
            <p className="text-muted-foreground">{t('noWorkspaceFound')}</p>
            <Button
              onClick={() => {
                setShowWorkspaceMenu(true);
                setShowCreateForm(true);
              }}
              className="mt-4 btn-modern-primary rounded-xl"
            >
              {t('createWorkspace')}
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
