-- A duel: one set of questions behind a link. Everybody who opens it answers the same questions once; whoever has finished sees the others.
create table if not exists private.duels (code text primary key check (code ~ '^[a-z2-9]{8}$'), question_ids text[] not null, owner uuid references public.students on delete set null, host text not null, created_at timestamptz not null default now());
create index if not exists duels_owner on private.duels (owner, created_at);
alter table private.duels enable row level security; revoke all on private.duels from public, anon, authenticated;
alter table public.student_attempts add column if not exists duel text references private.duels on delete set null;
alter table public.student_attempts add column if not exists nick text;
create unique index if not exists one_duel_attempt on public.student_attempts (student_id, duel) where duel is not null;
create index if not exists duel_players on public.student_attempts (duel) where duel is not null;

create or replace function private.duel_name(p_student uuid, p_name text) returns text language sql stable set search_path = '' as $$
  select coalesce((select split_part(a.name, ' ', 1) from private.accounts a where a.student_id = p_student), nullif(left(private.clean_name(p_name), 16), ''), 'ضيف') $$;

/* a new duel: from a set just finished (its answers count for the one who opens it), or from ten fresh grammar questions */
create or replace function public.new_duel(p_secret text, p_attempt uuid default null, p_name text default null) returns text language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); t public.student_attempts; ids text[]; c text; n text := private.duel_name(s, p_name); a uuid; begin
  if (select count(*) from private.duels d where d.owner = s and d.created_at > now() - interval '1 day') >= 40 then raise exception 'too many'; end if;
  if p_attempt is not null then
    select * into t from public.student_attempts x where x.id = p_attempt and x.student_id = s and x.completed_at is not null;
    if t.id is null then raise exception 'not finished'; end if; if t.duel is not null then return t.duel; end if;
    select array_agg(z.id order by z.k) into ids from (select q.id, row_number() over (order by coalesce(array_position(t.question_ids, q.id), 0), w.answered_at, q.id) k from public.student_answers w join public.questions q on q.id = w.question_id
      where w.attempt_id = t.id and w.is_correct is not null and q.question_type = 'mcq' and q.passage_id is null and private.ok(q) limit 10) z;
    if coalesce(cardinality(ids), 0) < 5 then raise exception 'too short'; end if;
  else
    select array_agg(z.id) into ids from (select y.id from (select distinct on (q.content_hash) q.id from public.questions q join public.models m on m.id = q.model_id
      where m.section = 'grammar' and q.passage_id is null and q.question_type = 'mcq' and private.ok(q) and length(q.question_text) < 260 order by q.content_hash, q.id) y order by random() limit 10) z;
  end if;
  loop
    select string_agg(substr('abcdefghjkmnpqrstuvwxyz23456789', 1 + get_byte(extensions.gen_random_bytes(1), 0) % 31, 1), '') into c from generate_series(1, 8);
    insert into private.duels (code, question_ids, owner, host) values (c, ids, s, n) on conflict do nothing; exit when found;
  end loop;
  if p_attempt is not null then
    -- the finished answers, as this person's own run of the duel
    insert into public.student_attempts (student_id, mode, total_questions, question_ids, duel, nick, time_spent_sec, started_at, completed_at, correct_count, incorrect_count, unanswered_count)
      select s, 'learning', cardinality(ids), ids, c, n, case when cardinality(ids) = t.total_questions then t.time_spent_sec else round(t.time_spent_sec * cardinality(ids)::numeric / greatest(t.total_questions, 1))::int end, now(), now(), count(*) filter (where w.is_correct), count(*) filter (where not w.is_correct), 0
      from public.student_answers w where w.attempt_id = t.id and w.question_id = any (ids) returning id into a;
    -- moved, not copied: the same answer must not count twice in the student's own numbers
    insert into private.duel_marks (attempt_id, question_id, ok) select a, w.question_id, w.is_correct from public.student_answers w where w.attempt_id = t.id and w.question_id = any (ids);
  end if;
  return c; end $$;

/* right or wrong per question for a run that was taken from another set */
create table if not exists private.duel_marks (attempt_id uuid not null references public.student_attempts on delete cascade, question_id text not null, ok boolean not null, primary key (attempt_id, question_id));
alter table private.duel_marks enable row level security; revoke all on private.duel_marks from public, anon, authenticated;

