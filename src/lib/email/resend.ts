/**
 * Resend Email Service
 * Production-ready email sending using Resend API
 */

import { Resend } from 'resend';

// Initialize Resend client
const resend = new Resend(process.env.RESEND_API_KEY);

// Check if Resend is configured
const isResendConfigured = !!process.env.RESEND_API_KEY;

// Default sender email (must be verified in Resend)
const DEFAULT_FROM = process.env.RESEND_FROM_EMAIL || 'Kateb <onboarding@resend.dev>';

export interface SendEmailOptions {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  from?: string;
  replyTo?: string;
}

/**
 * Send email using Resend
 * @param options Email options
 * @returns Promise with email ID or null if failed
 */
export async function sendEmail(options: SendEmailOptions): Promise<string | null> {
  if (!isResendConfigured) {
    console.warn('⚠️  Resend not configured. Set RESEND_API_KEY environment variable.');
    console.log('📧 Email would be sent to:', options.to);
    console.log('📧 Subject:', options.subject);
    return null;
  }

  try {
    const { data, error } = await resend.emails.send({
      from: options.from || DEFAULT_FROM,
      to: options.to,
      subject: options.subject,
      html: options.html,
      text: options.text,
      replyTo: options.replyTo,
    });

    if (error) {
      console.error('❌ Resend API error:', error);
      return null;
    }

    console.log(`✅ Email sent successfully. ID: ${data?.id}`);
    return data?.id || null;
  } catch (error: any) {
    console.error('❌ Failed to send email via Resend:', error.message || error);
    return null;
  }
}

/**
 * Validate email address format
 */
export function isValidEmail(email: string): boolean {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
}

/**
 * Check if Resend is properly configured
 */
export function isEmailServiceConfigured(): boolean {
  return isResendConfigured;
}
