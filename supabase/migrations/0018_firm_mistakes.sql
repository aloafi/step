-- A mistake is not over after one right answer: three days later it comes back once more. Two right answers since the last wrong one close it.
create or replace function private.open_mistakes(p_student uuid) returns table (question_id text, wrong boolean, t timestamptz) language sql stable set search_path = '' as $$
  with a as (select x.question_id, x.is_correct ok, x.answered_at t from public.student_attempts y join public.student_answers x on x.attempt_id = y.id where y.student_id = p_student and x.is_correct is not null),
  l as (select a.question_id, max(a.t) filter (where not a.ok) bad, max(a.t) t from a group by a.question_id having bool_or(not a.ok)),
  c as (select l.question_id, l.t, l.bad = l.t wrong, (select count(*) from a where a.question_id = l.question_id and a.ok and a.t > l.bad) n from l)
  select c.question_id, c.wrong, c.t from c where c.wrong or (c.n = 1 and c.t < now() - interval '3 days') $$;
revoke execute on function private.open_mistakes(uuid) from public;

create or replace function public.get_mistakes(p_secret text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); r jsonb; begin
  with w as (select q.*, m.wrong, m.t from private.open_mistakes(s) m join public.questions q on q.id = m.question_id where private.vis(q) order by m.wrong desc, m.t desc limit 40)
  select jsonb_build_object('questions', coalesce((select jsonb_agg(private.q_json(q) || jsonb_build_object('again', not w.wrong) order by w.wrong desc, w.t desc) from w join public.questions q on q.id = w.id), '[]'),
    'passages', coalesce((select jsonb_agg(private.p_json(p)) from public.passages p where p.id in (select passage_id from w)), '[]')) into r;
  return r; end $$;

do $x$ declare o oid; def text; was text; begin
  select p.oid into strict o from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'get_dashboard';
  def := pg_catalog.pg_get_functiondef(o); was := def;
  def := replace(def, '''mistakes'', (select count(*) from (select distinct on (question_id) is_correct from a where is_correct is not null order by question_id, answered_at desc) z where not is_correct)', '''mistakes'', (select count(*) from private.open_mistakes(s) z join public.questions q on q.id = z.question_id where private.vis(q))');
  if def = was then if position('open_mistakes' in was) = 0 then raise exception 'unexpected get_dashboard()'; end if; else execute def; end if;
  -- a model counts for the medal once at least half of it was answered
  select p.oid into strict o from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'get_medals';
  def := pg_catalog.pg_get_functiondef(o); was := def;
  def := replace(def, 'where model_id is not null and passage_id is null)', 'where model_id is not null and passage_id is null and unanswered_count * 2 <= total_questions)');
  if def = was then if position('passage_id is null and unanswered_count' in was) = 0 then raise exception 'unexpected get_medals()'; end if; else execute def; end if;
end $x$;
notify pgrst, 'reload schema';
