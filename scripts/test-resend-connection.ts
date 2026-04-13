/**
 * Quick test to verify Resend API key is working
 * Run with: npx tsx scripts/test-resend-connection.ts
 */

import { Resend } from 'resend';

async function testResendConnection() {
  console.log('🔍 Testing Resend API connection...\n');

  // Check if API key is set
  const apiKey = process.env.RESEND_API_KEY;
  
  if (!apiKey) {
    console.error('❌ RESEND_API_KEY not found in environment variables');
    console.log('   Make sure .env.local has RESEND_API_KEY set');
    process.exit(1);
  }

  console.log('✅ API key found:', apiKey.substring(0, 10) + '...');
  console.log('');

  // Initialize Resend
  const resend = new Resend(apiKey);

  try {
    // Try to send a test email
    console.log('📧 Sending test email...');
    
    const { data, error } = await resend.emails.send({
      from: 'onboarding@resend.dev',
      to: 'delivered@resend.dev', // Resend's test email
      subject: 'Resend Connection Test',
      html: '<p>This is a test email to verify Resend is working!</p>',
    });

    if (error) {
      console.error('❌ Resend API error:', error);
      process.exit(1);
    }

    console.log('✅ Email sent successfully!');
    console.log('   Email ID:', data?.id);
    console.log('');
    console.log('🎉 Resend is configured correctly!');
    console.log('');
    console.log('Next steps:');
    console.log('1. Check https://resend.com/emails to see your sent email');
    console.log('2. Test workspace invitations in your app');
    console.log('3. Start dev server: npm run dev');
    
  } catch (error: any) {
    console.error('❌ Connection test failed:', error.message || error);
    process.exit(1);
  }
}

testResendConnection();
