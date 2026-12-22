-- STEP MASTER schema. Students never touch tables: they go through the functions
-- below, which never return a correct answer before it is earned.
create extension if not exists pgcrypto with schema extensions;
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create table if not exists private.settings (key text primary key, value text not null);
create table if not exists public.admins (email text primary key check (email = lower(email)), created_at timestamptz not null default now());

create table if not exists public.extraction_jobs (
  id bigint generated always as identity primary key, section text, file_name text not null, file_hash text unique, file_type text,
  status text not null default 'PENDING' check (status in ('PENDING','PROCESSING','DONE','FAILED')),
  total_pages int, processed_pages int not null default 0, error_log text, storage_path text, created_at timestamptz not null default now());

create table if not exists public.models (
  id text primary key, title text not null, section text not null check (section in ('reading','grammar','listening','vocabulary')),
  number int not null, source_file text, source_page int, total_questions int not null default 0, created_at timestamptz not null default now(), unique (section, number));

create table if not exists public.passages (
  id text primary key, model_id text not null references public.models on delete cascade, position int not null, source_label text,
  title_en text, title_ar text, title_origin text not null default 'source' check (title_origin in ('source','generated')),
  passage_text text, audio_url text, source_page int, figures jsonb not null default '[]');
create index if not exists passages_model on public.passages (model_id, position);

create table if not exists public.questions (
  id text primary key, model_id text not null references public.models on delete cascade, passage_id text references public.passages on delete set null,
  position int not null, question_type text not null check (question_type in ('mcq','open')), question_text text not null, lang text not null default 'en',
  translation_ar jsonb, source_file text not null, source_page int not null, source_question_number text, bbox jsonb,
  verified_answer_label text, verified_answer_text text, unverified_text text,
  verification_status text not null check (verification_status in ('AUTO_CONFIRMED','NEEDS_REVIEW','ADMIN_VERIFIED','REJECTED')),
  review_reasons text[] not null default '{}', confidence_score numeric(3,2), source_explanation text, ai_explanation text, content_hash text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  constraint no_unverified_answer check (verification_status <> 'NEEDS_REVIEW' or (verified_answer_label is null and verified_answer_text is null)));
create index if not exists questions_model on public.questions (model_id, position);
create index if not exists questions_passage on public.questions (passage_id);
create index if not exists questions_status on public.questions (verification_status);
create index if not exists questions_hash on public.questions (content_hash);

create table if not exists public.options (
  question_id text not null references public.questions on delete cascade, option_label text not null, source_label text, option_text text not null,
  option_order int not null, is_correct boolean not null default false, underline_detected numeric(3,2), primary key (question_id, option_label));

create table if not exists public.vocabulary_items (
  id text primary key, position int not null, source_file text, source_page int, word text not null, correct_synonym text, meaning_ar text, bbox jsonb,
  verification_status text not null, duplicate_of text, content_hash text);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(), secret_hash text not null unique, created_at timestamptz not null default now(), last_seen timestamptz not null default now());
create table if not exists public.student_attempts (
  id uuid primary key default gen_random_uuid(), student_id uuid not null references public.students on delete cascade,
  model_id text references public.models on delete cascade, passage_id text references public.passages on delete cascade,
  mode text not null check (mode in ('exam','learning')), total_questions int not null default 0, correct_count int, incorrect_count int, unanswered_count int,
  time_spent_sec int not null default 0, abandoned boolean not null default false, started_at timestamptz not null default now(), updated_at timestamptz not null default now(), completed_at timestamptz);
create index if not exists attempts_student on public.student_attempts (student_id, updated_at desc);
create index if not exists attempts_model on public.student_attempts (model_id);
create index if not exists attempts_passage on public.student_attempts (passage_id);
create table if not exists public.student_answers (
  attempt_id uuid not null references public.student_attempts on delete cascade, question_id text not null references public.questions on delete cascade,
  selected_option text, is_correct boolean, answered_at timestamptz not null default now(), primary key (attempt_id, question_id));
