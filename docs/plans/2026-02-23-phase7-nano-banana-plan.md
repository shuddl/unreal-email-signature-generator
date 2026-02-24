# Phase 7: Nano Banana + Banner Delivery Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Wire AI-driven banner generation to the existing banners infrastructure, enabling users to create banners from text prompts, serve them via Cloudflare Workers with impression tracking, and assign them to signatures.

**Architecture:** A Supabase Edge Function (`generate-banner`) calls OpenAI DALL-E 3, uploads the result to R2 via the worker, and inserts a banner record. The Cloudflare Worker serves banner images from R2 with caching and impression tracking. The mobile app provides a prompt flow, style presets, and a banner gallery.

**Tech Stack:** Supabase Edge Functions (Deno), OpenAI DALL-E 3 API, Cloudflare Workers + R2, Zustand 5, React Native Paper, Expo Router

---

### Task 1: Banner Types and Database Types

**Files:**
- Create: `lib/types/banner.ts`
- Modify: `lib/types/database.ts` — add banners table type
- Test: `__tests__/types/banner.test.ts`

**Context:** Define the BannerRecord interface used by the store and UI, and add the banners table type to the database types.

**Step 1: Create types and test**

`lib/types/banner.ts`:
```typescript
export type BannerStatus = 'active' | 'scheduled' | 'expired' | 'draft' | 'pending_approval';

export type StylePreset = 'professional' | 'creative' | 'minimal' | 'bold' | 'playful';

export type BannerDimension = '600x200' | '600x100' | '600x300';

export interface BannerRecord {
  id: string;
  prompt: string;
  stylePreset: string;
  imageUrl: string;
  thumbnailUrl: string | null;
  dimensions: string;
  linkUrl: string | null;
  altText: string | null;
  isActive: boolean;
  abVariant: string | null;
  impressions: number;
  clicks: number;
  status: BannerStatus;
  signatureId: string | null;
  createdAt: string;
}

export interface GenerateOptions {
  stylePreset: StylePreset;
  dimensions: BannerDimension;
  signatureId?: string;
  linkUrl?: string;
}

export const STYLE_PRESETS: { value: StylePreset; label: string; description: string }[] = [
  { value: 'professional', label: 'Professional', description: 'Clean corporate design' },
  { value: 'creative', label: 'Creative', description: 'Vibrant colors and dynamic shapes' },
  { value: 'minimal', label: 'Minimal', description: 'Simple and understated' },
  { value: 'bold', label: 'Bold', description: 'High contrast and strong typography' },
  { value: 'playful', label: 'Playful', description: 'Fun and energetic' },
];

export const BANNER_DIMENSIONS: { value: BannerDimension; label: string }[] = [
  { value: '600x200', label: 'Standard (600x200)' },
  { value: '600x100', label: 'Compact (600x100)' },
  { value: '600x300', label: 'Tall (600x300)' },
];
```

Add to `lib/types/database.ts` inside `Database.public.Tables` (after `tracked_links`):

```typescript
      banners: {
        Row: {
          id: string;
          user_id: string;
          org_id: string | null;
          signature_id: string | null;
          prompt: string;
          style_preset: string;
          image_url: string;
          thumbnail_url: string | null;
          dimensions: string;
          link_url: string | null;
          alt_text: string | null;
          is_active: boolean;
          ab_variant: string | null;
          ab_test_id: string | null;
          impressions: number;
          clicks: number;
          status: string;
          approved_by: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          prompt: string;
          image_url: string;
          dimensions: string;
          style_preset?: string;
          org_id?: string | null;
          signature_id?: string | null;
          thumbnail_url?: string | null;
          link_url?: string | null;
          alt_text?: string | null;
          is_active?: boolean;
          ab_variant?: string | null;
          ab_test_id?: string | null;
          status?: string;
        };
        Update: {
          signature_id?: string | null;
          image_url?: string;
          link_url?: string | null;
          alt_text?: string | null;
          is_active?: boolean;
          status?: string;
          impressions?: number;
          clicks?: number;
        };
        Relationships: [];
      };
```

`__tests__/types/banner.test.ts`:
```typescript
import type { BannerRecord, GenerateOptions, StylePreset, BannerDimension } from '../../lib/types/banner';
import { STYLE_PRESETS, BANNER_DIMENSIONS } from '../../lib/types/banner';

describe('Banner types', () => {
  it('BannerRecord has required shape', () => {
    const banner: BannerRecord = {
      id: 'b_1',
      prompt: 'A professional banner',
      stylePreset: 'professional',
      imageUrl: 'https://example.com/banner.png',
      thumbnailUrl: null,
      dimensions: '600x200',
      linkUrl: null,
      altText: null,
      isActive: true,
      abVariant: null,
      impressions: 0,
      clicks: 0,
      status: 'active',
      signatureId: null,
      createdAt: '2026-02-23T00:00:00Z',
    };
    expect(banner.id).toBe('b_1');
    expect(banner.status).toBe('active');
  });

  it('GenerateOptions has required fields', () => {
    const opts: GenerateOptions = {
      stylePreset: 'creative',
      dimensions: '600x200',
      linkUrl: 'https://example.com',
    };
    expect(opts.stylePreset).toBe('creative');
  });

  it('STYLE_PRESETS has 5 presets', () => {
    expect(STYLE_PRESETS).toHaveLength(5);
    expect(STYLE_PRESETS[0].value).toBe('professional');
  });

  it('BANNER_DIMENSIONS has 3 options', () => {
    expect(BANNER_DIMENSIONS).toHaveLength(3);
  });
});
```

**Step 2: Run tests**

Run: `npx jest __tests__/types/banner.test.ts --no-coverage`
Expected: PASS (4 tests)

**Step 3: Commit**

```bash
git add lib/types/banner.ts lib/types/database.ts __tests__/types/banner.test.ts
git commit -m "feat(banners): add banner types and database type definitions"
```

---

### Task 2: Style Preset Prompt Builder

**Files:**
- Create: `lib/banners/prompt-builder.ts`
- Test: `__tests__/banners/prompt-builder.test.ts`

