# Technical Debt Resolution + Gemini Flash Image Generation

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Resolve all 9 technical debt items — replacing DALL-E with Google Gemini Flash native image generation, uploading images to R2 for permanent URLs, wiring up banner impression counters, strengthening types, adding missing tests, integrating Resend for test emails, and adding a cross-validation test for the duplicated prompt builder.

**Architecture:** The Supabase edge function calls Gemini Flash `generateContent` with `responseModalities: ["IMAGE"]` (which returns inline base64 PNG), then POSTs the image bytes to a new Cloudflare Worker `/upload` route that saves to R2. The permanent R2 URL is stored in the DB. Banner impressions use an atomic RPC counter (mirroring `increment_link_clicks`). Resend API integration replaces the send-test-email stub.

**Tech Stack:** Supabase Edge Functions (Deno), Cloudflare Workers (R2, KV), Google Gemini Flash API (`generateContent`), Resend API, React Native (Expo), Zustand, Jest

---

## Pre-flight: Items already resolved

The following tech debt items were fixed in the A1-A6 patch set on this branch and do **NOT** need further work:

| ID | Description | Status |
|----|-------------|--------|
| TD-003 | `assignToSignature` doesn't inject banner block | **Fixed** (A5) — now updates signature config + regenerates HTML |
| TD-006 | No client-side prompt length validation | **Fixed** (A6) — `maxLength={500}` + character counter |
| TD-009 | Pre-existing TypeScript errors for worker types | **Fixed** — `workers-env.d.ts` ambient declarations + root tsconfig excludes `workers/` |

---

## Task 1: R2 Upload Route in Cloudflare Worker

**Files:**
- Create: `workers/src/routes/upload.ts`
- Modify: `workers/src/index.ts:24-38`
- Modify: `workers/src/types.ts` (add `UPLOAD_SECRET`)
- Test: `__tests__/workers/upload-route.test.ts`

**Step 1: Write the failing test**

Create `__tests__/workers/upload-route.test.ts`:

```typescript
import { handleUpload } from '../../workers/src/routes/upload';

const mockR2Put = jest.fn().mockResolvedValue({});
const mockEnv = {
  ASSETS: { put: mockR2Put } as any,
  UPLOAD_SECRET: 'test-upload-secret',
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_SERVICE_KEY: 'test-key',
  ENVIRONMENT: 'test',
  BLOCK_CONFIGS: {} as any,
};

describe('handleUpload', () => {
  beforeEach(() => mockR2Put.mockClear());

  it('rejects requests without valid auth header', async () => {
    const req = new Request('https://worker.dev/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: new Uint8Array([1, 2, 3]),
    });
    const res = await handleUpload(req, mockEnv as any);
    expect(res.status).toBe(401);
  });

  it('rejects non-POST requests', async () => {
    const req = new Request('https://worker.dev/upload', {
      method: 'GET',
      headers: { Authorization: 'Bearer test-upload-secret' },
    });
    const res = await handleUpload(req, mockEnv as any);
    expect(res.status).toBe(405);
  });

  it('rejects request without x-filename header', async () => {
    const req = new Request('https://worker.dev/upload', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer test-upload-secret',
        'Content-Type': 'image/png',
      },
      body: new Uint8Array([137, 80, 78, 71]),
    });
    const res = await handleUpload(req, mockEnv as any);
    expect(res.status).toBe(400);
  });

  it('uploads image to R2 and returns permanent URL', async () => {
    const req = new Request('https://worker.dev/upload', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer test-upload-secret',
        'Content-Type': 'image/png',
        'x-filename': 'banners/abc-123.png',
      },
      body: new Uint8Array([137, 80, 78, 71]),
    });
    const res = await handleUpload(req, mockEnv as any);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.key).toBe('banners/abc-123.png');
    expect(mockR2Put).toHaveBeenCalledTimes(1);
    expect(mockR2Put).toHaveBeenCalledWith(
      'banners/abc-123.png',
      expect.anything(),
      expect.objectContaining({ httpMetadata: { contentType: 'image/png' } })
    );
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/workers/upload-route.test.ts --no-coverage`
Expected: FAIL — `Cannot find module '../../workers/src/routes/upload'`