create index if not exists answers_question on public.student_answers (question_id);
create table if not exists public.vocabulary_progress (
  student_id uuid not null references public.students on delete cascade, vocab_id text not null references public.vocabulary_items on delete cascade,
  mastery_level int not null default 0, wrong_count int not null default 0, last_reviewed_at timestamptz not null default now(), primary key (student_id, vocab_id));
create index if not exists vocab_progress_item on public.vocabulary_progress (vocab_id);
create table if not exists public.audit_log (
  id bigint generated always as identity primary key, admin_email text not null, question_id text, action text not null, before jsonb, after jsonb, created_at timestamptz not null default now());

-- ---------------------------------------------------------------- access
create or replace function private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users u join public.admins a on a.email = lower(u.email) where u.id = (select auth.uid()) and u.email_confirmed_at is not null) $$;
grant usage on schema private to authenticated;
revoke all on function private.is_admin() from public, anon;
grant execute on function private.is_admin() to authenticated;

do $$ declare t text; begin
  foreach t in array array['admins','extraction_jobs','models','passages','questions','options','vocabulary_items','students','student_attempts','student_answers','vocabulary_progress','audit_log'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('create policy admin_all on public.%I for all to authenticated using ((select private.is_admin())) with check ((select private.is_admin()))', t);
  end loop;
end $$;

insert into storage.buckets (id, name, public, file_size_limit) values ('sources','sources',false,52428800),('audio','audio',true,52428800) on conflict (id) do nothing;
drop policy if exists step_admin_files on storage.objects;
create policy step_admin_files on storage.objects for all to authenticated
  using (bucket_id in ('sources','audio') and (select private.is_admin())) with check (bucket_id in ('sources','audio') and (select private.is_admin()));

-- ---------------------------------------------------------------- helpers
create or replace function private.ok(q public.questions) returns boolean language sql immutable set search_path = '' as $$
  select q.verification_status in ('AUTO_CONFIRMED','ADMIN_VERIFIED') $$;
-- unverified items are shown to students only when the item itself is intact; they are never graded
create or replace function private.vis(q public.questions) returns boolean language sql immutable set search_path = '' as $$
  select q.verification_status in ('AUTO_CONFIRMED','ADMIN_VERIFIED') or (q.verification_status = 'NEEDS_REVIEW' and q.question_type = 'mcq' and length(q.question_text) > 5
    and not (q.review_reasons && array['empty_option','missing_stem','multiple_underlines','too_many_options'])) $$;

create or replace function private.student(p_secret text) returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v uuid; begin
  if p_secret is null or length(p_secret) not between 32 and 128 then raise exception 'bad session'; end if;
  insert into public.students (secret_hash) values (encode(extensions.digest(p_secret, 'sha256'), 'hex'))
    on conflict (secret_hash) do update set last_seen = now() returning id into v;
  return v; end $$;

create or replace function private.q_json(q public.questions) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', q.id, 'm', q.model_id, 'p', q.passage_id, 'type', q.question_type, 'text', q.question_text, 'lang', q.lang, 'ok', private.ok(q),
    'opts', coalesce((select jsonb_agg(jsonb_build_object('l', o.option_label, 't', o.option_text) order by o.option_order) from public.options o where o.question_id = q.id), '[]')) $$;
create or replace function private.p_json(p public.passages) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'n', p.position, 'label', p.source_label, 'en', p.title_en, 'ar', p.title_ar, 'origin', p.title_origin, 'text', p.passage_text, 'audio', p.audio_url, 'figs', p.figures) $$;

-- questions that belong to an attempt; exams use only confirmed multiple choice
create or replace function private.scope(p_model text, p_passage text, p_mode text) returns setof public.questions language sql stable set search_path = '' as $$
  select q.* from public.questions q where q.model_id = p_model and (p_passage is null or q.passage_id = p_passage)
    and case when p_mode = 'exam' then private.ok(q) and q.question_type = 'mcq' else private.vis(q) end $$;

