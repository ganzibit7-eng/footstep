-- Review against production schema before applying. No historical rows deleted.
BEGIN;
REVOKE INSERT, UPDATE ON TABLE public.walks FROM anon, authenticated, PUBLIC;
REVOKE INSERT, UPDATE ON TABLE public.active_walkers FROM anon, authenticated, PUBLIC;
COMMIT;
-- Verify column grants and SECURITY DEFINER RPCs separately.
