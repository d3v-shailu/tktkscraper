-- enqueue_video (granted to service_role) calls the internal helper
-- _compute_queue_rank, which is SECURITY INVOKER — the inner call runs with the
-- caller's privileges. 0002 revoked EXECUTE on all schema functions from
-- `public` (which strips the default every role normally inherits,
-- service_role included) and only re-granted the top-level RPCs, so any
-- internal helper called mid-transaction fails with 42501.
--
-- Restore stock Supabase behavior for the backend role only: service_role may
-- execute every function in the schema, now and in the future.
-- anon/authenticated stay least-privilege per the project's convention.

grant execute on all functions in schema public to service_role;

alter default privileges in schema public
  grant execute on functions to service_role;