-- ---------------------------------------------------------------- student API
create or replace function public.get_catalog() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'models', (select jsonb_agg(jsonb_build_object('id', m.id, 'section', m.section, 'n', m.number, 'title', m.title, 'q', c.q, 'mcq', c.mcq) order by m.section, m.number)
      from public.models m join lateral (select count(*) filter (where private.vis(q)) q, count(*) filter (where private.ok(q) and q.question_type = 'mcq') mcq from public.questions q where q.model_id = m.id) c on true),
    'vocab', (select count(*) from public.vocabulary_items v where v.duplicate_of is null and v.verification_status in ('AUTO_CONFIRMED','ADMIN_VERIFIED'))) $$;

create or replace function public.get_model(p_id text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', m.id, 'section', m.section, 'n', m.number, 'title', m.title,
    'passages', coalesce((select jsonb_agg(private.p_json(p) order by p.position) from public.passages p where p.model_id = m.id), '[]'),
    'questions', coalesce((select jsonb_agg(private.q_json(q) order by q.position) from public.questions q where q.model_id = m.id and private.vis(q)), '[]'))
  from public.models m where m.id = p_id $$;

create or replace function public.get_dashboard(p_secret text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); r jsonb; begin
  with a as (select sa.*, t.model_id from public.student_answers sa join public.student_attempts t on t.id = sa.attempt_id where t.student_id = s),
  days as (select distinct (answered_at at time zone 'Asia/Riyadh')::date d from a union select distinct (last_reviewed_at at time zone 'Asia/Riyadh')::date from public.vocabulary_progress where student_id = s),
  runs as (select d, d - (row_number() over (order by d))::int g from days),
  streak as (select count(*) n, max(d) last from runs group by g order by max(d) desc limit 1)
  select jsonb_build_object(
    'solved', (select count(*) from a where is_correct is not null), 'correct', (select count(*) from a where is_correct),
    'streak', coalesce((select case when last >= (now() at time zone 'Asia/Riyadh')::date - 1 then n else 0 end from streak), 0),
    'today', exists (select 1 from days where d = (now() at time zone 'Asia/Riyadh')::date),
    'completed', (select count(distinct model_id) from public.student_attempts where student_id = s and completed_at is not null and passage_id is null and model_id is not null and not abandoned),
    'models', coalesce((select jsonb_object_agg(model_id, jsonb_build_object('done', done, 'attempts', attempts)) from (
        select t.model_id, (select count(distinct a.question_id) from a where a.question_id like t.model_id || '-%') done, count(*) filter (where t.completed_at is not null and not t.abandoned) attempts
        from public.student_attempts t where t.student_id = s and t.model_id is not null group by t.model_id) x), '{}'),
    'passages', coalesce((select jsonb_object_agg(passage_id, n) from (select q.passage_id, count(distinct a.question_id) n from a join public.questions q on q.id = a.question_id where q.passage_id is not null group by 1) y), '{}'),
    'mistakes', (select count(*) from (select distinct on (question_id) is_correct from a where is_correct is not null order by question_id, answered_at desc) z where not is_correct),
    'last', (select jsonb_build_object('model', t.model_id, 'title', m.title, 'section', m.section, 'mode', t.mode, 'passage', t.passage_id, 'answered', (select count(*) from public.student_answers x where x.attempt_id = t.id), 'total', t.total_questions)
        from public.student_attempts t join public.models m on m.id = t.model_id where t.student_id = s and t.completed_at is null and exists (select 1 from public.student_answers x where x.attempt_id = t.id) order by t.updated_at desc limit 1)) into r;
  return r; end $$;

