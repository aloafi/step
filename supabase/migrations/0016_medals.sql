-- the numbers behind the medals; everything is counted from what is already stored
create or replace function public.get_medals(p_secret text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); r jsonb; begin
  with a as (select sa.question_id, sa.is_correct ok, sa.answered_at t from public.student_attempts x join public.student_answers sa on sa.attempt_id = x.id where x.student_id = s and sa.is_correct is not null),
  days as (select distinct (t at time zone 'Asia/Riyadh')::date d from a union select distinct (last_reviewed_at at time zone 'Asia/Riyadh')::date from public.vocabulary_progress where student_id = s),
  runs as (select d - (row_number() over (order by d))::int g from days),
  done as (select * from public.student_attempts where student_id = s and completed_at is not null and not abandoned)
  select jsonb_build_object(
    'solved', (select count(distinct question_id) from a), 'streak', coalesce((select max(n) from (select count(*) n from runs group by g) z), 0),
    'models', (select count(distinct model_id) from done where model_id is not null and passage_id is null), 'words', (select count(*) from public.vocabulary_progress where student_id = s and mastery_level > 0),
    'perfect', (select count(*) from done where correct_count >= 10 and correct_count = total_questions), 'daily', (select count(*) from done where day is not null and unanswered_count = 0),
    'mock', (select count(*) from done where question_ids is not null and day is null and unanswered_count * 2 <= total_questions), 'skills', (select count(*) from private.levels(s) l where l.n = 10 and l.c >= 9),
    'fixed', (select count(*) from (select question_id from a group by question_id having bool_or(not ok) and (array_agg(ok order by t desc))[1]) z)) into r;
  return r; end $$;
revoke execute on function public.get_medals(text) from public;
grant execute on function public.get_medals(text) to anon, authenticated;
notify pgrst, 'reload schema';
