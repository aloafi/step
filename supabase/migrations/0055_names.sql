-- Passages without a name of their own: the source calls a dozen of them only «رسم بياني», two "Passage A / Passage B" and leaves others blank. The name now says what they are about, taken from their text, questions or the source's own remark («قطعة بدون عنوان عن الرياح»).
update public.passages p set title_en = coalesce(v.en, p.title_en), title_ar = v.ar, title_origin = 'generated' from (values
  ('r01-p09', null, 'التسوق والملابس'), ('r09-p11', null, 'محادثة Tom و Roger'), ('r09-p12', null, 'إعلان فيه سعر'), ('r16-p11', 'Wind Power', 'طاقة الرياح'), ('r46-p11', 'The Huns', 'قبائل الهون'), ('r43-p08', 'Wordle', 'لعبة الكلمات Wordle'),
  ('r20-p21', null, 'قطعة بلا عنوان في الملف'), ('r20-p22', null, 'قطعة أخرى بلا عنوان في الملف'),
  ('r16-p07', null, 'رسم بياني: الرواتب حسب التعليم'), ('r35-p07', null, 'رسم بياني: مبيعات السيارات الكهربائية'), ('r36-p08', null, 'رسم بياني: ركاب شركات الطيران'), ('r40-p08', null, 'رسم بياني: وسائل الذهاب إلى العمل'),
  ('r42-p08', null, 'رسم بياني: متوسط العمر المتوقع'), ('r43-p07', null, 'رسم بياني: الأعمار في الأردن والسعودية'), ('r44-p07', null, 'رسم بياني: القراءة والكتابة عند الكبار'), ('r44-p11', null, 'رسم بياني: السياح في اليابان'),
  ('r45-p08', null, 'رسم بياني: الحرارة في طوكيو ولندن'), ('r46-p07', null, 'رسم بياني: الزواج والطلاق في الولايات'), ('r47-p06', null, 'رسم بياني: عدد الزوار كل شهر'), ('r47-p07', null, 'رسم بياني: إيرادات الشركة كل شهر')) v(id, en, ar)
  where p.id = v.id and (p.title_ar is distinct from v.ar or (v.en is not null and p.title_en is distinct from v.en));
select 1
