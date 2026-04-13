/**
 * Audit Logging
 * Tracks security-critical actions for compliance and forensics
 */

import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export type AuditAction =
  | 'user.login'
  | 'user.logout'
  | 'user.register'
  | 'user.delete'
  | 'user.profile.view'
  | 'user.profile.update'
  | 'workspace.create'
  | 'workspace.delete'
  | 'workspace.update'
  | 'workspace.list'
  | 'invitation.create'
  | 'invitation.accept'
  | 'invitation.revoke'
  | 'invitation.resend'
  | 'invitation.list'
  | 'member.add'
  | 'member.remove'
  | 'member.update'
  | 'member.list'
  | 'member.role_change'
  | 'credits.deduct'
  | 'security.rate_limit'
  | 'security.invalid_token'
  | 'security.unauthorized_access'
  | 'security.suspicious_activity';

export interface AuditLogEntry {
  action: AuditAction;
  userId?: string;
  workspaceId?: string;
  resourceId?: string;
  resourceType?: string;
  details?: Record<string, any>;
  ipAddress?: string;
  userAgent?: string;
  success: boolean;
  errorMessage?: string;
}

/**
 * Log an audit event
 */
export async function logAuditEvent(entry: AuditLogEntry): Promise<void> {
  try {
    const { error } = await supabase.from('audit_logs').insert({
      action: entry.action,
      user_id: entry.userId || null,
      workspace_id: entry.workspaceId || null,
      resource_id: entry.resourceId || null,
      resource_type: entry.resourceType || null,
      details: entry.details || {},
      ip_address: entry.ipAddress || null,
      user_agent: entry.userAgent || null,
      success: entry.success,
      error_message: entry.errorMessage || null,
      created_at: new Date().toISOString(),
    });

    if (error) {
      console.error('Failed to log audit event:', error);
    }
  } catch (error) {
    console.error('Audit logging error:', error);
    // Don't throw - audit logging should never break the application
  }
}

/**
 * Log successful action
 */
export async function logSuccess(
  action: AuditAction,
  data: Omit<AuditLogEntry, 'action' | 'success'>
): Promise<void> {
  await logAuditEvent({
    action,
    ...data,
    success: true,
  });
}

/**
 * Log failed action
 */
export async function logFailure(
  action: AuditAction,
  error: Error,
  data: Omit<AuditLogEntry, 'action' | 'success' | 'errorMessage'>
): Promise<void> {
  await logAuditEvent({
    action,
    ...data,
    success: false,
    errorMessage: error.message,
  });
}

/**
 * Log security event
 */
export async function logSecurityEvent(
  action: AuditAction,
  data: {
    userId?: string;
    ipAddress?: string;
    userAgent?: string;
    details?: Record<string, any>;
    errorMessage?: string;
  }
): Promise<void> {
  await logAuditEvent({
    action,
    ...data,
    success: false,
  });
}

/**
 * Get audit logs for a user
 */
export async function getUserAuditLogs(
  userId: string,
  limit: number = 50
): Promise<any[]> {
  const { data, error } = await supabase
    .from('audit_logs')
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Failed to fetch audit logs:', error);
    return [];
  }

  return data || [];
}

/**
 * Get audit logs for a workspace
 */
export async function getWorkspaceAuditLogs(
  workspaceId: string,
  limit: number = 50
): Promise<any[]> {
  const { data, error } = await supabase
    .from('audit_logs')
    .select('*')
    .eq('workspace_id', workspaceId)
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Failed to fetch audit logs:', error);
    return [];
  }

  return data || [];
}

/**
 * Get security events (failed attempts, suspicious activity)
 */
export async function getSecurityEvents(limit: number = 100): Promise<any[]> {
  const { data, error } = await supabase
    .from('audit_logs')
    .select('*')
    .eq('success', false)
    .like('action', 'security.%')
    .order('created_at', { ascending: false })
    .limit(limit);

  if (error) {
    console.error('Failed to fetch security events:', error);
    return [];
  }

  return data || [];
}
