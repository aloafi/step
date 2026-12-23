-- The proof sentence (0021) in Arabic, written by AI: sent only with the answer, opened by a tap, marked on screen. The file is seed/gist.json.asc, {"translation": "id id id"}, encrypted like the bank.
alter table public.questions add column if not exists gist text;
create or replace function private.load_gist(b jsonb) returns integer language plpgsql volatile set search_path = '' as $$ declare n integer; begin
  update public.questions q set gist = w.line from (select e.key line, i.id from jsonb_each_text(b) e, unnest(string_to_array(e.value, ' ')) i(id)) w where q.id = w.id and q.clue is not null and q.gist is distinct from w.line;
  get diagnostics n = row_count; return n; end $$;
revoke all on function private.load_gist(jsonb) from public, anon, authenticated;
do $do$ declare o oid; def text; was text; begin
  select p.oid into strict o from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'reveal';
  def := pg_catalog.pg_get_functiondef(o); was := def;
  def := replace(def, 'jsonb_build_object(''clue'', q.clue)', 'jsonb_strip_nulls(jsonb_build_object(''clue'', q.clue, ''gist'', q.gist))');
  if def = was then if position('q.gist' in was) = 0 then raise exception 'unexpected reveal()'; end if; else execute def; end if;
  select p.oid into strict o from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'drop_stale_marks';
  def := pg_catalog.pg_get_functiondef(o); was := def;
  def := replace(def, 'new.clue := null;', 'new.clue := null; new.gist := null;');
  if def = was then raise exception 'unexpected drop_stale_marks()'; elsif position('new.gist := null; new.gist' in def) = 0 then execute def; end if;
end $do$;
notify pgrst, 'reload schema';
