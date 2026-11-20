-- ============================================================
-- E2E probe: campaigns, A/B testing, automations
--
-- STATUS: written 2026-11-20 while the Supabase project was paused.
--         NOT YET EXECUTED. The flags for these features stay OFF until
--         this probe ends in PROBE_PASS on a real database.
--
-- How it works
--   One DO block = one transaction. It creates two disposable users,
--   runs every check as `authenticated` with that user's JWT claims
--   (the same path PostgREST takes), and ALWAYS ends by raising:
--     PROBE_PASS <n> checks ...   every check held
--     PROBE_FAIL <check> ...      first check that did not hold
--   Raising aborts the transaction, so nothing this script writes can
--   survive: no test users, no rows, on pass or on fail. There is no
--   cleanup step to forget.
--
-- Run it against a staging branch first (Supabase SQL editor, or
-- `psql -f`), then production. A result that is neither PROBE_PASS nor
-- PROBE_FAIL is a script error: read the message, do not treat as pass.
-- ============================================================

DO $probe$
DECLARE
  uid_a uuid := gen_random_uuid();
  uid_b uuid := gen_random_uuid();
  email_a text := 'probe-a-' || uid_a || '@siggy-e2e-probe.invalid';
  email_b text := 'probe-b-' || uid_b || '@siggy-e2e-probe.invalid';
  claims_a text;
  claims_b text;
  passed text[] := '{}';
  n bigint;
  camp_id uuid;
  sig_id uuid;
  ctrl_id uuid;
  chal_id uuid;
  test_id uuid := gen_random_uuid();
  banner_a uuid;
  banner_b uuid;
  rule_id uuid;
  verdict json;
  active_flag boolean;