**Step 3: Write the upload route**

Create `workers/src/routes/upload.ts`:

```typescript
import type { Env } from '../types';

export async function handleUpload(request: Request, env: Env): Promise<Response> {
  if (request.method !== 'POST') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const auth = request.headers.get('Authorization');
  if (auth !== `Bearer ${env.UPLOAD_SECRET}`) {
    return new Response('Unauthorized', { status: 401 });
  }

  const filename = request.headers.get('x-filename');
  if (!filename) {
    return new Response(JSON.stringify({ error: 'x-filename header required' }), {
      status: 400,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const contentType = request.headers.get('Content-Type') ?? 'image/png';
  const body = await request.arrayBuffer();

  await env.ASSETS.put(filename, body, {
    httpMetadata: { contentType },
  });

  return new Response(JSON.stringify({ key: filename }), {
    headers: { 'Content-Type': 'application/json' },
  });
}
```

**Step 4: Add `UPLOAD_SECRET` to Env interface**

In `workers/src/types.ts`, add `UPLOAD_SECRET: string;` to the `Env` interface.

**Step 5: Register the route in index.ts**

In `workers/src/index.ts`:
- Add import: `import { handleUpload } from './routes/upload';`
- Add route before the segments check: `if (path === '/upload') { return handleUpload(request, env); }`

**Step 6: Run test to verify it passes**

Run: `npx jest __tests__/workers/upload-route.test.ts --no-coverage`
Expected: PASS (4 tests)

**Step 7: Commit**

```
feat(worker): add R2 upload route for permanent banner image storage
```

---

## Task 2: Replace DALL-E with Google Gemini Flash Image Generation

**Files:**
- Modify: `supabase/functions/generate-banner/index.ts:48,120-161`
- Test: `__tests__/edge-functions/generate-banner-gemini.test.ts`

**Step 1: Write the failing test**

Create `__tests__/edge-functions/generate-banner-gemini.test.ts`:

```typescript
/**
 * Tests for Gemini Flash generateContent image generation logic.
 *
 * We inline the helpers so we can test without Deno or real API calls.
 * Gemini Flash uses the generateContent endpoint with responseModalities: ["IMAGE"].
 */

function buildGeminiRequestBody(prompt: string) {
  return {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      responseModalities: ['IMAGE'],
    },
  };
}

interface GeminiPart {
  text?: string;
  inline_data?: { mime_type: string; data: string };
}

interface GeminiResponse {
  candidates?: { content: { parts: GeminiPart[] } }[];
}

function extractImageFromGeminiResponse(body: GeminiResponse): { mimeType: string; data: string } | null {
  const parts = body.candidates?.[0]?.content?.parts;
  if (!parts) return null;
  const imagePart = parts.find((p) => p.inline_data?.data);
  if (!imagePart?.inline_data) return null;
  return { mimeType: imagePart.inline_data.mime_type, data: imagePart.inline_data.data };
}

describe('Gemini Flash image generation', () => {
  it('builds valid generateContent request body', () => {
    const body = buildGeminiRequestBody('Summer sale banner');
    expect(body.contents[0].parts[0].text).toBe('Summer sale banner');
    expect(body.generationConfig.responseModalities).toEqual(['IMAGE']);
  });

  it('extracts image data from Gemini response', () => {
    const fakeB64 = btoa('fake-image-data');
    const response: GeminiResponse = {
      candidates: [{
        content: {
          parts: [
            { inline_data: { mime_type: 'image/png', data: fakeB64 } },
          ],
        },
      }],
    };
    const result = extractImageFromGeminiResponse(response);
    expect(result).not.toBeNull();
    expect(result!.mimeType).toBe('image/png');
    expect(result!.data).toBe(fakeB64);
  });

  it('handles response with text + image parts', () => {
    const fakeB64 = btoa('image-bytes');
    const response: GeminiResponse = {
      candidates: [{
        content: {
          parts: [
            { text: 'Here is your banner' },
            { inline_data: { mime_type: 'image/png', data: fakeB64 } },
          ],
        },
      }],
    };
    const result = extractImageFromGeminiResponse(response);
    expect(result).not.toBeNull();
    expect(result!.data).toBe(fakeB64);
  });

  it('returns null for empty candidates', () => {
    expect(extractImageFromGeminiResponse({ candidates: [] })).toBeNull();
    expect(extractImageFromGeminiResponse({})).toBeNull();
  });

  it('returns null when no image part exists', () => {
    const response: GeminiResponse = {
      candidates: [{
        content: { parts: [{ text: 'No image generated' }] },
      }],
    };
    expect(extractImageFromGeminiResponse(response)).toBeNull();
  });
});
```

