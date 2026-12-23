-- Headings of the source that the first reading missed. Six passages stood without a heading of their own, so their questions were shown beside the passage before them (questions about the Cold War beside a text on early economics);
-- and models 47 to 49 name their passages only on an index page. Every heading here is copied from the source (pages 224, 229, 409, 486, 487, 505, 616, 630, 647, 668 to 670 of the reading file); a name missing in one language is taken from the same passage in another model.
create temp table n (id text, after text, page int, en text, ar text, qs text[]) on commit drop;
insert into n values
('r19-s01', 'r19-p09', 224, 'Obsessive-Compulsive Disorder', 'اضطراب الوسواس القهري', '{r19-q027,r19-q028,r19-q029,r19-q030,r19-q031,r19-q032}'),
('r19-s02', 'r19-p14', 229, 'Aerobic and anaerobic exercise', 'التمارين الهوائية واللاهوائية', '{r19-q046}'),
('r33-s01', 'r33-p03', 409, 'The impact of culture on marketing strategies', 'تأثير الثقافة على استراتيجيات التسويق', '{r33-q015,r33-q016,r33-q017,r33-q018,r33-q019}'),
('r38-s01', 'r38-p05', 486, 'Britain and the European Union, 1973-2020', 'بريطانيا والاتحاد الأوروبي 1973-2020', '{r38-q016,r38-q017,r38-q018,r38-q019}'),
('r38-s02', 'r38-p06', 487, 'Brief History of the Internet in Saudi Arabia', 'تاريخ موجز للإنترنت في المملكة العربية السعودية', '{r38-q022,r38-q023,r38-q024}'),
('r39-s01', 'r39-p10', 505, 'The US response to the End of the Cold War', 'رد الولايات المتحدة على نهاية الحرب الباردة', '{r39-q029,r39-q030,r39-q031,r39-q032,r39-q033}');
insert into public.passages (id, model_id, position, title_en, title_ar, title_origin, passage_text, source_page, figures)
  select n.id, p.model_id, p.position, n.en, n.ar, 'source', null, n.page, '[]' from n join public.passages p on p.id = n.after on conflict (id) do nothing;
-- a new passage takes the place after the one it was read into
update public.passages p set position = r.k from (select x.id, row_number() over (partition by x.model_id order by x.position, x.id in (select id from n), x.id) k from public.passages x where x.model_id in ('r19', 'r33', 'r38', 'r39')) r where r.id = p.id and p.position <> r.k;
update public.questions q set passage_id = n.id from n where q.id = any (n.qs);
update public.questions set passage_id = 'r49-p16' where id in ('r49-q044', 'r49-q045');
update public.questions set passage_id = 'r49-p18' where id in ('r49-q048', 'r49-n002', 'r49-q050');
update public.passages p set title_en = coalesce(t.en, p.title_en), title_ar = coalesce(t.ar, p.title_ar), title_origin = 'source' from (values
  ('r47-p01', null, 'محمد علي كلاي'),
  ('r47-p02', 'Madagascar', 'مدغشقر'),
  ('r47-p03', 'Fast food', 'الوجبات السريعة'),
  ('r47-p04', 'Brazil’s water shortage', 'نقص المياه في البرازيل'),
  ('r47-p05', 'The Aral Sea', 'بحر الآرال'),
  ('r47-p06', null, 'رسم بياني'),
  ('r47-p07', null, 'رسم بياني'),
  ('r47-p08', 'Red flags that a text is spam', 'علامات تشير إلى أن الرسالة بريد عشوائي'),
  ('r47-p09', 'Acid Rain', 'المطر الحمضي'),
  ('r47-p10', 'Public Libraries', 'المكتبات العامة'),
  ('r47-p11', 'The success of Saudi Arabian soccer', 'نجاح كرة القدم السعودية'),
  ('r47-p12', null, 'رسالة بريد إلكتروني'),
  ('r47-p13', 'Bone broth', 'مرق العظام'),
  ('r48-p01', 'Dave’s reply', 'إجابة ديف'),
  ('r48-p02', 'Pigeons', 'الحمام'),
  ('r48-p03', null, 'النجوم والكواكب'),
  ('r48-p04', 'Website addresses', 'عناوين المواقع الإلكترونية'),
  ('r48-p05', null, 'مرآة اللياقة البدنية'),
  ('r48-p06', null, 'تضخم اقتصادي'),
  ('r48-p07', null, 'رسم بياني عن التذاكر الرياضية'),
  ('r48-p08', null, 'رسم بياني عن وسائل التواصل الاجتماعي'),
  ('r48-p09', 'Global warming', 'الاحتباس الحراري العالمي'),
  ('r48-p10', null, 'رسم بياني عن مصدر التوتر'),
  ('r48-p11', null, 'مخاطر الأمن المفرط'),
  ('r48-p12', null, 'إعلانات الوجبات السريعة'),
  ('r48-p13', null, 'الدراسة في الخارج'),
  ('r48-p14', 'Is your television killing you?', 'هل التلفاز يقتلك؟'),
  ('r48-p15', null, 'رسالة أحمد إلى حمد'),
  ('r49-p04', null, 'رسم بياني عن السفر'),
  ('r49-p05', null, 'رسم بياني عن الحجاج'),
  ('r49-p08', null, 'تحطم الطائرات'),
  ('r49-p09', null, 'الضرائب'),
  ('r49-p10', null, 'الحفاظ على الموطن'),
  ('r49-p11', null, 'الأبحاث التي تمولها الشركة'),
  ('r49-p13', null, 'النفايات السامة'),
  ('r49-p14', null, 'الفكر الاقتصادي غير الغربي'),
  ('r49-p16', 'Earth Structure', 'بنية الأرض'),
  ('r49-p17', 'Teamwork', 'العمل الجماعي'),
  ('r49-p18', 'Obesity & Anorexia', 'السمنة وفقدان الشهية العصبي'),
  ('r49-p20', null, 'سوبر سنتر وسوبرماركت'),
  ('r17-p01', null, 'قطعة كورونا'),
  ('r17-p04', null, 'فيتامين د'),
  ('r18-p09', 'Taxes and benefits', 'الضرائب والفوائد'),
  ('r29-p01', 'Team Rubicon: Working for a not-for-profit organization', null),
  ('r29-p08', 'Aggression in children', null),
  ('r30-p02', 'Using taxes to change social behavior', null),
  ('r30-p06', 'Muscle and nerve tissue', null),
  ('r31-p01', 'Life expectancy at birth', null),
  ('r32-p13', 'Private limited companies', 'شركات خاصة محدودة'),
  ('r02-p01', 'Stars', null),
  ('r03-p04', 'Air Pollution', null),
  ('r07-p01', 'Air Pollution', null),
  ('r04-p04', 'Ants', null),
  ('r05-p12', 'Berlin Wall', null),
  ('r08-p01', 'Currencies', null),
  ('r10-p02', 'The Suez Canal', null),
  ('r38-p11', 'Cupping', null),
  ('r39-p12', 'Knitting', null)
) t(id, en, ar) where p.id = t.id;
do $$ declare bad text; begin
  select string_agg(q.id, ', ') into bad from public.questions q left join public.passages p on p.id = q.passage_id where q.clue is not null and (p.id is null or position(q.clue in p.passage_text) = 0);
  if bad is not null then raise exception 'a clue lost its passage: %', bad; end if;
end $$;
