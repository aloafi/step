-- 370 reading passages of the source have questions but no text. For 50 of them the source prints the very same passage in another model (each pair was read side by side: the questions and answers speak of that text).
-- Such a passage borrows the text, says where it comes from, and its questions get the sentence that proves the answer. Nothing is written or guessed: both sides are the source's own.
alter table public.passages add column if not exists text_from text references public.passages(id) on delete set null;
update public.passages p set text_from = v.f from (values
  ('r01-p05','r45-p03'), ('r02-p01','r43-p02'), ('r22-p02','r43-p02'), ('r25-p02','r43-p02'), ('r37-p02','r43-p02'), ('r40-p02','r43-p02'),
  ('r02-p02','r46-p12'), ('r02-p04','r43-p01'), ('r02-p05','r37-p11'), ('r02-p06','r37-p11'), ('r04-p02','r38-p11'), ('r04-p03','r48-p02'),
  ('r04-p05','r48-p14'), ('r04-p06','r47-p13'), ('r04-p08','r38-p01'), ('r04-p10','r38-p02'), ('r05-p01','r39-p12'), ('r05-p04','r16-p12'),
  ('r05-p05','r16-p12'), ('r05-p06','r42-p03'), ('r05-p08','r39-p13'), ('r10-p05','r17-p09'), ('r10-p06','r17-p06'), ('r18-p03','r49-p06'),
  ('r33-p07','r49-p06'), ('r18-p12','r49-p10'), ('r19-p08','r49-p03'), ('r19-p13','r49-p11'), ('r20-p08','r49-p01'), ('r20-p10','r49-p08'),
  ('r22-p01','r43-p01'), ('r24-p02','r43-p01'), ('r25-p01','r43-p01'), ('r26-p02','r43-p01'), ('r37-p01','r43-p01'), ('r40-p01','r43-p01'),
  ('r23-p02','r46-p01'), ('r24-p01','r46-p01'), ('r26-p01','r46-p01'), ('r28-p02','r46-p01'), ('r23-p09','r46-p05'), ('r24-p13','r46-p12'),
  ('r26-p11','r46-p12'), ('r28-p01','r46-p12'), ('r27-p06','r37-p11'), ('r34-p03','r44-p06'), ('r34-p08','r17-p08'), ('r39-p11','r49-p15'),
  ('r40-p07','r46-p09'), ('r40-p09','r49-p13')) v(a, f)
  where p.id = v.a and p.text_from is distinct from v.f;
do $do$ declare n integer; begin
  select count(*) into n from public.passages p join public.passages s on s.id = p.text_from where coalesce(btrim(p.passage_text), '') = '' and length(s.passage_text) > 200 and s.text_from is null;
  if n <> 50 then raise exception 'pairs: %', n; end if;
end $do$;
create or replace function private.p_json(p public.passages) returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 'n', p.position, 'label', p.source_label, 'en', p.title_en, 'ar', p.title_ar, 'origin', p.title_origin, 'text', coalesce(nullif(p.passage_text, ''), s.passage_text), 'audio', p.audio_url, 'figs', p.figures)
    || case when s.id is null then '{}'::jsonb else jsonb_build_object('from', m.title) end
  from (select 1) one left join public.passages s on s.id = p.text_from left join public.models m on m.id = s.model_id $$;
create or replace function public.get_brief(p_id text) returns jsonb language sql stable security definer set search_path = '' as $$
  select s.brief from public.passages p join public.passages s on s.id = coalesce(p.text_from, p.id) where p.id = p_id and s.brief_of = md5(s.passage_text) $$;
-- the proof sentences (seed/same_clues.json.asc, encrypted like the bank): {"question": {"c": "sentence of the text", "g": "the same in Arabic"}}
create or replace function private.load_proofs(b jsonb) returns integer language plpgsql volatile set search_path = '' as $$ declare n integer; begin
  update public.questions q set clue = e.value ->> 'c', gist = e.value ->> 'g' from jsonb_each(b) e, public.passages p left join public.passages s on s.id = p.text_from
    where q.id = e.key and p.id = q.passage_id and position((e.value ->> 'c') in regexp_replace(coalesce(nullif(p.passage_text, ''), s.passage_text), '\s+', ' ', 'g')) > 0;
  get diagnostics n = row_count; return n; end $$;
revoke all on function private.load_proofs(jsonb), private.p_json(public.passages) from public, anon, authenticated;
notify pgrst, 'reload schema'