create or replace function public.start_attempt(p_secret text, p_model text, p_mode text, p_passage text default null, p_fresh boolean default false) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); t public.student_attempts; begin
  if p_mode not in ('exam','learning') then raise exception 'bad mode'; end if;
  if p_fresh then update public.student_attempts set completed_at = now(), abandoned = true where student_id = s and mode = p_mode and model_id is not distinct from p_model and passage_id is not distinct from p_passage and completed_at is null; end if;
  select * into t from public.student_attempts where student_id = s and mode = p_mode and model_id is not distinct from p_model and passage_id is not distinct from p_passage and completed_at is null order by updated_at desc limit 1;
  if t.id is null then
    if (select count(*) from public.student_attempts where student_id = s) >= 5000 then raise exception 'too many attempts'; end if;
    insert into public.student_attempts (student_id, model_id, passage_id, mode, total_questions)
      values (s, p_model, p_passage, p_mode, case when p_model is null then 0 else (select count(*) from private.scope(p_model, p_passage, p_mode)) end) returning * into t;
  end if;
  return jsonb_build_object('id', t.id, 'time', t.time_spent_sec, 'answers', coalesce((select jsonb_object_agg(question_id, case when p_mode = 'exam' then jsonb_build_object('o', selected_option) else jsonb_build_object('o', selected_option, 'c', is_correct) end) from public.student_answers where attempt_id = t.id), '{}')); end $$;

create or replace function private.reveal(q public.questions) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('ok', private.ok(q), 'a', q.verified_answer_label, 'text', q.verified_answer_text, 'tr', q.translation_ar, 'src', q.source_explanation, 'ai', q.ai_explanation) $$;

create or replace function public.answer(p_secret text, p_attempt uuid, p_question text, p_option text default null, p_known boolean default null, p_time int default 0) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); t public.student_attempts; q public.questions; c boolean; begin
  select * into t from public.student_attempts where id = p_attempt and student_id = s and completed_at is null;
  if t.id is null then raise exception 'attempt closed'; end if;
  select * into q from public.questions where id = p_question and (t.model_id is null or model_id = t.model_id);
  if q.id is null or not private.vis(q) then raise exception 'unknown question'; end if;
  if p_option is not null and not exists (select 1 from public.options where question_id = q.id and option_label = p_option) then raise exception 'unknown option'; end if;
  update public.student_attempts set updated_at = now(), time_spent_sec = greatest(time_spent_sec, least(p_time, 86400)) where id = t.id;
  if t.mode = 'exam' then
    if p_option is null then delete from public.student_answers where attempt_id = t.id and question_id = q.id;
    else insert into public.student_answers (attempt_id, question_id, selected_option) values (t.id, q.id, p_option) on conflict (attempt_id, question_id) do update set selected_option = excluded.selected_option, answered_at = now(); end if;
    return jsonb_build_object('saved', true);
  end if;
  if q.question_type = 'mcq' then
    if p_option is null then raise exception 'no option'; end if;
    c := case when private.ok(q) then p_option = q.verified_answer_label end;
    insert into public.student_answers (attempt_id, question_id, selected_option, is_correct) values (t.id, q.id, p_option, c) on conflict (attempt_id, question_id) do nothing;
  elsif p_known is not null then
    insert into public.student_answers (attempt_id, question_id, is_correct) values (t.id, q.id, p_known) on conflict (attempt_id, question_id) do nothing; c := p_known;
  end if;
  return private.reveal(q) || jsonb_build_object('c', c); end $$;

create or replace function public.get_result(p_secret text, p_attempt uuid) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); t public.student_attempts; begin
  select * into t from public.student_attempts where id = p_attempt and student_id = s and completed_at is not null;
  if t.id is null then raise exception 'not finished'; end if;
  return jsonb_build_object('mode', t.mode, 'model', t.model_id, 'passage', t.passage_id, 'total', t.total_questions, 'correct', t.correct_count, 'wrong', t.incorrect_count, 'blank', t.unanswered_count, 'time', t.time_spent_sec,
    'items', coalesce((select jsonb_agg(private.q_json(q) || private.reveal(q) || jsonb_build_object('o', a.selected_option, 'c', a.is_correct) order by q.position)
      from public.questions q left join public.student_answers a on a.attempt_id = t.id and a.question_id = q.id
      where case when t.model_id is null then a.question_id is not null else q.id in (select id from private.scope(t.model_id, t.passage_id, t.mode)) end), '[]')); end $$;