**Context:** A pure function that combines a user's prompt with style preset modifiers and dimension constraints into an optimized DALL-E prompt. This is the core "AI creative" logic.

**Step 1: Write the failing tests**

`__tests__/banners/prompt-builder.test.ts`:
```typescript
import { buildBannerPrompt } from '../../lib/banners/prompt-builder';

describe('buildBannerPrompt', () => {
  it('includes the user prompt', () => {
    const result = buildBannerPrompt('Summer sale 50% off', 'professional', '600x200');
    expect(result).toContain('Summer sale 50% off');
  });

  it('includes professional style modifiers', () => {
    const result = buildBannerPrompt('Our new product', 'professional', '600x200');
    expect(result).toContain('clean');
    expect(result).toContain('corporate');
  });

  it('includes creative style modifiers', () => {
    const result = buildBannerPrompt('Our new product', 'creative', '600x200');
    expect(result).toContain('vibrant');
  });

  it('includes dimension constraints', () => {
    const result = buildBannerPrompt('Banner', 'minimal', '600x200');
    expect(result).toContain('600');
    expect(result).toContain('200');
  });

  it('includes email banner context', () => {
    const result = buildBannerPrompt('Test', 'bold', '600x100');
    expect(result.toLowerCase()).toContain('email');
    expect(result.toLowerCase()).toContain('banner');
  });

  it('handles playful preset', () => {
    const result = buildBannerPrompt('Fun event', 'playful', '600x300');
    expect(result).toContain('fun');
  });

  it('trims and sanitizes user prompt', () => {
    const result = buildBannerPrompt('  Hello world  ', 'minimal', '600x200');
    expect(result).not.toMatch(/^\s/);
    expect(result).not.toMatch(/\s$/);
  });
});
```

**Step 2: Run tests to verify they fail**

Run: `npx jest __tests__/banners/prompt-builder.test.ts --no-coverage`
Expected: FAIL — module not found

**Step 3: Write implementation**

`lib/banners/prompt-builder.ts`:
```typescript
const STYLE_MODIFIERS: Record<string, string> = {
  professional: 'clean corporate design, muted colors, modern typography, polished business aesthetic',
  creative: 'vibrant colors, dynamic shapes, artistic flair, eye-catching visual composition',
  minimal: 'simple and understated, plenty of whitespace, subtle elegance, refined design',
  bold: 'high contrast, strong typography, impactful visuals, striking color palette',
  playful: 'fun and energetic, bright colors, playful elements, friendly and approachable',
};

/**
 * Builds an optimized DALL-E prompt from user input, style preset, and dimensions.
 * The prompt is designed to produce email-appropriate banner images.
 */
export function buildBannerPrompt(
  userPrompt: string,
  stylePreset: string,
  dimensions: string
): string {
  const trimmed = userPrompt.trim();
  const [width, height] = dimensions.split('x');
  const style = STYLE_MODIFIERS[stylePreset] ?? STYLE_MODIFIERS.professional;

  return [
    `Create an email signature banner image (${width}x${height} pixels).`,
    `Theme: ${trimmed}.`,
    `Style: ${style}.`,
    'The image should be suitable for an email signature banner.',
    'No text in the image unless specifically requested.',
    'High quality, flat design, web-optimized.',
  ].join(' ');
}
```

**Step 4: Run tests to verify they pass**

Run: `npx jest __tests__/banners/prompt-builder.test.ts --no-coverage`
Expected: PASS (7 tests)

**Step 5: Commit**

```bash
git add lib/banners/prompt-builder.ts __tests__/banners/prompt-builder.test.ts
git commit -m "feat(banners): add style preset prompt builder"
```

---

### Task 3: Edge Function — generate-banner

**Files:**
- Create: `supabase/functions/generate-banner/index.ts`

**Context:** Authenticated edge function that accepts a prompt + options, calls OpenAI DALL-E 3, uploads the image to R2 via the worker, inserts a banner record, and returns it. Follows the same auth pattern as `send-test-email` and `analytics-summary`.

**Step 1: Create the edge function**

