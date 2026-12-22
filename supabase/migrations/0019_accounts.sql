-- Accounts. A student row stays what it was (progress behind a random device key); an account points at one, and every device signed in to it holds its own key.
create table if not exists private.accounts (
  user_id uuid primary key references auth.users on delete cascade, student_id uuid not null unique references public.students on delete cascade,
  name text not null check (char_length(name) between 2 and 30), prefs jsonb not null default '{}', created_at timestamptz not null default now(), last_in timestamptz not null default now());
create table if not exists private.device_keys (secret_hash text primary key, student_id uuid not null references public.students on delete cascade, created_at timestamptz not null default now());
create index if not exists device_keys_student on private.device_keys (student_id);
create table if not exists private.join_log (who text not null, at timestamptz not null default now());
create index if not exists join_log_at on private.join_log (at);
alter table private.accounts enable row level security; alter table private.device_keys enable row level security; alter table private.join_log enable row level security;
revoke all on private.accounts, private.device_keys, private.join_log from public, anon, authenticated;

create or replace function private.key_hash(p_secret text) returns text language sql immutable set search_path = '' as $$ select encode(extensions.digest(p_secret, 'sha256'), 'hex') $$;
revoke execute on function private.key_hash(text) from public;

create or replace function private.student(p_secret text) returns uuid language plpgsql volatile security definer set search_path = '' as $$
declare v uuid; h text; begin
  if p_secret is null or length(p_secret) not between 32 and 128 then raise exception 'bad session'; end if;
  h := private.key_hash(p_secret);
  select k.student_id into v from private.device_keys k where k.secret_hash = h;
  if v is not null then update public.students set last_seen = now() where id = v and last_seen < now() - interval '1 minute'; return v; end if;
  insert into public.students (secret_hash) values (h) on conflict (secret_hash) do update set last_seen = now() returning id into v;
  return v; end $$;
revoke execute on function private.student(text) from public;

-- An address typed at sign-up is not proven to belong to the person, so an account made on the site can never be an admin.
create or replace function private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from auth.users u join public.admins a on a.email = lower(u.email) where u.id = (select auth.uid()) and u.email_confirmed_at is not null and coalesce(u.raw_app_meta_data ->> 'via', '') <> 'site') $$;

create or replace function private.clean_name(p text) returns text language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(regexp_replace(coalesce(p, ''), '[[:cntrl:]\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff<>]', '', 'g'), '\s+', ' ', 'g')) $$;
revoke execute on function private.clean_name(text) from public;

-- ---------------------------------------------------------------- called by the `account` edge function only
/* may this visitor open an account now? */
create or replace function public.account_ready(p_email text, p_who text, p_secret text) returns text language plpgsql volatile security definer set search_path = '' as $$
declare v uuid; begin
  delete from private.join_log where at < now() - interval '1 day';
  if (select count(*) from private.join_log where who = p_who and at > now() - interval '1 hour') >= 40 or (select count(*) from private.join_log where at > now() - interval '1 hour') >= 1500 then return 'slow'; end if;
  insert into private.join_log (who) values (p_who);
  if exists (select 1 from auth.users where email = lower(p_email)) or exists (select 1 from public.admins where email = lower(p_email)) then return 'taken'; end if;
  v := private.student(p_secret); if exists (select 1 from private.accounts where student_id = v) then return 'linked'; end if;
  return 'ok'; end $$;

create or replace function public.account_join(p_user uuid, p_name text, p_secret text) returns void language plpgsql volatile security definer set search_path = '' as $$
begin insert into private.accounts (user_id, student_id, name) values (p_user, private.student(p_secret), private.clean_name(p_name)); end $$;

create or replace function public.account_drop(p_user uuid) returns void language sql volatile security definer set search_path = '' as $$
  delete from public.students where id = (select student_id from private.accounts where user_id = p_user) $$;
revoke execute on function public.account_ready(text,text,text), public.account_join(uuid,text,text), public.account_drop(uuid) from public, anon, authenticated;
grant execute on function public.account_ready(text,text,text), public.account_join(uuid,text,text), public.account_drop(uuid) to service_role;

-- ---------------------------------------------------------------- called by the signed-in person
create or replace function private.merge(p_from uuid, p_to uuid) returns void language plpgsql volatile set search_path = '' as $$
begin
  update public.student_attempts a set day = null where a.student_id = p_from and a.day is not null and exists (select 1 from public.student_attempts b where b.student_id = p_to and b.day = a.day);
  update public.student_attempts set student_id = p_to where student_id = p_from;
  insert into public.vocabulary_progress as v (student_id, vocab_id, mastery_level, wrong_count, last_reviewed_at) select p_to, vocab_id, mastery_level, wrong_count, last_reviewed_at from public.vocabulary_progress where student_id = p_from
    on conflict (student_id, vocab_id) do update set mastery_level = greatest(v.mastery_level, excluded.mastery_level), wrong_count = v.wrong_count + excluded.wrong_count, last_reviewed_at = greatest(v.last_reviewed_at, excluded.last_reviewed_at);
  update public.saved_questions s set student_id = p_to where s.student_id = p_from and not exists (select 1 from public.saved_questions b where b.student_id = p_to and b.question_id = s.question_id);
  update public.question_reports r set student_id = p_to where r.student_id = p_from and not exists (select 1 from public.question_reports b where b.student_id = p_to and b.question_id = r.question_id);
  delete from public.students where id = p_from; end $$;
revoke execute on function private.merge(uuid, uuid) from public;