create or replace function public.finish_attempt(p_secret text, p_attempt uuid, p_time int default 0) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); t public.student_attempts; n int; begin
  select * into t from public.student_attempts where id = p_attempt and student_id = s;
  if t.id is null then raise exception 'unknown attempt'; end if;
  if t.completed_at is null then
    if t.mode = 'exam' then update public.student_answers a set is_correct = (a.selected_option = q.verified_answer_label) from public.questions q where q.id = a.question_id and a.attempt_id = t.id and private.ok(q); end if;
    n := case when t.model_id is null then (select count(*) from public.student_answers where attempt_id = t.id) else (select count(*) from private.scope(t.model_id, t.passage_id, t.mode)) end;
    update public.student_attempts set completed_at = now(), updated_at = now(), total_questions = n, time_spent_sec = greatest(time_spent_sec, least(p_time, 86400)),
      correct_count = (select count(*) from public.student_answers where attempt_id = t.id and is_correct), incorrect_count = (select count(*) from public.student_answers where attempt_id = t.id and not is_correct),
      unanswered_count = n - (select count(*) from public.student_answers where attempt_id = t.id) where id = t.id;
  end if;
  return public.get_result(p_secret, p_attempt); end $$;

create or replace function public.get_mistakes(p_secret text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); r jsonb; begin
  with l as (select distinct on (sa.question_id) sa.question_id, sa.is_correct, sa.answered_at from public.student_answers sa join public.student_attempts t on t.id = sa.attempt_id
      where t.student_id = s and sa.is_correct is not null order by sa.question_id, sa.answered_at desc),
  w as (select q.* from l join public.questions q on q.id = l.question_id where not l.is_correct and private.vis(q) order by l.answered_at desc limit 40)
  select jsonb_build_object('questions', coalesce((select jsonb_agg(private.q_json(w)) from w), '[]'),
    'passages', coalesce((select jsonb_agg(private.p_json(p)) from public.passages p where p.id in (select passage_id from w)), '[]')) into r;
  return r; end $$;

create or replace function public.get_vocab(p_secret text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); begin
  return (select jsonb_agg(jsonb_build_object('id', v.id, 'w', v.word, 's', v.correct_synonym, 'ar', v.meaning_ar, 'lvl', coalesce(g.mastery_level, 0), 'x', coalesce(g.wrong_count, 0), 'seen', g.vocab_id is not null) order by v.position)
    from public.vocabulary_items v left join public.vocabulary_progress g on g.vocab_id = v.id and g.student_id = s where v.duplicate_of is null and v.verification_status in ('AUTO_CONFIRMED','ADMIN_VERIFIED')); end $$;

create or replace function public.rate_vocab(p_secret text, p_id text, p_ok boolean) returns void language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); begin
  insert into public.vocabulary_progress (student_id, vocab_id, mastery_level, wrong_count) values (s, p_id, p_ok::int, (not p_ok)::int)
  on conflict (student_id, vocab_id) do update set mastery_level = case when p_ok then least(5, public.vocabulary_progress.mastery_level + 1) else 0 end,
    wrong_count = public.vocabulary_progress.wrong_count + (not p_ok)::int, last_reviewed_at = now(); end $$;

-- ---------------------------------------------------------------- admin API
create or replace function private.need_admin() returns text language plpgsql stable security definer set search_path = '' as $$
begin if not private.is_admin() then raise exception 'admins only' using errcode = '42501'; end if; return lower(auth.jwt() ->> 'email'); end $$;

