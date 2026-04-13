/**
 * Secure Authentication Flow
 * Links Firebase Auth with Supabase Database
 * Includes comprehensive security checks
 */

import { supabase } from '@/lib/db/client';
import type { User as FirebaseUser } from 'firebase/auth';

export interface AuthUser {
  id: string;
  email: string;
  name: string | null;
  status: 'active' | 'inactive' | 'suspended';
  emailVerified: boolean;
  twoFactorEnabled: boolean;
  lastLogin: Date | null;
  loginCount: number;
  createdAt: Date;
}

export interface AuthResult {
  success: boolean;
  user?: AuthUser;
  error?: string;
  code?: string;
}

/**
 * Security checks before user operations
 */
class SecurityValidator {
  /**
   * Check if email is valid and not suspicious
   */
  static validateEmail(email: string): boolean {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) return false;

    // Block disposable emails
    const disposableDomains = [
      'tempmail.com',
      'guerrillamail.com',
      '10minutemail.com',
      'mailinator.com',
    ];
    const domain = email.split('@')[1].toLowerCase();
    return !disposableDomains.includes(domain);
  }

  /**
   * Check if password meets security requirements
   */
  static validatePassword(password: string): {
    valid: boolean;
    errors: string[];
  } {
    const errors: string[] = [];

    if (password.length < 8) errors.push('Password must be at least 8 characters');
    if (!/[A-Z]/.test(password)) errors.push('Password must contain uppercase letter');
    if (!/[a-z]/.test(password)) errors.push('Password must contain lowercase letter');
    if (!/[0-9]/.test(password)) errors.push('Password must contain number');
    if (!/[!@#$%^&*]/.test(password)) errors.push('Password must contain special character');

    return {
      valid: errors.length === 0,
      errors,
    };
  }

  /**
   * Check if user account is locked due to failed attempts
   */
  static async isAccountLocked(userId: string): Promise<boolean> {
    const { data: user, error } = await supabase
      .from('users')
      .select('locked_until, failed_login_attempts')
      .eq('id', userId)
      .single();

    if (error) return false;

    if (user.locked_until) {
      const lockTime = new Date(user.locked_until);
      if (lockTime > new Date()) {
        return true;
      }
      // Unlock if time has passed
      await supabase
        .from('users')
        .update({ locked_until: null, failed_login_attempts: 0 })
        .eq('id', userId);
    }

    return false;
  }

  /**
   * Check if user is suspended
   */
  static async isUserSuspended(userId: string): Promise<boolean> {
    const { data: user, error } = await supabase
      .from('users')
      .select('status')
      .eq('id', userId)
      .single();

    if (error) return false;
    return user.status === 'suspended';
  }

  /**
   * Log security event
   */
  static async logSecurityEvent(
    userId: string | null,
    eventType: string,
    severity: 'info' | 'warning' | 'critical',
    ipAddress: string,
    userAgent: string,
    description: string
  ): Promise<void> {
    try {
      await supabase.from('security_events').insert({
        user_id: userId,
        event_type: eventType,
        severity,
        ip_address: ipAddress,
        user_agent: userAgent,
        description,
      });
    } catch (error) {
      console.error('Failed to log security event:', error);
    }
  }

  /**
   * Record failed login attempt
   */
  static async recordFailedLogin(userId: string): Promise<void> {
    const { data: user } = await supabase
      .from('users')
      .select('failed_login_attempts')
      .eq('id', userId)
      .single();

    const attempts = (user?.failed_login_attempts || 0) + 1;
    const lockUntil = attempts >= 5 ? new Date(Date.now() + 30 * 60 * 1000) : null;

    await supabase
      .from('users')
      .update({
        failed_login_attempts: attempts,
        locked_until: lockUntil,
      })
      .eq('id', userId);
  }

  /**
   * Reset failed login attempts
   */
  static async resetFailedLogins(userId: string): Promise<void> {
    await supabase
      .from('users')
      .update({
        failed_login_attempts: 0,
        locked_until: null,
      })
      .eq('id', userId);
  }
}

/**
 * Main Authentication Service
 */
export class SecureAuthService {
  private static pendingUserCreations = new Map<string, Promise<AuthResult>>();

  /**
   * Create user in database after Firebase signup
   */
  static async createUser(firebaseUser: FirebaseUser, name: string): Promise<AuthResult> {
    // Delegate to ensureUserExists for idempotent user creation
    return this.ensureUserExists(firebaseUser, name);
  }

  /**
   * Handle user login - update last login and check security
   */
  static async handleLogin(firebaseUser: FirebaseUser): Promise<AuthResult> {
    console.log(`[handleLogin] Called for user: ${firebaseUser.email} (${firebaseUser.uid})`);
    
    try {
      // Check if user exists in database - use maybeSingle() to avoid error on no rows
      const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', firebaseUser.uid)
        .maybeSingle();

      // Check for actual database errors (not "no rows")
      if (error) {
        console.error('[handleLogin] Database error checking user:', error);
        return {
          success: false,
          error: 'Database error during login',
          code: 'DB_ERROR',
        };
      }

      // If user doesn't exist, create them (first-time login or missing sync)
      if (!user) {
        console.log('[handleLogin] User not found in database, creating new user:', {
          uid: firebaseUser.uid,
          email: firebaseUser.email,
        });
        return this.ensureUserExists(firebaseUser, firebaseUser.displayName || '');
      }

      console.log(`[handleLogin] User exists in database, updating last_login`);
      
      // Check if account is locked
      if (await SecurityValidator.isAccountLocked(firebaseUser.uid)) {
        await SecurityValidator.logSecurityEvent(
          firebaseUser.uid,
          'LOGIN_ATTEMPT_LOCKED_ACCOUNT',
          'warning',
          'unknown',
          'unknown',
          'Login attempt on locked account'
        );
        return {
          success: false,
          error: 'Account is locked. Try again later.',
          code: 'ACCOUNT_LOCKED',
        };
      }

      // Check if user is suspended
      if (await SecurityValidator.isUserSuspended(firebaseUser.uid)) {
        await SecurityValidator.logSecurityEvent(
          firebaseUser.uid,
          'LOGIN_ATTEMPT_SUSPENDED',
          'warning',
          'unknown',
          'unknown',
          'Login attempt on suspended account'
        );
        return {
          success: false,
          error: 'Account is suspended',
          code: 'ACCOUNT_SUSPENDED',
        };
      }

      // Update last login and reset failed attempts
      const { error: updateError } = await supabase
        .from('users')
        .update({
          last_login: new Date().toISOString(),
          login_count: user.login_count + 1,
          failed_login_attempts: 0,
          locked_until: null,
        })
        .eq('id', firebaseUser.uid);

      if (updateError) {
        console.error('[handleLogin] Failed to update login info:', updateError);
      }

      // Log successful login
      await SecurityValidator.logSecurityEvent(
        firebaseUser.uid,
        'USER_LOGIN',
        'info',
        'unknown',
        'unknown',
        `User logged in: ${firebaseUser.email}`
      );

      console.log(`[handleLogin] Login successful for ${firebaseUser.email}`);
      
      return {
        success: true,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          status: user.status,
          emailVerified: user.email_verified,
          twoFactorEnabled: user.two_factor_enabled,
          lastLogin: user.last_login ? new Date(user.last_login) : null,
          loginCount: user.login_count + 1,
          createdAt: new Date(user.created_at),
        },
      };
    } catch (error: any) {
      console.error('[handleLogin] Error handling login:', error);
      return {
        success: false,
        error: error.message || 'Login failed',
        code: 'LOGIN_ERROR',
      };
    }
  }

  /**
   * Ensure user exists in database (idempotent)
   * Creates user if missing, returns existing user if present
   * Prevents concurrent calls for the same user
   */
  static async ensureUserExists(firebaseUser: FirebaseUser, name: string): Promise<AuthResult> {
    const uid = firebaseUser.uid;
    const email = firebaseUser.email;
    
    console.log(`[ensureUserExists] Called for user: ${email} (${uid})`);
    console.log(`[ensureUserExists] Stack trace:`, new Error().stack);
    
    // Check if there's already a pending creation for this user
    if (this.pendingUserCreations.has(uid)) {
      console.log(`[ensureUserExists] User creation already in progress, waiting... ${uid}`);
      return this.pendingUserCreations.get(uid)!;
    }

    console.log(`[ensureUserExists] Starting new user creation process for ${uid}`);
    // Create the promise and store it
    const creationPromise = this._ensureUserExistsInternal(firebaseUser, name);
    this.pendingUserCreations.set(uid, creationPromise);

    try {
      const result = await creationPromise;
      console.log(`[ensureUserExists] Completed for ${uid}, result:`, result.code);
      return result;
    } finally {
      // Clean up after completion
      this.pendingUserCreations.delete(uid);
      console.log(`[ensureUserExists] Cleaned up pending creation for ${uid}`);
    }
  }

  /**
   * Internal implementation of ensureUserExists
   */
  private static async _ensureUserExistsInternal(firebaseUser: FirebaseUser, name: string): Promise<AuthResult> {
    try {
      // Normalize email
      const email = firebaseUser.email!.trim().toLowerCase();
      
      // Check if user already exists by ID
      const { data: existingUser } = await supabase
        .from('users')
        .select('*')
        .eq('id', firebaseUser.uid)
        .maybeSingle();

      if (existingUser) {
        console.log('User already exists in database:', firebaseUser.uid);
        return {
          success: true,
          user: {
            id: existingUser.id,
            email: existingUser.email,
            name: existingUser.name,
            status: existingUser.status,
            emailVerified: existingUser.email_verified !== null,
            twoFactorEnabled: existingUser.two_factor_enabled,
            lastLogin: existingUser.last_login ? new Date(existingUser.last_login) : null,
            loginCount: existingUser.login_count,
            createdAt: new Date(existingUser.created_at),
          },
          code: 'USER_EXISTS',
        };
      }

      // Call server-side API to create user and workspace
      console.log('Calling /api/auth/create-user for:', email);
      
      let response;
      try {
        response = await fetch('/api/auth/create-user', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            uid: firebaseUser.uid,
            email: email,
            name: name,
            emailVerified: firebaseUser.emailVerified,
          }),
        });
      } catch (fetchError: any) {
        console.error('Fetch failed:', fetchError.message);
        return {
          success: false,
          error: 'Network error: Could not reach server',
          code: 'NETWORK_ERROR',
        };
      }

      const result = await response.json();
      console.log('API response:', result);

      if (!response.ok) {
        console.error('User creation API error:', result);
        
        // If user already exists (race condition), treat as success
        if (result.code === 'USER_EXISTS') {
          return { 
            success: true, 
            user: result.user,
            code: 'USER_EXISTS' 
          };
        }
        
        return {
          success: false,
          error: result.error || 'Failed to create user',
          code: result.code || 'CREATION_FAILED',
        };
      }

      // Check if response indicates user already exists (even with 200 status)
      if (result.code === 'USER_EXISTS') {
        return { 
          success: true, 
          user: result.user,
          code: 'USER_EXISTS' 
        };
      }

      // Log successful signup
      await SecurityValidator.logSecurityEvent(
        firebaseUser.uid,
        'USER_SIGNUP',
        'info',
        'unknown',
        'unknown',
        `User signed up: ${email}`
      );

      return {
        success: true,
        user: {
          id: result.user.id,
          email: result.user.email,
          name: result.user.name,
          status: result.user.status,
          emailVerified: firebaseUser.emailVerified,
          twoFactorEnabled: false,
          lastLogin: null,
          loginCount: 0,
          createdAt: new Date(),
        },
      };
    } catch (error: any) {
      console.error('Error ensuring user exists:', error);
      return {
        success: false,
        error: error.message || 'Unknown error',
        code: 'UNKNOWN_ERROR',
      };
    }
  }

  /**
   * Get user profile with workspace info
   */
  static async getUserProfile(userId: string): Promise<AuthResult> {
    try {
      const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', userId)
        .single();

      if (error || !user) {
        return {
          success: false,
          error: 'User not found',
          code: 'USER_NOT_FOUND',
        };
      }

      return {
        success: true,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          status: user.status,
          emailVerified: user.email_verified,
          twoFactorEnabled: user.two_factor_enabled,
          lastLogin: user.last_login ? new Date(user.last_login) : null,
          loginCount: user.login_count,
          createdAt: new Date(user.created_at),
        },
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message || 'Failed to fetch profile',
        code: 'PROFILE_ERROR',
      };
    }
  }

  /**
   * Verify email address
   */
  static async verifyEmail(userId: string): Promise<AuthResult> {
    try {
      const { error } = await supabase
        .from('users')
        .update({ email_verified: true })
        .eq('id', userId);

      if (error) {
        return {
          success: false,
          error: 'Failed to verify email',
          code: 'VERIFICATION_FAILED',
        };
      }

      await SecurityValidator.logSecurityEvent(
        userId,
        'EMAIL_VERIFIED',
        'info',
        'unknown',
        'unknown',
        'Email verified'
      );

      return { success: true };
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
        code: 'VERIFICATION_ERROR',
      };
    }
  }

  /**
   * Update user profile
   */
  static async updateProfile(
    userId: string,
    updates: { name?: string; avatar_url?: string; phone?: string }
  ): Promise<AuthResult> {
    try {
      const { data: user, error } = await supabase
        .from('users')
        .update({
          ...updates,
          updated_at: new Date().toISOString(),
        })
        .eq('id', userId)
        .select()
        .single();

      if (error) {
        return {
          success: false,
          error: 'Failed to update profile',
          code: 'UPDATE_FAILED',
        };
      }

      await SecurityValidator.logSecurityEvent(
        userId,
        'PROFILE_UPDATED',
        'info',
        'unknown',
        'unknown',
        'User profile updated'
      );

      return {
        success: true,
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          status: user.status,
          emailVerified: user.email_verified,
          twoFactorEnabled: user.two_factor_enabled,
          lastLogin: user.last_login ? new Date(user.last_login) : null,
          loginCount: user.login_count,
          createdAt: new Date(user.created_at),
        },
      };
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
        code: 'UPDATE_ERROR',
      };
    }
  }

  /**
   * Suspend user account
   */
  static async suspendUser(userId: string, reason: string): Promise<AuthResult> {
    try {
      const { error } = await supabase
        .from('users')
        .update({ status: 'suspended' })
        .eq('id', userId);

      if (error) {
        return {
          success: false,
          error: 'Failed to suspend user',
          code: 'SUSPEND_FAILED',
        };
      }

      await SecurityValidator.logSecurityEvent(
        userId,
        'ACCOUNT_SUSPENDED',
        'critical',
        'unknown',
        'unknown',
        `Account suspended: ${reason}`
      );

      return { success: true };
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
        code: 'SUSPEND_ERROR',
      };
    }
  }

  /**
   * Delete user account (soft delete)
   */
  static async deleteAccount(userId: string): Promise<AuthResult> {
    try {
      const { error } = await supabase
        .from('users')
        .update({
          status: 'inactive',
          deleted_at: new Date().toISOString(),
        })
        .eq('id', userId);

      if (error) {
        return {
          success: false,
          error: 'Failed to delete account',
          code: 'DELETE_FAILED',
        };
      }

      await SecurityValidator.logSecurityEvent(
        userId,
        'ACCOUNT_DELETED',
        'info',
        'unknown',
        'unknown',
        'User account deleted'
      );

      return { success: true };
    } catch (error: any) {
      return {
        success: false,
        error: error.message,
        code: 'DELETE_ERROR',
      };
    }
  }
}

export { SecurityValidator };
