-- 0017: fix "permission denied for view org_usage" on the billing page.
--
-- 0004 created public.org_usage but never granted SELECT on it, and this
-- database is default-revoke (0001 revokes all from authenticated), so the
-- billing API failed for every signed-in user with:
--   permission denied for view org_usage
-- The view is security_invoker, so the caller's RLS on organizations still
-- scopes the row to orgs they belong to. Purely additive.

grant select on public.org_usage to authenticated;
