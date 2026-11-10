-- Add publication snapshots without altering existing accounts or drafts.
UPDATE workspace_state SET data = jsonb_set(data, '{published}', '{}'::jsonb)
WHERE NOT (data ? 'published');
