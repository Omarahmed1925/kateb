/**
 * Test Email Sending with Resend
 * Run with: npx tsx scripts/test-email.ts
 */

import { sendInvitationEmail, sendWelcomeEmail } from '../src/lib/email/invitation';

async function testInvitationEmail() {
  console.log('🧪 Testing invitation email...\n');

  const result = await sendInvitationEmail({
    recipientEmail: 'test@example.com', // Change to your email for testing
    workspaceName: 'Test Workspace',
    invitedByName: 'John Doe',
    invitationToken: 'test-token-123',
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000), // 24 hours from now
  });

  if (result) {
    console.log('✅ Invitation email test PASSED\n');
  } else {
    console.log('❌ Invitation email test FAILED\n');
  }

  return result;
}

async function testWelcomeEmail() {
  console.log('🧪 Testing welcome email...\n');

  const result = await sendWelcomeEmail(
    'test@example.com', // Change to your email for testing
    'Test Workspace'
  );

  if (result) {
    console.log('✅ Welcome email test PASSED\n');
  } else {
    console.log('❌ Welcome email test FAILED\n');
  }

  return result;
}

async function testInvalidEmail() {
  console.log('🧪 Testing invalid email handling...\n');

  const result = await sendInvitationEmail({
    recipientEmail: 'invalid-email', // Invalid email
    workspaceName: 'Test Workspace',
    invitedByName: 'John Doe',
    invitationToken: 'test-token-123',
    expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
  });

  if (!result) {
    console.log('✅ Invalid email test PASSED (correctly rejected)\n');
    return true;
  } else {
    console.log('❌ Invalid email test FAILED (should have been rejected)\n');
    return false;
  }
}

async function runAllTests() {
  console.log('='.repeat(60));
  console.log('📧 RESEND EMAIL SYSTEM TESTS');
  console.log('='.repeat(60));
  console.log('');

  // Check environment
  if (!process.env.RESEND_API_KEY) {
    console.log('⚠️  RESEND_API_KEY not set. Emails will not be sent.');
    console.log('   Set RESEND_API_KEY in .env.local to test actual sending.\n');
  }

  const results = {
    invitation: await testInvitationEmail(),
    welcome: await testWelcomeEmail(),
    invalidEmail: await testInvalidEmail(),
  };

  console.log('='.repeat(60));
  console.log('📊 TEST RESULTS');
  console.log('='.repeat(60));
  console.log('');
  console.log(`Invitation Email: ${results.invitation ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`Welcome Email:    ${results.welcome ? '✅ PASS' : '❌ FAIL'}`);
  console.log(`Invalid Email:    ${results.invalidEmail ? '✅ PASS' : '❌ FAIL'}`);
  console.log('');

  const allPassed = Object.values(results).every((r) => r);
  if (allPassed) {
    console.log('🎉 All tests PASSED!');
  } else {
    console.log('⚠️  Some tests FAILED. Check logs above.');
  }
  console.log('');
}

// Run tests
runAllTests().catch((error) => {
  console.error('❌ Test execution failed:', error);
  process.exit(1);
});
