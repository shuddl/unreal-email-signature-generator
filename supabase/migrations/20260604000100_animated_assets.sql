-- Animated logo / signature assets.
-- Durable R2-hosted animated GIFs with static + first-frame fallbacks, produced
-- by the animate-logo edge function. One row per generated asset, owned by the
-- user. Size/frame metadata is recorded so email-safety can be audited.

CREATE TABLE IF NOT EXISTS public.animated_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  source_image_url TEXT,
  animated_gif_url TEXT,
  static_fallback_url TEXT,
  first_frame_url TEXT,
  width INTEGER,
  height INTEGER,
  byte_size INTEGER,
  frame_count INTEGER,
  duration_ms INTEGER,
  status TEXT NOT NULL DEFAULT 'pending',
  provider TEXT,
  provider_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  moderation_state TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT animated_assets_status_check
    CHECK (status IN ('pending', 'processing', 'ready', 'failed')),
  CONSTRAINT animated_assets_moderation_check
    CHECK (moderation_state IN ('pending', 'approved', 'rejected'))
);

CREATE INDEX IF NOT EXISTS animated_assets_user_id_idx ON public.animated_assets(user_id);
CREATE INDEX IF NOT EXISTS animated_assets_status_idx ON public.animated_assets(status);

-- Auto-update updated_at (update_updated_at() is defined in the initial schema).
DROP TRIGGER IF EXISTS animated_assets_updated_at ON public.animated_assets;
CREATE TRIGGER animated_assets_updated_at
  BEFORE UPDATE ON public.animated_assets
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- RLS: users own their animated assets.
ALTER TABLE public.animated_assets ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "animated_assets_select" ON public.animated_assets;
DROP POLICY IF EXISTS "animated_assets_insert" ON public.animated_assets;
DROP POLICY IF EXISTS "animated_assets_update" ON public.animated_assets;
DROP POLICY IF EXISTS "animated_assets_delete" ON public.animated_assets;

CREATE POLICY "animated_assets_select" ON public.animated_assets
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "animated_assets_insert" ON public.animated_assets
  FOR INSERT WITH CHECK (auth.uid() = user_id);

CREATE POLICY "animated_assets_update" ON public.animated_assets
  FOR UPDATE USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "animated_assets_delete" ON public.animated_assets
  FOR DELETE USING (auth.uid() = user_id);
