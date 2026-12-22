-- Answers given in mixed sets (quick, saved, mistakes) count for the model each question belongs to.
do $$ declare src text; a int; b int; begin
  select prosrc into strict src from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'get_dashboard';
  if position('full join' in src) > 0 then return; end if;
  a := position('    ''models'', coalesce(' in src); b := position('    ''passages'', coalesce(' in src);
  if a = 0 or b <= a then raise exception 'unexpected function body'; end if;
  src := left(src, a - 1) || $m$    'models', coalesce((select jsonb_object_agg(mid, jsonb_build_object('done', done, 'attempts', attempts)) from (
        select coalesce(d.mid, t.mid) mid, coalesce(d.done, 0) done, coalesce(t.attempts, 0) attempts
        from (select q.model_id mid, count(distinct a.question_id) done from a join public.questions q on q.id = a.question_id group by q.model_id) d
        full join (select t.model_id mid, count(*) filter (where t.completed_at is not null and not t.abandoned) attempts from public.student_attempts t where t.student_id = s and t.model_id is not null group by t.model_id) t on t.mid = d.mid) x), '{}'),
$m$ || substr(src, b);
  execute 'create or replace function public.get_dashboard(p_secret text) returns jsonb language plpgsql volatile security definer set search_path = '''' as ' || quote_literal(src);
end $$;
