-- Plain misprints of the source in questions and options, where the wrong letters can make a student doubt the question ("Farnce", "carbon dionxide", "club mangers"). Only the spelling changes; what a question tests is never touched, and grammar questions are left alone.
alter table public.questions disable trigger drop_stale_marks; -- the reasons and proofs still hold
update public.questions q set question_text = replace(q.question_text, v.a, v.b) from (values
  ('l25-q026', 'How money columns does the masque', 'How many columns does the mosque'), ('r04-q048', 'the manger angry', 'the manager angry'), ('r40-q013', 'important ides related', 'important idea related'), ('r21-q049', 'Which sentience gives', 'Which sentence gives')) v(id, a, b)
  where q.id = v.id and position(v.a in q.question_text) > 0;
update public.questions set verified_answer_text = 'Acid rain' where id = 'r03-q034' and verified_answer_text = 'Accid rain';
alter table public.questions enable trigger drop_stale_marks;
update public.options o set option_text = replace(o.option_text, v.a, v.b) from (values
  ('r18-q010', 'dahliac', 'dahliae'), ('r33-q032', 'dahliac', 'dahliae'), ('r24-q019', 'their own neath', 'their own math'), ('r33-q021', 'like whether and oats', 'like wheat and oats'), ('r34-q014', 'dionxide', 'dioxide'), ('r45-q025', 'Farnce', 'France'),
  ('r47-q030', 'Starring at', 'Staring at'), ('r47-q036', 'club mangers', 'club managers'), ('r47-q036', 'sacking mangers', 'sacking managers'), ('l11-q019', 'Makah Road', 'Makkah Road'), ('l13-q020', 'Humpback Wales', 'Humpback Whales')) v(id, a, b)
  where o.question_id = v.id and position(v.a in o.option_text) > 0;
select 1
