-- =============================================================================
-- VELTRIX  |  0021_mobile_retry_rpc  |  safe retry RPC for the mobile client
-- =============================================================================
-- `retry_failed_uploads` stays service-role only (the web dashboard calls it
-- from an authenticated API route after its own ownership check). The Flutter
-- client has no service role, so it needs a narrow security-definer wrapper
-- that verifies the caller can access the brand before reviving failed or
-- skipped uploads.
-- =============================================================================

create or replace function public.retry_failed_uploads_for_user(
  p_account_id uuid,
  p_video_id uuid default null
) returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_rows integer;
begin
  if (select auth.uid()) is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  if not exists (
    select 1
      from public.accounts a
     where a.id = p_account_id
       and public.can_access_user(a.user_id)
  ) then
    raise exception 'account not found' using errcode = 'P0002';
  end if;

  update public.video_platform_status s
     set status = 'pending',
         attempts = 0,
         last_error = null,
         claimed_at = null
    from public.videos v
   where s.video_id = v.id
     and v.account_id = p_account_id
     and s.status in ('failed', 'skipped')
     and (p_video_id is null or v.id = p_video_id)
     and public.can_access_user(v.user_id);
  get diagnostics v_rows = row_count;
  return v_rows;
end;
$$;

revoke all on function public.retry_failed_uploads_for_user(uuid, uuid) from public, anon;
grant execute on function public.retry_failed_uploads_for_user(uuid, uuid) to authenticated, service_role;

-- ---------- app_meta schema version bump --------------------------------------
update public.app_meta set value = '21' where key = 'schema_version';
