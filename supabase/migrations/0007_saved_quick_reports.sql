-- Saved questions, a quick practice set, and reports of wrong questions.
create table if not exists public.saved_questions (
  student_id uuid not null references public.students on delete cascade, question_id text not null references public.questions on delete cascade,
  created_at timestamptz not null default now(), primary key (student_id, question_id));
create index if not exists saved_question on public.saved_questions (question_id);
create table if not exists public.question_reports (
  id bigint generated always as identity primary key, student_id uuid references public.students on delete set null, question_id text not null references public.questions on delete cascade,
  kind text not null check (kind in ('answer','text','voice')), note text, created_at timestamptz not null default now(), resolved_at timestamptz, unique (student_id, question_id));
create index if not exists reports_question on public.question_reports (question_id);
do $$ declare t text; begin
  foreach t in array array['saved_questions','question_reports'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('create policy admin_all on public.%I for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
  end loop; end $$;

create or replace function public.set_saved(p_secret text, p_question text, p_on boolean) returns void language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); begin
  if not p_on then delete from public.saved_questions where student_id = s and question_id = p_question; return; end if;
  if not exists (select 1 from public.questions q where q.id = p_question and private.vis(q)) then raise exception 'unknown question'; end if;
  if (select count(*) from public.saved_questions where student_id = s) >= 500 then raise exception 'too many saved'; end if;
  insert into public.saved_questions (student_id, question_id) values (s, p_question) on conflict do nothing; end $$;

create or replace function public.get_saved(p_secret text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); r jsonb; begin
  with l as (select q as q, v.created_at as ts from public.saved_questions v join public.questions q on q.id = v.question_id where v.student_id = s and private.vis(q) order by v.created_at desc limit 100)
  select jsonb_build_object('questions', coalesce((select jsonb_agg(private.q_json(l.q) order by l.ts desc) from l), '[]'),
    'passages', coalesce((select jsonb_agg(private.p_json(p)) from public.passages p where p.id in (select (l.q).passage_id from l)), '[]')) into r;
  return r; end $$;

-- ten confirmed grammar questions that stand alone; ones not yet answered right come first, and a repeated question appears once
create or replace function public.get_quick(p_secret text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); r jsonb; begin
  with known as (select distinct q.content_hash h from public.student_answers a join public.student_attempts t on t.id = a.attempt_id join public.questions q on q.id = a.question_id where t.student_id = s and a.is_correct),
  pool as (select distinct on (q.content_hash) q as q, q.content_hash in (select h from known) seen from public.questions q join public.models m on m.id = q.model_id
    where m.section = 'grammar' and q.passage_id is null and q.question_type = 'mcq' and private.ok(q) order by q.content_hash, random()),
  ten as (select q from pool order by seen, random() limit 10)
  select jsonb_build_object('questions', coalesce((select jsonb_agg(private.q_json(ten.q)) from ten), '[]'), 'passages', '[]'::jsonb) into r;
  return r; end $$;

create or replace function public.report_question(p_secret text, p_question text, p_kind text, p_note text default null) returns void language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); begin
  if (select count(*) from public.question_reports where student_id = s and created_at > now() - interval '1 day') >= 30 then raise exception 'too many reports'; end if;
  if not exists (select 1 from public.questions q where q.id = p_question and private.vis(q)) then raise exception 'unknown question'; end if;
  insert into public.question_reports (student_id, question_id, kind, note) values (s, p_question, p_kind, nullif(left(trim(p_note), 300), ''))
    on conflict (student_id, question_id) do update set kind = excluded.kind, note = excluded.note, created_at = now(), resolved_at = null; end $$;

create or replace function public.admin_reports() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin perform private.need_admin();
  return coalesce((select jsonb_agg(x order by (x ->> 'n')::int desc, x ->> 'last' desc) from (
    select jsonb_build_object('id', q.id, 'title', m.title, 'text', q.question_text, 'answer', coalesce(q.verified_answer_label, q.verified_answer_text), 'n', count(*), 'last', max(r.created_at),
      'kinds', jsonb_agg(distinct r.kind), 'notes', coalesce(jsonb_agg(r.note) filter (where r.note is not null), '[]')) x
    from public.question_reports r join public.questions q on q.id = r.question_id join public.models m on m.id = q.model_id where r.resolved_at is null group by q.id, m.title limit 200) y), '[]'); end $$;
create or replace function public.admin_report_done(p_question text) returns void language plpgsql volatile security definer set search_path = '' as $$
begin perform private.need_admin(); update public.question_reports set resolved_at = now() where question_id = p_question and resolved_at is null; end $$;

revoke execute on function public.set_saved(text,text,boolean), public.get_saved(text), public.get_quick(text), public.report_question(text,text,text,text), public.admin_reports(), public.admin_report_done(text) from public, anon, authenticated;
grant execute on function public.set_saved(text,text,boolean), public.get_saved(text), public.get_quick(text), public.report_question(text,text,text,text) to anon, authenticated;
grant execute on function public.admin_reports(), public.admin_report_done(text) to authenticated;

-- the dashboard also lists what is saved
do $$ declare src text; a text := E'    ''completed'', (select count(distinct'; begin
  select prosrc into src from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'get_dashboard';
  if position('''saved'', coalesce' in src) > 0 then return; end if;
  if position(a in src) = 0 then raise exception 'unexpected function body'; end if;
  src := replace(src, a, E'    ''saved'', coalesce((select jsonb_agg(question_id) from public.saved_questions where student_id = s), ''[]''),\n' || a);
  execute 'create or replace function public.get_dashboard(p_secret text) returns jsonb language plpgsql volatile security definer set search_path = '''' as ' || quote_literal(src);
end $$;
