-- Administrator-only totals for all retained records. Mirrors traffic_included
-- using set operations so crawler-heavy history does not require per-row RPC work.
BEGIN;

CREATE OR REPLACE FUNCTION private.admin_lifetime_stats() RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE
  cutoff timestamptz := now();
  result jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT coalesce(public.is_admin(auth.uid()::text), false) THEN
    RAISE EXCEPTION 'admin_only' USING ERRCODE='42501';
  END IF;

  WITH eligible AS MATERIALIZED (
    SELECT visitor_id, owner_id, created_at, client_kind, active_seconds, click_count
    FROM public.page_views
    WHERE created_at <= cutoff
      AND client_kind NOT IN ('automation_signal','google_ads_crawler','meta_crawler','naver_crawler')
      AND NOT EXISTS (
        SELECT 1 FROM private.traffic_exclusions excluded
        WHERE excluded.visitor_id = page_views.visitor_id
      )
  ), owners AS MATERIALIZED (
    SELECT DISTINCT owner_id FROM eligible WHERE owner_id IS NOT NULL
  ), admin_owners AS MATERIALIZED (
    SELECT owner_id FROM owners WHERE coalesce(public.is_admin(owner_id), false)
  )
  SELECT jsonb_build_object(
    'as_of', cutoff,
    'first_at', min(created_at),
    'views', count(*),
    'visitors', count(DISTINCT nullif(visitor_id, '')),
    'engaged_visitors', count(DISTINCT nullif(visitor_id, ''))
      FILTER (WHERE client_kind = 'browser' AND (active_seconds >= 10 OR click_count > 0)),
    'points_issued', (SELECT coalesce(sum(amount), 0) FROM public.points_log WHERE amount > 0),
    -- Same membership criteria as the current administrator roster.
    'members', (SELECT count(*) FROM auth.users
      WHERE NOT coalesce(is_anonymous, false)
        AND email_confirmed_at IS NOT NULL AND last_sign_in_at IS NOT NULL)
  ) INTO result
  FROM eligible
  WHERE NOT EXISTS (SELECT 1 FROM admin_owners WHERE admin_owners.owner_id = eligible.owner_id);

  RETURN result;
END;
$$;
REVOKE ALL ON FUNCTION private.admin_lifetime_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION private.admin_lifetime_stats() TO authenticated;

CREATE OR REPLACE FUNCTION public.admin_lifetime_stats() RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$
  SELECT private.admin_lifetime_stats();
$$;
REVOKE ALL ON FUNCTION public.admin_lifetime_stats() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_lifetime_stats() TO authenticated;

COMMIT;
