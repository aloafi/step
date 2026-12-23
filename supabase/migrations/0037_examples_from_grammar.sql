-- Five more words with a sentence that uses them, this time from the grammar questions with their right answer in place.
do $do$ declare c jsonb := $ex${
"v008": "If I graduate this year, I will celebrate with my family.",
"v021": "The box was made from recycled paper.",
"v052": "My employers said they would provide hotel accommodation, but when I arrived, they didn’t.",
"v137": "The car was invented by the German engineer Carl Benz in 1886.",
"v182": "If I had had enough time, I would have visited Oxford."
}$ex$; begin
  if (select count(*) from public.vocabulary_items v where c ? v.id and v.example is null) <> 5 then raise exception 'unknown words or words with an example'; end if;
  if exists (select 1 from public.vocabulary_items v where c ? v.id and position(lower(v.word) in lower(c ->> v.id)) = 0) then raise exception 'a sentence without its word'; end if;
  update public.vocabulary_items v set example = c ->> v.id where c ? v.id;
end $do$;
