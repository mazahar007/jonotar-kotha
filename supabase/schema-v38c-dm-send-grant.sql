-- v38c — fix: chat messages failed with "বার্তা পাঠানো যায়নি".
-- v38 revoked dm_send from public/anon/authenticated, which also left the
-- service_role (used by the site's server) without EXECUTE, so every send got
-- "permission denied for function dm_send". Run once in Supabase SQL editor.
grant execute on function dm_send(bigint, bigint, text, bigint) to service_role;
