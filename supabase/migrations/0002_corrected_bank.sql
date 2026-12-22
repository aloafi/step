-- Corrected bank: updates in place, keeps every student attempt, stores the source's own warnings.
create or replace function private.load_bank(b jsonb) returns jsonb language plpgsql volatile set search_path = '' as $$
begin
  create temp table t_m on commit drop as select m from jsonb_array_elements(b -> 'models') m;
  create temp table t_q on commit drop as select m ->> 'id' mid, m ->> 'source_file' f, q from t_m, jsonb_array_elements(m -> 'questions') q
    where not exists (select 1 from public.questions x where x.id = q ->> 'id' and x.verification_status in ('ADMIN_VERIFIED','REJECTED'));
  insert into public.extraction_jobs (section, file_name, file_hash, file_type, status, total_pages, processed_pages)
    select s.key, s.value ->> 'file', s.value ->> 'sha256', 'pdf', 'DONE', (s.value ->> 'pages')::int, (s.value ->> 'pages')::int from jsonb_each(b -> 'sources') s on conflict (file_hash) do nothing;
  insert into public.models (id, title, section, number, source_file, source_page, total_questions)
    select m ->> 'id', m ->> 'title', m ->> 'section', (m ->> 'number')::int, m ->> 'source_file', (m ->> 'source_page')::int, jsonb_array_length(m -> 'questions') from t_m
    on conflict (id) do update set title = excluded.title, total_questions = excluded.total_questions;
  insert into public.passages (id, model_id, position, source_label, title_en, title_ar, title_origin, passage_text, source_page, figures)
    select p ->> 'id', m ->> 'id', (p ->> 'order')::int, p ->> 'source_label', nullif(p ->> 'title_en', ''), nullif(p ->> 'title_ar', ''), p ->> 'title_origin', nullif(p ->> 'text', ''), (p ->> 'source_page')::int, p -> 'figures' from t_m, jsonb_array_elements(m -> 'passages') p
    on conflict (id) do update set position = excluded.position, source_label = excluded.source_label, source_page = excluded.source_page, title_en = excluded.title_en, title_ar = excluded.title_ar, passage_text = excluded.passage_text, figures = excluded.figures;
  insert into public.questions (id, model_id, passage_id, position, question_type, question_text, lang, translation_ar, source_file, source_page, source_question_number, bbox, verified_answer_label, verified_answer_text, unverified_text, verification_status, review_reasons, confidence_score, content_hash, source_explanation)
    select q ->> 'id', mid, q ->> 'passage_id', (q ->> 'order')::int, q ->> 'type', q ->> 'text', q ->> 'lang', nullif(q -> 'translation', 'null'), f, (q ->> 'source_page')::int, q ->> 'number', q -> 'bbox', q ->> 'answer', q ->> 'answer_text', q ->> 'unverified_text', q ->> 'status',
      array(select jsonb_array_elements_text(q -> 'reasons')), (q ->> 'confidence')::numeric, q ->> 'hash', nullif(q ->> 'note', '') from t_q
    on conflict (id) do update set position = excluded.position, question_type = excluded.question_type, lang = excluded.lang, source_page = excluded.source_page, source_question_number = excluded.source_question_number, source_explanation = excluded.source_explanation, updated_at = now(), passage_id = excluded.passage_id, question_text = excluded.question_text, translation_ar = excluded.translation_ar, verified_answer_label = excluded.verified_answer_label, verified_answer_text = excluded.verified_answer_text,
      unverified_text = excluded.unverified_text, verification_status = excluded.verification_status, review_reasons = excluded.review_reasons, confidence_score = excluded.confidence_score, content_hash = excluded.content_hash, bbox = excluded.bbox;
  insert into public.options (question_id, option_label, source_label, option_text, option_order, is_correct, underline_detected)
    select q ->> 'id', o ->> 'label', o ->> 'source_label', o ->> 'text', i, (o ->> 'correct')::boolean, (o ->> 'underline')::numeric from t_q, jsonb_array_elements(q -> 'options') with ordinality z(o, i)
    on conflict (question_id, option_label) do update set source_label = excluded.source_label, option_text = excluded.option_text, option_order = excluded.option_order, is_correct = excluded.is_correct, underline_detected = excluded.underline_detected;
  -- options that the corrected question no longer has
  delete from public.options o using t_q where o.question_id = t_q.q ->> 'id' and not exists (select 1 from jsonb_array_elements(t_q.q -> 'options') x where x ->> 'label' = o.option_label);
  -- fragments that were never questions: hidden, not deleted, so attempts keep their history
  update public.questions set verification_status = 'REJECTED', updated_at = now() where id in (select jsonb_array_elements_text(coalesce(b -> 'retired_questions', '[]'))) and verification_status <> 'ADMIN_VERIFIED';
  insert into public.vocabulary_items (id, position, source_file, source_page, word, correct_synonym, meaning_ar, bbox, verification_status, duplicate_of, content_hash)
    select v ->> 'id', i, b #>> '{sources,vocabulary,file}', (v ->> 'source_page')::int, v ->> 'word', v ->> 'synonym', v ->> 'ar', v -> 'bbox', v ->> 'status', v ->> 'duplicate_of', v ->> 'hash' from jsonb_array_elements(b -> 'vocabulary') with ordinality z(v, i) on conflict (id) do nothing;
  return jsonb_build_object('models', (select count(*) from public.models), 'passages', (select count(*) from public.passages), 'questions', (select count(*) from public.questions), 'options', (select count(*) from public.options), 'vocab', (select count(*) from public.vocabulary_items));
end $$;
revoke all on function private.load_bank(jsonb) from public, anon, authenticated;

create or replace function public.get_model(p_id text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('id', m.id, 'section', m.section, 'n', m.number, 'title', m.title,
    'passages', coalesce((select jsonb_agg(private.p_json(p) order by p.position) from public.passages p where p.model_id = m.id
      and exists (select 1 from public.questions q where q.passage_id = p.id and private.vis(q))), '[]'),
    'questions', coalesce((select jsonb_agg(private.q_json(q) order by q.position) from public.questions q where q.model_id = m.id and private.vis(q)), '[]'))
  from public.models m where m.id = p_id $$;
