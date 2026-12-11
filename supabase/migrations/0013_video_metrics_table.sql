-- video_metrics is missing entirely from this database: migration 0007 was
-- never applied. Effects:
--   * queue route embed fails with "Could not find a relationship between
--     'videos' and 'video_metrics'" — an embed of a non-existent table
--     surfaces as a missing relationship (PGRST200), not a missing table
--   * the 0012 repair failed with 42P01 because ::regclass errors when the
--     relation itself is absent
--   * the worker's metrics cycle cannot write analytics snapshots
--
-- Recreates 0007 exactly, minus the app_meta.schema_version bump: the database
-- is already past that version, and lowering it would trip the worker's
-- REQUIRED_SCHEMA_VERSION readiness check. Run this INSTEAD of 0012 — the
-- composite FK ships inline, so 0012 is moot.

create table if not exists public.video_metrics (
  video_id   uuid not null,
  platform   public.platform not null,
  user_id    uuid not null,
  views      bigint not null default 0 check (views >= 0),
  likes      bigint not null default 0 check (likes >= 0),
  comments   bigint not null default 0 check (comments >= 0),
  shares     bigint not null default 0 check (shares >= 0),
  fetched_at timestamptz not null default now(),
  primary key (video_id, platform),
  foreign key (video_id, user_id) references public.videos (id, user_id) on delete cascade
);

create index if not exists video_metrics_recent
  on public.video_metrics (user_id, fetched_at desc);

alter table public.video_metrics enable row level security;

drop policy if exists video_metrics_select on public.video_metrics;
create policy video_metrics_select on public.video_metrics for select to authenticated
  using (public.can_access_user(user_id));

revoke all on public.video_metrics from anon, authenticated;
grant select on public.video_metrics to authenticated;
grant all on public.video_metrics to service_role;
