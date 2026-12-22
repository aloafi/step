-- Search over what students already see: passage names and texts, and question texts. Never returns an answer.
create or replace function private.plain(t text) returns text language sql immutable set search_path = '' as $$
  select translate(regexp_replace(lower(coalesce(t, '')), '\[/?u\]|[\u064B-\u0652\u0640]', '', 'g'), 'أإآةى', 'اااهي') $$;
create or replace function public.search(p_q text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare k text := '%' || replace(replace(replace(private.plain(regexp_replace(trim(left(p_q, 60)), '\s+', ' ', 'g')), '\', '\\'), '%', '\%'), '_', '\_') || '%'; begin
  if length(k) < 4 then return '{"passages":[],"questions":[]}'; end if;
  return jsonb_build_object(
    'passages', coalesce((select jsonb_agg(x.j order by x.named desc, x.id) from (
      select p.id, private.plain(concat_ws(' ', p.title_en, p.title_ar)) like k named, jsonb_build_object('id', p.id, 'm', p.model_id, 'title', m.title, 'en', p.title_en, 'ar', p.title_ar) j
      from public.passages p join public.models m on m.id = p.model_id where private.plain(concat_ws(' ', p.title_en, p.title_ar)) like k or private.plain(p.passage_text) like k order by 2 desc, 1 limit 12) x), '[]'),
    'questions', coalesce((select jsonb_agg(y.j order by y.id) from (
      select z.id, jsonb_build_object('id', z.id, 'm', z.model_id, 'title', m.title, 'text', z.question_text, 'n', z.n) j from (
        select q.id, q.model_id, q.question_text, count(*) over (partition by q.content_hash) n, row_number() over (partition by q.content_hash order by q.id) r
        from public.questions q where private.vis(q) and private.plain(q.question_text) like k) z join public.models m on m.id = z.model_id where z.r = 1 order by z.id limit 25) y), '[]')); end $$;
revoke execute on function private.plain(text), public.search(text) from public;
grant execute on function public.search(text) to anon, authenticated;

-- how many days ago a word was reviewed, so the daily set knows what is due
create or replace function public.get_vocab(p_secret text) returns jsonb language plpgsql volatile security definer set search_path = '' as $$
declare s uuid := private.student(p_secret); begin
  return (select jsonb_agg(jsonb_build_object('id', v.id, 'w', v.word, 's', v.correct_synonym, 'ar', v.meaning_ar, 'lvl', coalesce(g.mastery_level, 0), 'x', coalesce(g.wrong_count, 0), 'seen', g.vocab_id is not null,
      'd', (now() at time zone 'Asia/Riyadh')::date - (g.last_reviewed_at at time zone 'Asia/Riyadh')::date) order by v.position)
    from public.vocabulary_items v left join public.vocabulary_progress g on g.vocab_id = v.id and g.student_id = s where v.duplicate_of is null and v.verification_status in ('AUTO_CONFIRMED','ADMIN_VERIFIED')); end $$;
notify pgrst, 'reload schema';
