import { useEffect, useState } from 'react';

export interface Workspace {
  id: string;
  name: string;
  owner_id: string;
  subscription_tier: 'free' | 'starter' | 'pro';
  credits_balance: number;
  max_members: number;
  is_active: boolean;
}

export function useWorkspace() {
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchWorkspaces();
  }, []);

  const fetchWorkspaces = async () => {
    try {
      const token = localStorage.getItem('auth_token');
      if (!token) {
        setLoading(false);
        return;
      }

      const response = await fetch('/api/workspaces', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setWorkspaces(data);
        // Set first workspace as default
        if (data.length > 0) {
          setWorkspace(data[0]);
        }
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to fetch workspaces');
    } finally {
      setLoading(false);
    }
  };

  const switchWorkspace = (workspaceId: string) => {
    const selected = workspaces.find(w => w.id === workspaceId);
    if (selected) {
      setWorkspace(selected);
      localStorage.setItem('current_workspace_id', workspaceId);
    }
  };

  const createWorkspace = async (name: string, tier: 'free' | 'starter' | 'pro' = 'free') => {
    try {
      const token = localStorage.getItem('auth_token');
      const response = await fetch('/api/workspaces', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name, subscriptionTier: tier }),
      });

      if (response.ok) {
        const newWorkspace = await response.json();
        setWorkspaces([...workspaces, newWorkspace]);
        setWorkspace(newWorkspace);
        return newWorkspace;
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create workspace');
    }
  };

  return {
    workspace,
    workspaces,
    loading,
    error,
    switchWorkspace,
    createWorkspace,
    refetch: fetchWorkspaces,
  };
}