`supabase/functions/generate-banner/index.ts`:
```typescript
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

const STYLE_MODIFIERS: Record<string, string> = {
  professional: 'clean corporate design, muted colors, modern typography, polished business aesthetic',
  creative: 'vibrant colors, dynamic shapes, artistic flair, eye-catching visual composition',
  minimal: 'simple and understated, plenty of whitespace, subtle elegance, refined design',
  bold: 'high contrast, strong typography, impactful visuals, striking color palette',
  playful: 'fun and energetic, bright colors, playful elements, friendly and approachable',
};

function buildPrompt(userPrompt: string, stylePreset: string, dimensions: string): string {
  const [width, height] = dimensions.split('x');
  const style = STYLE_MODIFIERS[stylePreset] ?? STYLE_MODIFIERS.professional;
  return [
    `Create an email signature banner image (${width}x${height} pixels).`,
    `Theme: ${userPrompt.trim()}.`,
    `Style: ${style}.`,
    'The image should be suitable for an email signature banner.',
    'No text in the image unless specifically requested.',
    'High quality, flat design, web-optimized.',
  ].join(' ');
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const openaiKey = Deno.env.get('OPENAI_API_KEY');

    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const { prompt, stylePreset = 'professional', dimensions = '600x200', signatureId, linkUrl } =
      await req.json();

    if (!prompt || typeof prompt !== 'string' || prompt.trim().length === 0) {
      return new Response(JSON.stringify({ error: 'Prompt is required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const validDimensions = ['600x200', '600x100', '600x300'];
    const dim = validDimensions.includes(dimensions) ? dimensions : '600x200';

    const validPresets = ['professional', 'creative', 'minimal', 'bold', 'playful'];
    const preset = validPresets.includes(stylePreset) ? stylePreset : 'professional';

    // Build the optimized prompt
    const fullPrompt = buildPrompt(prompt.trim(), preset, dim);

    let imageUrl: string;

    if (openaiKey) {
      // Call OpenAI DALL-E 3
      const [width, height] = dim.split('x').map(Number);
      // DALL-E 3 supports specific sizes — map to closest
      const dalleSize = width >= 600 && height >= 300 ? '1024x1024' : '1792x1024';

      const openaiRes = await fetch('https://api.openai.com/v1/images/generations', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model: 'dall-e-3',
          prompt: fullPrompt,
          n: 1,
          size: dalleSize,
          response_format: 'url',
        }),
      });

      if (!openaiRes.ok) {
        const errBody = await openaiRes.text();
        console.error('OpenAI error:', errBody);
        return new Response(JSON.stringify({ error: 'Banner generation failed' }), {
          status: 502,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
      }

      const openaiData = await openaiRes.json();
      imageUrl = openaiData.data[0].url;
    } else {
      // No OpenAI key — use a placeholder image for development
      const [w, h] = dim.split('x');
      imageUrl = `https://placehold.co/${w}x${h}/2563EB/FFFFFF?text=Banner+Preview`;
    }

    // Insert banner record
    const { data: banner, error: insertError } = await userClient
      .from('banners')
      .insert({
        prompt: prompt.trim(),
        style_preset: preset,
        image_url: imageUrl,
        dimensions: dim,
        signature_id: signatureId ?? null,
        link_url: linkUrl ?? null,
        alt_text: prompt.trim().slice(0, 100),
        status: 'active',
      })
      .select()
      .single();

    if (insertError || !banner) {
      return new Response(
        JSON.stringify({ error: insertError?.message ?? 'Failed to create banner' }),
        {
          status: 500,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        }
      );
    }

    return new Response(JSON.stringify(banner), {
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  } catch (err) {
    console.error('generate-banner error:', err);
    return new Response(JSON.stringify({ error: 'Internal error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
});
```

**Step 2: Commit**

```bash
git add supabase/functions/generate-banner/
git commit -m "feat(banners): add generate-banner edge function with OpenAI integration"
```

---

### Task 4: Worker Banner Handler — Serve from Supabase + Track Impressions

**Files:**
- Modify: `workers/src/routes/banner.ts` — full implementation

**Context:** The banner handler serves the banner image. For V1, since we may not have R2 uploads wired up yet (requires the OpenAI image to be downloaded and re-uploaded), the handler redirects to the image URL stored in the banner record. It also logs a `banner_impression` event.

**Step 1: Implement banner handler**

`workers/src/routes/banner.ts` (replace entire file):
```typescript
import type { Env } from '../types';
import { parseUserAgent } from '../utils/parse-user-agent';
import { extractGeo } from '../utils/extract-geo';
import { logEvent } from '../utils/log-event';

interface BannerRow {
  id: string;
  image_url: string;
  is_active: boolean;
  signature_id: string | null;
}

export async function handleBanner(request: Request, id: string, env: Env): Promise<Response> {
  // Look up banner by ID
  const lookupUrl = `${env.SUPABASE_URL}/rest/v1/banners?id=eq.${encodeURIComponent(id)}&select=id,image_url,is_active,signature_id&limit=1`;
  const lookupRes = await fetch(lookupUrl, {
    headers: {
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
    },
  });

  if (!lookupRes.ok) {
    console.error(`Banner lookup failed: ${lookupRes.status}`);
    return new Response('Not Found', { status: 404 });
  }

  const rows: BannerRow[] = await lookupRes.json();

  if (!rows.length || !rows[0].is_active) {
    return new Response('Not Found', { status: 404 });
  }

  const banner = rows[0];

  // Log banner_impression event (fire-and-forget)
  const ua = request.headers.get('User-Agent') ?? '';
  const { emailClient, deviceType } = parseUserAgent(ua);
  const { country, city } = extractGeo(request.headers);

  logEvent(env, {
    eventType: 'banner_impression',
    signatureId: banner.signature_id ?? id,
    bannerId: banner.id,
    userAgent: ua,
    deviceType,
    emailClient,
    country,
    city,
  }).catch(() => {});

  // Redirect to the image URL with caching
  return new Response(null, {
    status: 302,
    headers: {
      Location: banner.image_url,
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
```

**Step 2: Verify TypeScript compiles**

Run: `cd workers && npx tsc --noEmit && cd ..`
Expected: No new errors

**Step 3: Commit**

```bash
git add workers/src/routes/banner.ts
git commit -m "feat(banners): implement banner serving handler with impression tracking"
```

---

### Task 5: Banner Store

**Files:**
- Create: `lib/stores/banners.ts`
- Test: `__tests__/stores/banners.test.ts`

**Context:** Zustand store for banner CRUD and generation. Calls the `generate-banner` edge function and manages banner state. Follows the same patterns as `signatures.ts` and `analytics.ts`.

**Step 1: Write the failing tests**

`__tests__/stores/banners.test.ts`:
```typescript
let mockBanners: any[] = [];
let mockShouldError = false;
let mockGeneratedBanner: any = null;

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn().mockResolvedValue({
        data: { session: { access_token: 'test-token' } },
      }),
    },
    from: jest.fn((table: string) => ({
      select: jest.fn().mockReturnValue({
        order: jest.fn().mockImplementation(() => {
          if (mockShouldError) {
            return Promise.resolve({ data: null, error: { message: 'DB error' } });
          }
          return Promise.resolve({ data: [...mockBanners], error: null });
        }),
      }),
      update: jest.fn().mockImplementation((updates: any) => ({
        eq: jest.fn().mockImplementation((col: string, val: string) => {
          const idx = mockBanners.findIndex((b: any) => b[col] === val);
          if (idx !== -1) mockBanners[idx] = { ...mockBanners[idx], ...updates };
          if (mockShouldError) return Promise.resolve({ error: { message: 'Update error' } });
          return Promise.resolve({ error: null });
        }),
      })),
      delete: jest.fn().mockReturnValue({
        eq: jest.fn().mockImplementation((col: string, val: string) => {
          mockBanners = mockBanners.filter((b: any) => b[col] !== val);
          if (mockShouldError) return Promise.resolve({ error: { message: 'Delete error' } });
          return Promise.resolve({ error: null });
        }),
      }),
    })),
    functions: {
      invoke: jest.fn().mockImplementation(() => {
        if (mockShouldError) {
          return Promise.resolve({ data: null, error: { message: 'Generation failed' } });
        }
        return Promise.resolve({ data: mockGeneratedBanner, error: null });
      }),
    },
  },
}));

import { useBannerStore } from '../../lib/stores/banners';

beforeEach(() => {
  mockBanners = [];
  mockShouldError = false;
  mockGeneratedBanner = {
    id: 'banner_1',
    user_id: 'user_123',
    prompt: 'Summer sale',
    style_preset: 'professional',
    image_url: 'https://example.com/banner.png',
    thumbnail_url: null,
    dimensions: '600x200',
    link_url: null,
    alt_text: 'Summer sale',
    is_active: true,
    ab_variant: null,
    ab_test_id: null,
    impressions: 0,
    clicks: 0,
    status: 'active',
    signature_id: null,
    approved_by: null,
    created_at: '2026-02-23T00:00:00Z',
  };

  useBannerStore.setState({
    banners: [],
    isLoading: false,
    isGenerating: false,
    error: null,
  });
});

describe('banner store', () => {
  describe('initial state', () => {
    it('starts with empty banners array', () => {
      expect(useBannerStore.getState().banners).toEqual([]);
    });

    it('starts with isGenerating false', () => {
      expect(useBannerStore.getState().isGenerating).toBe(false);
    });
  });

  describe('loadBanners', () => {
    it('loads banners from database', async () => {
      mockBanners = [mockGeneratedBanner];
      await useBannerStore.getState().loadBanners();

      const state = useBannerStore.getState();
      expect(state.banners).toHaveLength(1);
      expect(state.banners[0].id).toBe('banner_1');
      expect(state.banners[0].prompt).toBe('Summer sale');
    });

    it('sets error on failure', async () => {
      mockShouldError = true;
      await useBannerStore.getState().loadBanners();
      expect(useBannerStore.getState().error).toBe('DB error');
    });
  });

  describe('generateBanner', () => {
    it('generates a banner and adds to local array', async () => {
      const id = await useBannerStore.getState().generateBanner('Summer sale', {
        stylePreset: 'professional',
        dimensions: '600x200',
      });

      expect(id).toBe('banner_1');
      expect(useBannerStore.getState().banners).toHaveLength(1);
      expect(useBannerStore.getState().isGenerating).toBe(false);
    });

    it('sets error on generation failure', async () => {
      mockShouldError = true;
      await expect(
        useBannerStore.getState().generateBanner('Test', {
          stylePreset: 'professional',
          dimensions: '600x200',
        })
      ).rejects.toThrow('Generation failed');
    });
  });

  describe('deleteBanner', () => {
    it('removes banner from local array', async () => {
      mockBanners = [mockGeneratedBanner];
      await useBannerStore.getState().loadBanners();
      expect(useBannerStore.getState().banners).toHaveLength(1);

      await useBannerStore.getState().deleteBanner('banner_1');
      expect(useBannerStore.getState().banners).toHaveLength(0);
    });
  });

  describe('toggleActive', () => {
    it('toggles banner active state', async () => {
      mockBanners = [mockGeneratedBanner];
      await useBannerStore.getState().loadBanners();

      await useBannerStore.getState().toggleActive('banner_1', false);
      const banner = useBannerStore.getState().banners.find((b) => b.id === 'banner_1');
      expect(banner!.isActive).toBe(false);
    });
  });

  describe('assignToSignature', () => {
    it('assigns banner to a signature', async () => {
      mockBanners = [mockGeneratedBanner];
      await useBannerStore.getState().loadBanners();

      await useBannerStore.getState().assignToSignature('banner_1', 'sig_abc');
      const banner = useBannerStore.getState().banners.find((b) => b.id === 'banner_1');
      expect(banner!.signatureId).toBe('sig_abc');
    });
  });
});
```

**Step 2: Run tests to verify they fail**

Run: `npx jest __tests__/stores/banners.test.ts --no-coverage`
Expected: FAIL — module not found

**Step 3: Create the store**

`lib/stores/banners.ts`:
```typescript
import { create } from 'zustand';
import { supabase } from '../supabase';
import type { BannerRecord, GenerateOptions } from '../types/banner';

interface BannerRow {
  id: string;
  prompt: string;
  style_preset: string;
  image_url: string;
  thumbnail_url: string | null;
  dimensions: string;
  link_url: string | null;
  alt_text: string | null;
  is_active: boolean;
  ab_variant: string | null;
  impressions: number;
  clicks: number;
  status: string;
  signature_id: string | null;
  created_at: string;
}

function toRecord(row: BannerRow): BannerRecord {
  return {
    id: row.id,
    prompt: row.prompt,
    stylePreset: row.style_preset,
    imageUrl: row.image_url,
    thumbnailUrl: row.thumbnail_url,
    dimensions: row.dimensions,
    linkUrl: row.link_url,
    altText: row.alt_text,
    isActive: row.is_active,
    abVariant: row.ab_variant,
    impressions: row.impressions,
    clicks: row.clicks,
    status: row.status as BannerRecord['status'],
    signatureId: row.signature_id,
    createdAt: row.created_at,
  };
}

interface BannerStore {
  banners: BannerRecord[];
  isLoading: boolean;
  isGenerating: boolean;
  error: string | null;

  loadBanners: () => Promise<void>;
  generateBanner: (prompt: string, options: GenerateOptions) => Promise<string>;
  deleteBanner: (id: string) => Promise<void>;
  toggleActive: (id: string, active: boolean) => Promise<void>;
  assignToSignature: (bannerId: string, signatureId: string) => Promise<void>;
}

export const useBannerStore = create<BannerStore>((set, get) => ({
  banners: [],
  isLoading: false,
  isGenerating: false,
  error: null,

  loadBanners: async () => {
    set({ isLoading: true, error: null });

    const { data, error } = await supabase
      .from('banners')
      .select()
      .order('created_at', { ascending: false });

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({
      banners: (data ?? []).map(toRecord),
      isLoading: false,
    });
  },

  generateBanner: async (prompt: string, options: GenerateOptions) => {
    set({ isGenerating: true, error: null });

    const { data, error } = await supabase.functions.invoke('generate-banner', {
      body: {
        prompt,
        stylePreset: options.stylePreset,
        dimensions: options.dimensions,
        signatureId: options.signatureId,
        linkUrl: options.linkUrl,
      },
    });

    if (error || !data) {
      const msg = error?.message ?? 'Failed to generate banner';
      set({ isGenerating: false, error: msg });
      throw new Error(msg);
    }

    const record = toRecord(data);
    set((state) => ({
      banners: [record, ...state.banners],
      isGenerating: false,
    }));

    return record.id;
  },

  deleteBanner: async (id: string) => {
    set({ error: null });

    const { error } = await supabase.from('banners').delete().eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      banners: state.banners.filter((b) => b.id !== id),
    }));
  },

  toggleActive: async (id: string, active: boolean) => {
    set({ error: null });

    const { error } = await supabase
      .from('banners')
      .update({ is_active: active })
      .eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      banners: state.banners.map((b) => (b.id === id ? { ...b, isActive: active } : b)),
    }));
  },

  assignToSignature: async (bannerId: string, signatureId: string) => {
    set({ error: null });

    const { error } = await supabase
      .from('banners')
      .update({ signature_id: signatureId })
      .eq('id', bannerId);

    if (error) {
      set({ error: error.message });
      return;
    }

    set((state) => ({
      banners: state.banners.map((b) =>
        b.id === bannerId ? { ...b, signatureId } : b
      ),
    }));
  },
}));
```

**Step 4: Run tests to verify they pass**

Run: `npx jest __tests__/stores/banners.test.ts --no-coverage`
Expected: PASS (9 tests)

**Step 5: Commit**

```bash
git add lib/stores/banners.ts __tests__/stores/banners.test.ts
git commit -m "feat(banners): add banner Zustand store with CRUD and generation"
```

---

### Task 6: Banners Gallery UI

**Files:**
- Modify: `app/(tabs)/banners/index.tsx` — full gallery implementation
- Test: `__tests__/screens/banners.test.tsx`

**Context:** Replace the placeholder banners screen with a gallery showing the user's banners. Includes FAB for creating new banners, pull-to-refresh, and empty state. Each banner card shows thumbnail, prompt, status, and impression/click counts.

**Step 1: Create the test**

`__tests__/screens/banners.test.tsx`:
```typescript
import React from 'react';
import { render } from '@testing-library/react-native';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }) },
    functions: { invoke: jest.fn().mockResolvedValue({ data: null, error: null }) },
    from: jest.fn(() => ({
      select: jest.fn().mockReturnValue({
        order: jest.fn().mockResolvedValue({ data: [], error: null }),
      }),
    })),
  },
}));

