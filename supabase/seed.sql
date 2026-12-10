-- ============================================================================
-- Seed Reference Data for The Lost & Found Detective
-- Note: auth.users accounts should be created via Supabase Auth (signup UI or
-- Supabase Dashboard). The sample script below seeds demo records when a user
-- UUID exists, or you can use `backend/scripts/seed_demo.py` which creates
-- real Supabase Auth users and generates genuine 512-d CLIP embeddings.
-- ============================================================================

DO $$
DECLARE
  v_demo_user uuid;
  v_lost_id uuid := '11111111-1111-4111-8111-111111111101';
  v_found_id uuid := '22222222-2222-4222-8222-222222222202';
  v_match_id uuid := '33333333-3333-4333-8333-333333333303';
BEGIN
  SELECT id INTO v_demo_user FROM auth.users ORDER BY created_at ASC LIMIT 1;

  IF v_demo_user IS NULL THEN
    RAISE NOTICE 'No auth.users found yet; skipping demo item inserts. Sign up via the app or run backend/scripts/seed_demo.py.';
    RETURN;
  END IF;

  INSERT INTO public.items (
    id, user_id, report_type, title, description, category, brand, color,
    distinguishing_features, location_name, building, latitude, longitude,
    event_timestamp, status, ai_analysis, private_verification_facts
  )
  VALUES
  (
    v_lost_id,
    v_demo_user,
    'lost',
    'Space Gray MacBook Air 13" with Constellation Sticker',
    'Left inside a dark slate sleeve on the 3rd floor silent study table near the west windows.',
    'Electronics',
    'Apple',
    'Space Gray',
    ARRAY['Orion constellation sticker on lid', 'Small scuff on bottom-left corner', 'Dark slate neoprene sleeve'],
    'Main Library - 3rd Floor West',
    'Central Library',
    37.4275,
    -122.1697,
    now() - interval '6 hours',
    'matched',
    '{"category":"Electronics","brand":"Apple","primary_color":"Space Gray","condition":"Good with minor corner scuff"}'::jsonb,
    '["Orion constellation sticker near Apple logo","Lockscreen wallpaper shows snowy mountain","USB-C adapter inside front sleeve pocket"]'::jsonb
  ),
  (
    v_found_id,
    v_demo_user,
    'found',
    'Apple Laptop in Dark Grey Padded Sleeve',
    'Found unattended on a study desk in the Central Library 3rd floor quiet zone and turned in to the Library Security Desk.',
    'Electronics',
    'Apple',
    'Space Gray',
    ARRAY['Sticker on top lid', 'Neoprene zip sleeve'],
    'Central Library Security Desk',
    'Central Library',
    37.4276,
    -122.1698,
    now() - interval '4 hours',
    'matched',
    '{"category":"Electronics","brand":"Apple","primary_color":"Space Gray","condition":"Intact inside sleeve"}'::jsonb,
    '["White constellation decal on lid","67W charger cable in outer pocket","Serial suffix ends in X9Q2"]'::jsonb
  )
  ON CONFLICT (id) DO NOTHING;

  INSERT INTO public.matches (
    id, lost_item_id, found_item_id,
    visual_score, semantic_score, spatiotemporal_score, composite_score,
    confidence_tier, explanation, status
  )
  VALUES (
    v_match_id,
    v_lost_id,
    v_found_id,
    0.88,
    0.92,
    0.95,
    0.91,
    'high',
    'Strong visual and attribute alignment: both describe an Apple Space Gray laptop in a dark neoprene sleeve with a lid sticker, located in Central Library 3rd Floor within a 2-hour window.',
    'notified'
  )
  ON CONFLICT (lost_item_id, found_item_id) DO NOTHING;
END $$;
