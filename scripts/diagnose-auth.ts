/**
 * Diagnostic script to check auth state
 * Run with: npx tsx scripts/diagnose-auth.ts
 */

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

if (!supabaseUrl || !supabaseKey) {
  console.error('❌ Missing Supabase configuration');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function diagnose() {
  console.log('🔍 Diagnosing Auth System...\n');

  // Check users table
  console.log('📊 Checking users table...');
  const { data: users, error: usersError } = await supabase
    .from('users')
    .select('id, email, name, status, created_at')
    .order('created_at', { ascending: false })
    .limit(10);

  if (usersError) {
    console.error('❌ Error fetching users:', usersError);
  } else {
    console.log(`✅ Found ${users?.length || 0} users:`);
    users?.forEach((user) => {
      console.log(`   - ${user.email} (${user.id}) - ${user.status}`);
    });
  }

  console.log('\n📊 Checking workspaces table...');
  const { data: workspaces, error: workspacesError } = await supabase
    .from('workspaces')
    .select('id, name, owner_id, created_at')
    .order('created_at', { ascending: false })
    .limit(10);

  if (workspacesError) {
    console.error('❌ Error fetching workspaces:', workspacesError);
  } else {
    console.log(`✅ Found ${workspaces?.length || 0} workspaces:`);
    workspaces?.forEach((ws) => {
      console.log(`   - ${ws.name} (owner: ${ws.owner_id})`);
    });
  }

  console.log('\n🔍 Checking for orphaned users (users without workspaces)...');
  const { data: orphans, error: orphansError } = await supabase
    .from('users')
    .select('id, email')
    .not('id', 'in', `(SELECT DISTINCT owner_id FROM workspaces)`);

  if (orphansError) {
    console.error('❌ Error checking orphans:', orphansError);
  } else {
    if (orphans && orphans.length > 0) {
      console.log(`⚠️  Found ${orphans.length} users without workspaces:`);
      orphans.forEach((user) => {
        console.log(`   - ${user.email} (${user.id})`);
      });
    } else {
      console.log('✅ No orphaned users found');
    }
  }

  console.log('\n✅ Diagnosis complete!');
}

diagnose().catch(console.error);
