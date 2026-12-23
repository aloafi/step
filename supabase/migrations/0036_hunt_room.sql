-- The drill needs a passage to search in: at least four times as long as the sentence that is looked for. "Which is NOT mentioned" has no such sentence.
do $x$ declare o oid; def text; was text; begin
  select p.oid into strict o from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'get_hunt';
  def := pg_catalog.pg_get_functiondef(o); was := def;
  def := replace(def, 'length(q.clue) between 25 and 330', 'length(q.clue) between 25 and 330 and length(p.passage_text) > 4 * length(q.clue) and q.question_text !~ ''\mNOT\M''');
  if def = was then if position('4 * length(q.clue)' in was) = 0 then raise exception 'unexpected get_hunt()'; end if; else execute def; end if;
end $x$;
notify pgrst, 'reload schema';
