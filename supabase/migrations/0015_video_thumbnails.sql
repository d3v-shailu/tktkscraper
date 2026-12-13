-- 0015: video thumbnails + aggregate public status counts.
--
-- * videos.thumbnail_url: the Apify actor returns a cover image per video; the
--   worker stores it after enqueue so the web UI can show real thumbnails.
-- * public_status() gains aggregate-only counts (no row data) for the public
--   landing page's live stats strip.
--   Postgres cannot change a function's return type in place (the row type is
--   defined by its OUT parameters), so it must be dropped and recreated — and
--   the execute grant from 0008 re-applied.

alter table public.videos
  add column if not exists thumbnail_url text not null default '';

drop function if exists public.public_status();

create function public.public_status()
returns table (worker_seen_seconds integer, schema_version text, totals jsonb)
language sql stable security definer set search_path = '' as $$
  select
    coalesce(
      extract(epoch from (now() - (select heartbeat_at from public.worker_status where id)))::integer,
      null
    ),
    (select value from public.app_meta where key = 'schema_version'),
    (select jsonb_build_object(
      'videos', (select count(*) from public.videos),
      'uploads', (select count(*) from public.video_platform_status where status = 'uploaded')
    ))
$$;

grant execute on function public.public_status() to anon, authenticated, service_role;
