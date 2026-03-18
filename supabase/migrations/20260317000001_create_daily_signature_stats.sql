-- Create daily_signature_stats table for compute-daily-agg function
CREATE TABLE IF NOT EXISTS daily_signature_stats (
  id uuid DEFAULT gen_random_uuid() PRIMARY KEY,
  day date NOT NULL,
  signature_id uuid NOT NULL REFERENCES signatures(id) ON DELETE CASCADE,
  total_clicks integer NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  UNIQUE(day, signature_id)
);

ALTER TABLE daily_signature_stats ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can read own daily stats"
  ON daily_signature_stats FOR SELECT
  USING (signature_id IN (SELECT id FROM signatures WHERE user_id = auth.uid()));
