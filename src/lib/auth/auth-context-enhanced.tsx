'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import type { User as FirebaseUser } from 'firebase/auth';
import { useFirebaseAuth } from '@/lib/firebase/hooks/useFirebaseAuth';
import { SecureAuthService, type AuthUser } from './secure-auth';
import { SessionManager } from './session-manager';

interface EnhancedAuthContextType {
  firebaseUser: FirebaseUser | null;
  authUser: AuthUser | null;
  loading: boolean;
  error: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signOut: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateProfile: (updates: { name?: string; avatar_url?: string; phone?: string }) => Promise<void>;
  isAuthenticated: boolean;
  isSuspended: boolean;
  isEmailVerified: boolean;
}

const EnhancedAuthContext = createContext<EnhancedAuthContextType | undefined>(undefined);

export function useEnhancedAuth() {
  const context = useContext(EnhancedAuthContext);
  if (!context) {
    throw new Error('useEnhancedAuth must be used within EnhancedAuthProvider');
  }
  return context;
}

export function EnhancedAuthProvider({ children }: { children: React.ReactNode }) {
  const firebaseAuth = useFirebaseAuth();
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Fetch auth user profile when Firebase user changes
  useEffect(() => {
    const fetchAuthUser = async () => {
      if (firebaseAuth.user) {
        const result = await SecureAuthService.getUserProfile(firebaseAuth.user.uid);
        if (result.success && result.user) {
          setAuthUser(result.user);
          setError(null);
        } else {
          setError(result.error || 'Failed to load user profile');
        }
      } else {
        setAuthUser(null);
      }
      setLoading(false);
    };

    fetchAuthUser();
  }, [firebaseAuth.user]);

  // Cleanup expired sessions periodically
  useEffect(() => {
    const interval = setInterval(() => {
      SessionManager.cleanupExpiredSessions();
    }, 60 * 60 * 1000); // Every hour

    return () => clearInterval(interval);
  }, []);

  const handleSignIn = async (email: string, password: string) => {
    try {
      setError(null);
      await firebaseAuth.signIn(email, password);
    } catch (err: any) {
      setError(err.message || 'Sign in failed');
      throw err;
    }
  };

  const handleSignUp = async (email: string, password: string, name: string) => {
    try {
      setError(null);
      await firebaseAuth.signUp(email, password, name);
    } catch (err: any) {
      setError(err.message || 'Sign up failed');
      throw err;
    }
  };

  const handleSignOut = async () => {
    try {
      setError(null);
      if (firebaseAuth.user) {
        await SessionManager.invalidateAllSessions(firebaseAuth.user.uid);
      }
      await firebaseAuth.signOut();
      setAuthUser(null);
    } catch (err: any) {
      setError(err.message || 'Sign out failed');
      throw err;
    }
  };

  const handleUpdateProfile = async (updates: {
    name?: string;
    avatar_url?: string;
    phone?: string;
  }) => {
    try {
      setError(null);
      if (!firebaseAuth.user) {
        throw new Error('Not authenticated');
      }

      const result = await SecureAuthService.updateProfile(firebaseAuth.user.uid, updates);
      if (result.success && result.user) {
        setAuthUser(result.user);
      } else {
        throw new Error(result.error || 'Failed to update profile');
      }
    } catch (err: any) {
      setError(err.message || 'Update failed');
      throw err;
    }
  };

  const value: EnhancedAuthContextType = {
    firebaseUser: firebaseAuth.user,
    authUser,
    loading: firebaseAuth.loading || loading,
    error: error || firebaseAuth.error,
    signIn: handleSignIn,
    signUp: handleSignUp,
    signOut: handleSignOut,
    signInWithGoogle: firebaseAuth.signInWithGoogle,
    resetPassword: firebaseAuth.resetPassword,
    updateProfile: handleUpdateProfile,
    isAuthenticated: !!firebaseAuth.user && !!authUser,
    isSuspended: authUser?.status === 'suspended',
    isEmailVerified: authUser?.emailVerified || false,
  };

  return (
    <EnhancedAuthContext.Provider value={value}>{children}</EnhancedAuthContext.Provider>
  );
}
