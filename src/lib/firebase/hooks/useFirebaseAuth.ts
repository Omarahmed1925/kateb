import { useState, useEffect, useRef } from 'react';
import {
  User,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut as firebaseSignOut,
  sendPasswordResetEmail,
  GoogleAuthProvider,
  signInWithPopup,
  updateProfile,
} from 'firebase/auth';
import { auth } from '../client';
import { SecureAuthService, SecurityValidator } from '@/lib/auth/secure-auth';

interface UseFirebaseAuthReturn {
  user: User | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string, name: string) => Promise<void>;
  signOut: () => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  error: string | null;
}

export function useFirebaseAuth(): UseFirebaseAuthReturn {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isHandlingAuth = useRef(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      // Prevent concurrent execution
      if (isHandlingAuth.current) {
        console.log('Auth handler already running, skipping...');
        return;
      }

      if (firebaseUser) {
        isHandlingAuth.current = true;
        try {
          // Handle login - ensure user exists in DB
          const result = await SecureAuthService.handleLogin(firebaseUser);
          if (!result.success) {
            setError(result.error || 'Login failed');
            await firebaseSignOut(auth);
            setUser(null);
          } else {
            setUser(firebaseUser);
            setError(null);
          }
        } finally {
          isHandlingAuth.current = false;
          setLoading(false);
        }
      } else {
        setUser(null);
        setLoading(false);
      }
    });

    return unsubscribe;
  }, []);

  const signIn = async (email: string, password: string) => {
    setError(null);
    try {
      // Validate email
      if (!SecurityValidator.validateEmail(email)) {
        throw new Error('Invalid email address');
      }

      // Just authenticate - onAuthStateChanged will handle the rest
      await signInWithEmailAndPassword(auth, email, password);
      // DO NOT call handleLogin here - it will be called by onAuthStateChanged
    } catch (err: any) {
      const errorMessage = err.message || 'Sign in failed';
      setError(errorMessage);
      throw err;
    }
  };

  const signUp = async (email: string, password: string, name: string) => {
    setError(null);
    let firebaseUserCreated = false;
    let userCredential: any = null;

    try {
      // Validate email
      if (!SecurityValidator.validateEmail(email)) {
        throw new Error('Invalid email address');
      }

      // Validate password
      const passwordValidation = SecurityValidator.validatePassword(password);
      if (!passwordValidation.valid) {
        throw new Error(passwordValidation.errors.join(', '));
      }

      // Create Firebase user
      userCredential = await createUserWithEmailAndPassword(auth, email, password);
      firebaseUserCreated = true;

      if (userCredential.user) {
        await updateProfile(userCredential.user, { displayName: name });
      }

      // Create user record in Supabase
      const result = await SecureAuthService.createUser(userCredential.user, name);

      // If user creation failed (not just "already exists"), rollback Firebase user
      if (!result.success && result.code !== 'USER_EXISTS' && result.code !== 'EMAIL_EXISTS') {
        // Delete the Firebase user we just created
        if (firebaseUserCreated && userCredential?.user) {
          try {
            await userCredential.user.delete();
          } catch (deleteError) {
            console.error('Failed to rollback Firebase user:', deleteError);
          }
        }
        throw new Error(result.error || 'Failed to create user');
      }

      // Success - user created or already exists
      console.log('Signup successful:', result.code);
    } catch (err: any) {
      // If Firebase creation failed with "email already in use", provide helpful message
      if (err.code === 'auth/email-already-in-use') {
        throw new Error('An account with this email already exists. Please sign in instead.');
      }
      
      const errorMessage = err.message || 'Sign up failed';
      setError(errorMessage);
      throw err;
    }
  };

  const signOut = async () => {
    setError(null);
    try {
      await firebaseSignOut(auth);
      setUser(null);
    } catch (err: any) {
      const errorMessage = err.message || 'Sign out failed';
      setError(errorMessage);
      throw err;
    }
  };

  const signInWithGoogle = async () => {
    setError(null);
    try {
      const provider = new GoogleAuthProvider();
      const result = await signInWithPopup(auth, provider);

      const authResult = await SecureAuthService.createUser(
        result.user,
        result.user.displayName || ''
      );

      if (!authResult.success && authResult.code !== 'USER_EXISTS') {
        throw new Error(authResult.error || 'Google sign in failed');
      }

      // If user exists, just handle login
      if (authResult.code === 'USER_EXISTS') {
        await SecureAuthService.handleLogin(result.user);
      }
    } catch (err: any) {
      const errorMessage = err.message || 'Google sign in failed';
      setError(errorMessage);
      throw err;
    }
  };

  const resetPassword = async (email: string) => {
    setError(null);
    try {
      if (!SecurityValidator.validateEmail(email)) {
        throw new Error('Invalid email address');
      }

      await sendPasswordResetEmail(auth, email);
    } catch (err: any) {
      const errorMessage = err.message || 'Password reset failed';
      setError(errorMessage);
      throw err;
    }
  };

  return {
    user,
    loading,
    signIn,
    signUp,
    signOut,
    signInWithGoogle,
    resetPassword,
    error,
  };
}
