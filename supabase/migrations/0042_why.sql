-- One short Arabic line per grammar question: why the source's answer fits. Written by AI, kept in ai_explanation, sent only with the answer and marked on screen.
-- The lines name the answers, so the file (seed/why.json.asc) is encrypted like the bank: {"line": "id id id"}.
create or replace function private.load_why(b jsonb) returns integer language plpgsql volatile set search_path = '' as $$ declare n integer; begin
  update public.questions q set ai_explanation = w.line from (select e.key line, i.id from jsonb_each_text(b) e, unnest(string_to_array(e.value, ' ')) i(id)) w
    where q.id = w.id and q.verification_status <> 'ADMIN_VERIFIED' and q.ai_explanation is distinct from w.line;
  get diagnostics n = row_count; return n; end $$;
revoke all on function private.load_why(jsonb) from public, anon, authenticated;
-- a changed answer drops the old reason too, unless the admin wrote a new one with it
create or replace function private.drop_stale_marks() returns trigger language plpgsql set search_path = '' as $$ begin
  if new.verified_answer_label is distinct from old.verified_answer_label or new.question_text is distinct from old.question_text
    or (new.question_type <> 'mcq' and new.verified_answer_text is distinct from old.verified_answer_text) then new.clue := null; new.signs := null; new.fixed := null;
    if new.ai_explanation is not distinct from old.ai_explanation then new.ai_explanation := null; end if; end if;
  return new; end $$;
