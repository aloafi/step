-- The search understood one exact phrase only: «قطعة النحل», "Jamaica economy" or a word that stands in the Arabic summary alone found nothing, and each letter typed made it tidy every question again.
-- Now every word must be there, in any order; «ال» and an English plural s do not matter, «قطعة» and "the" are not looked for, a misspelt word finds the nearest passages, and the tidy text is kept beside each row.
create extension if not exists pg_trgm with schema extensions;
alter table public.passages add column if not exists find_name text generated always as (private.plain(coalesce(title_en, '') || ' ' || coalesce(title_ar, ''))) stored,
  add column if not exists find_ar text generated always as (private.plain(brief::text)) stored, add column if not exists find_text text generated always as (private.plain(passage_text)) stored;
alter table public.questions add column if not exists find_text text generated always as (private.plain(question_text)) stored,
  add column if not exists find_ar text generated always as (private.plain(split_part(case when jsonb_typeof(translation_ar) = 'array' then translation_ar ->> 0 else tr_ai ->> 0 end, '؟', 1))) stored;
create or replace function private.terms(p_q text) returns text[] language sql immutable set search_path = '' as $$
  with w as (select t.o, case
      when t.x ~ '^[a-z]' then case when length(t.x) > 5 and t.x ~ '(s|x|z|ch|sh|o)es$' then left(t.x, -2) when length(t.x) > 3 and t.x ~ '[^s]s$' then left(t.x, -1) else t.x end
      when length(t.x) > 5 and t.x ~ '^[وبكف]ال' then substr(t.x, 4) when length(t.x) > 4 and t.x ~ '^(ال|لل)' then substr(t.x, 3) else t.x end x
    from regexp_split_to_table(private.plain(left(p_q, 80)), '[^a-z0-9\u0621-\u064A]+') with ordinality t(x, o) where length(t.x) > 1 or t.x ~ '^\d$'),
  k as (select w.o, w.x, w.x = any ('{قطعه,نموذج,سوال,موضوع,عن,في,من,علي,الي,ما,هو,هي,the,of,and,an,to,in,on,is,passage,reading,model}'::text[]) idle from w)
  select (coalesce(array_agg(k.x order by k.o) filter (where not k.idle), array_agg(k.x order by k.o)))[1:6] from k $$;
create or replace function public.search(p_q text) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare t text[] := private.terms(p_q); k text[]; whole text := '%' || replace(replace(replace(private.plain(regexp_replace(trim(left(p_q, 60)), '\s+', ' ', 'g')), '\', '\\'), '%', '\%'), '_', '\_') || '%'; ps jsonb; qs jsonb; begin
  if t is null or length(array_to_string(t, '')) < 2 then return '{"passages":[],"questions":[]}'; end if;
  k := (select array_agg('%' || x || '%') from unnest(t) x);
  -- 0 its name, 1 its Arabic, 2 its English text: there the words must stand together, or one of them in the name
  with h as (select p.*, case when p.find_name like all (k) then 0 when p.find_name || ' ' || coalesce(p.find_ar, '') like all (k) then 1 else 2 end r from public.passages p
    where p.find_name || ' ' || coalesce(p.find_ar, '') || ' ' || coalesce(p.find_text, '') like all (k)),
  f as (select h.*, row_number() over (partition by h.r order by h.id) i from h where h.r < 2 or h.find_text like whole or h.find_name like any (k))
  select jsonb_agg(jsonb_build_object('id', f.id, 'm', f.model_id, 'title', d.title, 'en', f.title_en, 'ar', f.title_ar, 'at', case f.r
      when 1 then (select l.x from jsonb_array_elements_text(f.brief) with ordinality l(x, o) where private.plain(l.x) like any (k) order by (select count(*) from unnest(k) y where private.plain(l.x) like y) desc, l.o limit 1)
      when 2 then (select regexp_replace(substr(f.passage_text, greatest(1, z.at - 50), 130), case when z.at > 51 then '^\S*\s+|\s+\S*$' else '\s+\S*$' end, '', 'g') from (select min(nullif(strpos(lower(f.passage_text), y), 0)) at from unnest(t) y) z) end) order by f.r, f.id) into ps
    from f join public.models d on d.id = f.model_id where f.i <= case f.r when 0 then 12 when 1 then 8 else 5 end;
  with f as (select q.id, q.model_id, q.question_text, case when jsonb_typeof(q.translation_ar) = 'array' then q.translation_ar ->> 0 else q.tr_ai ->> 0 end tr, case when q.find_text like whole then 0 when q.find_text like all (k) then 1 else 2 end r,
      count(*) over (partition by q.content_hash) n, row_number() over (partition by q.content_hash order by q.id) i
    from public.questions q where q.find_text || ' ' || coalesce(q.find_ar, '') like all (k) and private.vis(q))
  select jsonb_agg(jsonb_build_object('id', x.id, 'm', x.model_id, 'title', d.title, 'text', x.question_text, 'n', x.n, 'at', case x.r when 2 then split_part(x.tr, '؟', 1) || '؟' end) order by x.r, x.id) into qs
    from (select * from f where f.i = 1 order by f.r, f.id limit 25) x join public.models d on d.id = x.model_id;
  if ps is null and qs is null then
    select jsonb_agg(jsonb_build_object('id', x.id, 'm', x.model_id, 'title', d.title, 'en', x.title_en, 'ar', x.title_ar) order by x.s desc, x.id) into ps from (
      select p.id, p.model_id, p.title_en, p.title_ar, (select avg(greatest(extensions.word_similarity(y, p.find_name), .85 * extensions.word_similarity(y, coalesce(p.find_ar, '')), .8 * extensions.word_similarity(y, coalesce(p.find_text, '')))) from unnest(t) y) s
      from public.passages p order by 5 desc nulls last, 1 limit 5) x join public.models d on d.id = x.model_id where x.s >= .4;
    return jsonb_build_object('passages', coalesce(ps, '[]'), 'questions', '[]'::jsonb, 'near', ps is not null, 'terms', to_jsonb(t));
  end if;
  return jsonb_build_object('passages', coalesce(ps, '[]'), 'questions', coalesce(qs, '[]'), 'terms', to_jsonb(t)); end $$;
revoke all on function private.terms(text) from public, anon, authenticated;
revoke all on function public.search(text) from public;
grant execute on function public.search(text) to anon, authenticated;
notify pgrst, 'reload schema'
