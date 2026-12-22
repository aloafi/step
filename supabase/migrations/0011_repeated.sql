-- The same question appears in many models. Every question now carries in how many ('n'), and the most repeated ones make a practice set.
create or replace function private.q_json(q public.questions) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', q.id, 'm', q.model_id, 'p', q.passage_id, 'type', q.question_type, 'text', q.question_text, 'lang', q.lang, 'ok', private.ok(q),
    'n', (select count(distinct x.model_id) from public.questions x where x.content_hash = q.content_hash and x.verification_status <> 'REJECTED'),
    'opts', coalesce((select jsonb_agg(jsonb_build_object('l', o.option_label, 't', o.option_text) order by o.option_order) from public.options o where o.question_id = q.id), '[]')) $$;

create or replace function public.get_repeated(p_secret text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); r jsonb; begin
  with known as (select distinct q.content_hash h from public.student_answers a join public.student_attempts t on t.id = a.attempt_id join public.questions q on q.id = a.question_id where t.student_id = s and a.is_correct),
  many as (select q.content_hash h, count(distinct q.model_id) n, min(q.id) id from public.questions q join public.models m on m.id = q.model_id
    where m.section in ('grammar', 'reading') and q.question_type = 'mcq' and private.ok(q) group by q.content_hash having count(distinct q.model_id) >= 3),
  top as (select id, n, h in (select h from known) seen from many order by 3, n desc, id limit 20)
  select jsonb_build_object('questions', coalesce((select jsonb_agg(private.q_json(q) order by top.seen, top.n desc, q.id) from top join public.questions q on q.id = top.id), '[]'),
    'passages', coalesce((select jsonb_agg(private.p_json(p)) from public.passages p where p.id in (select q.passage_id from top join public.questions q on q.id = top.id)), '[]')) into r;
  return r; end $$;
revoke execute on function public.get_repeated(text) from public;
grant execute on function public.get_repeated(text) to anon, authenticated;
notify pgrst, 'reload schema';
