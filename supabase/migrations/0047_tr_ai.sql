-- The source translates four of five reading questions; the rest, and nearly all of the listening, had nothing behind «الترجمة». These are written by AI, kept apart from the source's own (tr_ai) and marked on screen.
-- Each names its answer, so the file (seed/tr.json.asc) is encrypted like the bank: {"[question, answer]": "id id id"}. Questions about the meaning of one word have a reason instead (0042).
alter table public.questions add column if not exists tr_ai jsonb;
create or replace function private.load_tr(b jsonb) returns integer language plpgsql volatile set search_path = '' as $$ declare n integer; begin
  update public.questions q set tr_ai = w.line::jsonb from (select e.key line, i.id from jsonb_each_text(b) e, unnest(string_to_array(e.value, ' ')) i(id)) w where q.id = w.id and q.tr_ai is distinct from w.line::jsonb;
  get diagnostics n = row_count; return n; end $$;
revoke all on function private.load_tr(jsonb) from public, anon, authenticated;
do $do$ declare o oid; def text; was text; begin
  select p.oid into strict o from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'reveal';
  def := pg_catalog.pg_get_functiondef(o); was := def;
  def := replace(def, '''tr'', q.translation_ar,', '''tr'', case when jsonb_typeof(q.translation_ar) = ''array'' then q.translation_ar else q.tr_ai end, ''trai'', case when jsonb_typeof(q.translation_ar) is distinct from ''array'' and q.tr_ai is not null then true end,');
  if def = was then if position('q.tr_ai' in was) = 0 then raise exception 'unexpected reveal()'; end if; else execute def; end if;
  select p.oid into strict o from pg_catalog.pg_proc p join pg_catalog.pg_namespace n on n.oid = p.pronamespace where n.nspname = 'private' and p.proname = 'drop_stale_marks';
  def := pg_catalog.pg_get_functiondef(o); was := def;
  def := replace(def, 'new.clue := null;', 'new.clue := null; new.tr_ai := null;');
  if def = was then raise exception 'unexpected drop_stale_marks()'; elsif position('new.tr_ai := null; new.tr_ai' in def) = 0 then execute def; end if;
end $do$;
-- a note of the source stood inside this answer
update public.questions set verified_answer_text = 'Their size was very large', source_explanation = coalesce(source_explanation, 'الملف نفسه ينبّه على هذا السؤال: التأكد من الإجابة.') where id = 'l26-q028' and verified_answer_text like '%A3:%';
notify pgrst, 'reload schema';