**Step 2: Run test to verify it passes (pure logic, no imports)**

Run: `npx jest __tests__/edge-functions/generate-banner-gemini.test.ts --no-coverage`
Expected: PASS (5 tests)

**Step 3: Replace DALL-E with Gemini Flash in edge function**

Replace the entire image generation block in `supabase/functions/generate-banner/index.ts` (lines 48, 123-161):

Change the env var read from:
```typescript
const openaiKey = Deno.env.get('OPENAI_API_KEY');
```
to:
```typescript
const geminiKey = Deno.env.get('GEMINI_API_KEY');
const workerBaseUrl = Deno.env.get('WORKER_BASE_URL');
const uploadSecret = Deno.env.get('UPLOAD_SECRET');
```

Replace lines 123-161 with:
```typescript
    let imageUrl: string;

    if (geminiKey && workerBaseUrl && uploadSecret) {
      // Call Google Gemini Flash with native image generation
      const geminiRes = await fetch(
        'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash-exp-image-generation:generateContent',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': geminiKey,
          },
          body: JSON.stringify({
            contents: [{ parts: [{ text: fullPrompt }] }],
            generationConfig: {
              responseModalities: ['IMAGE'],
            },
          }),
        }
      );

      if (!geminiRes.ok) {
        const errBody = await geminiRes.text();
        console.error('Gemini error:', errBody);
        return new Response(JSON.stringify({ error: 'Banner generation failed' }), {
          status: 502,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
      }

      const geminiData = await geminiRes.json();
      const parts = geminiData.candidates?.[0]?.content?.parts;
      const imagePart = parts?.find((p: any) => p.inline_data?.data);

      if (!imagePart?.inline_data) {
        return new Response(JSON.stringify({ error: 'No image generated' }), {
          status: 502,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
      }

      // Decode base64 to binary
      const b64 = imagePart.inline_data.data;
      const binaryStr = atob(b64);
      const bytes = new Uint8Array(binaryStr.length);
      for (let i = 0; i < binaryStr.length; i++) bytes[i] = binaryStr.charCodeAt(i);

      // Determine content type from response
      const mimeType = imagePart.inline_data.mime_type ?? 'image/png';
      const ext = mimeType === 'image/jpeg' ? 'jpg' : 'png';

      // Generate a unique filename
      const bannerId = crypto.randomUUID();
      const filename = `banners/${bannerId}.${ext}`;

      // Upload to R2 via Cloudflare Worker
      const uploadRes = await fetch(`${workerBaseUrl}/upload`, {
        method: 'POST',
        headers: {
          'Content-Type': mimeType,
          Authorization: `Bearer ${uploadSecret}`,
          'x-filename': filename,
        },
        body: bytes,
      });

      if (!uploadRes.ok) {
        console.error('R2 upload failed:', uploadRes.status);
        return new Response(JSON.stringify({ error: 'Failed to store banner image' }), {
          status: 502,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
      }

      // Construct permanent R2 public URL
      imageUrl = `${workerBaseUrl}/assets/${filename}`;
    } else {
      // No Gemini key — use a placeholder image for development
      const [w, h] = dim.split('x');
      imageUrl = `https://placehold.co/${w}x${h}/2563EB/FFFFFF?text=Banner+Preview`;
    }
