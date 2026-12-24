-- The catalog says which reading models can be read, not only answered: at least nine of ten of their passages come with a text (or a figure) in the source.
create or replace function public.get_catalog() returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'models', (select jsonb_agg(jsonb_build_object('id', m.id, 'section', m.section, 'n', m.number, 'title', m.title, 'q', c.q, 'mcq', c.mcq) || case when m.section = 'reading' and t.texts >= .9 * t.n then '{"texts": true}'::jsonb else '{}'::jsonb end order by m.section, m.number)
      from public.models m join lateral (select count(*) filter (where private.vis(q)) q, count(*) filter (where private.ok(q) and q.question_type = 'mcq') mcq from public.questions q where q.model_id = m.id) c on true
      join lateral (select count(*) n, count(*) filter (where p.passage_text <> '' or p.text_from is not null or jsonb_array_length(p.figures) > 0) texts from public.passages p where p.model_id = m.id and exists (select 1 from public.questions u where u.passage_id = p.id and private.vis(u))) t on true),
    'vocab', (select count(*) from public.vocabulary_items v where v.duplicate_of is null and v.verification_status in ('AUTO_CONFIRMED','ADMIN_VERIFIED'))) $$;
notify pgrst, 'reload schema'
