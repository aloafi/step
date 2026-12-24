-- Six passages of the first models hold only a line or two in which someone retells the passage; the passage itself is printed in a later model (read side by side, like 0052). The full text is shown in their place, and the retelling stays in the table.
update public.passages p set text_from = v.f from (values ('r02-p03','r46-p01'), ('r04-p01','r47-p01'), ('r05-p03','r39-p01'), ('r05-p09','r16-p01'), ('r10-p02','r17-p07'), ('r04-p07','r47-p12')) v(a, f)
  where p.id = v.a and p.text_from is distinct from v.f;
do $do$ declare o oid := 'private.p_json(public.passages)'::regprocedure; was text := pg_get_functiondef(o); def text; begin
  def := replace(was, 'coalesce(nullif(p.passage_text, ''''), s.passage_text)', 'coalesce(s.passage_text, p.passage_text)');
  if def = was then if position('coalesce(s.passage_text, p.passage_text)' in was) = 0 then raise exception 'unexpected p_json()'; end if; else execute def; end if;
  o := 'private.load_proofs(jsonb)'::regprocedure; was := pg_get_functiondef(o);
  def := replace(was, 'coalesce(nullif(p.passage_text, ''''), s.passage_text)', 'coalesce(s.passage_text, p.passage_text)');
  if def = was then if position('coalesce(s.passage_text, p.passage_text)' in was) = 0 then raise exception 'unexpected load_proofs()'; end if; else execute def; end if;
end $do$;
-- more proof sentences (seed/more_clues.json.asc, load_proofs) and reasons (seed/why_more.json.asc, load_why); one sentence stood only in a retelling, a reason says so now
update public.questions set clue = null, gist = null where id = 'r04-q010' and clue is not null;
notify pgrst, 'reload schema'
