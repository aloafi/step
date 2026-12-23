-- The Arabic of the source came out of the PDF with vowel marks torn from their letters ("دائ ً مًا" for "دائمًا") and spaces before the stops. Only marks and spaces change here, never a word.
create or replace function private.tidy_ar(t text) returns text language plpgsql immutable set search_path = '' as $$ begin
  t := regexp_replace(t, '([ء-ي]) ?([ًٌٍ]) ([ء-ي])\2+', '\1\3\2', 'g'); -- the letter comes back to its word, with its mark
  t := regexp_replace(t, '([ً-ْ])\1+', '\1', 'g');
  t := regexp_replace(t, ' ([ًٌٍ]) ?ء(?![ء-ي])', 'ء\1', 'g');
  t := regexp_replace(t, '([ًٌٍ]) ا(?![ء-ي])', '\1ا', 'g');
  t := regexp_replace(t, '([ء-ي]) ([ًٌٍ])$', '\1\2');
  t := regexp_replace(t, '([ً-ْ]) [ً-ْ] ', '\1 ', 'g');
  t := regexp_replace(t, ' [ً-ْ] ', ' ', 'g');
  t := regexp_replace(t, ' +([.,،؛؟?!:)])', '\1', 'g');
  t := regexp_replace(t, '\( +', '(', 'g');
  return btrim(regexp_replace(t, ' {2,}', ' ', 'g')); end $$;
update public.questions q set translation_ar = n.j from (select id, (select jsonb_agg(private.tidy_ar(x) order by k) from jsonb_array_elements_text(translation_ar) with ordinality e(x, k)) j from public.questions where jsonb_typeof(translation_ar) = 'array' and jsonb_array_length(translation_ar) > 0) n
  where n.id = q.id and n.j is distinct from q.translation_ar;
-- The last pages of the file use a font whose letters came out scrambled; these lines are read again from the page (668 to 670).
update public.questions q set translation_ar = t.j::jsonb from (values
  ('r49-q041', '["ماذا يصف المصطلح العلمي الموجود تحت كلمة ocean؟", "الإجابة: يصف ظاهرة أو تكوينًا جيولوجيًا."]'),
  ('r49-q042', '["أي جملة تعبّر عن رأي في القطعة؟", "الإجابة: الجملة التي تحتوي على suggest."]'),
  ('r49-q043', '["ما الفرق بين الظاهرتين المذكورتين في القطعة؟", "الإجابة: كل ظاهرة تتكوّن بطريقة مختلفة."]'),
  ('r49-q044', '["ماذا يحدث عندما تبتعد الصفائح التكتونية عن بعضها؟", "الإجابة: تتكوّن فجوة."]'),
  ('r49-q045', '["ماذا يتكوّن في الفجوة بين الصفائح التكتونية؟", "الإجابة: قشرة محيطية جديدة (قاع محيط جديد)."]'),
  ('r49-q046', '["كيف يكون الفريق ناجحًا؟", "الإجابة: بوجود قيادة قوية وتحفيز."]'),
  ('r49-q047', '["ما الذي يجعل الفريق فعالًا؟", "الإجابة: التشابه والثقة بين أعضاء الفريق."]'),
  ('r49-q048', '["وفقًا للقطعة، إلى أي مشكلة صحية قد تؤدي السمنة وفقدان الشهية العصبي؟", "الإجابة: أمراض القلب."]'),
  ('r49-n001', '["وفقًا للقطعة، ما أحد الأسباب المحتملة لمرض فقدان الشهية العصبي؟", "الإجابة: العوامل الوراثية (الجينات)."]'),
  ('r49-n002', '["وفقًا للقطعة، ماذا ذكرت القطعة عن السمنة في بعض المجتمعات؟", "الإجابة: ارتبطت السمنة بالثراء، لأن الأشخاص السمينين كان يُنظر إليهم على أنهم قادرون على توفير الطعام."]')) t(id, j) where t.id = q.id;
-- lines of other questions had been read as the translation of these
update public.questions set translation_ar = null where id in ('r49-q052', 'r49-q053', 'r49-n012');
