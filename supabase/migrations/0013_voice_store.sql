-- Every sentence the voice has ever said, kept for good: the sound is a file in the "voice" bucket, and this table says which ones exist and when each word starts.
-- The key is a fingerprint of the text and its mood, so the same sentence in sixteen models is recorded, and paid for, once.
create table if not exists private.voice_clips (
  key text primary key check (key ~ '^[0-9a-f]{40}$'), clip text not null, chars int not null, model text, words text, bytes int,
  claimed_at timestamptz, made_at timestamptz);
alter table private.voice_clips enable row level security;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('voice', 'voice', true, 3145728, array['audio/mpeg']) on conflict (id) do nothing;

create or replace function public.get_voice(p_key text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('w', coalesce(words, '')) from private.voice_clips where key = p_key and made_at is not null $$;

-- one recording at a time: the first asker makes it, everybody else waits for that one. A claim that never finished lapses.
create or replace function public.voice_claim(p_key text, p_clip text, p_chars int) returns text language plpgsql volatile security definer set search_path = '' as $$
begin
  insert into private.voice_clips as v (key, clip, chars, claimed_at) values (p_key, left(p_clip, 40), p_chars, now())
    on conflict (key) do update set claimed_at = now() where v.made_at is null and (v.claimed_at is null or v.claimed_at < now() - interval '25 seconds');
  if found then return 'make'; end if;
  return case when exists (select 1 from private.voice_clips where key = p_key and made_at is not null) then 'ready' else 'wait' end; end $$;
create or replace function public.voice_save(p_key text, p_clip text, p_chars int, p_model text, p_words text, p_bytes int) returns void language sql volatile security definer set search_path = '' as $$
  insert into private.voice_clips (key, clip, chars, model, words, bytes, made_at) values (p_key, left(p_clip, 40), p_chars, p_model, p_words, p_bytes, now())
  on conflict (key) do update set model = excluded.model, words = excluded.words, bytes = excluded.bytes, made_at = now(), claimed_at = null $$;
create or replace function public.voice_release(p_key text) returns void language sql volatile security definer set search_path = '' as $$
  update private.voice_clips set claimed_at = null where key = p_key and made_at is null $$;

revoke all on private.voice_clips from public, anon, authenticated;
revoke execute on function public.get_voice(text), public.voice_claim(text, text, int), public.voice_save(text, text, int, text, text, int), public.voice_release(text) from public, anon, authenticated;
grant execute on function public.get_voice(text) to anon, authenticated;
grant execute on function public.voice_claim(text, text, int), public.voice_save(text, text, int, text, text, int), public.voice_release(text) to service_role;
notify pgrst, 'reload schema';
