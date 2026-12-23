-- Which rule of its topic a question is about (its place in SKILLS[topic].rules), told by src/lib/fit.ts from the source's answer. /train?s=if&r=4 gives questions of that one rule; a rule with few questions is filled up to five from its topic.
alter table private.q_skills add column if not exists rule smallint;
create or replace function private.load_rules(b jsonb) returns integer language plpgsql volatile set search_path = '' as $$ declare n integer; begin
  update private.q_skills k set rule = w.r from (select distinct on (q.content_hash) q.content_hash h, e.key::smallint r from jsonb_each_text(b) e, unnest(string_to_array(e.value, ' ')) i(id) join public.questions q on q.id = i.id) w where k.content_hash = w.h and k.rule is distinct from w.r;
  get diagnostics n = row_count; return n; end $$;
revoke all on function private.load_rules(jsonb) from public, anon, authenticated;
drop function if exists public.get_skill(text, text);
create or replace function public.get_skill(p_secret text, p_skill text, p_rule integer default null) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); r jsonb; begin
  with last as (select distinct on (q.content_hash) q.content_hash h, a.is_correct ok, a.answered_at t from public.student_attempts t join public.student_answers a on a.attempt_id = t.id join public.questions q on q.id = a.question_id
      where t.student_id = s and a.is_correct is not null order by q.content_hash, a.answered_at desc),
  pool as (select distinct on (q.content_hash) q.id, q.content_hash h, q.passage_id, k.rule is not distinct from p_rule::smallint as it from private.q_skills k join public.questions q on q.content_hash = k.content_hash left join public.passages p on p.id = q.passage_id
      where k.skill = p_skill and q.question_type = 'mcq' and private.ok(q) and (q.passage_id is null or length(p.passage_text) > 200) order by q.content_hash, random()),
  ten as (select pool.id, pool.passage_id from pool left join last on last.h = pool.h order by p_rule is null or pool.it desc, case when last.ok is false then 0 when last.ok is null then 1 else 2 end, last.t, random()
      limit case when p_rule is null then 10 else least(10, greatest(5, (select count(*) from pool where it))) end)
  select jsonb_build_object('questions', coalesce((select jsonb_agg(private.q_json(q) order by ten.passage_id nulls first, q.position) from ten join public.questions q on q.id = ten.id), '[]'),
    'passages', coalesce((select jsonb_agg(private.p_json(p) order by p.id) from public.passages p where p.id in (select passage_id from ten)), '[]')) into r;
  return r; end $$;
revoke execute on function public.get_skill(text, text, integer) from public;
grant execute on function public.get_skill(text, text, integer) to anon, authenticated;
notify pgrst, 'reload schema';
