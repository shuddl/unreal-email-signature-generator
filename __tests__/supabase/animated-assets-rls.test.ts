import fs from 'node:fs';
import path from 'node:path';

const repoRoot = path.resolve(__dirname, '..', '..');
const migrationPath = path.join(
  repoRoot,
  'supabase',
  'migrations',
  '20260604000100_animated_assets.sql'
);

describe('animated_assets migration contract', () => {
  let sql = '';

  beforeAll(() => {
    expect(fs.existsSync(migrationPath)).toBe(true);
    sql = fs.readFileSync(migrationPath, 'utf8');
  });

  it('creates the animated_assets table owned by the user', () => {
    expect(sql).toMatch(/CREATE TABLE IF NOT EXISTS public\.animated_assets/);
    expect(sql).toMatch(/user_id UUID NOT NULL REFERENCES auth\.users\(id\) ON DELETE CASCADE/);
  });

  it('records the email-safety + provider metadata columns', () => {
    for (const col of [
      'source_image_url',
      'animated_gif_url',
      'static_fallback_url',
      'first_frame_url',
      'width',
      'height',
      'byte_size',
      'frame_count',
      'duration_ms',
      'status',
      'provider',
      'provider_metadata',
      'moderation_state',
    ]) {
      expect(sql).toContain(col);
    }
  });

  it('constrains status and moderation_state to known values', () => {
    expect(sql).toMatch(/status IN \('pending', 'processing', 'ready', 'failed'\)/);
    expect(sql).toMatch(/moderation_state IN \('pending', 'approved', 'rejected'\)/);
  });

  it('enables RLS', () => {
    expect(sql).toMatch(/ALTER TABLE public\.animated_assets ENABLE ROW LEVEL SECURITY;/);
  });

  it('creates explicit select/insert/update/delete policies for the owner', () => {
    expect(sql).toMatch(
      /CREATE POLICY "animated_assets_select" ON public\.animated_assets\s+FOR SELECT USING \(\s*auth\.uid\(\)\s*=\s*user_id\s*\);/m
    );
    expect(sql).toMatch(
      /CREATE POLICY "animated_assets_insert" ON public\.animated_assets\s+FOR INSERT WITH CHECK \(\s*auth\.uid\(\)\s*=\s*user_id\s*\);/m
    );
    expect(sql).toMatch(
      /CREATE POLICY "animated_assets_update" ON public\.animated_assets\s+FOR UPDATE USING \(\s*auth\.uid\(\)\s*=\s*user_id\s*\)\s+WITH CHECK \(\s*auth\.uid\(\)\s*=\s*user_id\s*\);/m
    );
    expect(sql).toMatch(
      /CREATE POLICY "animated_assets_delete" ON public\.animated_assets\s+FOR DELETE USING \(\s*auth\.uid\(\)\s*=\s*user_id\s*\);/m
    );
  });
});