jest.mock('../../lib/stores/banners', () => {
  const { create } = require('zustand');
  return {
    useBannerStore: create(() => ({
      banners: [],
      isLoading: false,
      isGenerating: false,
      error: null,
      loadBanners: jest.fn(),
      generateBanner: jest.fn(),
      deleteBanner: jest.fn(),
      toggleActive: jest.fn(),
      assignToSignature: jest.fn(),
    })),
  };
});

jest.mock('expo-router', () => ({
  useRouter: () => ({
    push: jest.fn(),
  }),
}));

import BannersScreen from '../../app/(tabs)/banners/index';
import { useBannerStore } from '../../lib/stores/banners';

describe('BannersScreen', () => {
  it('renders loading state', () => {
    useBannerStore.setState({ isLoading: true });
    const { getByTestId } = render(<BannersScreen />);
    expect(getByTestId('banners-loading')).toBeTruthy();
  });

  it('renders empty state when no banners', () => {
    useBannerStore.setState({ isLoading: false, banners: [] });
    const { getByText } = render(<BannersScreen />);
    expect(getByText(/no banners yet/i)).toBeTruthy();
  });

  it('renders banner cards when data exists', () => {
    useBannerStore.setState({
      isLoading: false,
      banners: [
        {
          id: 'b1',
          prompt: 'Summer sale',
          stylePreset: 'professional',
          imageUrl: 'https://example.com/banner.png',
          thumbnailUrl: null,
          dimensions: '600x200',
          linkUrl: null,
          altText: null,
          isActive: true,
          abVariant: null,
          impressions: 42,
          clicks: 10,
          status: 'active',
          signatureId: null,
          createdAt: '2026-02-23T00:00:00Z',
        },
      ],
    });
    const { getByText } = render(<BannersScreen />);
    expect(getByText('Summer sale')).toBeTruthy();
  });

  it('renders error state', () => {
    useBannerStore.setState({ isLoading: false, error: 'Something broke' });
    const { getByText } = render(<BannersScreen />);
    expect(getByText(/something broke/i)).toBeTruthy();
  });
});
```

**Step 2: Implement the gallery screen**

`app/(tabs)/banners/index.tsx` (replace entire file):
```typescript
import { useCallback, useEffect, useState } from 'react';
import { View, FlatList, StyleSheet, Alert } from 'react-native';
import {
  Text,
  Card,
  FAB,
  Chip,
  ActivityIndicator,
  useTheme,
} from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useBannerStore } from '../../../lib/stores/banners';
import { spacing, borderRadius } from '../../../lib/constants/theme';
import type { BannerRecord } from '../../../lib/types/banner';

