-- Words a student meets in a passage and keeps: the word and the sentence it stood in. Its meaning lives in the site's code, not here.
create table if not exists public.student_words (
  student_id uuid not null references public.students on delete cascade, word text not null check (word ~ '^[a-z][a-z''-]{1,29}$'),
  example text check (length(example) <= 320), level int not null default 0, wrong int not null default 0,
  created_at timestamptz not null default now(), last_reviewed_at timestamptz, primary key (student_id, word));
alter table public.student_words enable row level security;
revoke all on public.student_words from anon, authenticated;

create or replace function public.get_my_words(p_secret text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student_seen(p_secret); begin
  return coalesce((select jsonb_agg(jsonb_build_object('w', w.word, 'ex', w.example, 'lvl', w.level, 'x', w.wrong,
    'd', (now() at time zone 'Asia/Riyadh')::date - (w.last_reviewed_at at time zone 'Asia/Riyadh')::date) order by w.created_at desc) from public.student_words w where w.student_id = s), '[]'); end $$;

create or replace function public.keep_word(p_secret text, p_word text, p_on boolean, p_example text default null) returns void language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); begin
  if not p_on then delete from public.student_words where student_id = s and word = p_word; return; end if;
  if (select count(*) from public.student_words where student_id = s) >= 400 then raise exception 'too many words'; end if;
  insert into public.student_words (student_id, word, example) values (s, p_word, nullif(left(p_example, 320), '')) on conflict (student_id, word) do nothing; end $$;

create or replace function public.rate_my_word(p_secret text, p_word text, p_ok boolean) returns void language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); begin
  update public.student_words set level = case when p_ok then least(5, level + 1) else 0 end, wrong = wrong + (not p_ok)::int, last_reviewed_at = now() where student_id = s and word = p_word; end $$;

revoke execute on function public.get_my_words(text), public.keep_word(text, text, boolean, text), public.rate_my_word(text, text, boolean) from public;
grant execute on function public.get_my_words(text), public.keep_word(text, text, boolean, text), public.rate_my_word(text, text, boolean) to anon, authenticated;

-- words kept on a device join the account's words
do $x$ declare o oid; def text; was text; begin
  select p.oid into strict o from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'merge';
  def := pg_catalog.pg_get_functiondef(o); was := def;
  def := replace(def, '  delete from public.students where id = p_from;', '  update public.student_words w set student_id = p_to where w.student_id = p_from and not exists (select 1 from public.student_words b where b.student_id = p_to and b.word = w.word);' || chr(10) || '  delete from public.students where id = p_from;');
  if def = was then if position('student_words' in was) = 0 then raise exception 'unexpected merge()'; end if; else execute def; end if;
end $x$;
notify pgrst, 'reload schema';
