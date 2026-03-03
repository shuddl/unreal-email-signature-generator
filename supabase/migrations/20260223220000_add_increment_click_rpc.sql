-- Atomic click counter increment to avoid lost-update race conditions
CREATE OR REPLACE FUNCTION increment_link_clicks(link_id UUID)
RETURNS VOID AS $$
  UPDATE tracked_links SET clicks = clicks + 1 WHERE id = link_id;
$$ LANGUAGE SQL SECURITY DEFINER;
