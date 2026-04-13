/**
 * Received Invitations Component
 * Shows workspace invitations received by the user
 */

'use client';

import { useState, useEffect } from 'react';
import { useEnhancedAuth } from '@/lib/auth/auth-context-enhanced';
import { Button } from '@/components/ui/button';

interface Invitation {
  id: string;
  workspace_id: string;
  workspace_name: string;
  invited_by_name: string;
  role: 'admin' | 'member';
  created_at: string;
  expires_at: string;
  token: string;
}

export function ReceivedInvitations() {
  const { firebaseUser } = useEnhancedAuth();
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState<string | null>(null);

  useEffect(() => {
    if (firebaseUser) {
      fetchInvitations();
    }
  }, [firebaseUser]);

  async function fetchInvitations() {
    try {
      const token = await firebaseUser?.getIdToken();
      const response = await fetch('/api/invitations/received', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setInvitations(data);
      }
    } catch (error) {
      console.error('Failed to fetch invitations:', error);
    } finally {
      setLoading(false);
    }
  }

  async function acceptInvitation(token: string, invitationId: string) {
    setAccepting(invitationId);
    try {
      const authToken = await firebaseUser?.getIdToken();
      const response = await fetch('/api/invitations/accept', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authToken}`,
        },
        body: JSON.stringify({ invitationToken: token }),
      });

      if (response.ok) {
        // Remove accepted invitation from list
        setInvitations(invitations.filter((inv) => inv.id !== invitationId));
        // Refresh page to show new workspace
        window.location.reload();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to accept invitation');
      }
    } catch (error) {
      console.error('Failed to accept invitation:', error);
      alert('Failed to accept invitation');
    } finally {
      setAccepting(null);
    }
  }

  async function declineInvitation(invitationId: string) {
    if (!confirm('Are you sure you want to decline this invitation?')) {
      return;
    }

    try {
      const token = await firebaseUser?.getIdToken();
      const response = await fetch(`/api/invitations/${invitationId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        setInvitations(invitations.filter((inv) => inv.id !== invitationId));
      }
    } catch (error) {
      console.error('Failed to decline invitation:', error);
    }
  }

  if (loading) {
    return (
      <div className="p-6">
        <div className="animate-pulse">
          <div className="h-4 bg-gray-200 rounded w-1/4 mb-4"></div>
          <div className="space-y-3">
            <div className="h-20 bg-gray-200 rounded"></div>
            <div className="h-20 bg-gray-200 rounded"></div>
          </div>
        </div>
      </div>
    );
  }

  if (invitations.length === 0) {
    return (
      <div className="p-6">
        <h2 className="text-xl font-bold mb-4">Received Invitations</h2>
        <div className="text-center py-12 bg-gray-50 rounded-lg">
          <svg
            className="mx-auto h-12 w-12 text-gray-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M3 19v-8.93a2 2 0 01.89-1.664l7-4.666a2 2 0 012.22 0l7 4.666A2 2 0 0121 10.07V19M3 19a2 2 0 002 2h14a2 2 0 002-2M3 19l6.75-4.5M21 19l-6.75-4.5M3 10l6.75 4.5M21 10l-6.75 4.5m0 0l-1.14.76a2 2 0 01-2.22 0l-1.14-.76"
            />
          </svg>
          <h3 className="mt-2 text-sm font-medium text-gray-900">No invitations</h3>
          <p className="mt-1 text-sm text-gray-500">
            You don't have any pending workspace invitations.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <h2 className="text-xl font-bold mb-4">Received Invitations</h2>
      <div className="space-y-4">
        {invitations.map((invitation) => (
          <div
            key={invitation.id}
            className="border border-gray-200 rounded-lg p-4 bg-white shadow-sm hover:shadow-md transition-shadow"
          >
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <h3 className="font-semibold text-lg">{invitation.workspace_name}</h3>
                <p className="text-sm text-gray-600 mt-1">
                  Invited by <span className="font-medium">{invitation.invited_by_name}</span>
                </p>
                <p className="text-sm text-gray-500 mt-1">
                  Role: <span className="capitalize font-medium">{invitation.role}</span>
                </p>
                <p className="text-xs text-gray-400 mt-2">
                  Expires: {new Date(invitation.expires_at).toLocaleDateString()}
                </p>
              </div>
              <div className="flex gap-2 ml-4">
                <Button
                  onClick={() => acceptInvitation(invitation.token, invitation.id)}
                  disabled={accepting === invitation.id}
                  className="bg-green-600 hover:bg-green-700 text-white"
                >
                  {accepting === invitation.id ? 'Accepting...' : 'Accept'}
                </Button>
                <Button
                  onClick={() => declineInvitation(invitation.id)}
                  disabled={accepting === invitation.id}
                  variant="outline"
                  className="border-red-300 text-red-600 hover:bg-red-50"
                >
                  Decline
                </Button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
