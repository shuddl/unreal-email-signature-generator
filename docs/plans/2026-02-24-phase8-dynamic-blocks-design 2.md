# Phase 8: Dynamic Blocks & QR Code Rendering — Design

**Date:** 2026-02-24
**Status:** Approved
**Author:** Spencer + Claude Code

## Summary

Implement server-side rendering for dynamic content blocks that update on every email open. Phase 8 covers QR code generation (`GET /qr/:id`) and countdown timer rendering (`GET /dyn/:id`). Both endpoints serve PNG images from the Cloudflare Worker, cached in KV with configurable TTL.

## Decisions

| Decision | Choice | Rationale |
|----------|--------|-----------|
| Rendering engine | Satori (JSX→SVG) + resvg-wasm (SVG→PNG) | Edge-compatible, same as Vercel OG images. Handles both QR and countdown. |
| QR matrix generation | `qrcode-generator` (pure JS) | Tiny, no canvas dependency, works in Workers. Satori renders the matrix as JSX. |
| Caching | KV (BLOCK_CONFIGS namespace) | Already bound in wrangler.toml. Store rendered PNG bytes with configurable TTL per block. |
| Font for countdown | Inter (subset, bundled as woff) | Small file (~50KB subset), clean look, loaded from R2 or bundled. |
| Scope | QR Code + Countdown only | Highest value. Testimonial/video/scheduler deferred to Phase 9. |
| App-side CRUD | Supabase Edge Function + Zustand store | Same pattern as banners. CRUD via `dynamic_blocks` table. |

## 1. Worker Endpoints

### `GET /qr/:id`
1. Check KV cache for `qr:{id}` — if hit and not expired, return cached PNG
2. Fetch `dynamic_blocks` row from Supabase (type = `qr_code`)
3. Extract config: `{ data, size, foregroundColor, backgroundColor, errorCorrection }`
4. Generate QR matrix via `qrcode-generator`
5. Render matrix as JSX (colored cells) via Satori → SVG
6. Convert SVG → PNG via resvg-wasm
7. Store PNG in KV with `cache_ttl` (default 300s)
8. Return PNG with `Content-Type: image/png`, `Cache-Control: public, max-age={ttl}`
9. Log `qr_scan` event (fire-and-forget)

### `GET /dyn/:id`
1. Check KV cache for `dyn:{id}` — if hit and not expired, return cached PNG
2. Fetch `dynamic_blocks` row from Supabase
3. Route by `block_type`:
   - `countdown`: Calculate remaining time from `config.targetDate`, render digits
4. Render JSX via Satori → SVG → PNG via resvg
5. Cache and return PNG
6. Log `dynamic_impression` event

## 2. Database

