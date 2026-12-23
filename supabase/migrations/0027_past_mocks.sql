-- The last mock exams of a student, oldest first, with the right answers of each part.
create or replace function public.get_mocks(p_secret text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student_seen(p_secret); begin
  return coalesce((select jsonb_agg(to_jsonb(z) - 'completed_at' order by z.completed_at) from (
    select t.id, t.total_questions size, t.time_spent_sec secs, (now() at time zone 'Asia/Riyadh')::date - (t.completed_at at time zone 'Asia/Riyadh')::date ago, t.completed_at,
      (select count(*) from public.student_answers a join public.questions q on q.id = a.question_id join public.models m on m.id = q.model_id where a.attempt_id = t.id and a.is_correct and m.section = 'reading') r,
      (select count(*) from public.student_answers a join public.questions q on q.id = a.question_id join public.models m on m.id = q.model_id where a.attempt_id = t.id and a.is_correct and m.section = 'grammar') g
    from public.student_attempts t where t.student_id = s and t.mode = 'exam' and t.model_id is null and t.question_ids is not null and t.day is null and t.completed_at is not null and not t.abandoned
    order by t.completed_at desc limit 8) z), '[]'); end $$;
revoke execute on function public.get_mocks(text) from public;
grant execute on function public.get_mocks(text) to anon, authenticated;
notify pgrst, 'reload schema';
