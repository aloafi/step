-- Three short lines had been taken for the text of a passage: an answer (l15-p06), one of the options (r22-p03) and the title of the next passage (r41-p06).
-- The text that belongs to r22-p03 is printed by the source in Reading 44, with the same three questions.
update public.passages set passage_text = null where (id = 'l15-p06' and passage_text like 'He is happy but%') or (id = 'r41-p06' and passage_text like 'Early Astronomy%') or (id = 'r22-p03' and passage_text = 'Minoans');
update public.passages set text_from = 'r44-p03' where id = 'r22-p03' and text_from is distinct from 'r44-p03';
select 1
