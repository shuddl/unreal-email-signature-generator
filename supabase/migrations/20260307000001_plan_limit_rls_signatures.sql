-- Enforce free-tier signature limit at the DB layer.
-- Free users (plan = 'free') are limited to 1 signature.
-- Pro/Business/Enterprise have no limit (maxSignatures = Infinity in plan store).

CREATE OR REPLACE FUNCTION check_signature_plan_limit()
RETURNS TRIGGER AS $$
DECLARE
  user_plan TEXT;
  sig_count INTEGER;
BEGIN
  -- Get the user's current plan
  SELECT plan INTO user_plan
  FROM profiles
  WHERE id = NEW.user_id;

  -- Only enforce limit for free tier
  IF user_plan = 'free' THEN
    SELECT COUNT(*) INTO sig_count
    FROM signatures
    WHERE user_id = NEW.user_id;

    IF sig_count >= 1 THEN
      RAISE EXCEPTION 'plan_limit_exceeded: Free plan allows 1 signature. Upgrade to Pro for unlimited signatures.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER enforce_signature_plan_limit
  BEFORE INSERT ON signatures
  FOR EACH ROW
  EXECUTE FUNCTION check_signature_plan_limit();
