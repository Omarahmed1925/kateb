-- Check workspace invitations
SELECT 
  wi.id,
  wi.email,
  wi.status,
  wi.expires_at,
  wi.created_at,
  w.name as workspace_name,
  u.name as invited_by_name,
  u.email as invited_by_email
FROM workspace_invitations wi
LEFT JOIN workspaces w ON wi.workspace_id = w.id
LEFT JOIN users u ON wi.created_by = u.id
ORDER BY wi.created_at DESC;

-- Check users table
SELECT id, email, name FROM users;

-- Check if invitations are expired
SELECT 
  id,
  email,
  status,
  expires_at,
  expires_at < NOW() as is_expired,
  NOW() as current_time
FROM workspace_invitations;
