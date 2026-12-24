-- 0058 only took spaces out, yet the rule that drops a reason when its question changes (0041) took that for a new question: 49 reasons, 18 proof sentences and 6 translations went with them. They are put back,
-- and from now on a change of spaces alone keeps everything but the places of the telling words.
create or replace function private.drop_stale_marks() returns trigger language plpgsql set search_path = '' as $$ begin
  if new.verified_answer_label is distinct from old.verified_answer_label or regexp_replace(new.question_text, '\s', '', 'g') is distinct from regexp_replace(old.question_text, '\s', '', 'g')
    or (new.question_type <> 'mcq' and regexp_replace(new.verified_answer_text, '\s', '', 'g') is distinct from regexp_replace(old.verified_answer_text, '\s', '', 'g')) then new.clue := null; new.tr_ai := null; new.gist := null; new.signs := null; new.fixed := null;
    if new.ai_explanation is not distinct from old.ai_explanation then new.ai_explanation := null; end if;
  elsif new.question_text is distinct from old.question_text then new.signs := null; end if;
  return new; end $$;
-- the same question about the same text, asked in two models: both show the sentence that answers it
update public.questions q set clue = t.clue, gist = t.gist from (values ('r22-q006','r44-q007'), ('r22-q007','r44-q008'), ('r22-q008','r44-q009'), ('r38-q005','r04-q054')) v(a, f), public.questions t
  where q.id = v.a and t.id = v.f and t.clue is not null and q.clue is null and private.plain(q.question_text) = private.plain(t.question_text);
-- the rest is data (encrypted, loaded with load_proofs, load_why and load_tr): seed/left_proofs.json.asc, seed/left_why.json.asc and seed/left_tr.json.asc. Beside what was lost they hold a proof or a reason for the
-- 86 reading questions that had neither; where the text in the source is too short to hold the answer, the reason says so.
select 1
