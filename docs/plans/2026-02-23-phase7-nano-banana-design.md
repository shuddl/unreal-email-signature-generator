# Phase 7: Nano Banana + Banner Delivery Design

## Context

Phase 6 shipped analytics (open/click tracking, dashboard). The codebase already has a `banners` table with A/B testing fields, a `campaigns` table with scheduling, a banner block renderer in the HTML generator, an R2 bucket binding in the worker, and analytics event types for `banner_impression`/`banner_click`. The worker has a stub banner handler at `/b/{id}`. The Banners tab exists as a placeholder.

Phase 7 wires AI-driven banner generation to these pieces and delivers a complete banner creation, serving, and tracking flow.

## Decision

**Approach A: Edge Function + External Image API.**

A Supabase Edge Function orchestrates banner generation by calling an external image API (OpenAI DALL-E 3), uploading the result to R2, and inserting a banner record. The Cloudflare Worker serves banner images from R2 with caching and impression tracking. The mobile app provides prompt input, style presets, and a banner gallery.

**Rejected alternatives:**
- **B: Cloudflare Workers AI** — More limited model selection, harder to test locally, ties generation to CF infrastructure.
- **C: Template-Based (No AI)** — Does not meet the PRD's "AI creative systems" requirement. Less differentiating.

## Architecture

```
Mobile App → Edge Function (generate-banner)
  → Builds optimized prompt from user input + style preset
  → Calls OpenAI DALL-E 3 API
  → Uploads generated image to R2 via worker POST /b/upload
  → Inserts banner record in Supabase
  → Returns banner record

Email Client → Worker GET /b/{bannerId}
  → Looks up banner in Supabase
  → Serves image from R2
  → Logs banner_impression event (fire-and-forget)
  → Cache-Control: public, max-age=3600

Banner Click → Worker /c/{shortCode}
  → Existing click handler (banner links are tracked links)
```

## Components

### 1. Edge Function: generate-banner

**Input:** `{ prompt: string, stylePreset: string, dimensions: string, signatureId?: string, linkUrl?: string }`

**Style presets:** `professional`, `creative`, `minimal`, `bold`, `playful`. Each maps to additional prompt modifiers (e.g., "clean corporate design" for professional, "vibrant colors and dynamic shapes" for creative).

**Dimensions:** `600x200` (standard), `600x100` (compact), `600x300` (tall).

**Flow:**
1. Validate auth and input
2. Build generation prompt: combine user prompt with style preset modifiers and dimension constraints
3. Call OpenAI DALL-E 3 API with the built prompt
4. Upload the image bytes to R2 via worker POST `/b/upload`
5. Insert banner record in `banners` table
6. Return the complete banner record

**Error handling:** If generation fails, return error without creating a banner record. If upload fails, clean up any partial state.

### 2. Worker: Banner Serving

**GET /b/{bannerId}:**
- Look up banner by ID in Supabase (service-role)
- If not found or not active, return 404
- Fetch image from R2 key `banners/{bannerId}.png`
- Return image with `Content-Type: image/png`, `Cache-Control: public, max-age=3600`
- Log `banner_impression` event (fire-and-forget)

**POST /b/upload:**
- Requires service-role auth header
- Accepts image body with `bannerId` query parameter
- Stores in R2 with key `banners/{bannerId}.png`
- Returns `{ imageUrl: "https://worker-url/b/{bannerId}" }`

### 3. Banner Types

```typescript
interface BannerRecord {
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
  status: 'active' | 'scheduled' | 'expired' | 'draft' | 'pending_approval';
  signatureId: string | null;
  createdAt: string;
}

interface GenerateOptions {
  stylePreset: string;
  dimensions: string;
  signatureId?: string;
  linkUrl?: string;
}
```

### 4. Banner Store (Zustand)

```typescript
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
```

### 5. Banners UI

**Banner Gallery (main screen):**
- Grid of banner thumbnails with status badges and impression/click counts
- FAB to create new banner
- Pull-to-refresh
- Empty state: "Create your first AI banner"

**Generate Flow (bottom sheet):**
- Text input for prompt (multiline, placeholder: "Describe your banner...")
- Style preset chips (professional, creative, minimal, bold, playful)
- Dimension picker (standard, compact, tall)
- Optional link URL field
- "Generate" button with loading indicator (5-30 second generation time)
- Success: navigate to banner detail

**Banner Detail:**
- Full-size image preview
- Prompt that generated it
- Assign to signature (picker)
- Toggle active/inactive
- Impression and click counts
- Delete with confirmation

### 6. Signature Integration

When a banner is assigned to a signature:
1. Update the `banners.signature_id` field
2. Add or update a banner block in the signature's config with `imageUrl` pointing to worker URL (`/b/{bannerId}`) and `linkUrl` from the banner
3. Regenerate signature HTML
4. The banner image URL is the worker endpoint, so impressions are tracked when the email is viewed

### 7. Cache and Swap Strategy

- Worker serves with `Cache-Control: public, max-age=3600` (1 hour)
- To swap a banner: replace the R2 object. The worker URL stays the same. Cache expires naturally within 1 hour.
- For immediate swaps: the signature's banner block URL could include a `?v={timestamp}` cache-buster, but this requires signature reinstallation. Accept 1-hour delay for V1.

### 8. A/B Testing

Deferred to a later phase. The `ab_variant` and `ab_test_id` fields exist in the schema but are not used in V1. Users create and assign banners individually.

## Testing

- **Edge function:** Mock OpenAI API, verify prompt building, banner record creation
- **Worker banner handler:** Mock R2 get/put, mock Supabase lookup, test impression logging
- **Banner store:** Mock edge function invocation, test CRUD operations
- **Banner UI:** Render tests for gallery (empty, loading, data), generate flow, detail screen
- **Signature integration:** Test that assigning a banner updates the signature config correctly

## Risks

- **Generation latency:** DALL-E 3 takes 10-30 seconds. Need clear loading UX. Consider polling pattern if edge function times out.
- **API cost:** Each generation costs ~$0.04-0.08. May need rate limiting or plan-gating for free tier.
- **Image quality:** AI-generated banners may not always be email-appropriate. Style presets help constrain output.
- **R2 availability:** If R2 is down, banners don't render. The banner block should handle missing images gracefully (alt text fallback).
