-- 0016: retry should also revive 'skipped' rows.
--
-- A row is marked 'skipped' when the platform had no connection at claim
-- time (e.g. Instagram/Facebook not connected yet). Once the operator
-- connects the platform, "Retry failed" must bring those rows back to
-- pending too - otherwise they sit skipped forever. Same signature as the
-- 0002 function, so CREATE OR REPLACE is enough.

create or replace function public.retry_failed_uploads(p_account_id uuid, p_video_id uuid default null)
returns integer language plpgsql set search_path = '' as $$
declare
  v_rows integer;
begin
  update public.video_platform_status s
     set status = 'pending', attempts = 0, last_error = null, claimed_at = null
    from public.videos v
   where s.video_id = v.id
     and v.account_id = p_account_id
     and s.status in ('failed', 'skipped')
     and (p_video_id is null or v.id = p_video_id);
  get diagnostics v_rows = row_count;
  return v_rows;
end;
$$;
