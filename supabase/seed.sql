-- =============================================================================
-- DEVELOPMENT SEED ONLY (supabase db reset). Never run on production.
-- Everything is flagged is_demo / labelled DEMO.
-- =============================================================================
insert into public.operators (id, slug, name, tagline, description, location, brand_color, contact_phone, whatsapp,
                              license_number, cancellation_policy, status, verification_status, is_featured, is_demo)
values ('00000000-0000-4000-8000-0000000000a1', 'andaman-blue', 'Andaman Blue Divers (DEMO)',
        'Small-group diving around Koh Phi Phi',
        'DEMO OPERATOR. Family-run PADI dive centre taking small groups to the best reefs of the Andaman Sea.',
        'Phuket, Thailand', '#0e7490', '+66000000000', '+66000000000', 'TAT 00/00000 (demo)',
        'Free cancellation up to 48 hours before the trip. Weather cancellations are fully refunded.',
        'active', 'verified', true, true)
on conflict (id) do nothing;

update public.operator_private
   set commission_rate = 15, promptpay_id_type = 'phone', promptpay_id = '0812345678',
       payment_account_name = 'DEMO ACCOUNT - DO NOT PAY', bank_name = 'Demo Bank'
 where operator_id = '00000000-0000-4000-8000-0000000000a1';

insert into public.tours (operator_id, slug, title, category, summary, description, duration_text, meeting_point,
                          included, not_included, what_to_bring, price_thb, child_price_thb, child_age_note,
                          max_guests_per_booking, daily_capacity, status, is_featured, sort_order)
values
  ('00000000-0000-4000-8000-0000000000a1', 'phi-phi-two-dive-day', 'Phi Phi two-dive day trip (DEMO)', 'Diving',
   'Two guided dives at Phi Phi''s best reefs, lunch on board.',
   'DEMO TOUR. Speedboat to Koh Phi Phi with two guided dives for certified divers.',
   'Full day, 7:30am–5pm', 'Chalong Pier, Phuket — gate 2',
   E'Hotel pickup\nTwo guided dives\nLunch and drinks\nEquipment', 'National park fee (฿400)', E'Swimwear\nTowel\nSunscreen',
   3900, null, null, 8, 12, 'active', true, 1),
  ('00000000-0000-4000-8000-0000000000a1', 'snorkel-family-day', 'Family snorkel day (DEMO)', 'Snorkelling',
   'Easy snorkelling at sheltered bays, great for kids.',
   'DEMO TOUR. Gentle family trip with snorkel guides.', 'Full day, 8am–4pm', 'Chalong Pier, Phuket',
   E'Hotel pickup\nSnorkel gear\nLunch', null, E'Swimwear\nTowel', 2200, 1500, 'Children 4–11', 10, 30, 'active', false, 2)
on conflict do nothing;
