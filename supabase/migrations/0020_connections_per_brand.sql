-- =============================================================================
-- VELTRIX  |  0020_connections_per_brand  |  all connections per-brand
-- =============================================================================
-- Makes ALL connections require an account_id (per-brand). Removes the
-- perAccount distinction. Existing global connections are assigned to the
-- user's first brand, or marked for re-setup if no brands exist.
-- =============================================================================

-- ---------- drop old constraint -----------------------------------------------
alter table public.connections drop constraint if exists connections_scope;

-- ---------- make account_id NOT NULL ------------------------------------------
-- First, assign existing global connections to first brand per user
update public.connections c
set account_id = sub.first_brand_id
from (
  select user_id, min(id::text)::uuid as first_brand_id
  from public.accounts
  group by user_id
) sub
where c.account_id is null
  and c.user_id = sub.user_id
  and sub.first_brand_id is not null;

-- Delete connections for users who have no brands (orphaned connections)
-- These cannot be assigned to a brand and would fail the NOT NULL constraint
delete from public.connections
where account_id is null;

-- Now make account_id required
alter table public.connections alter column account_id set not null;

-- ---------- update unique index -----------------------------------------------
drop index if exists public.connections_unique;

create unique index connections_unique
  on public.connections (user_id, kind, account_id, label);

-- ---------- update foreign key ------------------------------------------------
-- The FK already exists: foreign key (account_id, user_id) references accounts (id, user_id) on delete cascade

-- ---------- app_meta schema version bump --------------------------------------
update public.app_meta set value = '20' where key = 'schema_version';