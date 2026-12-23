-- =============================================================================
-- VELTRIX  |  0019_brand_config  |  per-brand configuration
-- =============================================================================
-- Replaces user_settings with per-brand (per-account) settings so each brand
-- has its own AI provider, Apify actor, scrape interval, and notifications.
-- =============================================================================

-- ---------- brand_config ------------------------------------------------------
create table public.brand_config (
  brand_id       uuid primary key references public.accounts (id) on delete cascade,
  user_id        uuid not null references auth.users (id) on delete cascade,
  -- AI provider settings
  ai_provider            public.ai_provider not null default 'openrouter',
  ai_primary_model       text,
  ai_fallback_model      text,
  ai_requests_per_minute integer not null default 20 check (ai_requests_per_minute between 1 and 600),
  -- Apify / scraping settings
  apify_actor_id         text not null default 'clockworks~tiktok-scraper' check (length(apify_actor_id) between 1 and 120),
  scrape_interval_hours  integer not null default 24 check (scrape_interval_hours between 1 and 168),
  -- Notifications
  notify_on_success      boolean not null default true,
  notify_on_failure      boolean not null default true,
  notify_summary         boolean not null default true,
  -- Transcription
  transcribe_provider    text not null default 'local' check (transcribe_provider in ('local', 'groq')),
  -- Metadata
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now()
);

create trigger brand_config_updated before update on public.brand_config
  for each row execute function public.set_updated_at();

-- RLS
alter table public.brand_config enable row level security;

create policy brand_config_select on public.brand_config for select to authenticated
  using (brand_id in (select id from public.accounts where user_id = (select auth.uid())));

create policy brand_config_upsert on public.brand_config for insert to authenticated
  with check (brand_id in (select id from public.accounts where user_id = (select auth.uid())));

create policy brand_config_update on public.brand_config for update to authenticated
  using (brand_id in (select id from public.accounts where user_id = (select auth.uid())))
  with check (brand_id in (select id from public.accounts where user_id = (select auth.uid())));

-- Grant
revoke all on public.brand_config from anon, authenticated;
grant select, insert, update on public.brand_config to authenticated;

-- ---------- migrate existing user_settings → brand_config -----------------------
-- For each account, create a brand_config row from the owner's user_settings.
-- If user_settings doesn't exist yet, defaults are used (handled by column defaults).
insert into public.brand_config (brand_id, user_id, ai_provider, ai_primary_model, ai_fallback_model,
                                 ai_requests_per_minute, apify_actor_id, scrape_interval_hours,
                                 notify_on_success, notify_on_failure, notify_summary,
                                 transcribe_provider)
select a.id as brand_id,
       a.user_id,
       coalesce(us.ai_provider, 'openrouter')::public.ai_provider,
       us.ai_primary_model,
       us.ai_fallback_model,
       coalesce(us.ai_requests_per_minute, 20),
       coalesce(us.apify_actor_id, 'clockworks~tiktok-scraper'),
       coalesce(us.scrape_interval_hours, 24),
       coalesce(us.notify_on_success, true),
       coalesce(us.notify_on_failure, true),
       coalesce(us.notify_summary, true),
       'local'
from public.accounts a
left join public.user_settings us on us.user_id = a.user_id
on conflict (brand_id) do nothing;

-- ---------- app_meta schema version bump --------------------------------------
update public.app_meta set value = '19' where key = 'schema_version';