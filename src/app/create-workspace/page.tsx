'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useEnhancedAuth } from '@/lib/auth/auth-context-enhanced';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme-toggle';
import { Sparkles, Users, Zap, ArrowRight, Loader2 } from 'lucide-react';

export default function CreateWorkspacePage() {
  const router = useRouter();
  const { firebaseUser, loading: authLoading } = useEnhancedAuth();
  const [workspaceName, setWorkspaceName] = useState('');
  const [slug, setSlug] = useState('');
  const [description, setDescription] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checkingWorkspaces, setCheckingWorkspaces] = useState(true);

  // Redirect to dashboard if user already has workspaces
  useEffect(() => {
    if (!authLoading && firebaseUser) {
      checkExistingWorkspaces();
    }
  }, [authLoading, firebaseUser]);

  const checkExistingWorkspaces = async () => {
    try {
      const token = await firebaseUser?.getIdToken();
      if (!token) return;

      const response = await fetch('/api/workspaces', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const workspaces = await response.json();
        if (workspaces.length > 0) {
          // User already has workspaces, redirect to dashboard
          router.push('/dashboard');
          return;
        }
      }
    } catch (error) {
      console.error('Failed to check workspaces:', error);
    } finally {
      setCheckingWorkspaces(false);
    }
  };

  // Auto-generate slug from name
  useEffect(() => {
    const generated = workspaceName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .substring(0, 50);
    setSlug(generated || '');
  }, [workspaceName]);

  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workspaceName.trim()) return;

    setLoading(true);
    setError(null);

    try {
      const token = await firebaseUser?.getIdToken();
      const response = await fetch('/api/workspaces', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          name: workspaceName,
          slug: slug || workspaceName.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          description: description || undefined,
          subscriptionTier: 'free',
        }),
      });

      if (response.ok) {
        router.push('/dashboard');
      } else {
        const data = await response.json();
        const errorMsg = data.error || 'Failed to create workspace';
        
        // If user not found in database, provide helpful message
        if (data.code === 'USER_NOT_FOUND') {
          setError('Your account setup is incomplete. Please sign out and sign in again to complete registration.');
        } else {
          setError(errorMsg);
        }
      }
    } catch (err: any) {
      setError(err.message || 'Failed to create workspace');
    } finally {
      setLoading(false);
    }
  };

  if (authLoading || checkingWorkspaces) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-3 border-primary/30 border-t-primary rounded-full animate-spin" />
          <p className="text-muted-foreground text-sm font-medium">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background gradient-mesh px-4">
      <div className="fixed top-6 right-6 z-50">
        <ThemeToggle />
      </div>

      <div className="max-w-2xl mx-auto py-20">
        {/* Header */}
        <div className="text-center mb-12">
          <h1 className="text-5xl font-black gradient-text mb-4">كاتب</h1>
          <h2 className="text-2xl font-bold mb-2">Create Your Workspace</h2>
          <p className="text-muted-foreground text-lg">
            A workspace is your team&apos;s home for creating Arabic content with AI
          </p>
        </div>

        {/* Features Preview */}
        <div className="grid sm:grid-cols-3 gap-4 mb-10">
          <div className="card-modern rounded-xl p-5 text-center">
            <Sparkles className="w-8 h-8 mx-auto mb-3 text-primary" />
            <h3 className="font-semibold mb-1">AI Content</h3>
            <p className="text-sm text-muted-foreground">
              Generate marketing copy in Arabic dialects
            </p>
          </div>
          <div className="card-modern rounded-xl p-5 text-center">
            <Users className="w-8 h-8 mx-auto mb-3 text-primary" />
            <h3 className="font-semibold mb-1">Team Collaboration</h3>
            <p className="text-sm text-muted-foreground">
              Invite team members to collaborate
            </p>
          </div>
          <div className="card-modern rounded-xl p-5 text-center">
            <Zap className="w-8 h-8 mx-auto mb-3 text-primary" />
            <h3 className="font-semibold mb-1">10K Free Credits</h3>
            <p className="text-sm text-muted-foreground">
              Start creating content right away
            </p>
          </div>
        </div>

        {/* Form */}
        <div className="card-modern rounded-2xl p-8">
          {error && (
            <div className="mb-6 p-4 bg-destructive/10 border border-destructive/20 rounded-xl text-destructive text-sm font-medium">
              {error}
            </div>
          )}

          <form onSubmit={handleCreateWorkspace} className="space-y-5">
            <div>
              <label className="block text-sm font-medium mb-2">
                Workspace Name <span className="text-destructive">*</span>
              </label>
              <input
                type="text"
                value={workspaceName}
                onChange={(e) => setWorkspaceName(e.target.value)}
                placeholder="e.g. Acme Marketing"
                className="w-full px-4 py-3 border border-border rounded-xl bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all placeholder:text-muted-foreground"
                required
                maxLength={100}
              />
              <p className="text-xs text-muted-foreground mt-1">
                This is how your workspace will be named
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">
                Workspace URL Slug
              </label>
              <div className="flex items-center gap-2">
                <span className="text-muted-foreground text-sm">kateb.ai/workspace/</span>
                <input
                  type="text"
                  value={slug}
                  onChange={(e) => setSlug(e.target.value)}
                  placeholder="workspace-name"
                  className="flex-1 px-4 py-3 border border-border rounded-xl bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all placeholder:text-muted-foreground"
                  pattern="^[a-z0-9-]+$"
                  maxLength={50}
                />
              </div>
              <p className="text-xs text-muted-foreground mt-1">
                Lowercase letters, numbers, and hyphens only
              </p>
            </div>

            <div>
              <label className="block text-sm font-medium mb-2">
                Description <span className="text-muted-foreground">(optional)</span>
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What will you use this workspace for?"
                className="w-full px-4 py-3 border border-border rounded-xl bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all placeholder:text-muted-foreground resize-none"
                rows={3}
                maxLength={500}
              />
            </div>

            <Button
              type="submit"
              disabled={loading || !workspaceName.trim()}
              className="w-full btn-modern-primary rounded-xl py-3 text-base font-semibold"
            >
              {loading ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  Create Workspace
                  <ArrowRight className="w-5 h-5 ml-2" />
                </>
              )}
            </Button>
          </form>
        </div>

        {/* Footer */}
        <p className="text-center text-sm text-muted-foreground mt-6">
          Already have a workspace?{' '}
          <Link href="/dashboard" className="text-primary hover:underline font-medium">
            Go to Dashboard
          </Link>
        </p>
      </div>
    </div>
  );
}
