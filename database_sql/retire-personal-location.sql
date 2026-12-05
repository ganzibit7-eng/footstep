-- Retire client access to legacy location storage. Keep existing data and
-- owner-account deletion routines so historical requests can be handled.
begin;

revoke select, insert, update, truncate, references, trigger
  on public.walks, public.active_walkers from public, anon, authenticated;
revoke execute on function public.public_active_walker_counts()
  from public, anon, authenticated;

revoke select (id, owner_id, distance_km, duration_sec, path, created_at, estimated_steps, stride_cm, paused_sec, path_segments),
  insert (id, owner_id, distance_km, duration_sec, path, created_at, estimated_steps, stride_cm, paused_sec, path_segments),
  update (id, owner_id, distance_km, duration_sec, path, created_at, estimated_steps, stride_cm, paused_sec, path_segments)
  on public.walks from public, anon, authenticated;
revoke select (owner_id, course_id, lat, lng, updated_at),
  insert (owner_id, course_id, lat, lng, updated_at),
  update (owner_id, course_id, lat, lng, updated_at)
  on public.active_walkers from public, anon, authenticated;

do $check$
begin
  if exists (
    select 1
      from (values ('anon'), ('authenticated')) r(role_name)
      cross join (values ('public.walks'), ('public.active_walkers')) t(table_name)
      cross join (values ('SELECT'), ('INSERT'), ('UPDATE')) p(privilege)
     where has_any_column_privilege(r.role_name, t.table_name, p.privilege)
        or has_table_privilege(r.role_name, t.table_name, p.privilege)
  )
  or has_function_privilege('anon', 'public.public_active_walker_counts()', 'EXECUTE')
  or has_function_privilege('authenticated', 'public.public_active_walker_counts()', 'EXECUTE')
  then
    raise exception 'Client route access is still enabled';
  end if;
end $check$;

commit;
