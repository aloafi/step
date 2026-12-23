-- The continue card names the passage itself when the student was inside one.
do $x$ declare o oid; def text; was text; begin
  select p.oid into strict o from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = 'get_dashboard';
  def := pg_catalog.pg_get_functiondef(o); was := def;
  def := replace(def, '''passage'', t.passage_id, ''answered''', '''passage'', t.passage_id, ''name'', (select coalesce(z.title_en, z.title_ar) from public.passages z where z.id = t.passage_id), ''answered''');
  if def = was then if position('''name'', (select coalesce(z.title_en' in was) = 0 then raise exception 'unexpected get_dashboard()'; end if; else execute def; end if;
end $x$;
notify pgrst, 'reload schema';