export default function BannersScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { banners, isLoading, error, loadBanners, deleteBanner } = useBannerStore();
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    loadBanners();
  }, [loadBanners]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    await loadBanners();
    setRefreshing(false);
  }, [loadBanners]);

  const handleCreate = useCallback(() => {
    router.push('/banner/create');
  }, [router]);

  const handlePress = useCallback(
    (id: string) => {
      router.push(`/banner/${id}`);
    },
    [router]
  );

  const handleDelete = useCallback(
    (id: string, prompt: string) => {
      Alert.alert('Delete Banner', `Delete "${prompt.slice(0, 40)}"? This cannot be undone.`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => deleteBanner(id) },
      ]);
    },
    [deleteBanner]
  );

  const renderItem = useCallback(
    ({ item }: { item: BannerRecord }) => (
      <Card
        style={styles.card}
        onPress={() => handlePress(item.id)}
        onLongPress={() => handleDelete(item.id, item.prompt)}
        mode="outlined"
      >
        <Card.Cover source={{ uri: item.imageUrl }} style={styles.cover} />
        <Card.Content style={styles.cardContent}>
          <Text variant="bodyMedium" numberOfLines={1} style={styles.prompt}>
            {item.prompt}
          </Text>
          <View style={styles.metaRow}>
            <Chip compact textStyle={styles.chipText}>
              {item.dimensions}
            </Chip>
            <Text variant="bodySmall" style={{ color: theme.colors.secondary }}>
              {item.impressions} views · {item.clicks} clicks
            </Text>
          </View>
        </Card.Content>
      </Card>
    ),
    [handlePress, handleDelete, theme]
  );

  if (isLoading && banners.length === 0) {
    return (
      <View style={styles.centered} testID="banners-loading">
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (error && banners.length === 0) {
    return (
      <View style={styles.centered}>
        <Text variant="bodyLarge" style={{ color: theme.colors.error }}>
          {error}
        </Text>
      </View>
    );
  }

  if (!isLoading && banners.length === 0) {
    return (
      <View style={styles.centered}>
        <Text variant="headlineSmall" style={styles.emptyTitle}>
          No Banners Yet
        </Text>
        <Text variant="bodyMedium" style={{ color: theme.colors.secondary }}>
          Create your first AI-generated banner.
        </Text>
        <FAB
          icon="plus"
          style={[styles.fab, { backgroundColor: theme.colors.primary }]}
          onPress={handleCreate}
        />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={banners}
        keyExtractor={(item) => item.id}
        renderItem={renderItem}
        contentContainerStyle={styles.list}
        refreshing={refreshing}
        onRefresh={handleRefresh}
      />
      <FAB
        icon="plus"
        style={[styles.fab, { backgroundColor: theme.colors.primary }]}
        onPress={handleCreate}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  emptyTitle: { marginBottom: spacing.sm },
  list: { padding: spacing.md, paddingBottom: 80 },
  card: { marginBottom: spacing.md, borderRadius: borderRadius.md },
  cover: { height: 120, borderTopLeftRadius: borderRadius.md, borderTopRightRadius: borderRadius.md },
  cardContent: { paddingTop: spacing.sm },
  prompt: { fontWeight: '500', marginBottom: spacing.xs },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  chipText: { fontSize: 11 },
  fab: {
    position: 'absolute',
    right: spacing.lg,
    bottom: spacing.lg,
    borderRadius: borderRadius.full,
  },
});
```

**Step 3: Run tests**

Run: `npx jest __tests__/screens/banners.test.tsx --no-coverage`
Expected: PASS (4 tests)

**Step 4: Commit**

```bash
git add app/\(tabs\)/banners/index.tsx __tests__/screens/banners.test.tsx
git commit -m "feat(banners): implement banner gallery UI with CRUD"
```

---

### Task 7: Banner Create Screen

**Files:**
- Create: `app/banner/create.tsx`
- Create: `app/banner/_layout.tsx`
- Modify: `app/_layout.tsx` — add banner route
- Test: `__tests__/screens/banner-create.test.tsx`

**Context:** A screen with a prompt input, style preset chips, dimension picker, optional link URL, and a "Generate" button. On generation success, navigates to the banner detail screen.

**Step 1: Create layout and screen**

`app/banner/_layout.tsx`:
```typescript
import { Stack } from 'expo-router';

export default function BannerLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
```

`app/banner/create.tsx`:
```typescript
import { useState, useCallback } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import {
  Text,
  TextInput,
  Button,
  Chip,
  Appbar,
  ActivityIndicator,
  Snackbar,
  useTheme,
} from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useBannerStore } from '../../lib/stores/banners';
import {
  STYLE_PRESETS,
  BANNER_DIMENSIONS,
  type StylePreset,
  type BannerDimension,
} from '../../lib/types/banner';
import { spacing, borderRadius } from '../../lib/constants/theme';

export default function BannerCreateScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { isGenerating, generateBanner } = useBannerStore();

  const [prompt, setPrompt] = useState('');
  const [stylePreset, setStylePreset] = useState<StylePreset>('professional');
  const [dimensions, setDimensions] = useState<BannerDimension>('600x200');
  const [linkUrl, setLinkUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleGenerate = useCallback(async () => {
    if (!prompt.trim()) return;
    setError(null);

    try {
      const id = await generateBanner(prompt.trim(), {
        stylePreset,
        dimensions,
        linkUrl: linkUrl.trim() || undefined,
      });
      router.replace(`/banner/${id}`);
    } catch (err: any) {
      setError(err.message ?? 'Generation failed');
    }
  }, [prompt, stylePreset, dimensions, linkUrl, generateBanner, router]);

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="Create Banner" />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="titleMedium" style={styles.sectionTitle}>
          Describe your banner
        </Text>
        <TextInput
          mode="outlined"
          placeholder="e.g., Summer sale 50% off all products"
          value={prompt}
          onChangeText={setPrompt}
          multiline
          numberOfLines={3}
          style={styles.input}
        />

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Style
        </Text>
        <View style={styles.chipRow}>
          {STYLE_PRESETS.map((preset) => (
            <Chip
              key={preset.value}
              selected={stylePreset === preset.value}
              onPress={() => setStylePreset(preset.value)}
              style={styles.chip}
            >
              {preset.label}
            </Chip>
          ))}
        </View>

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Size
        </Text>
        <View style={styles.chipRow}>
          {BANNER_DIMENSIONS.map((dim) => (
            <Chip
              key={dim.value}
              selected={dimensions === dim.value}
              onPress={() => setDimensions(dim.value)}
              style={styles.chip}
            >
              {dim.label}
            </Chip>
          ))}
        </View>

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Link URL (optional)
        </Text>
        <TextInput
          mode="outlined"
          placeholder="https://example.com"
          value={linkUrl}
          onChangeText={setLinkUrl}
          keyboardType="url"
          autoCapitalize="none"
          style={styles.input}
        />

        <Button
          mode="contained"
          onPress={handleGenerate}
          disabled={!prompt.trim() || isGenerating}
          style={styles.generateBtn}
          contentStyle={styles.generateBtnContent}
        >
          {isGenerating ? 'Generating...' : 'Generate Banner'}
        </Button>

        {isGenerating && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="small" />
            <Text variant="bodySmall" style={styles.loadingText}>
              This may take 10-30 seconds...
            </Text>
          </View>
        )}
      </ScrollView>

      <Snackbar visible={!!error} onDismiss={() => setError(null)} duration={4000}>
        {error}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  sectionTitle: { marginTop: spacing.md, marginBottom: spacing.sm },
  input: { marginBottom: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { marginBottom: spacing.xs },
  generateBtn: { marginTop: spacing.lg, borderRadius: borderRadius.md },
  generateBtnContent: { paddingVertical: spacing.xs },
  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.md,
    gap: spacing.sm,
  },
  loadingText: { color: '#64748B' },
});
```

Add banner route to `app/_layout.tsx` — add `<Stack.Screen name="banner" options={{ headerShown: false }} />` alongside the existing `signature` route.

**Step 2: Create the test**

`__tests__/screens/banner-create.test.tsx`:
```typescript
import React from 'react';
import { render } from '@testing-library/react-native';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }) },
    functions: { invoke: jest.fn().mockResolvedValue({ data: null, error: null }) },
    from: jest.fn(() => ({
      select: jest.fn().mockReturnValue({
        order: jest.fn().mockResolvedValue({ data: [], error: null }),
      }),
    })),
  },
}));

