/**
 * Email Templates for Workspace Invitations
 * Clean, modern HTML email templates
 */

export interface InviteEmailData {
  workspaceName: string;
  invitedByName: string;
  invitationLink: string;
  expiresDate: string;
}

/**
 * Generate invitation email HTML
 */
export function generateInviteEmailHTML(data: InviteEmailData): string {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta http-equiv="X-UA-Compatible" content="IE=edge">
  <title>You're invited to ${data.workspaceName} on Kateb</title>
  <!--[if mso]>
  <style type="text/css">
    body, table, td {font-family: Arial, Helvetica, sans-serif !important;}
  </style>
  <![endif]-->
</head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif;background-color:#f5f5f5;-webkit-font-smoothing:antialiased;-moz-osx-font-smoothing:grayscale;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f5f5f5;">
    <tr>
      <td align="center" style="padding:40px 20px;">
        <!-- Main Container -->
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background-color:#ffffff;border-radius:12px;box-shadow:0 4px 6px rgba(0,0,0,0.1);">
          
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#0F172A 0%,#1e293b 50%,#D4AF37 100%);padding:40px 30px;border-radius:12px 12px 0 0;text-align:center;">
              <h1 style="margin:0;font-size:36px;font-weight:bold;color:#ffffff;letter-spacing:-0.5px;">كاتب</h1>
              <p style="margin:12px 0 0;font-size:18px;color:#F5E9DA;font-weight:500;">You're invited to join a workspace!</p>
            </td>
          </tr>
          
          <!-- Content -->
          <tr>
            <td style="padding:40px 30px;">
              <p style="margin:0 0 20px;font-size:16px;line-height:24px;color:#1f2937;">Hi there,</p>
              
              <p style="margin:0 0 20px;font-size:16px;line-height:24px;color:#1f2937;">
                <strong style="color:#0F172A;">${data.invitedByName}</strong> has invited you to join the 
                <strong style="color:#0F172A;">${data.workspaceName}</strong> workspace on Kateb.
              </p>
              
              <p style="margin:0 0 30px;font-size:16px;line-height:24px;color:#6b7280;">
                Kateb is an AI-powered platform for generating Arabic marketing content in multiple dialects.
              </p>
              
              <!-- CTA Button -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" style="padding:10px 0 30px;">
                    <a href="${data.invitationLink}" 
                       style="display:inline-block;background:linear-gradient(135deg,#0F172A 0%,#D4AF37 100%);color:#ffffff;padding:16px 40px;border-radius:8px;text-decoration:none;font-weight:600;font-size:16px;box-shadow:0 4px 6px rgba(15,23,42,0.2);">
                      Accept Invitation
                    </a>
                  </td>
                </tr>
              </table>
              
              <!-- Expiration Notice -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#fef3c7;border-left:4px solid:#f59e0b;border-radius:6px;margin:0 0 30px;">
                <tr>
                  <td style="padding:16px 20px;">
                    <p style="margin:0;font-size:14px;line-height:20px;color:#92400e;">
                      ⏰ This invitation expires on <strong>${data.expiresDate}</strong>.
                    </p>
                  </td>
                </tr>
              </table>
              
              <!-- Alternative Link -->
              <p style="margin:0 0 8px;font-size:13px;color:#6b7280;">
                Or copy and paste this link into your browser:
              </p>
              <p style="margin:0;padding:12px;background-color:#f9fafb;border:1px solid #e5e7eb;border-radius:6px;font-size:12px;color:#4b5563;word-break:break-all;font-family:monospace;">
                ${data.invitationLink}
              </p>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding:30px;background-color:#f9fafb;border-radius:0 0 12px 12px;text-align:center;border-top:1px solid #e5e7eb;">
              <p style="margin:0 0 8px;font-size:14px;color:#6b7280;">
                © ${new Date().getFullYear()} Kateb. All rights reserved.
              </p>
              <p style="margin:0;font-size:12px;color:#9ca3af;">
                If you didn't expect this invitation, you can safely ignore this email.
              </p>
            </td>
          </tr>
          
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

/**
 * Generate invitation email plain text version
 */
export function generateInviteEmailText(data: InviteEmailData): string {
  return `
You're invited to join ${data.workspaceName} on Kateb!

${data.invitedByName} has invited you to collaborate on Kateb, an AI-powered platform for generating Arabic marketing content in multiple dialects.

Accept your invitation by clicking this link:
${data.invitationLink}

This invitation expires on ${data.expiresDate}.

---

© ${new Date().getFullYear()} Kateb. All rights reserved.

If you didn't expect this invitation, you can safely ignore this email.
  `.trim();
}

export interface WelcomeEmailData {
  workspaceName: string;
  dashboardLink: string;
}

/**
 * Generate welcome email HTML
 */
export function generateWelcomeEmailHTML(data: WelcomeEmailData): string {
  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Welcome to ${data.workspaceName}</title>
</head>
<body style="margin:0;padding:0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background-color:#f5f5f5;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background-color:#f5f5f5;">
    <tr>
      <td align="center" style="padding:40px 20px;">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background-color:#ffffff;border-radius:12px;box-shadow:0 4px 6px rgba(0,0,0,0.1);">
          
          <!-- Header -->
          <tr>
            <td style="background:linear-gradient(135deg,#0F172A 0%,#1e293b 50%,#D4AF37 100%);padding:40px 30px;border-radius:12px 12px 0 0;text-align:center;">
              <h1 style="margin:0;font-size:36px;font-weight:bold;color:#ffffff;">كاتب</h1>
              <p style="margin:12px 0 0;font-size:18px;color:#F5E9DA;font-weight:500;">Welcome to your workspace!</p>
            </td>
          </tr>
          
          <!-- Content -->
          <tr>
            <td style="padding:40px 30px;">
              <p style="margin:0 0 20px;font-size:16px;line-height:24px;color:#1f2937;">
                Welcome to <strong style="color:#0F172A;">${data.workspaceName}</strong> on Kateb!
              </p>
              
              <p style="margin:0 0 30px;font-size:16px;line-height:24px;color:#6b7280;">
                You're now part of the team and can start generating amazing Arabic marketing content.
              </p>
              
              <!-- CTA Button -->
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td align="center" style="padding:10px 0;">
                    <a href="${data.dashboardLink}" 
                       style="display:inline-block;background:linear-gradient(135deg,#0F172A 0%,#D4AF37 100%);color:#ffffff;padding:16px 40px;border-radius:8px;text-decoration:none;font-weight:600;font-size:16px;">
                      Go to Dashboard
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          
          <!-- Footer -->
          <tr>
            <td style="padding:30px;background-color:#f9fafb;border-radius:0 0 12px 12px;text-align:center;border-top:1px solid #e5e7eb;">
              <p style="margin:0;font-size:14px;color:#6b7280;">
                © ${new Date().getFullYear()} Kateb. All rights reserved.
              </p>
            </td>
          </tr>
          
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

/**
 * Generate welcome email plain text version
 */
export function generateWelcomeEmailText(data: WelcomeEmailData): string {
  return `
Welcome to ${data.workspaceName} on Kateb!

You're now part of the team and can start generating amazing Arabic marketing content.

Go to your dashboard:
${data.dashboardLink}

---

© ${new Date().getFullYear()} Kateb. All rights reserved.
  `.trim();
}
