-- Looking is not joining: opening the site no longer writes a student row. The row is made by the first thing a student does (an answer, a word, a saved question).
create or replace function private.student_seen(p_secret text) returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v uuid; h text; begin
  if p_secret is null or length(p_secret) not between 32 and 128 then raise exception 'bad session'; end if;
  h := private.key_hash(p_secret);
  select k.student_id into v from private.device_keys k where k.secret_hash = h;
  if v is null then select s.id into v from public.students s where s.secret_hash = h; end if;
  if v is not null then update public.students set last_seen = now() where id = v and last_seen < now() - interval '1 minute'; end if;
  return v; end $$;
revoke execute on function private.student_seen(text) from public;

do $do$ declare f record; src text; new text; begin
  for f in select p.oid, p.proname, p.prosrc from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname in ('get_dashboard', 'get_vocab') loop
    new := replace(f.prosrc, 'private.student(p_secret)', 'private.student_seen(p_secret)');
    -- days since the last finished mock exam, for the road of the day
    if f.proname = 'get_dashboard' and position('''mock'',' in new) = 0 then
      src := new; new := replace(new, '''words'', (select count(*)', '''mock'', (select (now() at time zone ''Asia/Riyadh'')::date - max((t.completed_at at time zone ''Asia/Riyadh'')::date) from public.student_attempts t where t.student_id = s and t.mode = ''exam'' and t.model_id is null and t.question_ids is not null and t.day is null and t.completed_at is not null and not t.abandoned),
    ''words'', (select count(*)');
      if new = src then raise exception 'unexpected get_dashboard()'; end if;
    end if;
    if position('student_seen' in new) = 0 then raise exception 'unexpected %()', f.proname; end if;
    execute format('create or replace function public.%I(p_secret text) returns jsonb language plpgsql volatile security definer set search_path = '''' as %L', f.proname, new);
  end loop;
  -- the number of students is the number of people who did something, not of page views
  select prosrc into strict src from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'admin_stats';
  if position('from public.students s where' in src) = 0 then
    new := replace(src, '(select count(*) from public.students)', '(select count(*) from public.students s where exists (select 1 from public.student_attempts t where t.student_id = s.id) or exists (select 1 from public.vocabulary_progress v where v.student_id = s.id) or exists (select 1 from private.accounts c where c.student_id = s.id))');
    if new = src then raise exception 'unexpected admin_stats()'; end if;
    execute format('create or replace function public.admin_stats() returns jsonb language plpgsql stable security definer set search_path = '''' as %L', new);
  end if;
end $do$;