create or replace function public.admin_me() returns boolean language sql stable security definer set search_path = '' as $$ select private.is_admin() $$;

create or replace function public.admin_stats() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin perform private.need_admin();
  return jsonb_build_object('status', (select jsonb_object_agg(verification_status, n) from (select verification_status, count(*) n from public.questions group by 1) a),
    'sections', (select jsonb_agg(jsonb_build_object('section', section, 'models', m, 'questions', n, 'review', r) order by section) from (select m.section, count(distinct m.id) m, count(q.id) n, count(q.id) filter (where q.verification_status = 'NEEDS_REVIEW') r from public.models m join public.questions q on q.model_id = m.id group by 1) b),
    'duplicates', (select coalesce(sum(n - 1), 0) from (select count(*) n from public.questions where verification_status <> 'REJECTED' group by content_hash having count(*) > 1) c),
    'jobs', (select jsonb_agg(to_jsonb(j) order by j.id) from public.extraction_jobs j), 'page_key', (select value from private.settings where key = 'page_key'),
    'students', (select count(*) from public.students), 'audio', (select count(*) from public.passages where audio_url is not null)); end $$;

create or replace function public.admin_list(p_status text default null, p_section text default null, p_model text default null, p_search text default null, p_dup boolean default false, p_offset int default 0) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin perform private.need_admin();
  return (with f as (select q.*, m.title, m.section from public.questions q join public.models m on m.id = q.model_id
      where (p_status is null or q.verification_status = p_status) and (p_section is null or m.section = p_section) and (p_model is null or q.model_id = p_model)
        and (coalesce(p_search, '') = '' or q.id = p_search or strpos(lower(q.question_text), lower(p_search)) > 0)
        and (not p_dup or (q.verification_status <> 'REJECTED' and q.content_hash in (select content_hash from public.questions where verification_status <> 'REJECTED' group by 1 having count(*) > 1))))
    select jsonb_build_object('total', (select count(*) from f), 'rows', coalesce((select jsonb_agg(to_jsonb(x) || jsonb_build_object('options', (select coalesce(jsonb_agg(to_jsonb(o) order by o.option_order), '[]') from public.options o where o.question_id = x.id)))
      from (select * from f order by case when p_dup then content_hash end, model_id, position limit 25 offset p_offset) x), '[]'))); end $$;

create or replace function public.admin_save(p_id text, p jsonb) returns void language plpgsql volatile security definer set search_path = '' as $$
declare who text := private.need_admin(); b jsonb; q public.questions; st text := p ->> 'status'; begin
  select * into q from public.questions where id = p_id for update; if q.id is null then raise exception 'unknown question'; end if;
  b := to_jsonb(q) || jsonb_build_object('options', (select jsonb_agg(to_jsonb(o) order by o.option_order) from public.options o where o.question_id = p_id));
  if st not in ('ADMIN_VERIFIED','NEEDS_REVIEW','REJECTED') then raise exception 'bad status'; end if;
  if p ? 'options' then
    delete from public.options where question_id = p_id;
    insert into public.options (question_id, option_label, option_text, option_order, is_correct, underline_detected)
      select p_id, chr(64 + i::int), o ->> 'text', i, coalesce((p ->> 'answer') = chr(64 + i::int), false), (o ->> 'underline')::numeric from jsonb_array_elements(p -> 'options') with ordinality z(o, i);
  end if;
  if (st = 'ADMIN_VERIFIED' and case when q.question_type = 'mcq' then not exists (select 1 from public.options where question_id = p_id and option_label = p ->> 'answer') else coalesce(p ->> 'answer_text', '') = '' end) then raise exception 'choose the answer first'; end if;
  update public.questions set question_text = coalesce(p ->> 'text', question_text), verified_answer_label = case when st = 'NEEDS_REVIEW' then null else p ->> 'answer' end,
    verified_answer_text = case when st = 'NEEDS_REVIEW' then null else nullif(p ->> 'answer_text', '') end, source_explanation = nullif(p ->> 'source_explanation', ''), ai_explanation = nullif(p ->> 'ai_explanation', ''),
    verification_status = st, updated_at = now() where id = p_id;
  insert into public.audit_log (admin_email, question_id, action, before, after) values (who, p_id, st, b, p); end $$;

