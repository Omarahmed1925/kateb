'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useEnhancedAuth } from '@/lib/auth/auth-context-enhanced';
import { useTranslation } from '@/hooks/useTranslation';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme-toggle';
import { LocaleToggle } from '@/components/locale-toggle';

interface UserProfile {
  id: string;
  email: string;
  name: string | null;
  email_verified: string | null;
  status: string;
  created_at: string;
}

export default function ProfilePage() {
  const { firebaseUser, signOut } = useEnhancedAuth();
  const { t } = useTranslation();
  const router = useRouter();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!firebaseUser) {
      router.push('/login');
      return;
    }
    fetchProfile();
  }, [firebaseUser, router]);

  async function fetchProfile() {
    try {
      const token = await firebaseUser?.getIdToken();
      const response = await fetch('/api/user/profile', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      if (response.ok) {
        const data = await response.json();
        setProfile(data);
        setName(data.name || '');
      }
    } catch (error) {
      console.error('Failed to fetch profile:', error);
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    setSaving(true);
    try {
      const token = await firebaseUser?.getIdToken();
      const response = await fetch('/api/user/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ name }),
      });

      if (response.ok) {
        const data = await response.json();
        setProfile(data);
        setEditing(false);
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to update profile');
      }
    } catch (error) {
      console.error('Failed to update profile:', error);
      alert('Failed to update profile');
    } finally {
      setSaving(false);
    }
  }

  async function handleLogout() {
    try {
      await signOut();
      router.push('/login');
    } catch (error) {
      console.error('Logout failed:', error);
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
          <h1 className="text-4xl font-black tracking-tight">{t('profile')}</h1>
        </div>

        {!profile ? (
          <div className="card-modern rounded-2xl p-12 text-center">
            <p className="text-muted-foreground">{t('failedToLoadProfile')}</p>
          </div>
        ) : (
          <div className="card-modern rounded-2xl p-8 space-y-6">
            {/* Profile Picture */}
            <div className="flex items-center gap-4">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-white text-2xl font-bold">
                {(profile.name || profile.email).charAt(0).toUpperCase()}
              </div>
              <div>
                <h3 className="text-lg font-semibold">{profile.name || t('notSet')}</h3>
                <p className="text-sm text-muted-foreground">{profile.email}</p>
              </div>
            </div>

            {/* Name Field */}
            <div>
              <label className="block text-sm font-medium mb-2">
                {t('displayName')}
              </label>
              {editing ? (
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="flex-1 px-3 py-2 border border-border rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-primary"
                    placeholder={t('enterYourName')}
                  />
                  <Button onClick={handleSave} disabled={saving}>
                    {saving ? t('saving') : t('save')}
                  </Button>
                  <Button
                    onClick={() => {
                      setEditing(false);
                      setName(profile.name || '');
                    }}
                    variant="outline"
                    disabled={saving}
                  >
                    {t('cancel')}
                  </Button>
                </div>
              ) : (
                <div className="flex items-center justify-between">
                  <p>{profile.name || t('notSet')}</p>
                  <Button onClick={() => setEditing(true)} variant="outline" size="sm">
                    {t('edit')}
                  </Button>
                </div>
              )}
            </div>

            {/* Email Field */}
            <div>
              <label className="block text-sm font-medium mb-2">
                {t('emailAddress')}
              </label>
              <div className="flex items-center justify-between">
                <p>{profile.email}</p>
                {profile.email_verified ? (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200">
                    {t('verified')}
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200">
                    {t('notVerified')}
                  </span>
                )}
              </div>
            </div>

            {/* Account Status */}
            <div>
              <label className="block text-sm font-medium mb-2">
                {t('accountStatus')}
              </label>
              <p className="capitalize">{profile.status}</p>
            </div>

            {/* Member Since */}
            <div>
              <label className="block text-sm font-medium mb-2">
                {t('memberSince')}
              </label>
              <p>
                {new Date(profile.created_at).toLocaleDateString('en-US', {
                  year: 'numeric',
                  month: 'long',
                  day: 'numeric',
                })}
              </p>
            </div>

            {/* Logout Button */}
            <div className="pt-4 border-t border-border">
              <Button
                onClick={handleLogout}
                variant="outline"
                className="w-full border-red-300 text-red-600 hover:bg-red-50 dark:border-red-800 dark:text-red-400 dark:hover:bg-red-950"
              >
                {t('logout')}
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
