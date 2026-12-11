-- The worker authenticates as service_role, which bypasses RLS but still needs
-- table privileges. Stock Supabase grants those via default privileges; this
-- project's database does not (proved by run_requests needing explicit grants
-- for authenticated too), so the worker's first table touch failed with
-- "permission denied for table accounts [42501] (HTTP 403)".
--
-- Grant the role explicitly AND set default privileges so every future table
-- is covered without another migration.

grant select, insert, update, delete on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

alter default privileges in schema public
  grant select, insert, update, delete on tables to service_role;

alter default privileges in schema public
  grant all on sequences to service_role;
