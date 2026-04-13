'use client';

import { useEffect, useState, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { useEnhancedAuth } from '@/lib/auth/auth-context-enhanced';
import { useTranslation } from '@/hooks/useTranslation';
import { CheckCircle, XCircle, Clock, AlertCircle, Mail } from 'lucide-react';

interface InvitationDetails {
  workspaceName: string;
  inviterName: string;
  expiresAt: string;
  status: 'valid' | 'expired' | 'accepted' | 'revoked' | 'invalid';
}

function InviteContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { firebaseUser, loading: authLoading } = useEnhancedAuth();
  const { t } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [invitationDetails, setInvitationDetails] = useState<InvitationDetails | null>(null);
  const token = searchParams.get('token');

  useEffect(() => {
    if (!token) {
      setError('Invalid invitation link - no token provided');
      setLoading(false);
      return;
    }

    // If user is logged in, accept the invitation
    if (firebaseUser && !success) {
      acceptInvitation();
    } else if (!firebaseUser) {
      // Show login/signup prompt
      setLoading(false);
    }
  }, [firebaseUser, token]);

  const acceptInvitation = async () => {
    if (!token || !firebaseUser) return;

    try {
      setLoading(true);
      setError(null);

      const response = await fetch('/api/invitations/accept', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${await firebaseUser.getIdToken()}`,
        },
        body: JSON.stringify({ invitationToken: token }),
      });

      const data = await response.json();

      if (response.ok) {
        setSuccess(true);
        // Redirect to dashboard after 2 seconds
        setTimeout(() => {
          router.push('/dashboard');
        }, 2000);
      } else {
        setError(data.error || 'Failed to accept invitation');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background gradient-mesh">
        <div className="text-center max-w-md p-8 card-modern rounded-3xl shadow-modern-lg">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary mx-auto mb-4"></div>
          <p className="text-muted-foreground">{t('loading')}...</p>
        </div>
      </div>
    );
  }

  if (success) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background gradient-mesh">
        <div className="text-center max-w-md p-8 card-modern rounded-3xl shadow-modern-lg animate-fade-in-up">
          <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
          <h1 className="text-2xl font-bold mb-4">{t('alreadyMember')}</h1>
          <p className="text-muted-foreground mb-6">
            {t('loading')}...
          </p>
        </div>
      </div>
    );
  }

  if (error) {
    const isExpired = error.toLowerCase().includes('expired');
    const isAlreadyMember = error.toLowerCase().includes('already a member');
    const isAccepted = error.toLowerCase().includes('already been accepted');
    const isRevoked = error.toLowerCase().includes('revoked');
    const isWrongEmail = error.toLowerCase().includes('different email');

    return (
      <div className="min-h-screen flex items-center justify-center bg-background gradient-mesh px-4">
        <div className="text-center max-w-md p-8 card-modern rounded-3xl shadow-modern-lg animate-fade-in-up">
          {isExpired && <Clock className="w-16 h-16 text-yellow-500 mx-auto mb-4" />}
          {isRevoked && <XCircle className="w-16 h-16 text-destructive mx-auto mb-4" />}
          {(isAlreadyMember || isAccepted) && <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />}
          {isWrongEmail && <AlertCircle className="w-16 h-16 text-yellow-500 mx-auto mb-4" />}
          {!isExpired && !isRevoked && !isAlreadyMember && !isAccepted && !isWrongEmail && (
            <XCircle className="w-16 h-16 text-destructive mx-auto mb-4" />
          )}
          
          <h1 className="text-2xl font-bold mb-4">
            {isExpired && t('invitationExpired')}
            {isRevoked && t('invitationRevoked')}
            {isAlreadyMember && t('alreadyMember')}
            {isAccepted && t('invitationAlreadyUsed')}
            {isWrongEmail && t('emailMismatch')}
            {!isExpired && !isRevoked && !isAlreadyMember && !isAccepted && !isWrongEmail && t('invitationError')}
          </h1>
          
          <p className="text-muted-foreground mb-6">{error}</p>
          
          <div className="space-y-3">
            {(isAlreadyMember || isAccepted) && (
              <Button
                onClick={() => router.push('/dashboard')}
                className="w-full btn-modern-primary"
              >
                {t('dashboard')}
              </Button>
            )}
            {(isExpired || isRevoked || isWrongEmail) && (
              <p className="text-sm text-muted-foreground">
                {t('loading')}
              </p>
            )}
            <Button
              onClick={() => router.push('/')}
              variant="outline"
              className="w-full btn-modern-outline"
            >
              {t('kateb')}
            </Button>
          </div>
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background gradient-mesh px-4">
        <div className="text-center max-w-md p-8 card-modern rounded-3xl shadow-modern-lg animate-fade-in-up">
          <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
            <Mail className="w-8 h-8 text-primary" />
          </div>
          <h1 className="text-3xl font-bold mb-4 gradient-text">{t('kateb')}</h1>
          <p className="text-muted-foreground mb-6">
            {t('loading')}
          </p>
          <div className="space-y-3">
            <Button
              onClick={() => router.push(`/login?redirect=/invite?token=${token}`)}
              className="w-full btn-modern-primary"
            >
              {t('signIn')}
            </Button>
            <Button
              onClick={() => router.push(`/register?redirect=/invite?token=${token}`)}
              variant="outline"
              className="w-full btn-modern-outline"
            >
              {t('getStarted')}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground mt-6">
            {t('expires')}
          </p>
        </div>
      </div>
    );
  }

  return null;
}

export default function InvitePage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen flex items-center justify-center bg-background gradient-mesh">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    }>
      <InviteContent />
    </Suspense>
  );
}