/* ties this device to the account; what was done on it before signing in joins the account's progress */
create or replace function public.account_open(p_secret text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare me uuid := auth.uid(); u auth.users; acc private.accounts; dev uuid; begin
  if me is null then raise exception 'signed out' using errcode = '42501'; end if;
  select * into u from auth.users where id = me; if not found then raise exception 'signed out' using errcode = '42501'; end if;
  dev := private.student(p_secret);
  select * into acc from private.accounts where user_id = me for update;
  if not found then
    if exists (select 1 from private.accounts where student_id = dev) then raise exception 'linked'; end if;
    insert into private.accounts (user_id, student_id, name) values (me, dev, left(rpad(coalesce(nullif(private.clean_name(coalesce(u.raw_user_meta_data ->> 'name', split_part(u.email, '@', 1))), ''), 'طالب'), 2, '.'), 30)) returning * into acc;
  elsif dev <> acc.student_id then
    if exists (select 1 from private.accounts where student_id = dev) then raise exception 'linked'; end if;
    perform private.merge(dev, acc.student_id);
    insert into private.device_keys (secret_hash, student_id) values (private.key_hash(p_secret), acc.student_id) on conflict (secret_hash) do update set student_id = excluded.student_id;
  end if;
  update private.accounts set last_in = now() where user_id = me;
  return jsonb_build_object('name', acc.name, 'email', u.email, 'prefs', acc.prefs); end $$;

create or replace function public.account_name(p_name text) returns text language plpgsql volatile security definer set search_path = '' as $$
declare n text := private.clean_name(p_name); begin if char_length(n) not between 2 and 30 then raise exception 'bad name'; end if;
  update private.accounts set name = n where user_id = auth.uid(); if not found then raise exception 'signed out' using errcode = '42501'; end if; return n; end $$;

/* after a new password every other device has to sign in again */
create or replace function public.account_alone(p_secret text) returns void language plpgsql volatile security definer set search_path = '' as $$
declare s uuid; h text := private.key_hash(p_secret); begin
  select student_id into s from private.accounts where user_id = auth.uid(); if s is null or private.student(p_secret) <> s then raise exception 'signed out' using errcode = '42501'; end if;
  delete from private.device_keys where student_id = s and secret_hash <> h;
  update public.students set secret_hash = 'left:' || gen_random_uuid() where id = s and secret_hash <> h; end $$;
revoke execute on function public.account_open(text), public.account_name(text), public.account_alone(text) from public, anon;
grant execute on function public.account_open(text), public.account_name(text), public.account_alone(text) to authenticated;

-- ---------------------------------------------------------------- called with the device key
/* signing out: the key of this device stops opening the account */
create or replace function public.account_leave(p_secret text) returns void language plpgsql volatile security definer set search_path = '' as $$
declare h text := private.key_hash(coalesce(p_secret, '')); begin
  delete from private.device_keys where secret_hash = h;
  update public.students s set secret_hash = 'left:' || gen_random_uuid() where s.secret_hash = h and exists (select 1 from private.accounts a where a.student_id = s.id); end $$;

/* the goal and the exam day follow the account */
create or replace function public.set_pref(p_secret text, p_key text, p_value text default null) returns void language plpgsql volatile security definer set search_path = '' as $$
begin if p_key not in ('goal', 'exam') or length(coalesce(p_value, '')) > 20 then raise exception 'bad pref'; end if;
  update private.accounts set prefs = case when p_value is null then prefs - p_key else prefs || jsonb_build_object(p_key, p_value) end where student_id = private.student(p_secret); end $$;
revoke execute on function public.account_leave(text), public.set_pref(text,text,text) from public;
grant execute on function public.account_leave(text), public.set_pref(text,text,text) to anon, authenticated;

do $x$ declare o oid; def text; was text; begin
  select p.oid into strict o from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'get_dashboard';
  def := pg_catalog.pg_get_functiondef(o); was := def;
  def := replace(def, '''mistakes'', (select count(*) from private.open_mistakes(s)', '''me'', (select jsonb_build_object(''name'', me.name, ''prefs'', me.prefs) from private.accounts me where me.student_id = s), ''mistakes'', (select count(*) from private.open_mistakes(s)');
  if def = was then raise exception 'unexpected get_dashboard()'; end if; if position('private.accounts' in was) = 0 then execute def; end if;
end $x$;

-- ---------------------------------------------------------------- the owner's list
create or replace function public.admin_users(p_search text default null, p_offset int default 0) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare q text := '%' || replace(replace(replace(coalesce(p_search, ''), '\', '\\'), '%', '\%'), '_', '\_') || '%'; begin
  if not private.is_admin() then raise exception 'admins only' using errcode = '42501'; end if;
  return jsonb_build_object('total', (select count(*) from private.accounts), 'today', (select count(*) from private.accounts where created_at > (date_trunc('day', now() at time zone 'Asia/Riyadh') at time zone 'Asia/Riyadh')),
    'found', (select count(*) from private.accounts a join auth.users u on u.id = a.user_id where a.name ilike q or u.email ilike q),
    'rows', coalesce((select jsonb_agg(x order by x.created_at desc) from (select a.name, u.email, a.created_at, s.last_seen,
        (select count(*) from public.student_attempts t join public.student_answers w on w.attempt_id = t.id where t.student_id = a.student_id) answers
      from private.accounts a join auth.users u on u.id = a.user_id join public.students s on s.id = a.student_id where a.name ilike q or u.email ilike q order by a.created_at desc limit 30 offset greatest(p_offset, 0)) x), '[]')); end $$;
revoke execute on function public.admin_users(text,int) from public, anon; grant execute on function public.admin_users(text,int) to authenticated;
notify pgrst, 'reload schema';