create or replace function public.admin_export() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin perform private.need_admin();
  return (select jsonb_agg(jsonb_build_object('id', q.id, 'model', m.title, 'section', m.section, 'passage', p.title_en, 'number', q.source_question_number, 'type', q.question_type, 'question', q.question_text,
    'options', (select jsonb_agg(o.option_text order by o.option_order) from public.options o where o.question_id = q.id), 'answer', coalesce(q.verified_answer_label, q.verified_answer_text), 'status', q.verification_status,
    'source_file', q.source_file, 'source_page', q.source_page) order by m.section, m.number, q.position) from public.questions q join public.models m on m.id = q.model_id left join public.passages p on p.id = q.passage_id
    where q.verification_status in ('AUTO_CONFIRMED','ADMIN_VERIFIED')); end $$;

create or replace function public.admin_add_file(p_name text, p_hash text, p_type text, p_path text, p_section text) returns text language plpgsql volatile security definer set search_path = '' as $$
begin perform private.need_admin();
  if exists (select 1 from public.extraction_jobs where file_hash = p_hash) then return 'duplicate'; end if;
  insert into public.extraction_jobs (file_name, file_hash, file_type, storage_path, section) values (p_name, p_hash, p_type, p_path, p_section); return 'added'; end $$;

create or replace function public.admin_audio(p_passage text, p_url text) returns void language plpgsql volatile security definer set search_path = '' as $$
declare who text := private.need_admin(); begin update public.passages set audio_url = nullif(p_url, '') where id = p_passage;
  insert into public.audit_log (admin_email, action, after) values (who, 'AUDIO', jsonb_build_object('passage', p_passage, 'url', p_url)); end $$;

