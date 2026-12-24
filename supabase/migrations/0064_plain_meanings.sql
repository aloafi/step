-- Spelling of the source's Arabic meanings (hamza, ta marbuta), and one English word with its letters swapped. The meanings themselves are untouched.
update public.vocabulary_items v set meaning_ar = x.t from (values
  ('v004', 'تعريف أو شرح'),
  ('v009', 'الاستخدام مرة أخرى'),
  ('v012', 'حديث أو الأخير أو الحالي'),
  ('v016', 'مشرق أو لامع'),
  ('v020', 'مشكلة'),
  ('v034', 'أكوام أو حزم'),
  ('v038', 'موجات عظيمة'),
  ('v044', 'ضغط، إجهاد'),
  ('v047', 'كافٍ'),
  ('v051', 'خطة'),
  ('v054', 'وعاء، حاوية'),
  ('v055', 'إنتاج، حل'),
  ('v059', 'رحلة، بعثة'),
  ('v065', 'توجّه إلى'),
  ('v077', 'صحي أكثر'),
  ('v082', 'أصل')
) x(id, t) where v.id = x.id;
update public.vocabulary_items set word = 'operation pioneer' where id = 'v070' and word = 'opertation pioneer';
update public.passages set title_en = 'Separating mixture (filtering, decanting, centrifuging)' where id = 'r32-p03';
