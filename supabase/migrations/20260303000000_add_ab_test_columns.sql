-- Add ab_variant column to analytics_events for A/B tracking
ALTER TABLE analytics_events ADD COLUMN IF NOT EXISTS ab_variant TEXT;

-- Ensure banners table has ab_test_id (may already exist from initial schema)
ALTER TABLE banners ADD COLUMN IF NOT EXISTS ab_test_id UUID;

-- Index for fast A/B test variant lookups
CREATE INDEX IF NOT EXISTS idx_banners_ab_test_id ON banners(ab_test_id) WHERE ab_test_id IS NOT NULL;

-- Function to resolve A/B test winner based on statistical significance
-- Uses chi-square test approximation for two proportions
CREATE OR REPLACE FUNCTION resolve_ab_winner(test_id UUID)
RETURNS JSON AS $$
DECLARE
  v_a RECORD;
  v_b RECORD;
  n1 BIGINT;
  n2 BIGINT;
  x1 BIGINT;
  x2 BIGINT;
  p1 FLOAT;
  p2 FLOAT;
  p_pool FLOAT;
  se FLOAT;
  z FLOAT;
  winner_id UUID;
  result JSON;
BEGIN
  -- Get variant A stats
  SELECT b.id, b.impressions, b.clicks
  INTO v_a
  FROM banners b
  WHERE b.ab_test_id = test_id AND b.ab_variant = 'A' AND b.is_active = true
  LIMIT 1;

  -- Get variant B stats
  SELECT b.id, b.impressions, b.clicks
  INTO v_b
  FROM banners b
  WHERE b.ab_test_id = test_id AND b.ab_variant = 'B' AND b.is_active = true
  LIMIT 1;

  IF v_a IS NULL OR v_b IS NULL THEN
    RETURN json_build_object('error', 'Missing variants', 'winnerId', NULL);
  END IF;

  n1 := v_a.impressions;
  n2 := v_b.impressions;
  x1 := v_a.clicks;
  x2 := v_b.clicks;

  -- Need minimum 500 impressions per variant
  IF n1 < 500 OR n2 < 500 THEN
    RETURN json_build_object(
      'status', 'insufficient_data',
      'winnerId', NULL,
      'impressionsA', n1,
      'impressionsB', n2
    );
  END IF;

  -- Calculate click-through rates
  p1 := x1::FLOAT / GREATEST(n1, 1);
  p2 := x2::FLOAT / GREATEST(n2, 1);

  -- Pooled proportion
  p_pool := (x1 + x2)::FLOAT / GREATEST(n1 + n2, 1);

  -- Standard error
  se := SQRT(p_pool * (1 - p_pool) * (1.0 / GREATEST(n1, 1) + 1.0 / GREATEST(n2, 1)));

  -- Z-score (two-proportion z-test)
  IF se = 0 THEN
    RETURN json_build_object('status', 'no_difference', 'winnerId', NULL);
  END IF;

  z := ABS(p1 - p2) / se;

  -- z > 1.96 corresponds to p < 0.05 (95% significance)
  IF z < 1.96 THEN
    RETURN json_build_object(
      'status', 'not_significant',
      'winnerId', NULL,
      'zScore', ROUND(z::NUMERIC, 4),
      'ctrA', ROUND((p1 * 100)::NUMERIC, 2),
      'ctrB', ROUND((p2 * 100)::NUMERIC, 2)
    );
  END IF;

  -- Declare winner (higher CTR wins)
  IF p1 > p2 THEN
    winner_id := v_a.id;
    -- Deactivate loser
    UPDATE banners SET is_active = false WHERE id = v_b.id;
  ELSE
    winner_id := v_b.id;
    UPDATE banners SET is_active = false WHERE id = v_a.id;
  END IF;

  -- Clear A/B test fields on winner
  UPDATE banners SET ab_variant = NULL, ab_test_id = NULL WHERE id = winner_id;

  RETURN json_build_object(
    'status', 'resolved',
    'winnerId', winner_id,
    'zScore', ROUND(z::NUMERIC, 4),
    'ctrA', ROUND((p1 * 100)::NUMERIC, 2),
    'ctrB', ROUND((p2 * 100)::NUMERIC, 2)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;
