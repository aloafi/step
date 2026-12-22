-- A mock exam: whole reading passages and grammar questions in the weights of the real test (40 to 30), kept as one attempt with its own list of questions.
-- Listening is left out: the source has no recordings, so its questions cannot be answered from the page.
alter table public.student_attempts add column if not exists question_ids text[];

do $$ declare src text; was text; begin
  select prosrc into strict src from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'answer';
  if position('question_ids' in src) = 0 then
    was := src; src := replace(src, 'if q.id is null or not private.vis(q) then', 'if q.id is null or not private.vis(q) or (t.question_ids is not null and q.id <> all (t.question_ids)) then');
    if src = was then raise exception 'unexpected answer()'; end if;
    execute 'create or replace function public.answer(p_secret text, p_attempt uuid, p_question text, p_option text default null, p_known boolean default null, p_time int default 0) returns jsonb language plpgsql volatile security definer set search_path = '''' as ' || quote_literal(src);
  end if;
  select prosrc into strict src from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'finish_attempt';
  if position('question_ids' in src) = 0 then
    was := src; src := replace(src, 'n := case when t.model_id is null', 'n := case when t.question_ids is not null then cardinality(t.question_ids) when t.model_id is null');
    if src = was then raise exception 'unexpected finish_attempt()'; end if;
    execute 'create or replace function public.finish_attempt(p_secret text, p_attempt uuid, p_time int default 0) returns jsonb language plpgsql volatile security definer set search_path = '''' as ' || quote_literal(src);
  end if;
  select prosrc into strict src from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'get_result';
  if position('question_ids' in src) = 0 then
    was := src; src := replace(src, 'where case when t.model_id is null', 'where case when t.question_ids is not null then q.id = any (t.question_ids) when t.model_id is null');
    if src = was then raise exception 'unexpected get_result()'; end if;
    was := src; src := replace(src, 'order by q.position)', 'order by array_position(t.question_ids, q.id), q.position)');
    if src = was then raise exception 'unexpected get_result()'; end if;
    was := src; src := replace(src, '''model'', t.model_id,', '''model'', t.model_id, ''mock'', t.question_ids is not null,');
    if src = was then raise exception 'unexpected get_result()'; end if;
    execute 'create or replace function public.get_result(p_secret text, p_attempt uuid) returns jsonb language plpgsql volatile security definer set search_path = '''' as ' || quote_literal(src);
  end if;
end $$;

-- without a size: the unfinished one, or null. With a size: a new one.
create or replace function public.get_mock(p_secret text, p_size int default null) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); t public.student_attempts; ids text[] := '{}'; more text[]; hashes text[] := '{}'; hs text[]; texts text[] := '{}'; k text; need int; r record; begin
  if p_size is null then
    select * into t from public.student_attempts where student_id = s and question_ids is not null and completed_at is null order by updated_at desc limit 1;
    if t.id is null then return null; end if;
  else
    if p_size not in (21, 70) then raise exception 'bad size'; end if;
    if (select count(*) from public.student_attempts where student_id = s) >= 5000 then raise exception 'too many attempts'; end if;
    update public.student_attempts set completed_at = now(), abandoned = true where student_id = s and question_ids is not null and completed_at is null;
    need := p_size * 4 / 7;
    for r in select p.id, p.passage_text from public.passages p join public.models m on m.id = p.model_id where m.section = 'reading' and length(p.passage_text) > 200 order by random() loop
      k := md5(left(regexp_replace(lower(r.passage_text), '[^a-z]', '', 'g'), 80));
      select array_agg(q.id order by q.position), array_agg(q.content_hash) into more, hs from public.questions q where q.passage_id = r.id and q.question_type = 'mcq' and private.ok(q);
      continue when coalesce(cardinality(more), 0) < 2 or k = any (texts) or hs && hashes;
      texts := texts || k; hashes := hashes || hs; ids := ids || more[1 : need - cardinality(ids)];
      exit when cardinality(ids) >= need;
    end loop;
    ids := ids || array(select id from (select distinct on (q.content_hash) q.id from public.questions q join public.models m on m.id = q.model_id
      where m.section = 'grammar' and q.passage_id is null and q.question_type = 'mcq' and private.ok(q) order by q.content_hash, random()) g order by random() limit p_size - need);
    insert into public.student_attempts (student_id, mode, total_questions, question_ids) values (s, 'exam', cardinality(ids), ids) returning * into t;
  end if;
  return jsonb_build_object('id', t.id, 'time', t.time_spent_sec, 'size', cardinality(t.question_ids),
    'answers', coalesce((select jsonb_object_agg(question_id, jsonb_build_object('o', selected_option)) from public.student_answers where attempt_id = t.id), '{}'),
    'questions', (select jsonb_agg(private.q_json(q) order by array_position(t.question_ids, q.id)) from public.questions q where q.id = any (t.question_ids)),
    'passages', coalesce((select jsonb_agg(private.p_json(p) order by array_position(t.question_ids, f.id)) from (select passage_id, (array_agg(id order by array_position(t.question_ids, id)))[1] id from public.questions where id = any (t.question_ids) and passage_id is not null group by passage_id) f join public.passages p on p.id = f.passage_id), '[]')); end $$;
revoke execute on function public.get_mock(text, int) from public;
grant execute on function public.get_mock(text, int) to anon, authenticated;
notify pgrst, 'reload schema';