/* before starting: who is asking and how many questions. With p_start the run opens; once it is finished, everybody else who finished shows too */
create or replace function public.get_duel(p_secret text, p_code text, p_start boolean default false, p_name text default null) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); d private.duels; t public.student_attempts; base jsonb; begin
  select * into d from private.duels x where x.code = p_code; if d.code is null then return null; end if;
  select * into t from public.student_attempts x where x.student_id = s and x.duel = d.code;
  base := jsonb_build_object('code', d.code, 'host', d.host, 'mine', d.owner = s, 'n', cardinality(d.question_ids), 'players', (select count(*) from public.student_attempts x where x.duel = d.code and x.completed_at is not null));
  if t.id is null then
    if not p_start then return base; end if;
    if (select count(*) from public.student_attempts x where x.duel = d.code) >= 60 then return base || '{"full": true}'; end if;
    insert into public.student_attempts (student_id, mode, total_questions, question_ids, duel, nick) values (s, 'learning', cardinality(d.question_ids), d.question_ids, d.code, private.duel_name(s, p_name)) on conflict (student_id, duel) where duel is not null do nothing;
    select * into t from public.student_attempts x where x.student_id = s and x.duel = d.code;
  end if;
  base := base || jsonb_build_object('id', t.id, 'time', t.time_spent_sec, 'done', t.completed_at is not null, 'answers', coalesce((select jsonb_object_agg(question_id, jsonb_build_object('o', selected_option, 'c', is_correct)) from public.student_answers where attempt_id = t.id), '{}'));
  if t.completed_at is null then return base || jsonb_build_object('questions', (select jsonb_agg(private.q_json(q) order by array_position(d.question_ids, q.id)) from public.questions q where q.id = any (d.question_ids))); end if;
  return base || jsonb_build_object('runs', (select jsonb_agg(z.j order by z.c desc, z.sec) from (select x.correct_count c, x.time_spent_sec sec, jsonb_build_object('name', coalesce(x.nick, 'ضيف'), 'me', x.student_id = s, 'time', x.time_spent_sec, 'marks', (select string_agg(case when coalesce(w.is_correct, m.ok) then '1' else '0' end, '' order by k.n)
      from unnest(d.question_ids) with ordinality k(id, n) left join public.student_answers w on w.attempt_id = x.id and w.question_id = k.id left join private.duel_marks m on m.attempt_id = x.id and m.question_id = k.id)) j
    from public.student_attempts x where x.duel = d.code and x.completed_at is not null) z)); end $$;
revoke execute on function private.duel_name(uuid, text) from public;
revoke execute on function public.new_duel(text, uuid, text), public.get_duel(text, text, boolean, text) from public;
grant execute on function public.new_duel(text, uuid, text), public.get_duel(text, text, boolean, text) to anon, authenticated;

-- A shield for the streak: one missed day in any seven freezes instead of breaking the row. Only a row of three days or more has one.
create or replace function private.streak(p_student uuid) returns table (n int, last date, frozen date[]) language plpgsql stable set search_path = '' as $$
declare today date := (now() at time zone 'Asia/Riyadh')::date; d date; prev date; run int := 0; ice date[] := '{}'; begin
  for d in select distinct z.d from (select (sa.answered_at at time zone 'Asia/Riyadh')::date d from public.student_answers sa join public.student_attempts t on t.id = sa.attempt_id where t.student_id = p_student
      union select (v.last_reviewed_at at time zone 'Asia/Riyadh')::date from public.vocabulary_progress v where v.student_id = p_student) z order by 1 loop
    if prev is null or d = prev + 1 then run := run + 1;
    elsif d = prev + 2 and run >= 3 and not exists (select 1 from unnest(ice) i where i > d - 1 - 7) then ice := ice || (d - 1); run := run + 1;
    else run := 1; ice := '{}'; end if;
    prev := d; end loop;
  -- yesterday was missed and nothing is done yet today: still safe if the shield is free
  if prev = today - 2 and run >= 3 and not exists (select 1 from unnest(ice) i where i > today - 1 - 7) then ice := ice || (today - 1); prev := today - 1; end if;
  if prev is null or prev < today - 1 then return query select 0, prev, '{}'::date[]; else return query select run, prev, ice; end if; end $$;
revoke execute on function private.streak(uuid) from public;

do $x$ declare r record; o oid; def text; was text; begin
  for r in select * from (values
    ('get_result', '''mock'', t.question_ids is not null and t.day is null,', '''mock'', t.question_ids is not null and t.day is null and t.duel is null, ''duel'', t.duel,', 1),
    ('get_mock', 'question_ids is not null and day is null', 'question_ids is not null and day is null and duel is null', 2),
    ('get_medals', 'question_ids is not null and day is null', 'question_ids is not null and day is null and duel is null', 1),
    ('get_dashboard', '''streak'', coalesce((select case when last >= (now() at time zone ''Asia/Riyadh'')::date - 1 then n else 0 end from streak), 0),', '''streak'', (select k.n from private.streak(s) k), ''ice'', (select coalesce(jsonb_agg(((now() at time zone ''Asia/Riyadh'')::date - i.i)), ''[]'') from private.streak(s) k cross join lateral unnest(k.frozen) i(i) where i.i > (now() at time zone ''Asia/Riyadh'')::date - 7),', 1)
  ) v(fn, a, b, n) loop
    select p.oid into strict o from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = r.fn;
    def := pg_catalog.pg_get_functiondef(o); if position(r.b in def) > 0 then continue; end if;
    if (length(def) - length(replace(def, r.a, ''))) / length(r.a) <> r.n then raise exception 'unexpected %()', r.fn; end if;
    execute replace(def, r.a, r.b); end loop;
end $x$;
notify pgrst, 'reload schema';
