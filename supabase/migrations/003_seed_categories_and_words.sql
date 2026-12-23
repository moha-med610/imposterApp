-- Phase 2: Seed 12 Initial Categories & Bilingual Words (English & Egyptian Arabic)

INSERT INTO public.categories (slug, name_en, name_ar, icon, color_start, color_end, is_random, sort_order)
VALUES
  ('food-drinks', 'Food & Drinks', 'أكل وشرب', '🍕', '#FF9F43', '#EC4899', false, 1),
  ('clothes-fashion', 'Clothes & Fashion', 'لبس وموضة', '👕', '#EC4899', '#8B5CF6', false, 2),
  ('animals', 'Animals', 'حيوانات', '🦁', '#FFD93D', '#FF9F43', false, 3),
  ('countries', 'Countries', 'دول', '🌍', '#3B82F6', '#2ED8A3', false, 4),
  ('technology', 'Technology', 'تكنولوجيا', '📱', '#8B5CF6', '#3B82F6', false, 5),
  ('sports', 'Sports', 'رياضة', '⚽', '#2ED8A3', '#3B82F6', false, 6),
  ('places', 'Places', 'أماكن', '✈️', '#3B82F6', '#8B5CF6', false, 7),
  ('vehicles', 'Vehicles', 'مواصلات وعربيات', '🚗', '#FF5D73', '#FF9F43', false, 8),
  ('professions', 'Professions', 'مهن ووظائف', '👨‍⚕️', '#2ED8A3', '#8B5CF6', false, 9),
  ('household-items', 'Household Items', 'أدوات البيت', '🛋️', '#8B5CF6', '#EC4899', false, 10),
  ('famous-characters', 'Famous Characters', 'شخصيات مشهورة', '🌟', '#FFD93D', '#EC4899', false, 11),
  ('random', 'Random', 'عشوائي (من كله)', '🎲', '#7C5CFC', '#2ED8A3', true, 12)
ON CONFLICT (slug) DO UPDATE SET
  name_en = EXCLUDED.name_en,
  name_ar = EXCLUDED.name_ar,
  icon = EXCLUDED.icon,
  color_start = EXCLUDED.color_start,
  color_end = EXCLUDED.color_end,
  is_random = EXCLUDED.is_random,
  sort_order = EXCLUDED.sort_order;

-- Seed Words per Category
WITH cat AS (
  SELECT id, slug FROM public.categories
)
INSERT INTO public.words (category_id, word_en, word_ar)
SELECT cat.id, w.word_en, w.word_ar
FROM cat
JOIN (
  VALUES
    -- 1. Food & Drinks
    ('food-drinks', 'Pizza', 'بيتزا'),
    ('food-drinks', 'Burger', 'برجر'),
    ('food-drinks', 'Sushi', 'سوشي'),
    ('food-drinks', 'Coffee', 'قهوة'),
    ('food-drinks', 'Ice Cream', 'آيس كريم'),
    ('food-drinks', 'Koshary', 'كشري'),

    -- 2. Clothes & Fashion
    ('clothes-fashion', 'T-Shirt', 'تيشيرت'),
    ('clothes-fashion', 'Jeans', 'بنطلون جينز'),
    ('clothes-fashion', 'Jacket', 'جاكيت'),
    ('clothes-fashion', 'Sneakers', 'كوتشي'),
    ('clothes-fashion', 'Dress', 'فستان'),

    -- 3. Animals
    ('animals', 'Lion', 'أسد'),
    ('animals', 'Elephant', 'فيل'),
    ('animals', 'Cat', 'قطة'),
    ('animals', 'Dog', 'كلب'),
    ('animals', 'Dolphin', 'دولفين'),

    -- 4. Countries
    ('countries', 'Egypt', 'مصر'),
    ('countries', 'Japan', 'اليابان'),
    ('countries', 'France', 'فرنسا'),
    ('countries', 'Brazil', 'البرازيل'),
    ('countries', 'Italy', 'إيطاليا'),

    -- 5. Technology
    ('technology', 'Smartphone', 'موبايل'),
    ('technology', 'Laptop', 'لابتوب'),
    ('technology', 'Keyboard', 'كيبورد'),
    ('technology', 'Headphones', 'سماعات'),
    ('technology', 'Camera', 'كاميرا'),

    -- 6. Sports
    ('sports', 'Football', 'كورة قدم'),
    ('sports', 'Basketball', 'كرة سلة'),
    ('sports', 'Tennis', 'تنس'),
    ('sports', 'Swimming', 'سباحة'),

    -- 7. Places
    ('places', 'Airport', 'مطار'),
    ('places', 'Hospital', 'مستشفى'),
    ('places', 'Restaurant', 'مطعم'),
    ('places', 'School', 'مدرسة'),
    ('places', 'Cinema', 'سينما'),

    -- 8. Vehicles
    ('vehicles', 'Car', 'عربية'),
    ('vehicles', 'Motorcycle', 'موتوسيكل'),
    ('vehicles', 'Airplane', 'طيارة'),
    ('vehicles', 'Train', 'قطر'),

    -- 9. Professions
    ('professions', 'Doctor', 'دكتور'),
    ('professions', 'Engineer', 'مهندس'),
    ('professions', 'Teacher', 'مدرّس'),
    ('professions', 'Pilot', 'طيّار'),

    -- 10. Household Items
    ('household-items', 'Refrigerator', 'تلاجة'),
    ('household-items', 'Television', 'تليفزيون'),
    ('household-items', 'Sofa', 'كنبة'),
    ('household-items', 'Washing Machine', 'غسالة'),

    -- 11. Famous Characters
    ('famous-characters', 'Spider-Man', 'سبايدر مان'),
    ('famous-characters', 'Batman', 'باتمان'),
    ('famous-characters', 'Harry Potter', 'هاري بوتر'),
    ('famous-characters', 'Sherlock Holmes', 'شارلوك هولمز'),
    ('famous-characters', 'Mickey Mouse', 'ميكي ماوس'),
    ('famous-characters', 'Mohamed Salah', 'محمد صلاح'),
    ('famous-characters', 'Lionel Messi', 'ليونيل ميسي'),
    ('famous-characters', 'Adel Imam', 'عادل إمام')
) AS w(slug, word_en, word_ar)
  ON cat.slug = w.slug
ON CONFLICT (category_id, word_en) DO NOTHING;