BEGIN
  claims_a := json_build_object('sub', uid_a, 'email', email_a, 'role', 'authenticated')::text;
  claims_b := json_build_object('sub', uid_b, 'email', email_b, 'role', 'authenticated')::text;

  -- ── Fixtures (privileged) ─────────────────────────────────────
  INSERT INTO auth.users (instance_id, id, aud, role, email, encrypted_password,
                          email_confirmed_at, created_at, updated_at,
                          raw_app_meta_data, raw_user_meta_data)
  VALUES
    ('00000000-0000-0000-0000-000000000000', uid_a, 'authenticated', 'authenticated', email_a, '', now(), now(), now(), '{}', '{}'),
    ('00000000-0000-0000-0000-000000000000', uid_b, 'authenticated', 'authenticated', email_b, '', now(), now(), now(), '{}', '{}');

  SELECT count(*) INTO n FROM public.profiles WHERE id IN (uid_a, uid_b);
  IF n <> 2 THEN RAISE EXCEPTION 'PROBE_FAIL fixtures: handle_new_user created % of 2 profiles', n; END IF;

  -- Two A/B banners exceed the free-plan limit of one.
  UPDATE public.profiles SET plan = 'pro' WHERE id = uid_a;

  -- ══ CAMPAIGNS ════════════════════════════════════════════════
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', claims_a, true);

  -- C1 owner creates a campaign with the exact shape the store sends
  INSERT INTO public.campaigns (user_id, name, description, content_type, content_config,
                                default_content_config, schedule_type, schedule_rules,
                                target_scope, status, timezone)
  VALUES (uid_a, 'Probe campaign', NULL, 'banner', '{"bannerId":"x"}', NULL, 'one_time',
          '{"type":"one_time","startDate":"2026-01-01","endDate":"2026-12-31"}',
          'self', 'scheduled', 'America/New_York')
  RETURNING id INTO camp_id;
  passed := array_append(passed, 'C1 owner insert');

  -- C2 an insert without user_id is rejected (why the store must set it)
  BEGIN
    INSERT INTO public.campaigns (name, content_type, content_config, schedule_type, schedule_rules)
    VALUES ('No owner', 'banner', '{}', 'one_time', '{}');
    RAISE EXCEPTION 'PROBE_FAIL C2: ownerless campaign insert was accepted';
  EXCEPTION WHEN insufficient_privilege THEN
    passed := array_append(passed, 'C2 ownerless insert rejected');
  END;

  -- C3 lifecycle transitions the UI performs, and an invalid status
  UPDATE public.campaigns SET status = 'active' WHERE id = camp_id;
  UPDATE public.campaigns SET status = 'paused' WHERE id = camp_id;
  UPDATE public.campaigns SET status = 'completed' WHERE id = camp_id;
  UPDATE public.campaigns SET status = 'draft' WHERE id = camp_id;
  UPDATE public.campaigns SET status = 'active' WHERE id = camp_id;
  BEGIN
    UPDATE public.campaigns SET status = 'bogus' WHERE id = camp_id;
    RAISE EXCEPTION 'PROBE_FAIL C3: invalid status accepted';
  EXCEPTION WHEN check_violation THEN
    passed := array_append(passed, 'C3 lifecycle + status check');
  END;

  -- C4 tenant isolation: B cannot see, change, or delete A's campaign
  PERFORM set_config('request.jwt.claims', claims_b, true);
  SELECT count(*) INTO n FROM public.campaigns;
  IF n <> 0 THEN RAISE EXCEPTION 'PROBE_FAIL C4: B sees % campaigns', n; END IF;
  UPDATE public.campaigns SET name = 'hijacked' WHERE id = camp_id;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'PROBE_FAIL C4: B updated % campaigns', n; END IF;
  DELETE FROM public.campaigns WHERE id = camp_id;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'PROBE_FAIL C4: B deleted % campaigns', n; END IF;
  passed := array_append(passed, 'C4 isolation read/update/delete');

  -- C5 B cannot create a campaign owned by A
  BEGIN
    INSERT INTO public.campaigns (user_id, name, content_type, content_config, schedule_type, schedule_rules)
    VALUES (uid_a, 'Forged', 'banner', '{}', 'one_time', '{}');
    RAISE EXCEPTION 'PROBE_FAIL C5: B inserted a campaign owned by A';
  EXCEPTION WHEN insufficient_privilege THEN
    passed := array_append(passed, 'C5 forged owner rejected');
  END;

  -- C6 the executor's read (service role, status = active) finds it intact
  EXECUTE 'RESET ROLE';
  SELECT count(*) INTO n FROM public.campaigns
   WHERE id = camp_id AND status = 'active' AND name = 'Probe campaign';
  IF n <> 1 THEN RAISE EXCEPTION 'PROBE_FAIL C6: executor view of campaign wrong (%).', n; END IF;
  passed := array_append(passed, 'C6 executor read');

  -- ══ A/B TESTING ══════════════════════════════════════════════
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', claims_a, true);

  INSERT INTO public.signatures (user_id, name, config, html)
  VALUES (uid_a, 'Probe signature', '{"layout":"vertical","blocks":[]}', '<table></table>')
  RETURNING id INTO sig_id;

  -- A1 control + challenger variants, store shape
  INSERT INTO public.signature_variants (user_id, signature_id, name, variant_type, html, is_active, is_control, weight)
  VALUES (uid_a, sig_id, 'Control', 'outbound', '<table></table>', true, true, 50)
  RETURNING id INTO ctrl_id;
  INSERT INTO public.signature_variants (user_id, signature_id, name, variant_type, html, cta_type, tracking_slug, is_active, is_control, weight)
  VALUES (uid_a, sig_id, 'Challenger', 'outbound', '<table></table>', 'book_call', 'probe-' || uid_a, true, false, 50)
  RETURNING id INTO chal_id;
  BEGIN
    UPDATE public.signature_variants SET weight = 101 WHERE id = chal_id;
    RAISE EXCEPTION 'PROBE_FAIL A1: weight 101 accepted';
  EXCEPTION WHEN check_violation THEN
    passed := array_append(passed, 'A1 variants + weight check');
  END;

  -- A2 impressions and a persisted result
  INSERT INTO public.signature_impressions (variant_id, user_id) VALUES (ctrl_id, uid_a), (chal_id, uid_a);
  INSERT INTO public.experiment_results (user_id, experiment_type, experiment_id, control_variant_id,
                                         winner_variant_id, control_ctr, variant_ctr, uplift,
                                         is_significant, sample_size, evaluated_at, status)
  VALUES (uid_a, 'signature', sig_id, ctrl_id, chal_id, 0.02, 0.04, 1.0, true, 1200, now(), 'variant_wins');
  -- the store's read: ordered by evaluated_at
  SELECT count(*) INTO n FROM (SELECT 1 FROM public.experiment_results ORDER BY evaluated_at DESC) r;
  IF n <> 1 THEN RAISE EXCEPTION 'PROBE_FAIL A2: owner sees % results', n; END IF;
  BEGIN
    INSERT INTO public.experiment_results (user_id, experiment_type, experiment_id, status)
    VALUES (uid_a, 'signature', sig_id, 'made_up');
    RAISE EXCEPTION 'PROBE_FAIL A2: invalid result status accepted';
  EXCEPTION WHEN check_violation THEN
    passed := array_append(passed, 'A2 impressions + results');
  END;

  -- A3 promote winner (store: winner weight 100, siblings 0)
  UPDATE public.signature_variants SET weight = 0 WHERE signature_id = sig_id;
  UPDATE public.signature_variants SET weight = 100 WHERE id = chal_id;
  SELECT count(*) INTO n FROM public.signature_variants
   WHERE signature_id = sig_id AND ((id = chal_id AND weight = 100) OR (id = ctrl_id AND weight = 0));
  IF n <> 2 THEN RAISE EXCEPTION 'PROBE_FAIL A3: promote winner weights wrong'; END IF;
  passed := array_append(passed, 'A3 promote winner');

  -- A4 clicks: written by the worker (service role), readable by owner only
  BEGIN
    INSERT INTO public.signature_clicks (variant_id, tracking_slug) VALUES (chal_id, 'probe');
    RAISE EXCEPTION 'PROBE_FAIL A4: a client could insert a click';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  EXECUTE 'RESET ROLE';
  INSERT INTO public.signature_clicks (variant_id, tracking_slug, device_type) VALUES (chal_id, 'probe-' || uid_a, 'desktop');
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', claims_a, true);
  SELECT count(*) INTO n FROM (SELECT 1 FROM public.signature_clicks WHERE variant_id = chal_id ORDER BY clicked_at DESC) c;
  IF n <> 1 THEN RAISE EXCEPTION 'PROBE_FAIL A4: owner sees % clicks', n; END IF;
  passed := array_append(passed, 'A4 click write/read path');

  -- A5 banner A/B pair for the significance resolver
  INSERT INTO public.banners (user_id, prompt, image_url, dimensions, ab_test_id, ab_variant, impressions, clicks)
  VALUES (uid_a, 'Probe A', 'https://example.invalid/a.png', '600x100', test_id, 'A', 1000, 100)
  RETURNING id INTO banner_a;
  INSERT INTO public.banners (user_id, prompt, image_url, dimensions, ab_test_id, ab_variant, impressions, clicks)
  VALUES (uid_a, 'Probe B', 'https://example.invalid/b.png', '600x100', test_id, 'B', 1000, 20)
  RETURNING id INTO banner_b;
  -- clients must not be able to call the service-only RPC directly
  BEGIN
    PERFORM public.resolve_ab_winner(test_id);
    RAISE EXCEPTION 'PROBE_FAIL A5: authenticated role executed resolve_ab_winner';
  EXCEPTION WHEN insufficient_privilege THEN
    passed := array_append(passed, 'A5 RPC not client-callable');
  END;

  -- A6 isolation across every A/B table, and the ownership lookup the
  --    edge function now performs returns nothing for a non-owner
  PERFORM set_config('request.jwt.claims', claims_b, true);
  SELECT (SELECT count(*) FROM public.signature_variants)
       + (SELECT count(*) FROM public.signature_impressions)
       + (SELECT count(*) FROM public.signature_clicks)
       + (SELECT count(*) FROM public.experiment_results)
       + (SELECT count(*) FROM public.banners)
    INTO n;
  IF n <> 0 THEN RAISE EXCEPTION 'PROBE_FAIL A6: B sees % A/B rows', n; END IF;
  SELECT count(*) INTO n FROM public.banners WHERE ab_test_id = test_id AND user_id = uid_b;
  IF n <> 0 THEN RAISE EXCEPTION 'PROBE_FAIL A6: ownership lookup matched for B'; END IF;
  UPDATE public.signature_variants SET weight = 100 WHERE id = ctrl_id;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'PROBE_FAIL A6: B updated a variant'; END IF;
  passed := array_append(passed, 'A6 isolation across 5 tables');

  -- A7 resolver (service role): 10% vs 2% CTR at n=1000 is significant
  EXECUTE 'RESET ROLE';
  verdict := public.resolve_ab_winner(test_id);
  IF verdict->>'status' <> 'resolved' OR (verdict->>'winnerId')::uuid <> banner_a THEN
    RAISE EXCEPTION 'PROBE_FAIL A7: resolver returned %', verdict;
  END IF;
  SELECT is_active INTO active_flag FROM public.banners WHERE id = banner_b;
  IF active_flag THEN RAISE EXCEPTION 'PROBE_FAIL A7: losing banner still active'; END IF;
  SELECT count(*) INTO n FROM public.banners WHERE id = banner_a AND ab_test_id IS NULL AND is_active;
  IF n <> 1 THEN RAISE EXCEPTION 'PROBE_FAIL A7: winner not cleared/active'; END IF;
  passed := array_append(passed, 'A7 significance resolver');

  -- ══ AUTOMATIONS ══════════════════════════════════════════════
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', claims_a, true);

  -- M1 owner creates and toggles a rule, store shape
  INSERT INTO public.automation_rules (user_id, rule_type, config, is_active)
  VALUES (uid_a, 'low_ctr_alert', '{"ctrThreshold":1,"lookbackDays":7,"minImpressions":100}', true)
  RETURNING id INTO rule_id;
  UPDATE public.automation_rules SET is_active = false WHERE id = rule_id;
  UPDATE public.automation_rules SET is_active = true WHERE id = rule_id;
  passed := array_append(passed, 'M1 rule create/toggle');

  -- M2 forged owner rejected
  BEGIN
    INSERT INTO public.automation_rules (user_id, rule_type, config) VALUES (uid_b, 'stale_alert', '{}');
    RAISE EXCEPTION 'PROBE_FAIL M2: A inserted a rule owned by B';
  EXCEPTION WHEN insufficient_privilege THEN
    passed := array_append(passed, 'M2 forged owner rejected');
  END;

  -- M3 the evaluator's own read (user client: active rules only)
  SELECT count(*) INTO n FROM public.automation_rules WHERE is_active = true;
  IF n <> 1 THEN RAISE EXCEPTION 'PROBE_FAIL M3: evaluator would load % rules', n; END IF;
  passed := array_append(passed, 'M3 evaluator rule read');

  -- M4 the evaluator's writes (service role): notification + last_triggered_at
  EXECUTE 'RESET ROLE';
  INSERT INTO public.notifications (user_id, type, title, body, action_url)
  VALUES (uid_a, 'low_ctr', 'Probe alert', 'body', NULL);
  UPDATE public.automation_rules SET last_triggered_at = now() WHERE id = rule_id;
  EXECUTE 'SET LOCAL ROLE authenticated';
  PERFORM set_config('request.jwt.claims', claims_a, true);
  SELECT count(*) INTO n FROM public.notifications WHERE type = 'low_ctr';
  IF n <> 1 THEN RAISE EXCEPTION 'PROBE_FAIL M4: owner sees % notifications', n; END IF;
  SELECT count(*) INTO n FROM public.automation_rules WHERE id = rule_id AND last_triggered_at IS NOT NULL;
  IF n <> 1 THEN RAISE EXCEPTION 'PROBE_FAIL M4: last_triggered_at not visible'; END IF;
  passed := array_append(passed, 'M4 evaluator writes visible to owner');

  -- M5 isolation
  PERFORM set_config('request.jwt.claims', claims_b, true);
  SELECT (SELECT count(*) FROM public.automation_rules) + (SELECT count(*) FROM public.notifications) INTO n;
  IF n <> 0 THEN RAISE EXCEPTION 'PROBE_FAIL M5: B sees % automation/notification rows', n; END IF;
  UPDATE public.automation_rules SET is_active = false WHERE id = rule_id;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'PROBE_FAIL M5: B updated a rule'; END IF;
  DELETE FROM public.automation_rules WHERE id = rule_id;
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'PROBE_FAIL M5: B deleted a rule'; END IF;
  passed := array_append(passed, 'M5 isolation');

  EXECUTE 'RESET ROLE';

  -- Always abort: this is what guarantees zero residue.
  RAISE EXCEPTION 'PROBE_PASS % checks: %', array_length(passed, 1), array_to_string(passed, ' | ');
END
$probe$;
