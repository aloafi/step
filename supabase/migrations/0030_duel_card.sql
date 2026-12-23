-- What a chat shows for a duel link: who is asking and how many questions. The same two facts the page shows before starting.
create or replace function public.duel_card(p_code text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('host', d.host, 'n', cardinality(d.question_ids)) from private.duels d where d.code = p_code and p_code ~ '^[a-z2-9]{8}$' $$;
revoke execute on function public.duel_card(text) from public;
grant execute on function public.duel_card(text) to anon, authenticated;
notify pgrst, 'reload schema';