jest.mock('../../lib/stores/banners', () => {
  const { create } = require('zustand');
  return {
    useBannerStore: create(() => ({
      isGenerating: false,
      error: null,
      generateBanner: jest.fn(),
    })),
  };
});

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), replace: jest.fn() }),
}));

import BannerCreateScreen from '../../app/banner/create';

describe('BannerCreateScreen', () => {
  it('renders prompt input', () => {
    const { getByPlaceholderText } = render(<BannerCreateScreen />);
    expect(getByPlaceholderText(/describe/i)).toBeTruthy();
  });

  it('renders style preset chips', () => {
    const { getByText } = render(<BannerCreateScreen />);
    expect(getByText('Professional')).toBeTruthy();
    expect(getByText('Creative')).toBeTruthy();
    expect(getByText('Minimal')).toBeTruthy();
  });

  it('renders generate button', () => {
    const { getByText } = render(<BannerCreateScreen />);
    expect(getByText('Generate Banner')).toBeTruthy();
  });

  it('shows generating state', () => {
    const { useBannerStore } = require('../../lib/stores/banners');
    useBannerStore.setState({ isGenerating: true });
    const { getByText } = render(<BannerCreateScreen />);
    expect(getByText('Generating...')).toBeTruthy();
  });
});
```

**Step 3: Run tests**

Run: `npx jest __tests__/screens/banner-create.test.tsx --no-coverage`
Expected: PASS (4 tests)

**Step 4: Commit**

```bash
git add app/banner/ app/_layout.tsx __tests__/screens/banner-create.test.tsx
git commit -m "feat(banners): add banner create screen with prompt flow"
```

---

### Task 8: Banner Detail Screen

**Files:**
- Create: `app/banner/[id].tsx`
- Test: `__tests__/screens/banner-detail.test.tsx`

**Context:** Shows the full-size banner image, prompt, dimensions, impressions/clicks, and actions: assign to signature, toggle active/inactive, delete.

**Step 1: Create screen and test**

`app/banner/[id].tsx`:
```typescript
import { useCallback, useEffect, useState } from 'react';
import { View, ScrollView, StyleSheet, Alert } from 'react-native';
import {
  Text,
  Card,
  Button,
  Chip,
  Appbar,
  ActivityIndicator,
  Snackbar,
  useTheme,
} from 'react-native-paper';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useBannerStore } from '../../lib/stores/banners';
import { useSignatureStore } from '../../lib/stores/signatures';
import { spacing, borderRadius } from '../../lib/constants/theme';