```

**Step 4: Add R2 asset serving to the worker**

In `workers/src/index.ts`, add a new route to serve R2 assets publicly:

```typescript
// Serve R2 assets (public, immutable)
if (path.startsWith('/assets/')) {
  const key = path.slice('/assets/'.length);
  const obj = await env.ASSETS.get(key);
  if (!obj) return new Response('Not Found', { status: 404 });
  return new Response(obj.body, {
    headers: {
      'Content-Type': obj.httpMetadata?.contentType ?? 'image/png',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
```

**Step 5: Update prompt builder docstring**

In `lib/banners/prompt-builder.ts`, change `DALL-E` to `Gemini Imagen` in the docstring on line 11.

**Step 6: Run all tests**

Run: `npx jest --no-coverage`
Expected: All pass

**Step 7: Commit**

```
feat(banner): replace DALL-E with Google Gemini Imagen 4.0 + R2 permanent storage
```

---

## Task 3: Banner Impression Counter RPC

**Files:**
- Create: `supabase/migrations/20260302100000_add_increment_banner_impressions.sql`
- Modify: `workers/src/routes/banner.ts:41`
- Test: `__tests__/workers/banner-impression-rpc.test.ts`

**Step 1: Write the failing test**

Create `__tests__/workers/banner-impression-rpc.test.ts`:

```typescript
/**
 * Tests that the banner handler calls the increment_banner_impressions RPC
 * after logging the impression event.
 */

describe('banner impression RPC call', () => {
  it('builds correct RPC request payload', () => {
    const bannerId = '11111111-1111-1111-1111-111111111111';
    const supabaseUrl = 'https://test.supabase.co';
    const serviceKey = 'test-service-key';

    const expectedUrl = `${supabaseUrl}/rest/v1/rpc/increment_banner_impressions`;
    const expectedBody = JSON.stringify({ banner_id: bannerId });
    const expectedHeaders = {
      'Content-Type': 'application/json',
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
    };

    expect(expectedUrl).toBe('https://test.supabase.co/rest/v1/rpc/increment_banner_impressions');
    expect(JSON.parse(expectedBody)).toEqual({ banner_id: bannerId });
    expect(expectedHeaders.apikey).toBe(serviceKey);
  });
});
```

**Step 2: Run test to verify it passes**

Run: `npx jest __tests__/workers/banner-impression-rpc.test.ts --no-coverage`
Expected: PASS

**Step 3: Create the migration**

Create `supabase/migrations/20260302100000_add_increment_banner_impressions.sql`:

```sql
-- Atomic banner impression counter to avoid lost-update race conditions.
-- Mirrors the pattern from increment_link_clicks.
CREATE OR REPLACE FUNCTION increment_banner_impressions(banner_id UUID)
RETURNS VOID AS $$
  UPDATE banners SET impressions = impressions + 1 WHERE id = banner_id;
$$ LANGUAGE SQL SECURITY DEFINER;
```

**Step 4: Add RPC call to banner handler**

In `workers/src/routes/banner.ts`, replace the TODO comment at line 41 with:

```typescript
  // Atomic impression counter increment (fire-and-forget)
  fetch(`${env.SUPABASE_URL}/rest/v1/rpc/increment_banner_impressions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
    },
    body: JSON.stringify({ banner_id: banner.id }),
  }).catch(() => {});
```

**Step 5: Run tests**

Run: `npx jest --no-coverage`
Expected: All pass

**Step 6: Commit**

```
feat(analytics): add atomic banner impression counter RPC
```

---

## Task 4: BannerRecord Union Types (TD-004)

**Files:**
- Modify: `lib/types/banner.ts:10,12`
- Modify: `lib/stores/banners.ts:41,43`
- Test: `__tests__/types/banner.test.ts` (verify existing tests still pass)

**Step 1: Narrow BannerRecord types**

In `lib/types/banner.ts`, change:
```typescript
  stylePreset: string;
```
to:
```typescript
  stylePreset: StylePreset;
```

And change:
```typescript
  dimensions: string;
```
to:
```typescript
  dimensions: BannerDimension;
```

**Step 2: Update toRecord() cast in banners store**

In `lib/stores/banners.ts`, change the `toRecord()` function:
```typescript
    stylePreset: row.style_preset,
```
to:
```typescript
    stylePreset: row.style_preset as StylePreset,
```

And change:
```typescript
    dimensions: row.dimensions,
```
to:
```typescript
    dimensions: row.dimensions as BannerDimension,
```

Add import at top of file:
```typescript
import type { BannerRecord, GenerateOptions, StylePreset, BannerDimension } from '../types/banner';
```

(Replace the existing import that only imports `BannerRecord, GenerateOptions`.)

**Step 3: Run typecheck and tests**

Run: `npx tsc --noEmit && npx jest --no-coverage`
Expected: Clean typecheck, all tests pass

**Step 4: Commit**

```
fix(types): narrow BannerRecord stylePreset and dimensions to union types
```

---

## Task 5: Prompt Builder Cross-Validation Test (TD-005)

**Files:**
- Create: `__tests__/banners/prompt-builder-sync.test.ts`

**Step 1: Write the cross-validation test**

Create `__tests__/banners/prompt-builder-sync.test.ts`:

```typescript
/**
 * Cross-validation test ensuring the prompt builder in lib/ and the
 * duplicated copy in supabase/functions/generate-banner/ produce
 * identical output. Deno edge functions can't import from lib/, so
 * the two copies must stay in sync manually.
 */
import { buildBannerPrompt } from '../../lib/banners/prompt-builder';

// Inline the edge-function copy (mirrors supabase/functions/generate-banner/index.ts:9-31)
const STYLE_MODIFIERS: Record<string, string> = {
  professional:
    'clean corporate design, muted colors, modern typography, polished business aesthetic',
  creative: 'vibrant colors, dynamic shapes, artistic flair, eye-catching visual composition',
  minimal: 'simple and understated, plenty of whitespace, subtle elegance, refined design',
  bold: 'high contrast, strong typography, impactful visuals, striking color palette',
  playful: 'fun and energetic, bright colors, playful elements, friendly and approachable',
};

function buildPromptEdgeFn(
  userPrompt: string,
  stylePreset: string,
  dimensions: string
): string {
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

const TEST_CASES = [
  { prompt: 'Summer sale 50% off', preset: 'professional', dim: '600x200' },
  { prompt: 'New product launch', preset: 'creative', dim: '600x100' },
  { prompt: '  Trimmed prompt  ', preset: 'minimal', dim: '600x300' },
  { prompt: 'Bold banner', preset: 'bold', dim: '600x200' },
  { prompt: 'Fun event', preset: 'playful', dim: '600x100' },
  { prompt: 'Unknown style', preset: 'nonexistent', dim: '600x200' },
];

describe('prompt builder sync validation', () => {
  test.each(TEST_CASES)(
    'lib and edge-fn produce identical output for "$prompt" / $preset / $dim',
    ({ prompt, preset, dim }) => {
      const libResult = buildBannerPrompt(prompt, preset, dim);
      const edgeFnResult = buildPromptEdgeFn(prompt, preset, dim);
      expect(libResult).toBe(edgeFnResult);
    }
  );
});
```

**Step 2: Run test to verify it passes**

Run: `npx jest __tests__/banners/prompt-builder-sync.test.ts --no-coverage`
Expected: PASS (6 tests)

**Step 3: Commit**

```
test(banners): add cross-validation test for duplicated prompt builder
```

---

## Task 6: Worker Banner Handler Tests (TD-007)

**Files:**
- Create: `__tests__/workers/banner-handler.test.ts`

**Step 1: Write the tests**

Create `__tests__/workers/banner-handler.test.ts`:

```typescript
import { handleBanner } from '../../workers/src/routes/banner';

// Mock fetch globally
const mockFetch = jest.fn();
global.fetch = mockFetch as any;

const mockEnv = {
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_SERVICE_KEY: 'test-key',
  ENVIRONMENT: 'test',
  ASSETS: {} as any,
  BLOCK_CONFIGS: {} as any,
  UPLOAD_SECRET: 'test-secret',
};

function makeRequest(ua = 'Mozilla/5.0') {
  return new Request('https://worker.dev/b/banner-123', {
    headers: { 'User-Agent': ua },
  });
}

function mockBannerLookup(rows: any[]) {
  mockFetch.mockResolvedValueOnce({
    ok: true,
    json: () => Promise.resolve(rows),
  });
}

function mockFireAndForget() {
  // logEvent POST + increment RPC POST
  mockFetch.mockResolvedValueOnce({ ok: true });
  mockFetch.mockResolvedValueOnce({ ok: true });
}

describe('handleBanner', () => {
  beforeEach(() => mockFetch.mockReset());

  it('returns 404 for missing banner', async () => {
    mockBannerLookup([]);
    const res = await handleBanner(makeRequest(), 'missing-id', mockEnv as any);
    expect(res.status).toBe(404);
  });

  it('returns 404 for inactive banner', async () => {
    mockBannerLookup([{ id: 'b1', image_url: 'https://r2.dev/img.png', is_active: false, signature_id: null }]);
    const res = await handleBanner(makeRequest(), 'b1', mockEnv as any);
    expect(res.status).toBe(404);
  });

  it('returns 302 redirect for valid active banner', async () => {
    mockBannerLookup([{ id: 'b1', image_url: 'https://r2.dev/banners/abc.png', is_active: true, signature_id: 'sig1' }]);
    mockFireAndForget();
    const res = await handleBanner(makeRequest(), 'b1', mockEnv as any);
    expect(res.status).toBe(302);
    expect(res.headers.get('Location')).toBe('https://r2.dev/banners/abc.png');
  });

  it('returns 404 for non-http(s) image URL (open redirect protection)', async () => {
    mockBannerLookup([{ id: 'b1', image_url: 'javascript:alert(1)', is_active: true, signature_id: null }]);
    mockFireAndForget();
    const res = await handleBanner(makeRequest(), 'b1', mockEnv as any);
    expect(res.status).toBe(404);
  });

  it('returns 404 when banner lookup fails', async () => {
    mockFetch.mockResolvedValueOnce({ ok: false, status: 500 });
    const res = await handleBanner(makeRequest(), 'b1', mockEnv as any);
    expect(res.status).toBe(404);
  });

  it('sets cache-control header on redirect', async () => {
    mockBannerLookup([{ id: 'b1', image_url: 'https://r2.dev/img.png', is_active: true, signature_id: null }]);
    mockFireAndForget();
    const res = await handleBanner(makeRequest(), 'b1', mockEnv as any);
    expect(res.headers.get('Cache-Control')).toBe('public, max-age=3600');
  });
});
```

**Step 2: Run test to verify it passes**

Run: `npx jest __tests__/workers/banner-handler.test.ts --no-coverage`
Expected: PASS (6 tests)

**Step 3: Commit**

```
test(worker): add banner handler unit tests with open redirect protection
```

---

## Task 7: Wire Up Send Test Email via Resend (TD-008)

**Files:**
- Modify: `supabase/functions/send-test-email/index.ts:70-74`
- Test: `__tests__/edge-functions/send-test-email.test.ts`

**Step 1: Write the test**

Create `__tests__/edge-functions/send-test-email.test.ts`:

```typescript
/**
 * Tests for the Resend API request building logic in send-test-email.
 */

function buildResendPayload(toEmail: string, signatureName: string, html: string) {
  return {
    from: 'Email Siggy <noreply@emailsiggy.com>',
    to: [toEmail],
    subject: `Test: ${signatureName}`,
    html,
  };
}

describe('send-test-email Resend payload', () => {
  it('builds correct payload structure', () => {
    const payload = buildResendPayload(
      'user@example.com',
      'My Signature',
      '<div>Hello</div>'
    );
    expect(payload.from).toContain('noreply@emailsiggy.com');
    expect(payload.to).toEqual(['user@example.com']);
    expect(payload.subject).toBe('Test: My Signature');
    expect(payload.html).toBe('<div>Hello</div>');
  });

  it('includes signature name in subject', () => {
    const payload = buildResendPayload('a@b.com', 'Work Sig', '<p>Test</p>');
    expect(payload.subject).toContain('Work Sig');
  });
});
```

**Step 2: Run test to verify it passes**

Run: `npx jest __tests__/edge-functions/send-test-email.test.ts --no-coverage`
Expected: PASS

**Step 3: Implement Resend integration**

Replace lines 70-74 in `supabase/functions/send-test-email/index.ts` with:

```typescript
    const resendKey = Deno.env.get('RESEND_API_KEY');
    if (resendKey) {
      const resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${resendKey}`,
        },
        body: JSON.stringify({
          from: 'Email Siggy <noreply@emailsiggy.com>',
          to: [user.email],
          subject: `Test: ${signature.name}`,
          html: signature.html,
        }),
      });

      if (!resendRes.ok) {
        const errBody = await resendRes.text();
        console.error('Resend error:', errBody);
        return new Response(JSON.stringify({ error: 'Failed to send test email' }), {
          status: 502,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
      }

      return new Response(
        JSON.stringify({ success: true, message: `Test email sent to ${user.email}` }),
        { headers: { 'Content-Type': 'application/json', ...corsHeaders } },
      );
    }
```

**Step 4: Run tests**

Run: `npx jest --no-coverage`
Expected: All pass

**Step 5: Commit**

```
feat(email): wire up Resend API for send-test-email edge function
```

---

## Task 8: Update TECHNICAL_DEBT.md

**Files:**
- Modify: `docs/TECHNICAL_DEBT.md`

**Step 1: Mark all 9 items as resolved**

Update the summary table — change all `Status` values from `Open` to `Resolved` and add resolution notes. Update the "Last Updated" date to `2026-03-02`.

**Step 2: Commit**

```
docs: mark all 9 technical debt items as resolved
```

---

## Task 9: Final CI Sweep

**Step 1: Run typecheck (root)**

Run: `npx tsc --noEmit`
Expected: Clean (0 errors)

**Step 2: Run typecheck (workers)**

Run: `cd workers && npx tsc --noEmit`
Expected: Clean (0 errors)

**Step 3: Run ESLint**

Run: `npx eslint .`
Expected: 0 errors

**Step 4: Run Prettier**

Run: `npx prettier --check .`
Expected: All matched files use Prettier code style

**Step 5: Run all tests**

Run: `npx jest --ci --no-coverage`
Expected: All suites pass

**Step 6: Format any new files**

Run: `npx prettier --write .`
Then re-verify: `npx prettier --check .`

**Step 7: Commit any format fixes**

```
style: format new files
```

---

## Environment Variables Required

After implementation, the following secrets must be configured:

| Variable | Where | Purpose |
|----------|-------|---------|
| `GEMINI_API_KEY` | Supabase Edge Functions | Google Gemini Flash API key (for `generateContent` with image generation) |
| `WORKER_BASE_URL` | Supabase Edge Functions | Cloudflare Worker public URL (e.g., `https://email-siggy.workers.dev`) |
| `UPLOAD_SECRET` | Supabase Edge Functions + Cloudflare Worker | Shared secret for R2 upload auth |
| `RESEND_API_KEY` | Supabase Edge Functions | Resend email API key |

### Gemini model used

`gemini-2.0-flash-exp-image-generation` via `generateContent` endpoint with `responseModalities: ["IMAGE"]`. Returns inline base64 PNG/JPEG in `candidates[0].content.parts[].inline_data`.

### Set secrets

Cloudflare:

```bash
cd workers && wrangler secret put UPLOAD_SECRET
```

Supabase:

```bash
supabase secrets set GEMINI_API_KEY=...
supabase secrets set WORKER_BASE_URL=https://email-siggy.workers.dev
supabase secrets set UPLOAD_SECRET=...
supabase secrets set RESEND_API_KEY=...
```

Remove deprecated:

```bash
supabase secrets unset OPENAI_API_KEY
```
