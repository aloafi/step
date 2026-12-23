-- The reading passages that came back in the most models, by their name. Names that say nothing about the passage (a chart, two passages, the meaning of a word) are left out.
create or replace function public.top_passages() returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('t', x.t, 'n', x.n) order by x.n desc, x.t), '[]') from (
    select coalesce(p.title_ar, p.title_en) t, count(distinct p.model_id) n from public.passages p join public.models m on m.id = p.model_id
    where m.section = 'reading' and coalesce(p.title_ar, p.title_en) !~ '(رسم بياني|معنى كلمة|Passage A|فهرس)' group by 1 having count(distinct p.model_id) > 2 order by 2 desc, 1 limit 12) x $$;
revoke execute on function public.top_passages() from public;
grant execute on function public.top_passages() to anon, authenticated;
notify pgrst, 'reload schema';
