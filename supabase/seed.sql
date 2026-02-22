-- Seed templates for development
INSERT INTO templates (id, name, category, industry, config, is_premium, sort_order) VALUES
  ('minimal-pro', 'Minimal Pro', 'professional', 'general', '{"layout": "horizontal", "blocks": []}', false, 1),
  ('bold-executive', 'Bold Executive', 'professional', 'general', '{"layout": "vertical", "blocks": []}', false, 2),
  ('creative-studio', 'Creative Studio', 'creative', 'general', '{"layout": "horizontal", "blocks": []}', false, 3),
  ('real-estate-agent', 'Real Estate Agent', 'industry', 'real_estate', '{"layout": "vertical", "blocks": []}', true, 4),
  ('legal-counsel', 'Legal Counsel', 'industry', 'legal', '{"layout": "horizontal", "blocks": []}', true, 5);
