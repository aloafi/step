-- Ten quick questions that learn about the student: up to five from the topics that go wrong, and the rest from the topics least is known about, one question each. A first round touches ten different topics, a second the other eleven, so the skill map fills by itself.
create or replace function public.get_quick(p_secret text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); r jsonb; begin
  with lv as materialized (select l.skill, l.n, l.c from private.levels(s) l),
  known as (select distinct q.content_hash h from public.student_answers a join public.student_attempts t on t.id = a.attempt_id join public.questions q on q.id = a.question_id where t.student_id = s and a.is_correct),
  weak as (select lv.skill from lv where lv.c < lv.n * 0.8 order by lv.c::numeric / lv.n, lv.n desc, random() limit 3),
  pool as (select distinct on (q.content_hash) q.id, coalesce(k.skill, '') skill, q.content_hash in (select h from known) seen from public.questions q join public.models m on m.id = q.model_id left join private.q_skills k on k.content_hash = q.content_hash
    where m.section = 'grammar' and q.passage_id is null and q.question_type = 'mcq' and private.ok(q) order by q.content_hash, random()),
  one as (select pool.id from pool where pool.skill in (select skill from weak) and not pool.seen order by random() limit 5),
  spread as (select pool.id, pool.seen, coalesce(lv.n, 0) n, row_number() over (partition by pool.skill order by pool.seen, random()) k from pool left join lv on lv.skill = pool.skill where pool.id not in (select id from one)),
  two as (select spread.id from spread order by spread.seen, spread.k, spread.n, random() limit 10 - (select count(*) from one))
  select jsonb_build_object('questions', coalesce((select jsonb_agg(private.q_json(q) order by random()) from (select id from one union all select id from two) ten join public.questions q on q.id = ten.id), '[]'), 'passages', '[]'::jsonb) into r;
  return r; end $$;
