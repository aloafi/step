-- Learning mode only: the answer of one question of an open learning attempt, asked for when the student has picked an option,
-- so "check" shows at once while the answer itself is being saved. Exam attempts are refused.
create or replace function public.peek(p_secret text, p_attempt uuid, p_question text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); t public.student_attempts; q public.questions; begin
  select * into t from public.student_attempts where id = p_attempt and student_id = s and completed_at is null and mode = 'learning';
  if t.id is null then raise exception 'attempt closed'; end if;
  select * into q from public.questions where id = p_question and question_type = 'mcq' and (t.model_id is null or model_id = t.model_id);
  if q.id is null or not private.vis(q) then raise exception 'unknown question'; end if;
  return private.reveal(q); end $$;
revoke execute on function public.peek(text, uuid, text) from public;
grant execute on function public.peek(text, uuid, text) to anon, authenticated;
