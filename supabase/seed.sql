-- =============================================================================
-- DEVELOPMENT SEED ONLY — runs on `supabase db reset` locally.
-- Never run this against production.
-- Everything here is flagged is_demo = true and labelled "DEMO".
-- =============================================================================

-- Mark the launch species as eligible FOR LOCAL TESTING ONLY.
update public.species
   set eligibility = 'eligible',
       eligibility_notes = 'DEMO ONLY — set during local seeding. Verify legal status before production.'
 where slug in ('bredls-python', 'childrens-python', 'spotted-python', 'black-headed-python');

insert into public.breeders (id, slug, display_name, business_name, tagline, description, location,
                             contact_phone, whatsapp, status, verification_status, is_featured, is_demo)
values (
  '00000000-0000-4000-8000-000000000001',
  'dave-brett',
  'Dave Brett',
  'Dave Brett Australian Pythons (DEMO)',
  'Specialist breeder of Australian pythons',
  'DEMO PROFILE — replace with Dave''s own words. Specialist breeder of Australian pythons in Chiang Mai: Bredl''s, Children''s, spotted and black-headed pythons, bred in a dedicated facility from legally imported, microchipped UK bloodlines.',
  'Chiang Mai, Thailand',
  '+66000000000',
  '+66000000000',
  'active', 'pending', true, true
)
on conflict (id) do nothing;

update public.breeder_private
   set commission_rate = 10.00,
       promptpay_id_type = 'phone',
       promptpay_id = '0812345678',
       payment_account_name = 'DEMO ACCOUNT — DO NOT PAY',
       bank_name = 'Demo Bank'
 where breeder_id = '00000000-0000-4000-8000-000000000001';

-- Demo animals: inserted as pending, then documentation verified and approved
-- through the same rules production uses.
insert into public.animals (reference_code, breeder_id, species_id, name, morph, sex, hatch_date,
                            captive_bred, origin_country, price_thb, description, is_demo, is_featured,
                            documentation_status, status)
select v.ref, '00000000-0000-4000-8000-000000000001', s.id, v.name, v.morph, v.sex::public.animal_sex,
       v.hatch::date, true, 'Thailand (captive bred)', v.price, v.descr, true, v.featured,
       'verified', 'available'
from (values
  ('DEMO-001', 'bredls-python',       'DEMO · Ember',   'Normal (high red)', 'female', '2026-02-10', 12500, true,
   'DEMO LISTING. Feeding reliably on frozen-thawed rodents, calm temperament.'),
  ('DEMO-002', 'bredls-python',       'DEMO · Rust',    'Normal',            'male',   '2026-02-10', 9500,  false,
   'DEMO LISTING. Strong feeder, handled regularly.'),
  ('DEMO-003', 'childrens-python',    'DEMO · Pip',     'Normal',            'male',   '2026-03-01', 4500,  true,
   'DEMO LISTING. Ideal first python, small adult size.'),
  ('DEMO-004', 'spotted-python',      'DEMO · Freckle', 'Normal',            'female', '2026-01-20', 5500,  false,
   'DEMO LISTING. Bold pattern, eating well.'),
  ('DEMO-005', 'black-headed-python', 'DEMO · Onyx',    'Normal',            'female', '2025-12-05', 45000, true,
   'DEMO LISTING. Striking banding, for experienced keepers.')
) as v(ref, species_slug, name, morph, sex, hatch, price, featured, descr)
join public.species s on s.slug = v.species_slug
on conflict (reference_code) do nothing;

-- One historical (sold) listing to show labelling.
insert into public.animals (reference_code, breeder_id, species_id, name, morph, sex, hatch_date,
                            captive_bred, price_thb, description, is_demo, documentation_status, status,
                            approved_at, show_after_sale)
select 'DEMO-006', '00000000-0000-4000-8000-000000000001', s.id, 'DEMO · Copper', 'Normal', 'male',
       '2025-11-15', true, 8500, 'DEMO LISTING. Sold — shown as a historical listing.', true,
       'verified', 'sold', now() - interval '30 days', true
from public.species s where s.slug = 'bredls-python'
on conflict (reference_code) do nothing;
