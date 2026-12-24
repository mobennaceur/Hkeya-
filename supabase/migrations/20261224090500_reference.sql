-- Référentiels, générés par « node tools/backend/reference.mjs » à partir de src/i18n/messages. Ne pas modifier à la main.

insert into public.themes (code, names) values
  ('khrafa', 'Contes خرافات'),
  ('dhikra', 'Souvenirs ذكريات'),
  ('houma', 'Le quartier الحيّ الحومة'),
  ('koujina', 'Cuisine مطبخ الكوجينة'),
  ('bhar', 'La mer البحر'),
  ('ghorba', 'Loin du pays الغربة'),
  ('ousoura', 'Légendes أساطير'),
  ('dohk', 'Pour rire طرائف ضحك'),
  ('koura', 'Football كرة القدم الكورة')
on conflict (code) do update set names = excluded.names;

insert into public.regions (code, names) values
  ('tunis', 'Tunis تونس'),
  ('ariana', 'Ariana أريانة'),
  ('benarous', 'Ben Arous بن عروس'),
  ('manouba', 'La Manouba منّوبة'),
  ('bizerte', 'Bizerte بنزرت'),
  ('nabeul', 'Nabeul نابل'),
  ('zaghouan', 'Zaghouan زغوان'),
  ('beja', 'Béja باجة'),
  ('jendouba', 'Jendouba جندوبة'),
  ('kef', 'Le Kef الكاف'),
  ('siliana', 'Siliana سليانة'),
  ('sousse', 'Sousse سوسة'),
  ('monastir', 'Monastir المنستير'),
  ('mahdia', 'Mahdia المهديّة'),
  ('kairouan', 'Kairouan القيروان'),
  ('kasserine', 'Kasserine القصرين'),
  ('sidibouzid', 'Sidi Bouzid سيدي بوزيد'),
  ('sfax', 'Sfax صفاقس'),
  ('gafsa', 'Gafsa قفصة'),
  ('tozeur', 'Tozeur توزر'),
  ('kebili', 'Kébili قبلّي'),
  ('gabes', 'Gabès قابس'),
  ('medenine', 'Médenine مدنين'),
  ('tataouine', 'Tataouine تطاوين'),
  ('abroad', 'À l’étranger خارج الوطن')
on conflict (code) do update set names = excluded.names;
