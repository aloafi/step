-- The Arabic of the source came out of the PDF with vowel marks torn from their letters ("دائ ً مًا" for "دائمًا") and spaces before the stops. Only marks and spaces change here, never a word.
create or replace function private.tidy_ar(t text) returns text language sql immutable set search_path = '' as $$
  select btrim(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(regexp_replace(t,
    '([ء-ي]) ?([ً-ْ]) ([ء-ي])\2+', '\1\3\2', 'g'),            -- the letter comes back to its word, with its mark
    '([ً-ْ])\1+', '\1', 'g'), '([ً-ْ]) [ً-ْ] ', '\1 ', 'g'), ' [ً-ْ] ', ' ', 'g'),
    ' +([.,،؛؟?!:)])', '\1', 'g'), '\( +', '(', 'g'), '([؟?]) +([؟?])', '\1', 'g'), ' {2,}', ' ', 'g')) $$;
update public.questions q set translation_ar = n.j from (select id, (select jsonb_agg(private.tidy_ar(x) order by k) from jsonb_array_elements_text(translation_ar) with ordinality e(x, k)) j from public.questions where jsonb_typeof(translation_ar) = 'array' and jsonb_array_length(translation_ar) > 0) n
  where n.id = q.id and n.j is distinct from q.translation_ar;
-- four lines of other questions had been read as the translation of this one
update public.questions set translation_ar = null where id = 'r49-q052' and translation_ar ->> 0 like '%Shaking%';
