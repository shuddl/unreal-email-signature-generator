-- Migration: Add AI-generated copy fields to banners table
-- Adds headline, subtext, CTA, and copy variants for AI banner copy generation.

ALTER TABLE public.banners ADD COLUMN IF NOT EXISTS copy_headline TEXT;
ALTER TABLE public.banners ADD COLUMN IF NOT EXISTS copy_subtext TEXT;
ALTER TABLE public.banners ADD COLUMN IF NOT EXISTS copy_cta TEXT;

-- copy_variants stores all 3 generated variants as JSONB for user selection.
-- Schema: [{ headline: string, subtext: string, cta: string }]
ALTER TABLE public.banners ADD COLUMN IF NOT EXISTS copy_variants JSONB;
