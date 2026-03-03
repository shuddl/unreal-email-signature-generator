-- Atomic banner impression counter increment to avoid lost-update race conditions
CREATE OR REPLACE FUNCTION increment_banner_impressions(banner_id UUID)
RETURNS VOID AS $$
  UPDATE banners SET impressions = impressions + 1 WHERE id = banner_id;
$$ LANGUAGE SQL SECURITY DEFINER;
