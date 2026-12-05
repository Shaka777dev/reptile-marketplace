-- =============================================================================
-- Reference catalogue (real data, safe for production).
-- Every species starts as 'under_review': an administrator must confirm legal
-- eligibility in Thailand (and record notes/permits) before any listing of that
-- species can go live. Nothing is assumed to be legal by default.
-- Only "Pythons" is active at launch; the others are ready to switch on.
-- =============================================================================

insert into public.categories (slug, name, description, sort_order, is_active) values
  ('pythons',    'Pythons',    'Captive-bred pythons from verified breeders.', 10, true),
  ('boas',       'Boas',       'Captive-bred boas.',                            20, false),
  ('colubrids',  'Colubrids',  'Corn snakes, king snakes, rat snakes and more.', 30, false),
  ('other-snakes','Other snakes','Other captive-bred snake species.',           40, false),
  ('lizards',    'Lizards',    'Captive-bred lizards.',                         50, false)
on conflict (slug) do nothing;

insert into public.species (category_id, slug, common_name, scientific_name, cites_appendix, requires_permit, description)
select c.id, v.slug, v.common_name, v.scientific_name, 'II', true, v.description
from public.categories c
cross join (values
  ('bredls-python',        'Bredl''s python',        'Morelia bredli',
   'A robust carpet-python relative from central Australia, known for rich red and orange tones.'),
  ('childrens-python',     'Children''s python',     'Antaresia childreni',
   'A small, calm Australian python — an excellent first python.'),
  ('spotted-python',       'Spotted python',         'Antaresia maculosa',
   'Compact, hardy and attractively patterned; popular with keepers of all levels.'),
  ('black-headed-python',  'Black-headed python',    'Aspidites melanocephalus',
   'A striking, banded Australian python with a glossy black head. For experienced keepers.')
) as v(slug, common_name, scientific_name, description)
where c.slug = 'pythons'
on conflict (slug) do nothing;
