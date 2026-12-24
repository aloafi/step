-- the last stray spaces: a word whose closing quote stood alone ("nocturnal "), and options like "( A )"
update public.questions set question_text = regexp_replace(question_text, '"([^"\n]*[^" \n]) +"', '"\1"') where id in ('r03-q012','r11-q006','r01-q034','r02-q045','r04-q019','r10-n007','r11-n001','r05-q028') and question_text ~ '"[^"\n]*[^" \n] +"';
update public.options set option_text = regexp_replace(regexp_replace(option_text, '\( +', '(', 'g'), ' +\)', ')', 'g') where question_id in ('r07-q030','r07-q031') and option_text ~ '\( | \)';
select 1
