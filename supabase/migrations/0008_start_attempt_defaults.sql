-- A form post leaves empty values out, so a set without a model needs p_model to have a default. The body is unchanged.
do $$ declare src text; begin
  select prosrc into strict src from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'start_attempt';
  execute 'create or replace function public.start_attempt(p_secret text, p_model text default null, p_mode text default ''learning'', p_passage text default null, p_fresh boolean default false) returns jsonb language plpgsql volatile security definer set search_path = '''' as ' || quote_literal(src);
end $$;
notify pgrst, 'reload schema';
