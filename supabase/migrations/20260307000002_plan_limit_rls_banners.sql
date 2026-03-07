-- Enforce free-tier banner limit at the DB layer.
-- Free users (plan = 'free') are limited to 1 banner.
-- Pro/Business/Enterprise have no limit (maxBanners = Infinity in plan store).

CREATE OR REPLACE FUNCTION check_banner_plan_limit()
RETURNS TRIGGER AS $$
DECLARE
  user_plan TEXT;
  banner_count INTEGER;
BEGIN
  -- Get the user's current plan
  SELECT plan INTO user_plan
  FROM profiles
  WHERE id = NEW.user_id;

  -- Only enforce limit for free tier
  IF user_plan = 'free' THEN
    SELECT COUNT(*) INTO banner_count
    FROM banners
    WHERE user_id = NEW.user_id;

    IF banner_count >= 1 THEN
      RAISE EXCEPTION 'plan_limit_exceeded: Free plan allows 1 banner. Upgrade to Pro for unlimited banners.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER enforce_banner_plan_limit
  BEFORE INSERT ON banners
  FOR EACH ROW
  EXECUTE FUNCTION check_banner_plan_limit();
