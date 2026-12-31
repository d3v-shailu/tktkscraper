-- =============================================================================
-- VELTRIX  |  0022_visuals_and_clips  |  brand visuals + AI clipping pipeline
-- =============================================================================
-- * Brand visuals: logo + banner image on accounts, avatar on TikTok profiles.
--   Image bytes are hosted on Cloudinary (or any public URL) and only the URL
--   is stored here, so the database stays small and mobile clients download
--   pre-sized, auto-format variants.
-- * Clips: a "Clip Studio" job takes one long source video URL and produces a
--   handful of reframed 9:16 highlights (rendered server-side by the worker,
--   never on the phone). Approved clips are queued into `videos` through the
--   same `enqueue_video` RPC as scraped videos.
-- =============================================================================

-- ---------- brand / profile visuals -------------------------------------------
alter table public.accounts
  add column if not exists logo_url text not null default '';
alter table public.accounts
  add column if not exists brand_image_url text not null default '';
alter table public.tiktok_profiles
  add column if not exists avatar_url text not null default '';

-- Guard against oversized data URLs / junk: only http(s) URLs are accepted.
alter table public.accounts drop constraint if exists accounts_logo_url_ck;
alter table public.accounts add constraint accounts_logo_url_ck
  check (logo_url = '' or logo_url ~ '^https?://');
alter table public.accounts drop constraint if exists accounts_brand_image_url_ck;
alter table public.accounts add constraint accounts_brand_image_url_ck
  check (brand_image_url = '' or brand_image_url ~ '^https?://');
alter table public.tiktok_profiles drop constraint if exists tiktok_profiles_avatar_url_ck;
alter table public.tiktok_profiles add constraint tiktok_profiles_avatar_url_ck
  check (avatar_url = '' or avatar_url ~ '^https?://');

-- ---------- clip_jobs (one long source video -> many clips) ------------------
create table if not exists public.clip_jobs (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  account_id    uuid not null,
  source_url    text not null check (length(btrim(source_url)) between 8 and 2000),
  source_title  text not null default '' check (length(source_title) <= 300),
  caption_style text not null default 'bold'
                check (caption_style in ('bold', 'clean', 'minimal', 'karaoke', 'box', 'comic')),
  mode          text not null default 'standard'
                check (mode in ('quick', 'standard', 'deep')),
  hook_title    boolean not null default false,
  clip_count    smallint not null default 3 check (clip_count between 1 and 8),
  status        text not null default 'queued'
                check (status in ('queued', 'processing', 'ready', 'failed')),
  error         text,
  claimed_at    timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  foreign key (account_id) references public.accounts (id) on delete cascade,
  unique (user_id, id)
);
-- Idempotent upgrade if the table was created by an earlier draft of 0022.
alter table public.clip_jobs
  add column if not exists mode text not null default 'standard';
alter table public.clip_jobs
  add column if not exists hook_title boolean not null default false;
alter table public.clip_jobs drop constraint if exists clip_jobs_caption_style_check;
alter table public.clip_jobs add constraint clip_jobs_caption_style_check
  check (caption_style in ('bold', 'clean', 'minimal', 'karaoke', 'box', 'comic'));
alter table public.clip_jobs drop constraint if exists clip_jobs_mode_check;
alter table public.clip_jobs add constraint clip_jobs_mode_check
  check (mode in ('quick', 'standard', 'deep'));

create index if not exists clip_jobs_work on public.clip_jobs (created_at) where status = 'queued';
create index if not exists clip_jobs_account on public.clip_jobs (account_id, created_at desc);
drop trigger if exists clip_jobs_updated on public.clip_jobs;
create trigger clip_jobs_updated before update on public.clip_jobs
  for each row execute function public.set_updated_at();