export default function BannerDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const theme = useTheme();
  const { banners, loadBanners, toggleActive, assignToSignature, deleteBanner } =
    useBannerStore();
  const { signatures, loadSignatures } = useSignatureStore();
  const [snackbar, setSnackbar] = useState<string | null>(null);

  useEffect(() => {
    loadBanners();
    loadSignatures();
  }, [loadBanners, loadSignatures]);

  const banner = banners.find((b) => b.id === id);

  const handleToggle = useCallback(async () => {
    if (!banner) return;
    await toggleActive(banner.id, !banner.isActive);
    setSnackbar(banner.isActive ? 'Banner deactivated' : 'Banner activated');
  }, [banner, toggleActive]);

  const handleAssign = useCallback(
    (signatureId: string) => {
      if (!banner) return;
      assignToSignature(banner.id, signatureId);
      setSnackbar('Banner assigned to signature');
    },
    [banner, assignToSignature]
  );

  const handleDelete = useCallback(() => {
    if (!banner) return;
    Alert.alert('Delete Banner', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteBanner(banner.id);
          router.back();
        },
      },
    ]);
  }, [banner, deleteBanner, router]);

  if (!banner) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="Banner Detail" />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content}>
        <Card style={styles.imageCard} mode="outlined">
          <Card.Cover source={{ uri: banner.imageUrl }} style={styles.cover} />
        </Card>

        <Text variant="titleMedium" style={styles.prompt}>
          {banner.prompt}
        </Text>

        <View style={styles.metaRow}>
          <Chip>{banner.dimensions}</Chip>
          <Chip>{banner.stylePreset}</Chip>
          <Chip icon={banner.isActive ? 'check-circle' : 'close-circle'}>
            {banner.isActive ? 'Active' : 'Inactive'}
          </Chip>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.stat}>
            <Text variant="headlineMedium" style={{ color: theme.colors.primary }}>
              {banner.impressions}
            </Text>
            <Text variant="labelSmall" style={{ color: theme.colors.secondary }}>
              Impressions
            </Text>
          </View>
          <View style={styles.stat}>
            <Text variant="headlineMedium" style={{ color: theme.colors.primary }}>
              {banner.clicks}
            </Text>
            <Text variant="labelSmall" style={{ color: theme.colors.secondary }}>
              Clicks
            </Text>
          </View>
        </View>

        {signatures.length > 0 && (
          <>
            <Text variant="titleMedium" style={styles.sectionTitle}>
              Assign to Signature
            </Text>
            <View style={styles.chipRow}>
              {signatures.map((sig) => (
                <Chip
                  key={sig.id}
                  selected={banner.signatureId === sig.id}
                  onPress={() => handleAssign(sig.id)}
                  style={styles.sigChip}
                >
                  {sig.name}
                </Chip>
              ))}
            </View>
          </>
        )}

        <View style={styles.actions}>
          <Button
            mode="outlined"
            onPress={handleToggle}
            style={styles.actionBtn}
          >
            {banner.isActive ? 'Deactivate' : 'Activate'}
          </Button>
          <Button
            mode="outlined"
            onPress={handleDelete}
            textColor={theme.colors.error}
            style={styles.actionBtn}
          >
            Delete
          </Button>
        </View>
      </ScrollView>

      <Snackbar visible={!!snackbar} onDismiss={() => setSnackbar(null)} duration={3000}>
        {snackbar}
      </Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  content: { padding: spacing.md, paddingBottom: spacing.xxl },
  imageCard: { marginBottom: spacing.md, borderRadius: borderRadius.md },
  cover: {
    height: 200,
    borderRadius: borderRadius.md,
  },
  prompt: { marginBottom: spacing.sm },
  metaRow: { flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.md },
  statsRow: {
    flexDirection: 'row',
    gap: spacing.lg,
    marginBottom: spacing.lg,
    paddingVertical: spacing.md,
  },
  stat: { alignItems: 'center' },
  sectionTitle: { marginBottom: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.lg },
  sigChip: { marginBottom: spacing.xs },
  actions: { gap: spacing.sm },
  actionBtn: { borderRadius: borderRadius.md },
});
```

`__tests__/screens/banner-detail.test.tsx`:
```typescript
import React from 'react';
import { render } from '@testing-library/react-native';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }) },
    functions: { invoke: jest.fn().mockResolvedValue({ data: null, error: null }) },
    from: jest.fn(() => ({
      select: jest.fn().mockReturnValue({
        order: jest.fn().mockResolvedValue({ data: [], error: null }),
      }),
    })),
  },
}));

