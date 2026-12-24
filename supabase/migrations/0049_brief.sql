-- A passage said shortly in Arabic, paragraph by paragraph, for whoever asks for it. Written by AI and marked on screen; the English text is untouched.
-- The list follows the lines the page draws, so it belongs to one exact text: "of" is the text's md5, and a text that is edited later simply has no summary until a new one is written.
-- The file (seed/brief.json.asc) is encrypted like the bank: {"passage": {"m": "md5", "g": ["line", ...]}}.
alter table public.passages add column if not exists brief jsonb, add column if not exists brief_of text;
create or replace function private.load_brief(b jsonb) returns integer language plpgsql volatile set search_path = '' as $$ declare n integer; begin
  update public.passages p set brief = e.value -> 'g', brief_of = e.value ->> 'm' from jsonb_each(b) e where p.id = e.key and md5(p.passage_text) = e.value ->> 'm';
  get diagnostics n = row_count; return n; end $$;
revoke all on function private.load_brief(jsonb) from public, anon, authenticated;
create or replace function public.get_brief(p_id text) returns jsonb language sql stable security definer set search_path = '' as $$
  select p.brief from public.passages p where p.id = p_id and p.brief_of = md5(p.passage_text) $$;
revoke all on function public.get_brief(text) from public;
grant execute on function public.get_brief(text) to anon, authenticated;
notify pgrst, 'reload schema'