-- ---------- clips (one rendered 9:16 highlight) ------------------------------
create table if not exists public.clips (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null references auth.users (id) on delete cascade,
  account_id       uuid not null,
  job_id           uuid not null,
  video_id         uuid references public.videos (id) on delete set null,
  title            text not null default '' check (length(title) <= 300),
  description      text not null default '' check (length(description) <= 2000),
  hook             text not null default '' check (length(hook) <= 300),
  start_seconds    numeric(9, 2) not null default 0 check (start_seconds >= 0),
  end_seconds      numeric(9, 2) not null default 0 check (end_seconds >= start_seconds),
  duration_seconds numeric(9, 2) not null default 0 check (duration_seconds >= 0),
  score            integer not null default 0 check (score between 0 and 100),
  clip_url         text not null default '',
  thumbnail_url    text not null default '',
  caption_style    text not null default 'bold'
                   check (caption_style in ('bold', 'clean', 'minimal', 'karaoke', 'box', 'comic')),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  foreign key (account_id) references public.accounts (id) on delete cascade,
  foreign key (user_id, job_id) references public.clip_jobs (user_id, id) on delete cascade,
  unique (job_id, start_seconds)
);
alter table public.clips drop constraint if exists clips_caption_style_check;
alter table public.clips add constraint clips_caption_style_check
  check (caption_style in ('bold', 'clean', 'minimal', 'karaoke', 'box', 'comic'));

create index if not exists clips_account on public.clips (account_id, created_at desc);
create index if not exists clips_job on public.clips (job_id);
drop trigger if exists clips_updated on public.clips;
create trigger clips_updated before update on public.clips
  for each row execute function public.set_updated_at();

-- ---------- row level security ------------------------------------------------
alter table public.clip_jobs enable row level security;
alter table public.clips     enable row level security;

drop policy if exists clip_jobs_all on public.clip_jobs;
create policy clip_jobs_all on public.clip_jobs for all to authenticated
  using (public.can_access_user(user_id)) with check (public.can_access_user(user_id));

drop policy if exists clips_all on public.clips;
create policy clips_all on public.clips for all to authenticated
  using (public.can_access_user(user_id)) with check (public.can_access_user(user_id));

-- ---------- grants (least privilege) ------------------------------------------
revoke all on public.clip_jobs, public.clips from anon, authenticated;
grant select, insert, update, delete on public.clip_jobs, public.clips to authenticated;
grant all on public.clip_jobs, public.clips to service_role;

-- ---------- approve a clip -> add to the publish queue ------------------------
-- Same narrow security-definer pattern as 0021: the mobile client has no
-- service role, so it calls this RPC to hand a rendered clip to `enqueue_video`.
create or replace function public.enqueue_clip_for_user(p_clip_id uuid)
returns table (video_id uuid, inserted boolean, queue_rank bigint)
language plpgsql security definer set search_path = '' as $$
declare
  v_clip   public.clips%rowtype;
  v_video  uuid;
  v_new    boolean;
  v_rank   bigint;
begin
  if (select auth.uid()) is null then
    raise exception 'not authenticated' using errcode = '28000';
  end if;

  select c.* into v_clip
    from public.clips c
   where c.id = p_clip_id
     and public.can_access_user(c.user_id);
  if not found then
    raise exception 'clip not found' using errcode = 'P0002';
  end if;

  if length(btrim(v_clip.clip_url)) = 0 then
    raise exception 'clip has no rendered file yet' using errcode = '22023';
  end if;

  select r.video_id, r.inserted, r.queue_rank
    into v_video, v_new, v_rank
    from public.enqueue_video(
      v_clip.user_id,
      v_clip.account_id,
      null::uuid,
      null::text,
      v_clip.clip_url,
      coalesce(nullif(btrim(v_clip.title), ''), 'New clip'),
      v_clip.description
    ) r
   limit 1;

  update public.clips c
     set video_id = v_video
   where c.id = v_clip.id;

  video_id := v_video;
  inserted := coalesce(v_new, false);
  queue_rank := v_rank;
  return next;
end;
$$;

revoke all on function public.enqueue_clip_for_user(uuid) from public, anon;
grant execute on function public.enqueue_clip_for_user(uuid) to authenticated, service_role;

-- ---------- app_meta schema version bump --------------------------------------
update public.app_meta set value = '22' where key = 'schema_version';
