'use client';

import { useState } from 'react';
import { useWorkspace } from '@/hooks/useWorkspace';
import { Button } from '@/components/ui/button';
import { ChevronDown, Plus } from 'lucide-react';

export function WorkspaceSwitcher() {
  const { workspace, workspaces, switchWorkspace, createWorkspace } = useWorkspace();
  const [isOpen, setIsOpen] = useState(false);
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState('');

  const handleCreate = async () => {
    if (!newName.trim()) return;
    try {
      await createWorkspace(newName);
      setNewName('');
      setIsCreating(false);
    } catch (error) {
      console.error('Failed to create workspace:', error);
    }
  };

  if (!workspace) return null;

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted hover:bg-muted/80 transition-colors"
      >
        <div className="text-left">
          <p className="text-sm font-medium">{workspace.name}</p>
          <p className="text-xs text-muted-foreground">{workspace.subscription_tier}</p>
        </div>
        <ChevronDown className="w-4 h-4" />
      </button>

      {isOpen && (
        <div className="absolute top-full mt-2 w-64 bg-background border border-border rounded-lg shadow-lg z-50">
          <div className="p-2 max-h-64 overflow-y-auto">
            {workspaces.map((ws) => (
              <button
                key={ws.id}
                onClick={() => {
                  switchWorkspace(ws.id);
                  setIsOpen(false);
                }}
                className={`w-full text-left px-3 py-2 rounded-lg transition-colors ${
                  ws.id === workspace.id
                    ? 'bg-primary/10 text-primary'
                    : 'hover:bg-muted'
                }`}
              >
                <p className="font-medium text-sm">{ws.name}</p>
                <p className="text-xs text-muted-foreground">
                  {ws.credits_balance.toLocaleString()} credits
                </p>
              </button>
            ))}
          </div>

          <div className="border-t border-border p-2">
            {!isCreating ? (
              <button
                onClick={() => setIsCreating(true)}
                className="w-full flex items-center gap-2 px-3 py-2 rounded-lg hover:bg-muted transition-colors text-sm font-medium"
              >
                <Plus className="w-4 h-4" />
                New Workspace
              </button>
            ) : (
              <div className="space-y-2 p-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Workspace name"
                  className="w-full px-3 py-2 border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                  autoFocus
                />
                <div className="flex gap-2">
                  <Button
                    onClick={handleCreate}
                    disabled={!newName.trim()}
                    className="flex-1 btn-modern-primary text-sm py-1"
                  >
                    Create
                  </Button>
                  <Button
                    onClick={() => {
                      setIsCreating(false);
                      setNewName('');
                    }}
                    variant="outline"
                    className="flex-1 text-sm py-1"
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
