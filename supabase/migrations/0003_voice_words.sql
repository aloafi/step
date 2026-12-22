-- The word list without anyone's progress, so the server can voice a word by its id. Same rows students already see.
create or replace function public.get_words() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_object_agg(v.id, jsonb_build_object('w', v.word, 's', v.correct_synonym)), '{}')
  from public.vocabulary_items v where v.duplicate_of is null and v.verification_status in ('AUTO_CONFIRMED','ADMIN_VERIFIED') $$;
revoke execute on function public.get_words() from public;
grant execute on function public.get_words() to anon, authenticated;
