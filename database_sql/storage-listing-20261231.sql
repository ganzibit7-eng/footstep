-- Keep public URL delivery. Restrict metadata listing without changing writes.
begin;
set local lock_timeout = '2s';
set local statement_timeout = '10s';
do $guard$
begin
  if (select count(*) from storage.buckets where id in ('ad-images','course-photos') and public) <> 2
     or not has_function_privilege('authenticated','public.is_admin(text)','execute')
     or not (select relrowsecurity from pg_class where oid='storage.objects'::regclass)
     or (select count(*) from pg_policies where schemaname='storage' and tablename='objects'
         and cmd in ('SELECT','ALL')) <> 2
     or (select count(*) from pg_policies where schemaname='storage' and tablename='objects'
         and cmd='SELECT' and permissive='PERMISSIVE'
         and ((policyname='ad_image_read' and qual='(bucket_id = ''ad-images''::text)')
           or (policyname='public read course-photos storage' and qual='(bucket_id = ''course-photos''::text)'))) <> 2
  then raise exception 'Review storage configuration before updating policies'; end if;
end;
$guard$;
alter policy ad_image_read on storage.objects to authenticated
  using (bucket_id='ad-images' and (select public.is_admin(auth.uid()::text)));
alter policy "public read course-photos storage" on storage.objects to authenticated
  using (bucket_id='course-photos' and (
    owner_id=(select auth.uid()::text)
    or name='avatars/' || (select auth.uid()::text) || '.jpg'
    or (select public.is_admin(auth.uid()::text))
  ));
commit;