jest.mock('../../lib/stores/banners', () => {
  const { create } = require('zustand');
  return {
    useBannerStore: create(() => ({
      banners: [
        {
          id: 'b1',
          prompt: 'Summer sale 50% off',
          stylePreset: 'professional',
          imageUrl: 'https://example.com/banner.png',
          thumbnailUrl: null,
          dimensions: '600x200',
          linkUrl: null,
          altText: null,
          isActive: true,
          abVariant: null,
          impressions: 42,
          clicks: 10,
          status: 'active',
          signatureId: null,
          createdAt: '2026-02-23T00:00:00Z',
        },
      ],
      isLoading: false,
      loadBanners: jest.fn(),
      toggleActive: jest.fn(),
      assignToSignature: jest.fn(),
      deleteBanner: jest.fn(),
    })),
  };
});

jest.mock('../../lib/stores/signatures', () => {
  const { create } = require('zustand');
  return {
    useSignatureStore: create(() => ({
      signatures: [{ id: 'sig_1', name: 'Work Sig' }],
      loadSignatures: jest.fn(),
    })),
  };
});

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: 'b1' }),
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
}));

import BannerDetailScreen from '../../app/banner/[id]';

describe('BannerDetailScreen', () => {
  it('renders banner prompt', () => {
    const { getByText } = render(<BannerDetailScreen />);
    expect(getByText('Summer sale 50% off')).toBeTruthy();
  });

  it('renders impression and click counts', () => {
    const { getByText } = render(<BannerDetailScreen />);
    expect(getByText('42')).toBeTruthy();
    expect(getByText('10')).toBeTruthy();
  });

  it('renders signature assignment chips', () => {
    const { getByText } = render(<BannerDetailScreen />);
    expect(getByText('Work Sig')).toBeTruthy();
  });

  it('renders toggle and delete buttons', () => {
    const { getByText } = render(<BannerDetailScreen />);
    expect(getByText('Deactivate')).toBeTruthy();
    expect(getByText('Delete')).toBeTruthy();
  });
});
```

**Step 2: Run tests**

Run: `npx jest __tests__/screens/banner-detail.test.tsx --no-coverage`
Expected: PASS (4 tests)

**Step 3: Commit**

```bash
git add app/banner/[id].tsx __tests__/screens/banner-detail.test.tsx
git commit -m "feat(banners): add banner detail screen with assign and toggle"
```

---

### Task 9: Run Full Test Suite and Format

**Step 1: Run all tests**

Run: `npx jest --no-coverage`
Expected: All tests pass

**Step 2: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: No new errors (worker types R2Bucket/KVNamespace are pre-existing)

**Step 3: Run Prettier**

Run: `npx prettier --write .`

**Step 4: Final commit**

```bash
git add -A
git commit -m "style: format phase 7 banner files with prettier"
```

**Step 5: Push**

```bash
git push origin feat/phase2-block-system
```
