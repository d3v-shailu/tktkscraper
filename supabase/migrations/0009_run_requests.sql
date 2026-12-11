-- Dashboard "run now" requests.
--
-- The web app inserts a row when the user presses "Run now" (RLS: own rows
-- only). The worker's fast tick claims pending rows with the service role and
-- runs one full pipeline pass (scrape -> describe -> publish -> connections),
-- then stores the summary so the button can show the outcome.

create table if not exists public.run_requests (
  id uuid primary key default gen_random_uuid(),
  requested_by uuid not null references auth.users (id) on delete cascade,
  status text not null default 'pending'
    check (status in ('pending', 'running', 'done', 'error')),
  requested_at timestamptz not null default now(),
  started_at timestamptz,
  finished_at timestamptz,
  summary jsonb,
  error text
);

alter table public.run_requests enable row level security;

create policy "users insert own run requests"
  on public.run_requests
  for insert
  to authenticated
  with check (auth.uid() = requested_by);

create policy "users read own run requests"
  on public.run_requests
  for select
  to authenticated
  using (auth.uid() = requested_by);

-- This project is default-revoke / explicit-grant (0001 revokes all tables in
-- schema public from anon+authenticated; later migrations re-grant exactly
-- what each consumer needs). Match that: the web app inserts and reads its own
-- rows; the service role gets full access for administrative paths. RLS
-- policies above still scope every row to its owner.
revoke all on public.run_requests from anon;
grant select, insert on public.run_requests to authenticated;
grant all on public.run_requests to service_role;

create index if not exists run_requests_pending_idx
  on public.run_requests (requested_at)
  where status = 'pending';

-- Service role only: atomically claim pending requests (skip locked so two
-- worker containers never run the same request).
create or replace function public.claim_run_requests(p_limit int default 1)
returns setof public.run_requests
language sql
volatile
security definer
set search_path = public
as $$
  with claimed as (
    update public.run_requests
       set status = 'running',
           started_at = now()
     where id in (
       select id
         from public.run_requests
        where status = 'pending'
        order by requested_at
        limit greatest(p_limit, 1)
        for update skip locked
     )
     returning *
  )
  select * from claimed;
$$;

revoke execute on function public.claim_run_requests(int) from anon, authenticated;

-- Service role only: store the outcome of a claimed run.
create or replace function public.finish_run_request(
  p_id uuid,
  p_status text,
  p_summary jsonb default null,
  p_error text default null
)
returns void
language sql
volatile
security definer
set search_path = public
as $$
  update public.run_requests
     set status = p_status,
         finished_at = now(),
         summary = p_summary,
         error = p_error
   where id = p_id;
$$;

revoke execute on function public.finish_run_request(uuid, text, jsonb, text)
  from anon, authenticated;

-- NOTE: purely additive — public.app_meta.schema_version is intentionally left
-- untouched so the worker's REQUIRED_SCHEMA_VERSION check keeps passing. Bump
-- it here only if your convention bumps it on every migration.
