CREATE TABLE IF NOT EXISTS signature_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  signature_id UUID NOT NULL REFERENCES signatures(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  config JSONB NOT NULL,
  html TEXT,
  change_summary TEXT,
  changed_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(signature_id, version)
);

CREATE INDEX idx_sig_versions_sig_id ON signature_versions(signature_id, version DESC);

ALTER TABLE signature_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own signature versions" ON signature_versions
  FOR SELECT USING (
    signature_id IN (SELECT id FROM signatures WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can insert own signature versions" ON signature_versions
  FOR INSERT WITH CHECK (
    signature_id IN (SELECT id FROM signatures WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can delete own signature versions" ON signature_versions
  FOR DELETE USING (
    signature_id IN (SELECT id FROM signatures WHERE user_id = auth.uid())
  );
