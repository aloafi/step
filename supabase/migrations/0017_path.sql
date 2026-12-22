-- today's road: how much was practised, how many words were reviewed, how many old mistakes were put right
do $x$ declare o oid; def text; a text := '    ''daily'', (select string_agg('; begin
  select p.oid into strict o from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'get_dashboard';
  def := pg_catalog.pg_get_functiondef(o); if position('''path'', jsonb_build_object' in def) > 0 then return; end if;
  if (length(def) - length(replace(def, a, ''))) / length(a) <> 1 then raise exception 'unexpected get_dashboard()'; end if;
  execute replace(def, a, '    ''path'', jsonb_build_object(
      ''n'', (select count(*) from a where is_correct is not null and (answered_at at time zone ''Asia/Riyadh'')::date = (now() at time zone ''Asia/Riyadh'')::date),
      ''w'', (select count(*) from public.vocabulary_progress where student_id = s and (last_reviewed_at at time zone ''Asia/Riyadh'')::date = (now() at time zone ''Asia/Riyadh'')::date),
      ''f'', (select count(distinct g.question_id) from a g where g.is_correct and (g.answered_at at time zone ''Asia/Riyadh'')::date = (now() at time zone ''Asia/Riyadh'')::date and exists (select 1 from a b where b.question_id = g.question_id and not b.is_correct and b.answered_at < g.answered_at))),
' || a);
end $x$;
