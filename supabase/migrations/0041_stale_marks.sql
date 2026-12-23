-- The proof sentence, the marked words and the correction belong to one answer. When the admin changes that answer or the wording of the question, they go, so that nothing on the screen argues with the new answer.
create or replace function private.drop_stale_marks() returns trigger language plpgsql set search_path = '' as $$ begin
  if new.verified_answer_label is distinct from old.verified_answer_label or new.question_text is distinct from old.question_text
    or (new.question_type <> 'mcq' and new.verified_answer_text is distinct from old.verified_answer_text) then new.clue := null; new.signs := null; new.fixed := null; end if;
  return new; end $$;
drop trigger if exists drop_stale_marks on public.questions;
create trigger drop_stale_marks before update of verified_answer_label, verified_answer_text, question_text on public.questions for each row execute function private.drop_stale_marks();
