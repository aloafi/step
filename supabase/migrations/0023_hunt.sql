-- Find the answer in the passage: five questions from five passages, each with the one sentence that holds its answer. Wrong ones come first, then new ones.
-- Questions about a word's meaning or the writer's intention are left out: finding their sentence is not the point of them.
create or replace function public.get_hunt(p_secret text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); r jsonb; begin
  with l as (select distinct on (q.content_hash) q.content_hash h, a.is_correct c from public.student_answers a join public.student_attempts t on t.id = a.attempt_id join public.questions q on q.id = a.question_id
      where t.student_id = s and a.is_correct is not null and q.clue is not null order by q.content_hash, a.answered_at desc),
  pool as (select distinct on (q.content_hash) q as q, p.passage_text as txt, case when l.c is null then 1 when l.c then 2 else 0 end as rank from public.questions q join public.passages p on p.id = q.passage_id left join l on l.h = q.content_hash
      where q.clue is not null and q.question_type = 'mcq' and private.ok(q) and length(q.clue) between 25 and 330
        and q.question_text !~* '\m(meaning|means?|replace|words?|phrases?|expressions?|opinion|fact|statement|which paragraph|why does the (writer|author)|summarizes)\M' order by q.content_hash, random()),
  one as (select distinct on (md5(txt)) q, rank from pool order by md5(txt), rank, random()),
  five as (select q from one order by rank, random() limit 5)
  select jsonb_build_object('questions', coalesce((select jsonb_agg(private.q_json(five.q) || jsonb_build_object('clue', (five.q).clue) order by length((five.q).clue)) from five), '[]'),
    'passages', coalesce((select jsonb_agg(private.p_json(p)) from public.passages p where p.id in (select (five.q).passage_id from five)), '[]')) into r;
  return r; end $$;
revoke execute on function public.get_hunt(text) from public;
grant execute on function public.get_hunt(text) to anon, authenticated;
notify pgrst, 'reload schema';
