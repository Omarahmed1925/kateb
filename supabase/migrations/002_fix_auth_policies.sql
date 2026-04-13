-- ============================================================================
-- Fix Authentication RLS Policies
-- ============================================================================

-- Drop existing policies if they exist to avoid conflicts
DROP POLICY IF EXISTS users_insert_signup ON users;
DROP POLICY IF EXISTS users_insert_service ON users;
DROP POLICY IF EXISTS workspaces_insert ON workspaces;
DROP POLICY IF EXISTS workspace_members_insert ON workspace_members;
DROP POLICY IF EXISTS security_events_insert ON security_events;
DROP POLICY IF EXISTS users_update_self ON users;

-- Recreate INSERT policies
CREATE POLICY users_insert_signup ON users
  FOR INSERT WITH CHECK (true);

CREATE POLICY workspaces_insert ON workspaces
  FOR INSERT WITH CHECK (true);

CREATE POLICY workspace_members_insert ON workspace_members
  FOR INSERT WITH CHECK (true);

CREATE POLICY security_events_insert ON security_events
  FOR INSERT WITH CHECK (true);

-- Users can update their own profile
CREATE POLICY users_update_self ON users
  FOR UPDATE USING (auth.uid()::text = id);
