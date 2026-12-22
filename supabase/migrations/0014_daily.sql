-- The daily challenge: ten grammar questions, the same for every student that day (Riyadh time), one attempt each.
create table if not exists private.daily_sets (day date primary key, question_ids text[] not null);
alter table private.daily_sets enable row level security;
revoke all on private.daily_sets from public, anon, authenticated;
alter table public.student_attempts add column if not exists day date;
create unique index if not exists one_daily_attempt on public.student_attempts (student_id, day) where day is not null;
create index if not exists daily_finishers on public.student_attempts (day) where day is not null and completed_at is not null;

-- the first visitor of the day fixes the set; nothing from the last ninety days comes back while there are other questions
create or replace function private.daily_set(p_day date) returns text[] language plpgsql volatile security definer set search_path = '' as $$
declare ids text[]; begin
  select question_ids into ids from private.daily_sets where day = p_day; if ids is not null then return ids; end if;
  with used as (select distinct q.content_hash h from private.daily_sets d join public.questions q on q.id = any (d.question_ids) where d.day >= p_day - 90),
  pool as (select distinct on (q.content_hash) q.id, q.content_hash h from public.questions q join public.models m on m.id = q.model_id
    where m.section = 'grammar' and q.passage_id is null and q.question_type = 'mcq' and private.ok(q) and length(q.question_text) < 260 order by q.content_hash, q.id)
  select array_agg(id) into ids from (select id from pool order by h in (select h from used), md5(h || p_day::text) limit 10) z;
  insert into private.daily_sets values (p_day, ids) on conflict (day) do nothing;
  select question_ids into ids from private.daily_sets where day = p_day; return ids; end $$;
revoke execute on function private.daily_set(date) from public;

-- today's attempt; once finished, also how it compares with everybody else who finished today
create or replace function public.get_daily(p_secret text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); d date := (now() at time zone 'Asia/Riyadh')::date; t public.student_attempts; ids text[]; begin
  select * into t from public.student_attempts where student_id = s and day = d;
  if t.id is null then
    ids := private.daily_set(d);
    insert into public.student_attempts (student_id, mode, total_questions, question_ids, day) values (s, 'learning', cardinality(ids), ids, d) on conflict (student_id, day) where day is not null do nothing;
    select * into t from public.student_attempts where student_id = s and day = d;
  end if;
  return jsonb_build_object('id', t.id, 'day', t.day, 'time', t.time_spent_sec, 'done', t.completed_at is not null, 'correct', t.correct_count,
    'answers', coalesce((select jsonb_object_agg(question_id, jsonb_build_object('o', selected_option, 'c', is_correct)) from public.student_answers where attempt_id = t.id), '{}'),
    'questions', (select jsonb_agg(private.q_json(q) order by array_position(t.question_ids, q.id)) from public.questions q where q.id = any (t.question_ids)))
    || case when t.completed_at is null then '{}'::jsonb else (select jsonb_build_object('others', count(*), 'below', count(*) filter (where (x.correct_count, -x.time_spent_sec) < (t.correct_count, -t.time_spent_sec)))
      from public.student_attempts x where x.day = d and x.completed_at is not null and x.unanswered_count = 0 and x.id <> t.id) end; end $$;
revoke execute on function public.get_daily(text) from public;
grant execute on function public.get_daily(text) to anon, authenticated;

-- the other functions learn to leave the daily attempt alone
create or replace function private.patch(p_fn text, p_from text, p_to text, p_times int) returns void language plpgsql volatile set search_path = '' as $$
declare o oid; def text; n int; begin
  select p.oid into strict o from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = p_fn;
  def := pg_catalog.pg_get_functiondef(o); if position(p_to in def) > 0 then return; end if;
  n := (length(def) - length(replace(def, p_from, ''))) / length(p_from); if n <> p_times then raise exception '% : found % times, expected %', p_fn, n, p_times; end if;
  execute replace(def, p_from, p_to); end $$;
select private.patch('get_mock', 'question_ids is not null and completed_at is null', 'question_ids is not null and day is null and completed_at is null', 2);
select private.patch('start_attempt', 'passage_id is not distinct from p_passage and completed_at is null', 'passage_id is not distinct from p_passage and question_ids is null and completed_at is null', 2);
select private.patch('get_result', '''mock'', t.question_ids is not null,', '''mock'', t.question_ids is not null and t.day is null, ''day'', t.day,', 1);
select private.patch('get_dashboard', '    ''words'', (select count(*)', '    ''daily'', (select string_agg(case when y.is_correct then ''1'' else ''0'' end, '''' order by k.n) from public.student_attempts t cross join lateral unnest(t.question_ids) with ordinality k(id, n) left join public.student_answers y on y.attempt_id = t.id and y.question_id = k.id where t.student_id = s and t.day = (now() at time zone ''Asia/Riyadh'')::date and t.completed_at is not null),
    ''words'', (select count(*)', 1);
drop function private.patch(text, text, text, int);
notify pgrst, 'reload schema';
