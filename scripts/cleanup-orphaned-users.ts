/**
 * Cleanup Script for Orphaned Firebase Users
 * 
 * This script finds and removes Firebase Auth users that don't have
 * corresponding records in the Supabase users table.
 * 
 * Run with: npx ts-node scripts/cleanup-orphaned-users.ts
 */

import { adminAuth } from '../src/lib/firebase/admin';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

async function cleanupOrphanedUsers() {
  console.log('🔍 Starting cleanup of orphaned Firebase users...\n');

  try {
    // Get all Firebase users
    const listUsersResult = await adminAuth.listUsers();
    const firebaseUsers = listUsersResult.users;

    console.log(`Found ${firebaseUsers.length} Firebase Auth users\n`);

    let orphanedCount = 0;
    let deletedCount = 0;

    for (const firebaseUser of firebaseUsers) {
      // Check if user exists in Supabase
      const { data: supabaseUser, error } = await supabase
        .from('users')
        .select('id')
        .eq('id', firebaseUser.uid)
        .maybeSingle();

      if (error) {
        console.error(`❌ Error checking user ${firebaseUser.email}:`, error.message);
        continue;
      }

      if (!supabaseUser) {
        orphanedCount++;
        console.log(`🔴 Orphaned user found: ${firebaseUser.email} (${firebaseUser.uid})`);
        
        // Delete from Firebase Auth
        try {
          await adminAuth.deleteUser(firebaseUser.uid);
          deletedCount++;
          console.log(`✅ Deleted from Firebase Auth\n`);
        } catch (deleteError: any) {
          console.error(`❌ Failed to delete: ${deleteError.message}\n`);
        }
      } else {
        console.log(`✓ User OK: ${firebaseUser.email}`);
      }
    }

    console.log('\n📊 Cleanup Summary:');
    console.log(`   Total Firebase users: ${firebaseUsers.length}`);
    console.log(`   Orphaned users found: ${orphanedCount}`);
    console.log(`   Successfully deleted: ${deletedCount}`);
    console.log(`   Failed to delete: ${orphanedCount - deletedCount}`);

  } catch (error: any) {
    console.error('❌ Cleanup failed:', error.message);
    process.exit(1);
  }
}

cleanupOrphanedUsers()
  .then(() => {
    console.log('\n✅ Cleanup completed!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n❌ Cleanup failed:', error);
    process.exit(1);
  });
