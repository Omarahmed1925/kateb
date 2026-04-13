'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useEnhancedAuth } from '@/lib/auth/auth-context-enhanced';
import { useTranslation } from '@/hooks/useTranslation';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme-toggle';
import { LocaleToggle } from '@/components/locale-toggle';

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

export default function InvitationsPage() {
  const { firebaseUser } = useEnhancedAuth();
  const { t } = useTranslation();
  const router = useRouter();
  const [invitations, setInvitations] = useState<Invitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [accepting, setAccepting] = useState<string | null>(null);

  useEffect(() => {
    if (!firebaseUser) {
      router.push('/login');
      return;
    }
    fetchInvitations();
  }, [firebaseUser, router]);

  async function fetchInvitations() {
    try {
      const token = await firebaseUser?.getIdToken();
      console.log('Fetching invitations with token:', token ? 'Token exists' : 'No token');
      
      const response = await fetch('/api/invitations/received', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      console.log('Response status:', response.status);
      
      if (response.ok) {
        const data = await response.json();
        console.log('Invitations received:', data);
        setInvitations(data);
      } else {
        const error = await response.json();
        console.error('Error response:', error);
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
        setInvitations(invitations.filter((inv) => inv.id !== invitationId));
        router.push('/dashboard');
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
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-3 border-primary/30 border-t-primary rounded-full animate-spin" />
          <p className="text-muted-foreground text-sm font-medium">{t('loading')}...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background gradient-mesh">
      <header className="sticky top-0 z-40 border-b border-border/50 bg-background/80 backdrop-blur-xl">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex h-16 items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/" className="text-2xl font-black gradient-text">
              كاتب
            </Link>
          </div>

          <div className="flex items-center gap-3">
            <LocaleToggle />
            <ThemeToggle />
            <Link href="/dashboard">
              <Button variant="outline" className="rounded-xl px-4">
                {t('dashboard')}
              </Button>
            </Link>
          </div>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-10">
          <h1 className="text-4xl font-black tracking-tight">{t('receivedInvitations')}</h1>
        </div>

        {invitations.length === 0 ? (
          <div className="card-modern rounded-2xl p-12 text-center">
            <svg
              className="mx-auto h-12 w-12 text-muted-foreground"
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
            <h3 className="mt-4 text-lg font-medium">{t('noInvitations')}</h3>
            <p className="mt-2 text-muted-foreground">
              {t('noInvitationsDesc')}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {invitations.map((invitation) => (
              <div
                key={invitation.id}
                className="card-modern rounded-2xl p-6 hover:shadow-lg transition-shadow"
              >
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <h3 className="font-semibold text-lg">{invitation.workspace_name}</h3>
                    <p className="text-sm text-muted-foreground mt-1">
                      {t('invitedByName')} <span className="font-medium">{invitation.invited_by_name}</span>
                    </p>
                    <p className="text-sm text-muted-foreground mt-1">
                      {t('role')}: <span className="capitalize font-medium">{invitation.role}</span>
                    </p>
                    <p className="text-xs text-muted-foreground mt-2">
                      {t('expires')}: {new Date(invitation.expires_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex gap-2 ml-4">
                    <Button
                      onClick={() => acceptInvitation(invitation.token, invitation.id)}
                      disabled={accepting === invitation.id}
                      className="bg-green-600 hover:bg-green-700 text-white"
                    >
                      {accepting === invitation.id ? t('accepting') : t('accept')}
                    </Button>
                    <Button
                      onClick={() => declineInvitation(invitation.id)}
                      disabled={accepting === invitation.id}
                      variant="outline"
                      className="border-red-300 text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
                    >
                      {t('decline')}
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
