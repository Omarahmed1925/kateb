/**
 * Session Management Service
 * Handles secure session creation, validation, and cleanup
 */

import { supabase } from '@/lib/db/client';
import crypto from 'crypto';

export interface Session {
  id: string;
  userId: string;
  tokenHash: string;
  ipAddress: string;
  userAgent: string;
  deviceName: string;
  expiresAt: Date;
  lastActivity: Date;
  isActive: boolean;
}

export class SessionManager {
  /**
   * Create a new session
   */
  static async createSession(
    userId: string,
    ipAddress: string,
    userAgent: string,
    deviceName: string = 'Unknown'
  ): Promise<{ sessionId: string; token: string } | null> {
    try {
      // Generate secure token
      const token = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

      // Session expires in 30 days
      const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

      const { data: session, error } = await supabase
        .from('sessions')
        .insert({
          user_id: userId,
          token_hash: tokenHash,
          ip_address: ipAddress,
          user_agent: userAgent,
          device_name: deviceName,
          expires_at: expiresAt.toISOString(),
          is_active: true,
        })
        .select()
        .single();

      if (error) {
        console.error('Failed to create session:', error);
        return null;
      }

      return {
        sessionId: session.id,
        token,
      };
    } catch (error) {
      console.error('Error creating session:', error);
      return null;
    }
  }

  /**
   * Validate session token
   */
  static async validateSession(sessionId: string, token: string): Promise<boolean> {
    try {
      const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

      const { data: session, error } = await supabase
        .from('sessions')
        .select('*')
        .eq('id', sessionId)
        .eq('token_hash', tokenHash)
        .eq('is_active', true)
        .single();

      if (error || !session) {
        return false;
      }

      // Check if session has expired
      if (new Date(session.expires_at) < new Date()) {
        await this.invalidateSession(sessionId);
        return false;
      }

      // Update last activity
      await supabase
        .from('sessions')
        .update({ last_activity: new Date().toISOString() })
        .eq('id', sessionId);

      return true;
    } catch (error) {
      console.error('Error validating session:', error);
      return false;
    }
  }

  /**
   * Invalidate a session
   */
  static async invalidateSession(sessionId: string): Promise<void> {
    try {
      await supabase
        .from('sessions')
        .update({ is_active: false })
        .eq('id', sessionId);
    } catch (error) {
      console.error('Error invalidating session:', error);
    }
  }

  /**
   * Invalidate all sessions for a user
   */
  static async invalidateAllSessions(userId: string): Promise<void> {
    try {
      await supabase
        .from('sessions')
        .update({ is_active: false })
        .eq('user_id', userId);
    } catch (error) {
      console.error('Error invalidating all sessions:', error);
    }
  }

  /**
   * Get active sessions for a user
   */
  static async getActiveSessions(userId: string): Promise<Session[]> {
    try {
      const { data: sessions, error } = await supabase
        .from('sessions')
        .select('*')
        .eq('user_id', userId)
        .eq('is_active', true)
        .gt('expires_at', new Date().toISOString());

      if (error) {
        console.error('Failed to fetch sessions:', error);
        return [];
      }

      return sessions.map((s) => ({
        id: s.id,
        userId: s.user_id,
        tokenHash: s.token_hash,
        ipAddress: s.ip_address,
        userAgent: s.user_agent,
        deviceName: s.device_name,
        expiresAt: new Date(s.expires_at),
        lastActivity: new Date(s.last_activity),
        isActive: s.is_active,
      }));
    } catch (error) {
      console.error('Error fetching sessions:', error);
      return [];
    }
  }

  /**
   * Clean up expired sessions
   */
  static async cleanupExpiredSessions(): Promise<void> {
    try {
      await supabase
        .from('sessions')
        .update({ is_active: false })
        .lt('expires_at', new Date().toISOString());
    } catch (error) {
      console.error('Error cleaning up sessions:', error);
    }
  }

  /**
   * Detect suspicious activity
   */
  static async detectSuspiciousActivity(
    userId: string,
    _ipAddress: string,
    _userAgent: string
  ): Promise<boolean> {
    try {
      // Get recent sessions
      const { data: sessions } = await supabase
        .from('sessions')
        .select('*')
        .eq('user_id', userId)
        .eq('is_active', true)
        .gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString());

      if (!sessions || sessions.length === 0) {
        return false;
      }

      // Check for multiple IPs in short time
      const uniqueIps = new Set(sessions.map((s) => s.ip_address));
      if (uniqueIps.size > 5) {
        return true;
      }

      // Check for impossible travel (same user from different countries in short time)
      // This would require IP geolocation service
      // For now, just check for rapid location changes

      return false;
    } catch (error) {
      console.error('Error detecting suspicious activity:', error);
      return false;
    }
  }
}