create or replace function public.admin_passages(p_section text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin perform private.need_admin(); return (select jsonb_agg(jsonb_build_object('id', p.id, 'model', m.title, 'label', coalesce(p.source_label, p.title_en, p.title_ar), 'audio', p.audio_url) order by m.number, p.position) from public.passages p join public.models m on m.id = p.model_id where m.section = p_section); end $$;

-- everything is closed by default; open exactly what each role needs
revoke execute on all functions in schema public from public, anon, authenticated;
revoke execute on all functions in schema private from public, anon;
grant execute on function public.get_catalog(), public.get_model(text), public.get_dashboard(text), public.start_attempt(text,text,text,text,boolean), public.answer(text,uuid,text,text,boolean,int),
  public.get_result(text,uuid), public.finish_attempt(text,uuid,int), public.get_mistakes(text), public.get_vocab(text), public.rate_vocab(text,text,boolean) to anon, authenticated;
grant execute on function public.admin_me(), public.admin_stats(), public.admin_list(text,text,text,text,boolean,int), public.admin_save(text,jsonb), public.admin_export(),
  public.admin_add_file(text,text,text,text,text), public.admin_audio(text,text), public.admin_passages(text) to authenticated;

-- ---------------------------------------------------------------- idempotent import (never overwrites an admin's decision)
create or replace function private.load_bank(b jsonb) returns jsonb language plpgsql volatile set search_path = '' as $$
begin
  create temp table t_m on commit drop as select m from jsonb_array_elements(b -> 'models') m;
  create temp table t_q on commit drop as select m ->> 'id' mid, m ->> 'source_file' f, q from t_m, jsonb_array_elements(m -> 'questions') q
    where not exists (select 1 from public.questions x where x.id = q ->> 'id' and x.verification_status in ('ADMIN_VERIFIED','REJECTED'));
  insert into public.extraction_jobs (section, file_name, file_hash, file_type, status, total_pages, processed_pages)
    select s.key, s.value ->> 'file', s.value ->> 'sha256', 'pdf', 'DONE', (s.value ->> 'pages')::int, (s.value ->> 'pages')::int from jsonb_each(b -> 'sources') s on conflict (file_hash) do nothing;
  insert into public.models (id, title, section, number, source_file, source_page, total_questions)
    select m ->> 'id', m ->> 'title', m ->> 'section', (m ->> 'number')::int, m ->> 'source_file', (m ->> 'source_page')::int, jsonb_array_length(m -> 'questions') from t_m
    on conflict (id) do update set title = excluded.title, total_questions = excluded.total_questions;
  insert into public.passages (id, model_id, position, source_label, title_en, title_ar, title_origin, passage_text, source_page, figures)
    select p ->> 'id', m ->> 'id', (p ->> 'order')::int, p ->> 'source_label', nullif(p ->> 'title_en', ''), nullif(p ->> 'title_ar', ''), p ->> 'title_origin', nullif(p ->> 'text', ''), (p ->> 'source_page')::int, p -> 'figures' from t_m, jsonb_array_elements(m -> 'passages') p
    on conflict (id) do update set title_en = excluded.title_en, title_ar = excluded.title_ar, passage_text = excluded.passage_text, figures = excluded.figures;
  insert into public.questions (id, model_id, passage_id, position, question_type, question_text, lang, translation_ar, source_file, source_page, source_question_number, bbox, verified_answer_label, verified_answer_text, unverified_text, verification_status, review_reasons, confidence_score, content_hash)
    select q ->> 'id', mid, q ->> 'passage_id', (q ->> 'order')::int, q ->> 'type', q ->> 'text', q ->> 'lang', nullif(q -> 'translation', 'null'), f, (q ->> 'source_page')::int, q ->> 'number', q -> 'bbox', q ->> 'answer', q ->> 'answer_text', q ->> 'unverified_text', q ->> 'status',
      array(select jsonb_array_elements_text(q -> 'reasons')), (q ->> 'confidence')::numeric, q ->> 'hash' from t_q
    on conflict (id) do update set passage_id = excluded.passage_id, question_text = excluded.question_text, translation_ar = excluded.translation_ar, verified_answer_label = excluded.verified_answer_label, verified_answer_text = excluded.verified_answer_text,
      unverified_text = excluded.unverified_text, verification_status = excluded.verification_status, review_reasons = excluded.review_reasons, confidence_score = excluded.confidence_score, content_hash = excluded.content_hash, bbox = excluded.bbox;
  delete from public.options where question_id in (select q ->> 'id' from t_q);
  insert into public.options (question_id, option_label, source_label, option_text, option_order, is_correct, underline_detected)
    select q ->> 'id', o ->> 'label', o ->> 'source_label', o ->> 'text', i, (o ->> 'correct')::boolean, (o ->> 'underline')::numeric from t_q, jsonb_array_elements(q -> 'options') with ordinality z(o, i);
  insert into public.vocabulary_items (id, position, source_file, source_page, word, correct_synonym, meaning_ar, bbox, verification_status, duplicate_of, content_hash)
    select v ->> 'id', i, b #>> '{sources,vocabulary,file}', (v ->> 'source_page')::int, v ->> 'word', v ->> 'synonym', v ->> 'ar', v -> 'bbox', v ->> 'status', v ->> 'duplicate_of', v ->> 'hash' from jsonb_array_elements(b -> 'vocabulary') with ordinality z(v, i) on conflict (id) do nothing;
  return jsonb_build_object('models', (select count(*) from public.models), 'passages', (select count(*) from public.passages), 'questions', (select count(*) from public.questions), 'options', (select count(*) from public.options), 'vocab', (select count(*) from public.vocabulary_items));
end $$;
revoke all on function private.load_bank(jsonb) from public, anon, authenticated;
