-- The queue route embeds video_metrics through its foreign key:
--   .select("...,video_metrics(views,likes)")
-- That relationship only resolves if the FK exists. Drift (table created
-- before its constraint, e.g. by a partial bundle apply) leaves the table in
-- place without the FK, and PostgREST then returns
--   PGRST200 "Could not find a relationship between 'videos' and 'video_metrics'"
-- on every queue load — permanently, until the FK exists.
--
-- Idempotent: only adds the constraint when it is genuinely missing.

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conrelid = 'public.video_metrics'::regclass
      and contype = 'f'
      and confrelid = 'public.videos'::regclass
  ) then
    alter table public.video_metrics
      add constraint video_metrics_video_id_user_id_fkey
      foreign key (video_id, user_id) references public.videos (id, user_id)
      on delete cascade;
  end if;
end $$;
