/**
 * Dump Supabase Database Schema
 * This script connects to Supabase and dumps the complete schema
 */

const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

const supabaseUrl = 'https://febcakhsdecvbdweoudn.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImZlYmNha2hzZGVjdmJkd2VvdWRuIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzQ3MDYxNTEsImV4cCI6MjA5MDI4MjE1MX0.85AdDjKpEsjmChMlgFWfJsrfyYLYHleYKJ8_lNCv-Xo';

const supabase = createClient(supabaseUrl, supabaseKey);

async function dumpSchema() {
  console.log('🔍 Fetching database schema...\n');

  try {
    // Get all tables in public schema
    const { data: tables, error: tablesError } = await supabase
      .rpc('get_schema_info');

    if (tablesError) {
      console.error('❌ Error fetching schema:', tablesError);
      
      // Fallback: Get table names from information_schema
      console.log('📋 Attempting fallback method...\n');
      
      const query = `
        SELECT 
          table_name,
          column_name,
          data_type,
          is_nullable,
          column_default
        FROM information_schema.columns
        WHERE table_schema = 'public'
        ORDER BY table_name, ordinal_position;
      `;
      
      // Since we can't directly query information_schema via Supabase client,
      // let's list the tables we know exist from your migrations
      const knownTables = [
        'users',
        'workspaces',
        'workspace_members',
        'workspace_invitations',
        'projects',
        'content_generations',
        'credits_usage',
        'audit_logs'
      ];
      
      let schemaOutput = `-- ============================================================================
-- KATEB DATABASE SCHEMA DUMP
-- Generated: ${new Date().toISOString()}
-- Database: febcakhsdecvbdweoudn
-- ============================================================================\n\n`;

      for (const tableName of knownTables) {
        console.log(`📊 Fetching structure for: ${tableName}`);
        
        // Get sample data to infer structure
        const { data, error } = await supabase
          .from(tableName)
          .select('*')
          .limit(1);
        
        if (!error && data) {
          schemaOutput += `-- Table: ${tableName}\n`;
          schemaOutput += `-- Columns: ${Object.keys(data[0] || {}).join(', ')}\n\n`;
        }
      }
      
      // Write to file
      const outputPath = path.join(__dirname, '..', 'supabase', 'schema_dump.sql');
      fs.writeFileSync(outputPath, schemaOutput);
      
      console.log(`\n✅ Schema information saved to: ${outputPath}`);
      console.log('\n⚠️  Note: For complete schema with constraints and indexes,');
      console.log('   you need to install Docker and use: npx supabase db dump\n');
      
      return;
    }

    console.log('✅ Schema fetched successfully!');
    
  } catch (error) {
    console.error('❌ Unexpected error:', error);
  }
}

dumpSchema();