The `dynamic_blocks` table already exists:
```sql
CREATE TABLE dynamic_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  signature_id UUID REFERENCES signatures(id) ON DELETE SET NULL,
  block_type TEXT NOT NULL CHECK (block_type IN ('countdown', 'testimonial_rotator', 'meeting_scheduler', 'qr_code', 'video_thumb')),
  config JSONB NOT NULL,
  cache_ttl INTEGER DEFAULT 300,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

No new migrations needed. The `database.ts` types file needs a `dynamic_blocks` table definition added.

## 3. Config Schemas (JSONB)

**QR Code config:**
```json
{
  "data": "https://example.com",
  "qrType": "url",
  "size": 200,
  "foregroundColor": "#000000",
  "backgroundColor": "#FFFFFF",
  "errorCorrection": "M",
  "logoUrl": null
}
```

`qrType` values: `url`, `vcard`, `text`
- `url`: `data` is a URL
- `vcard`: `data` is a vCard string (BEGIN:VCARD...)
- `text`: `data` is arbitrary text

**Countdown config:**
```json
{
  "targetDate": "2026-03-15T00:00:00Z",
  "label": "Product Launch",
  "expiredText": "LIVE NOW",
  "backgroundColor": "#1E293B",
  "textColor": "#FFFFFF",
  "accentColor": "#3B82F6",
  "width": 400,
  "height": 80
}
```

## 4. App-Side Architecture

### Dynamic Block Store (`lib/stores/dynamic-blocks.ts`)
- `loadBlocks()` — fetch all user's dynamic blocks
- `createBlock(type, config)` — insert into `dynamic_blocks`
- `updateBlock(id, config)` — update config
- `deleteBlock(id)` — delete
- `assignToSignature(blockId, signatureId)` — link to signature

### Screens
- `app/(tabs)/banners/index.tsx` — extend or add tab for dynamic blocks (or separate tab)
- `app/dynamic/create.tsx` — create flow with type picker
- `app/dynamic/qr.tsx` — QR code configuration
- `app/dynamic/countdown.tsx` — countdown configuration
- `app/dynamic/[id].tsx` — view/edit existing block

### Integration with Signature Editor
When a `qr_code` or `countdown` block is in the signature config, the HTML generator produces:
```html
<img src="https://workers.domain/qr/{dynamic_block_id}" width="200" height="200" />
<img src="https://workers.domain/dyn/{dynamic_block_id}" width="400" height="80" />
```

The `qr-code.ts` and `countdown.ts` block renderers already accept `dataUrl`/`imageUrl` — these will point to the worker endpoints once a dynamic block is linked.

## 5. Rendering Details

### Satori + resvg-wasm Setup
```typescript
import satori from 'satori';
import { Resvg } from '@resvg/resvg-wasm';
import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm';

// Initialize WASM once per worker instance
let initialized = false;
async function initResvg() {
  if (!initialized) {
    await Resvg.initWasm(resvgWasm);
    initialized = true;
  }
}
```

### QR Rendering JSX (Satori)
```tsx
// Generate QR matrix
const qr = qrcode(0, errorCorrection);
qr.addData(data);
qr.make();
const moduleCount = qr.getModuleCount();
const cellSize = Math.floor(size / moduleCount);

// Render as JSX for Satori
const jsx = (
  <div style={{ display: 'flex', backgroundColor, padding: cellSize * 2 }}>
    <svg viewBox={`0 0 ${moduleCount} ${moduleCount}`} width={size} height={size}>
      {Array.from({ length: moduleCount }, (_, row) =>
        Array.from({ length: moduleCount }, (_, col) =>
          qr.isDark(row, col) ? (
            <rect x={col} y={row} width={1} height={1} fill={foregroundColor} />
          ) : null
        )
      )}
    </svg>
  </div>
);
```

### Countdown Rendering JSX
```tsx
const now = Date.now();
const target = new Date(targetDate).getTime();
const diff = Math.max(0, target - now);
const days = Math.floor(diff / 86400000);
const hours = Math.floor((diff % 86400000) / 3600000);
const minutes = Math.floor((diff % 3600000) / 60000);

const jsx = expired ? (
  <div style={{ display: 'flex', backgroundColor, color: textColor }}>
    {expiredText}
  </div>
) : (
  <div style={{ display: 'flex', gap: 16, backgroundColor }}>
    <TimeUnit value={days} label="DAYS" />
    <TimeUnit value={hours} label="HRS" />
    <TimeUnit value={minutes} label="MIN" />
  </div>
);
```

## 6. Edge Function — create-dynamic-block

New Supabase Edge Function for creating dynamic blocks:
- Auth required
- Validates `block_type` against allowed types
- Validates config schema per type
- Inserts into `dynamic_blocks`
- Returns the created record

## 7. Testing Strategy

- **Worker QR handler**: Mock KV + Supabase fetch, verify PNG output, cache behavior, event logging
- **Worker dynamic handler**: Same mocking pattern, verify countdown rendering
- **Satori rendering**: Unit test JSX → PNG pipeline with snapshot comparisons
- **Dynamic block store**: Mock Supabase client, test CRUD operations
- **Config screens**: Render tests with React Native Testing Library
- **Edge function**: Validate input validation and DB insert
