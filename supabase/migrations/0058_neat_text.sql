-- The source leaves a space before question marks and inside brackets and quotes: "What does ( shatter ) mean ?". The words stay as they are, only those spaces go.
-- Grammar is left alone: there a space can be part of the question.
do $do$
declare
  neat text := $n$btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(%1$s, ' +([?؟:])', '\1', 'g'), '\( +', '(', 'g'), ' +\)', ')', 'g'), '“ +', '“', 'g'), ' +”', '”', 'g'), '(^|[ (])" +([^"\n]*[^" \n]) +"', '\1"\2"', 'g'))$n$;
  a integer; b integer; c integer;
begin
  execute format('update public.questions q set question_text = z.t from (select id, %s t from public.questions where model_id !~ ''^g'' and signs is null) z where z.id = q.id and z.t <> q.question_text', format(neat, 'question_text')); get diagnostics a = row_count;
  execute format('update public.questions q set verified_answer_text = z.t from (select id, %s t from public.questions where model_id !~ ''^g'' and question_type = ''open'') z where z.id = q.id and z.t <> q.verified_answer_text', format(neat, 'verified_answer_text')); get diagnostics b = row_count;
  -- words of the compiler around the question itself
  update public.questions q set question_text = v.t from (values ('l17-q010', 'من المنادي؟'), ('l18-q010', 'ماذا تقصد بكلامها؟'), ('r03-q061', 'المعنى المناسب لكلمة (Pioneer operation)؟')) v(id, t) where q.id = v.id and q.question_text <> v.t; get diagnostics c = row_count;
  raise notice '% % %', a, b, c;
  if a > 400 or b > 60 then raise exception 'too many: % %', a, b; end if;
end $do$;
select 1
