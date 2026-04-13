-- Fix expired invitations by extending expiration date
UPDATE workspace_invitations
SET expires_at = NOW() + INTERVAL '24 hours'
WHERE status = 'pending'
AND expires_at < NOW();

-- Check the result
SELECT 
  id,
  email,
  status,
  expires_at,
  expires_at > NOW() as is_active
FROM workspace_invitations
WHERE status = 'pending';
