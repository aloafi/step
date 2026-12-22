-- Adds 'words': how many words the student knows, for the Synonyms card. Everything else is unchanged.
create or replace function public.get_dashboard(p_secret text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); r jsonb; begin
  with a as (select sa.*, t.model_id from public.student_answers sa join public.student_attempts t on t.id = sa.attempt_id where t.student_id = s),
  days as (select distinct (answered_at at time zone 'Asia/Riyadh')::date d from a union select distinct (last_reviewed_at at time zone 'Asia/Riyadh')::date from public.vocabulary_progress where student_id = s),
  runs as (select d, d - (row_number() over (order by d))::int g from days),
  streak as (select count(*) n, max(d) last from runs group by g order by max(d) desc limit 1)
  select jsonb_build_object(
    'solved', (select count(*) from a where is_correct is not null), 'correct', (select count(*) from a where is_correct),
    'streak', coalesce((select case when last >= (now() at time zone 'Asia/Riyadh')::date - 1 then n else 0 end from streak), 0),
    'today', exists (select 1 from days where d = (now() at time zone 'Asia/Riyadh')::date),
    'week', (select jsonb_agg(coalesce(c.n, 0) order by g.d) from pg_catalog.generate_series(0, 6) g(d) left join (
        select z.dt, count(*) n from (select (answered_at at time zone 'Asia/Riyadh')::date as dt from a union all select (last_reviewed_at at time zone 'Asia/Riyadh')::date from public.vocabulary_progress where student_id = s) z group by z.dt) c
        on c.dt = (now() at time zone 'Asia/Riyadh')::date - 6 + g.d),
    'words', (select count(*) from public.vocabulary_progress where student_id = s and mastery_level > 0),
    'completed', (select count(distinct model_id) from public.student_attempts where student_id = s and completed_at is not null and passage_id is null and model_id is not null and not abandoned),
    'models', coalesce((select jsonb_object_agg(model_id, jsonb_build_object('done', done, 'attempts', attempts)) from (
        select t.model_id, (select count(distinct a.question_id) from a where a.question_id like t.model_id || '-%') done, count(*) filter (where t.completed_at is not null and not t.abandoned) attempts
        from public.student_attempts t where t.student_id = s and t.model_id is not null group by t.model_id) x), '{}'),
    'passages', coalesce((select jsonb_object_agg(passage_id, n) from (select q.passage_id, count(distinct a.question_id) n from a join public.questions q on q.id = a.question_id where q.passage_id is not null group by 1) y), '{}'),
    'mistakes', (select count(*) from (select distinct on (question_id) is_correct from a where is_correct is not null order by question_id, answered_at desc) z where not is_correct),
    'last', (select jsonb_build_object('model', t.model_id, 'title', m.title, 'section', m.section, 'mode', t.mode, 'passage', t.passage_id, 'answered', (select count(*) from public.student_answers x where x.attempt_id = t.id), 'total', t.total_questions)
        from public.student_attempts t join public.models m on m.id = t.model_id where t.student_id = s and t.completed_at is null and exists (select 1 from public.student_answers x where x.attempt_id = t.id) order by t.updated_at desc limit 1)) into r;
  return r; end $$;
