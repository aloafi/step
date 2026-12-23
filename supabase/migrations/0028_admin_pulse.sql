-- What the owner wants to know at a glance: who studied in the last two weeks, how much, and which questions beat the students.
create or replace function public.admin_pulse() returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare today date := (now() at time zone 'Asia/Riyadh')::date; begin
  perform private.need_admin();
  return (with w as (select t.student_id s, (a.answered_at at time zone 'Asia/Riyadh')::date d, a.question_id q, a.is_correct c from public.student_answers a join public.student_attempts t on t.id = a.attempt_id),
    v as (select student_id s, (last_reviewed_at at time zone 'Asia/Riyadh')::date d from public.vocabulary_progress),
    days as (select today - 13 + i d from pg_catalog.generate_series(0, 13) i)
  select jsonb_build_object(
    'days', (select jsonb_agg(jsonb_build_object('d', to_char(days.d, 'DD/MM'), 'students', (select count(distinct z.s) from (select s from w where w.d = days.d union all select s from v where v.d = days.d) z),
      'answers', (select count(*) from w where w.d = days.d) + (select count(*) from v where v.d = days.d)) order by days.d) from days),
    'new', (select count(*) from public.students s where (s.created_at at time zone 'Asia/Riyadh')::date = today and exists (select 1 from w where w.s = s.id)),
    'hard', coalesce((select jsonb_agg(to_jsonb(h)) from (select g.id, m.title, g.text, g.n, g.ok from (
        select min(q.id) id, min(left(q.question_text, 220)) as text, count(*) n, round(100.0 * count(*) filter (where w.c) / count(*)) ok from w join public.questions q on q.id = w.q where w.c is not null group by q.content_hash having count(*) >= 5) g
      join public.questions q on q.id = g.id join public.models m on m.id = q.model_id where g.ok < 70 order by g.ok, g.n desc limit 12) h), '[]'))); end $$;
revoke execute on function public.admin_pulse() from public, anon;
grant execute on function public.admin_pulse() to authenticated;
notify pgrst, 'reload schema';
