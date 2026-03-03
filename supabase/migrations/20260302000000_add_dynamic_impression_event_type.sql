-- Add 'dynamic_impression' to the analytics_events event_type CHECK constraint.
-- The Cloudflare Worker already emits this type for dynamic-block renders,
-- but the DB constraint was rejecting it.

ALTER TABLE analytics_events
  DROP CONSTRAINT analytics_events_event_type_check;

ALTER TABLE analytics_events
  ADD CONSTRAINT analytics_events_event_type_check
  CHECK (event_type IN (
    'open',
    'click',
    'banner_impression',
    'banner_click',
    'qr_scan',
    'dynamic_impression'
  ));
