/**
 * Workspace Invitation Email Service
 * Uses Resend for production-ready email delivery
 */

import { sendEmail, isValidEmail } from './resend';
import {
  generateInviteEmailHTML,
  generateInviteEmailText,
  generateWelcomeEmailHTML,
  generateWelcomeEmailText,
} from './templates/invite';

export interface InvitationEmailData {
  recipientEmail: string;
  workspaceName: string;
  invitedByName: string;
  invitationToken: string;
  expiresAt: Date;
}

/**
 * Send workspace invitation email
 * @param data Invitation data
 * @returns Promise<boolean> - true if sent successfully, false otherwise
 */
export async function sendInvitationEmail(data: InvitationEmailData): Promise<boolean> {
  // Validate email
  if (!isValidEmail(data.recipientEmail)) {
    console.error('❌ Invalid email address:', data.recipientEmail);
    return false;
  }

  // Generate invitation link
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const invitationLink = `${baseUrl}/invite?token=${data.invitationToken}`;
  
  // Format expiration date
  const expiresDate = data.expiresAt.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  // Generate email content
  const html = generateInviteEmailHTML({
    workspaceName: data.workspaceName,
    invitedByName: data.invitedByName,
    invitationLink,
    expiresDate,
  });

  const text = generateInviteEmailText({
    workspaceName: data.workspaceName,
    invitedByName: data.invitedByName,
    invitationLink,
    expiresDate,
  });

  // Send email
  try {
    const emailId = await sendEmail({
      to: data.recipientEmail,
      subject: `You're invited to join ${data.workspaceName} on Kateb`,
      html,
      text,
    });

    if (emailId) {
      console.log(`✅ Invitation email sent to ${data.recipientEmail} (ID: ${emailId})`);
      return true;
    } else {
      console.error(`❌ Failed to send invitation email to ${data.recipientEmail}`);
      return false;
    }
  } catch (error: any) {
    console.error('❌ Error sending invitation email:', error.message || error);
    return false;
  }
}

/**
 * Send welcome email to new workspace member
 * @param email Recipient email
 * @param workspaceName Workspace name
 * @returns Promise<boolean> - true if sent successfully, false otherwise
 */
export async function sendWelcomeEmail(email: string, workspaceName: string): Promise<boolean> {
  // Validate email
  if (!isValidEmail(email)) {
    console.error('❌ Invalid email address:', email);
    return false;
  }

  // Generate dashboard link
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const dashboardLink = `${baseUrl}/dashboard`;

  // Generate email content
  const html = generateWelcomeEmailHTML({
    workspaceName,
    dashboardLink,
  });

  const text = generateWelcomeEmailText({
    workspaceName,
    dashboardLink,
  });

  // Send email
  try {
    const emailId = await sendEmail({
      to: email,
      subject: `Welcome to ${workspaceName} on Kateb!`,
      html,
      text,
    });

    if (emailId) {
      console.log(`✅ Welcome email sent to ${email} (ID: ${emailId})`);
      return true;
    } else {
      console.error(`❌ Failed to send welcome email to ${email}`);
      return false;
    }
  } catch (error: any) {
    console.error('❌ Error sending welcome email:', error.message || error);
    return false;
  }
}
