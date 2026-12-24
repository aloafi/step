-- The mock exam stopped at reading and grammar, because the source has no recordings. The site can now read a passage aloud with its text covered (/ear), so a mock may end with a listening part: 90 questions (70 and 20) or 27 (21 and 6).
-- `heard` marks the passages fit for it, the list of src/lib/ear.ts: 25 seconds to 2:10 when read, with choices to pick from, no pictures, each text once.
alter table public.passages add column if not exists heard boolean not null default false;
update public.passages set heard = (id = any (array[
  'r16-p01', 'r05-p07', 'r47-p13', 'r17-p07', 'r38-p01', 'r43-p08', 'r07-p02', 'r26-p09', 'r40-p10', 'r17-p08', 'r44-p09', 'r17-p04', 'r27-p06', 'r04-p07',
  'r43-p10', 'r49-p10', 'r16-p09', 'r22-p01', 'r38-p08', 'r39-p12', 'r46-p02', 'r47-p09', 'r38-p11', 'r41-p08', 'r47-p08', 'r49-p07', 'r22-p02', 'r38-p07',
  'r40-p03', 'r48-p09', 'r17-p02', 'r23-p02', 'r48-p06', 'r39-p01', 'r39-p03', 'r39-p04', 'r43-p05', 'r44-p04', 'r45-p05', 'r45-p06', 'r45-p07', 'r45-p11',
  'r16-p04', 'r16-p06', 'r44-p12', 'r46-p04', 'r47-p01', 'r47-p03', 'r47-p05', 'r48-p04', 'r04-p05', 'r40-p07', 'r42-p05', 'r42-p07', 'r42-p10', 'r42-p11',
  'r43-p04', 'r44-p10', 'r49-p02', 'r16-p05', 'r34-p03', 'r43-p06', 'r44-p05', 'r46-p05', 'r17-p06', 'r42-p06', 'r46-p06', 'r49-p03', 'r43-p11', 'r46-p10'])) where heard is distinct from (id = any (array[
  'r16-p01', 'r05-p07', 'r47-p13', 'r17-p07', 'r38-p01', 'r43-p08', 'r07-p02', 'r26-p09', 'r40-p10', 'r17-p08', 'r44-p09', 'r17-p04', 'r27-p06', 'r04-p07',
  'r43-p10', 'r49-p10', 'r16-p09', 'r22-p01', 'r38-p08', 'r39-p12', 'r46-p02', 'r47-p09', 'r38-p11', 'r41-p08', 'r47-p08', 'r49-p07', 'r22-p02', 'r38-p07',
  'r40-p03', 'r48-p09', 'r17-p02', 'r23-p02', 'r48-p06', 'r39-p01', 'r39-p03', 'r39-p04', 'r43-p05', 'r44-p04', 'r45-p05', 'r45-p06', 'r45-p07', 'r45-p11',
  'r16-p04', 'r16-p06', 'r44-p12', 'r46-p04', 'r47-p01', 'r47-p03', 'r47-p05', 'r48-p04', 'r04-p05', 'r40-p07', 'r42-p05', 'r42-p07', 'r42-p10', 'r42-p11',
  'r43-p04', 'r44-p10', 'r49-p02', 'r16-p05', 'r34-p03', 'r43-p06', 'r44-p05', 'r46-p05', 'r17-p06', 'r42-p06', 'r46-p06', 'r49-p03', 'r43-p11', 'r46-p10']));
do $do$ declare o oid := 'public.get_mock(text,integer)'::regprocedure; was text := pg_get_functiondef(o); def text := was; part text; begin
  if position('p.heard' in was) > 0 then return; end if;
  def := replace(def, 'need int; r record;', 'need int; base int; r record;');
  def := replace(def, 'if p_size not in (21, 70) then raise exception ''bad size''; end if;', 'if p_size not in (21, 27, 70, 90) then raise exception ''bad size''; end if; base := case p_size when 90 then 70 when 27 then 21 else p_size end;');
  def := replace(def, 'need := p_size * 4 / 7;', 'need := base * 4 / 7;');
  def := replace(def, 'order by random() limit p_size - need);', 'order by random() limit base - need);
    -- the listening part comes last; what follows the grammar is heard, not seen
    if p_size > base then for r in select p.id, coalesce(s.passage_text, p.passage_text) passage_text from public.passages p left join public.passages s on s.id = p.text_from where p.heard order by random() loop
      k := md5(left(regexp_replace(lower(r.passage_text), ''[^a-z]'', '''', ''g''), 80));
      select array_agg(q.id order by q.position), array_agg(q.content_hash) into more, hs from public.questions q where q.passage_id = r.id and q.question_type = ''mcq'' and private.ok(q);
      continue when coalesce(cardinality(more), 0) < 2 or k = any (texts) or hs && hashes;
      texts := texts || k; hashes := hashes || hs; ids := ids || more[1 : p_size - cardinality(ids)];
      exit when cardinality(ids) >= p_size;
    end loop; end if;');
  if position('base int;' in def) = 0 or position('(21, 27, 70, 90)' in def) = 0 or position('base * 4 / 7' in def) = 0 or position('p.heard' in def) = 0 then raise exception 'unexpected get_mock()'; end if;
  execute def;
end $do$;
notify pgrst, 'reload schema'
