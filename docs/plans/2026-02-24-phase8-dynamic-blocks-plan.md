# Phase 8: Dynamic Blocks & QR Code — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Implement server-side QR code generation and countdown timer rendering as dynamic PNG images served by the Cloudflare Worker, with app-side CRUD and configuration screens.

**Architecture:** Worker endpoints `/qr/:id` and `/dyn/:id` render PNG images using Satori (JSX→SVG) and resvg-wasm (SVG→PNG), cached in KV. A Zustand store manages CRUD via a new Supabase Edge Function. Config screens let users create/edit QR codes and countdown timers.

**Tech Stack:** Cloudflare Workers, Satori, @resvg/resvg-wasm, qrcode-generator, React Native Paper, Zustand, Supabase Edge Functions

---

### Task 1: Database Types & Dynamic Block Types

**Files:**
- Create: `lib/types/dynamic-block.ts`
- Modify: `lib/types/database.ts` (add `dynamic_blocks` table definition)
- Test: `__tests__/types/dynamic-block.test.ts`

**Context:** The `dynamic_blocks` table already exists in the SQL schema but has no TypeScript type definitions. We need app-side types that mirror the DB schema plus config interfaces per block type.

**Step 1: Write the failing test**

```typescript
// __tests__/types/dynamic-block.test.ts
import type {
  DynamicBlockRecord,
  DynamicBlockType,
  QrCodeConfig,
  CountdownConfig,
  QrType,
} from '../../lib/types/dynamic-block';
import {
  DYNAMIC_BLOCK_TYPES,
  QR_TYPES,
  QR_ERROR_CORRECTIONS,
} from '../../lib/types/dynamic-block';

describe('DynamicBlock types', () => {
  it('exports DYNAMIC_BLOCK_TYPES with correct values', () => {
    expect(DYNAMIC_BLOCK_TYPES).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ value: 'qr_code' }),
        expect.objectContaining({ value: 'countdown' }),
      ])
    );
  });

  it('exports QR_TYPES with url, vcard, text', () => {
    const values = QR_TYPES.map((t) => t.value);
    expect(values).toEqual(['url', 'vcard', 'text']);
  });

  it('exports QR_ERROR_CORRECTIONS', () => {
    const values = QR_ERROR_CORRECTIONS.map((e) => e.value);
    expect(values).toEqual(['L', 'M', 'Q', 'H']);
  });

  it('DynamicBlockRecord fields are correctly typed', () => {
    const record: DynamicBlockRecord = {
      id: 'abc-123',
      userId: 'user-1',
      signatureId: null,
      blockType: 'qr_code',
      config: { data: 'https://example.com', qrType: 'url', size: 200, foregroundColor: '#000000', backgroundColor: '#FFFFFF', errorCorrection: 'M' },
      cacheTtl: 300,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };
    expect(record.blockType).toBe('qr_code');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/types/dynamic-block.test.ts --no-coverage`
Expected: FAIL — module not found

**Step 3: Write the types**

```typescript
// lib/types/dynamic-block.ts
export type DynamicBlockType = 'countdown' | 'testimonial_rotator' | 'meeting_scheduler' | 'qr_code' | 'video_thumb';
export type QrType = 'url' | 'vcard' | 'text';
export type QrErrorCorrection = 'L' | 'M' | 'Q' | 'H';

export interface QrCodeConfig {
  data: string;
  qrType: QrType;
  size: number;
  foregroundColor: string;
  backgroundColor: string;
  errorCorrection: QrErrorCorrection;
  logoUrl?: string | null;
}

export interface CountdownConfig {
  targetDate: string;
  label: string;
  expiredText: string;
  backgroundColor: string;
  textColor: string;
  accentColor: string;
  width: number;
  height: number;
}

export interface DynamicBlockRecord {
  id: string;
  userId: string;
  signatureId: string | null;
  blockType: DynamicBlockType;
  config: QrCodeConfig | CountdownConfig | Record<string, unknown>;
  cacheTtl: number;
  createdAt: string;
  updatedAt: string;
}

export const DYNAMIC_BLOCK_TYPES: { value: DynamicBlockType; label: string; description: string }[] = [
  { value: 'qr_code', label: 'QR Code', description: 'Generate QR codes for URLs, vCards, or text' },
  { value: 'countdown', label: 'Countdown Timer', description: 'Live countdown to a target date' },
];

export const QR_TYPES: { value: QrType; label: string }[] = [
  { value: 'url', label: 'URL' },
  { value: 'vcard', label: 'vCard (Contact)' },
  { value: 'text', label: 'Plain Text' },
];

export const QR_ERROR_CORRECTIONS: { value: QrErrorCorrection; label: string; description: string }[] = [
  { value: 'L', label: 'Low (7%)', description: 'Smallest QR, least error recovery' },
  { value: 'M', label: 'Medium (15%)', description: 'Balanced size and recovery' },
  { value: 'Q', label: 'Quartile (25%)', description: 'Good recovery, larger QR' },
  { value: 'H', label: 'High (30%)', description: 'Best recovery, largest QR' },
];
```

Also add `dynamic_blocks` table to `lib/types/database.ts` after the `banners` table:

```typescript
dynamic_blocks: {
  Row: {
    id: string;
    user_id: string;
    signature_id: string | null;
    block_type: string;
    config: Json;
    cache_ttl: number;
    created_at: string;
    updated_at: string;
  };
  Insert: {
    id?: string;
    user_id?: string;
    signature_id?: string | null;
    block_type: string;
    config: Json;
    cache_ttl?: number;
  };
  Update: {
    signature_id?: string | null;
    block_type?: string;
    config?: Json;
    cache_ttl?: number;
  };
  Relationships: [];
};
```

**Step 4: Run test to verify it passes**

Run: `npx jest __tests__/types/dynamic-block.test.ts --no-coverage`
Expected: PASS (4 tests)

**Step 5: Commit**

```bash
git add lib/types/dynamic-block.ts lib/types/database.ts __tests__/types/dynamic-block.test.ts
git commit -m "feat(dynamic): add dynamic block types and database type definitions"
```

---

### Task 2: Worker Dependencies — Install Satori, resvg-wasm, qrcode-generator

**Files:**
- Modify: `workers/package.json` (add dependencies)
- Create: `workers/src/lib/renderer.ts` (Satori + resvg initialization and render helper)
- Test: Manual — verify `npx wrangler dev` starts without errors

**Context:** The worker needs Satori for JSX→SVG rendering, resvg-wasm for SVG→PNG conversion, and qrcode-generator for QR matrix generation. All three work in Cloudflare Workers edge runtime.

**Step 1: Install dependencies**

```bash
cd workers && npm install satori @resvg/resvg-wasm qrcode-generator
```

Note: `satori` needs `@types/react` for JSX types in the worker:
```bash
npm install -D @types/react
```

**Step 2: Create renderer helper**

```typescript
// workers/src/lib/renderer.ts
import satori from 'satori';
import { Resvg, initWasm } from '@resvg/resvg-wasm';
// @ts-expect-error - WASM module import
import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm';

let wasmInitialized = false;

async function ensureWasm(): Promise<void> {
  if (!wasmInitialized) {
    await initWasm(resvgWasm);
    wasmInitialized = true;
  }
}

/**
 * Default font data — loaded lazily from R2 or a bundled subset.
 * For MVP, we use a system font fallback via Satori's built-in Noto Sans.
 */
let fontData: ArrayBuffer | null = null;

export async function loadFont(assets: R2Bucket): Promise<ArrayBuffer> {
  if (fontData) return fontData;

  // Try loading from R2 first
  const obj = await assets.get('fonts/Inter-Bold.woff');
  if (obj) {
    fontData = await obj.arrayBuffer();
    return fontData;
  }

  // Fallback: fetch from Google Fonts CDN
  const res = await fetch(
    'https://fonts.gstatic.com/s/inter/v18/UcCO3FwrK3iLTeHuS_nVMrMxCp50SjIw2boKoduKmMEVuFuYMZhrib2Bg-4.ttf'
  );
  fontData = await res.arrayBuffer();
  return fontData;
}

export interface RenderOptions {
  width: number;
  height: number;
  jsx: React.ReactNode;
  fonts: { name: string; data: ArrayBuffer; weight: number; style: string }[];
}

export async function renderToPng(options: RenderOptions): Promise<Uint8Array> {
  await ensureWasm();

  const svg = await satori(options.jsx as React.ReactElement, {
    width: options.width,
    height: options.height,
    fonts: options.fonts.map((f) => ({
      name: f.name,
      data: f.data,
      weight: f.weight as 100 | 200 | 300 | 400 | 500 | 600 | 700 | 800 | 900,
      style: f.style as 'normal' | 'italic',
    })),
  });

  const resvg = new Resvg(svg, {
    fitTo: { mode: 'width', value: options.width },
  });
  const pngData = resvg.render();
  return pngData.asPng();
}
```

**Step 3: Update workers/tsconfig.json for JSX**

Add to `compilerOptions`:
```json
"jsx": "react-jsx",
"jsxImportSource": "react"
```

**Step 4: Verify build**

```bash
cd workers && npx wrangler deploy --dry-run
```

Expected: Build succeeds (may warn about WASM bundle size)

**Step 5: Commit**

```bash
git add workers/package.json workers/package-lock.json workers/src/lib/renderer.ts workers/tsconfig.json
git commit -m "feat(worker): add Satori and resvg-wasm rendering pipeline"
```

---

### Task 3: QR Code Worker Handler

**Files:**
- Modify: `workers/src/routes/qr.ts` (replace 501 stub)
- Create: `workers/src/renderers/qr.tsx` (QR-specific rendering logic)
- Modify: `workers/src/types.ts` (add DynamicBlockRow interface)

**Context:** The worker router already maps `/qr/:id` to `handleQR`. We need to look up the dynamic block, generate the QR matrix, render via Satori→PNG, cache in KV, and return the image. Also log a `qr_scan` event.

**Step 1: Add DynamicBlockRow to worker types**

```typescript
// Add to workers/src/types.ts
export interface DynamicBlockRow {
  id: string;
  user_id: string;
  signature_id: string | null;
  block_type: string;
  config: Record<string, unknown>;
  cache_ttl: number;
}
```

**Step 2: Create QR renderer**

```tsx
// workers/src/renderers/qr.tsx
import qrcode from 'qrcode-generator';
import type { ReactNode } from 'react';

interface QrConfig {
  data: string;
  size: number;
  foregroundColor: string;
  backgroundColor: string;
  errorCorrection: string;
}

export function createQrJsx(config: QrConfig): { jsx: ReactNode; width: number; height: number } {
  const { data, size = 200, foregroundColor = '#000000', backgroundColor = '#FFFFFF', errorCorrection = 'M' } = config;

  const ecLevel = (['L', 'M', 'Q', 'H'].includes(errorCorrection) ? errorCorrection : 'M') as 'L' | 'M' | 'Q' | 'H';

  const qr = qrcode(0, ecLevel);
  qr.addData(data);
  qr.make();

  const moduleCount = qr.getModuleCount();
  const cellSize = Math.floor(size / (moduleCount + 4)); // +4 for quiet zone
  const padding = cellSize * 2;
  const totalSize = moduleCount * cellSize;

  const cells: ReactNode[] = [];
  for (let row = 0; row < moduleCount; row++) {
    for (let col = 0; col < moduleCount; col++) {
      if (qr.isDark(row, col)) {
        cells.push(
          <div
            key={`${row}-${col}`}
            style={{
              position: 'absolute',
              left: padding + col * cellSize,
              top: padding + row * cellSize,
              width: cellSize,
              height: cellSize,
              backgroundColor: foregroundColor,
            }}
          />
        );
      }
    }
  }

  const imgSize = totalSize + padding * 2;

  const jsx = (
    <div
      style={{
        display: 'flex',
        width: imgSize,
        height: imgSize,
        backgroundColor,
        position: 'relative',
      }}
    >
      {cells}
    </div>
  );

  return { jsx, width: imgSize, height: imgSize };
}
```

**Step 3: Implement handleQR**

```typescript
// workers/src/routes/qr.ts
import type { Env, DynamicBlockRow } from '../types';
import { renderToPng, loadFont } from '../lib/renderer';
import { createQrJsx } from '../renderers/qr';
import { parseUserAgent } from '../utils/parse-user-agent';
import { extractGeo } from '../utils/extract-geo';
import { logEvent } from '../utils/log-event';

export async function handleQR(request: Request, id: string, env: Env): Promise<Response> {
  // 1. Check KV cache
  const cacheKey = `qr:${id}`;
  const cached = await env.BLOCK_CONFIGS.get(cacheKey, 'arrayBuffer');
  if (cached) {
    return new Response(cached, {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=300',
      },
    });
  }

  // 2. Look up dynamic block
  const lookupUrl = `${env.SUPABASE_URL}/rest/v1/dynamic_blocks?id=eq.${encodeURIComponent(id)}&block_type=eq.qr_code&select=id,user_id,signature_id,block_type,config,cache_ttl&limit=1`;
  const lookupRes = await fetch(lookupUrl, {
    headers: {
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
    },
  });

  if (!lookupRes.ok) {
    return new Response('Not Found', { status: 404 });
  }

  const rows: DynamicBlockRow[] = await lookupRes.json();
  if (!rows.length) {
    return new Response('Not Found', { status: 404 });
  }

  const block = rows[0];
  const config = block.config as {
    data?: string;
    size?: number;
    foregroundColor?: string;
    backgroundColor?: string;
    errorCorrection?: string;
  };

  if (!config.data) {
    return new Response('Invalid config', { status: 400 });
  }

  // 3. Render QR
  const font = await loadFont(env.ASSETS);
  const { jsx, width, height } = createQrJsx({
    data: config.data,
    size: config.size ?? 200,
    foregroundColor: config.foregroundColor ?? '#000000',
    backgroundColor: config.backgroundColor ?? '#FFFFFF',
    errorCorrection: config.errorCorrection ?? 'M',
  });

  const png = await renderToPng({
    jsx,
    width,
    height,
    fonts: [{ name: 'Inter', data: font, weight: 700, style: 'normal' }],
  });

  // 4. Cache in KV
  const ttl = block.cache_ttl ?? 300;
  await env.BLOCK_CONFIGS.put(cacheKey, png.buffer, { expirationTtl: ttl });

  // 5. Log event (fire-and-forget)
  const ua = request.headers.get('User-Agent') ?? '';
  const { emailClient, deviceType } = parseUserAgent(ua);
  const { country, city } = extractGeo(request.headers);

  logEvent(env, {
    eventType: 'qr_scan',
    signatureId: block.signature_id ?? id,
    userAgent: ua,
    deviceType,
    emailClient,
    country,
    city,
  }).catch(() => {});

  // 6. Return PNG
  return new Response(png, {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': `public, max-age=${ttl}`,
    },
  });
}
```

**Step 4: Verify build**

```bash
cd workers && npx wrangler deploy --dry-run
```

**Step 5: Commit**

```bash
git add workers/src/routes/qr.ts workers/src/renderers/qr.tsx workers/src/types.ts
git commit -m "feat(worker): implement QR code rendering handler"
```

---

### Task 4: Countdown Timer Worker Handler

**Files:**
- Modify: `workers/src/routes/dynamic.ts` (replace 501 stub)
- Create: `workers/src/renderers/countdown.tsx` (countdown-specific rendering logic)

**Context:** The dynamic handler routes by `block_type`. For Phase 8, only `countdown` is implemented. The countdown calculates time remaining and renders a styled timer image.

**Step 1: Create countdown renderer**

```tsx
// workers/src/renderers/countdown.tsx
import type { ReactNode } from 'react';

interface CountdownConfig {
  targetDate: string;
  label?: string;
  expiredText?: string;
  backgroundColor?: string;
  textColor?: string;
  accentColor?: string;
  width?: number;
  height?: number;
}

function TimeUnit({ value, label, textColor, accentColor }: { value: number; label: string; textColor: string; accentColor: string }): ReactNode {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', padding: '0 12px' }}>
      <div style={{ fontSize: 32, fontWeight: 700, color: accentColor, lineHeight: 1 }}>
        {String(value).padStart(2, '0')}
      </div>
      <div style={{ fontSize: 10, color: textColor, opacity: 0.7, marginTop: 4, textTransform: 'uppercase', letterSpacing: 1 }}>
        {label}
      </div>
    </div>
  );
}

function Separator({ color }: { color: string }): ReactNode {
  return (
    <div style={{ fontSize: 28, fontWeight: 700, color, opacity: 0.5, lineHeight: 1, paddingBottom: 14 }}>:</div>
  );
}

export function createCountdownJsx(config: CountdownConfig): { jsx: ReactNode; width: number; height: number } {
  const {
    targetDate,
    label,
    expiredText = 'LIVE NOW',
    backgroundColor = '#1E293B',
    textColor = '#FFFFFF',
    accentColor = '#3B82F6',
    width = 400,
    height = 80,
  } = config;

  const now = Date.now();
  const target = new Date(targetDate).getTime();
  const diff = Math.max(0, target - now);
  const expired = diff === 0;

  if (expired) {
    const jsx = (
      <div
        style={{
          display: 'flex',
          width,
          height,
          backgroundColor,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 8,
        }}
      >
        <div style={{ fontSize: 24, fontWeight: 700, color: accentColor }}>{expiredText}</div>
      </div>
    );
    return { jsx, width, height };
  }

  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const minutes = Math.floor((diff % 3600000) / 60000);
  const seconds = Math.floor((diff % 60000) / 1000);

  const jsx = (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width,
        height,
        backgroundColor,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 8,
      }}
    >
      {label && (
        <div style={{ fontSize: 11, color: textColor, opacity: 0.8, marginBottom: 4, textTransform: 'uppercase', letterSpacing: 2 }}>
          {label}
        </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <TimeUnit value={days} label="Days" textColor={textColor} accentColor={accentColor} />
        <Separator color={textColor} />
        <TimeUnit value={hours} label="Hrs" textColor={textColor} accentColor={accentColor} />
        <Separator color={textColor} />
        <TimeUnit value={minutes} label="Min" textColor={textColor} accentColor={accentColor} />
        <Separator color={textColor} />
        <TimeUnit value={seconds} label="Sec" textColor={textColor} accentColor={accentColor} />
      </div>
    </div>
  );

  return { jsx, width, height };
}
```

**Step 2: Implement handleDynamic**

```typescript
// workers/src/routes/dynamic.ts
import type { Env, DynamicBlockRow } from '../types';
import { renderToPng, loadFont } from '../lib/renderer';
import { createCountdownJsx } from '../renderers/countdown';
import { parseUserAgent } from '../utils/parse-user-agent';
import { extractGeo } from '../utils/extract-geo';
import { logEvent } from '../utils/log-event';

export async function handleDynamic(request: Request, id: string, env: Env): Promise<Response> {
  // 1. Check KV cache
  const cacheKey = `dyn:${id}`;
  const cached = await env.BLOCK_CONFIGS.get(cacheKey, 'arrayBuffer');
  if (cached) {
    return new Response(cached, {
      headers: {
        'Content-Type': 'image/png',
        'Cache-Control': 'public, max-age=60',
      },
    });
  }

  // 2. Look up dynamic block
  const lookupUrl = `${env.SUPABASE_URL}/rest/v1/dynamic_blocks?id=eq.${encodeURIComponent(id)}&select=id,user_id,signature_id,block_type,config,cache_ttl&limit=1`;
  const lookupRes = await fetch(lookupUrl, {
    headers: {
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
    },
  });

  if (!lookupRes.ok) {
    return new Response('Not Found', { status: 404 });
  }

  const rows: DynamicBlockRow[] = await lookupRes.json();
  if (!rows.length) {
    return new Response('Not Found', { status: 404 });
  }

  const block = rows[0];

  // 3. Route by block type
  let jsx: React.ReactNode;
  let width: number;
  let height: number;

  switch (block.block_type) {
    case 'countdown': {
      const config = block.config as {
        targetDate?: string;
        label?: string;
        expiredText?: string;
        backgroundColor?: string;
        textColor?: string;
        accentColor?: string;
        width?: number;
        height?: number;
      };
      if (!config.targetDate) {
        return new Response('Invalid config', { status: 400 });
      }
      const result = createCountdownJsx(config as { targetDate: string } & typeof config);
      jsx = result.jsx;
      width = result.width;
      height = result.height;
      break;
    }
    default:
      return new Response(`Block type "${block.block_type}" not yet supported`, { status: 501 });
  }

  // 4. Render to PNG
  const font = await loadFont(env.ASSETS);
  const png = await renderToPng({
    jsx,
    width,
    height,
    fonts: [{ name: 'Inter', data: font, weight: 700, style: 'normal' }],
  });

  // 5. Cache in KV — countdown uses shorter TTL since it changes every second
  const ttl = block.block_type === 'countdown' ? Math.min(block.cache_ttl ?? 60, 60) : (block.cache_ttl ?? 300);
  await env.BLOCK_CONFIGS.put(cacheKey, png.buffer, { expirationTtl: ttl });

  // 6. Log event (fire-and-forget)
  const ua = request.headers.get('User-Agent') ?? '';
  const { emailClient, deviceType } = parseUserAgent(ua);
  const { country, city } = extractGeo(request.headers);

  logEvent(env, {
    eventType: 'dynamic_impression',
    signatureId: block.signature_id ?? id,
    userAgent: ua,
    deviceType,
    emailClient,
    country,
    city,
  }).catch(() => {});

  // 7. Return PNG
  return new Response(png, {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': `public, max-age=${ttl}`,
    },
  });
}
```

**Step 3: Verify build**

```bash
cd workers && npx wrangler deploy --dry-run
```

**Step 4: Commit**

```bash
git add workers/src/routes/dynamic.ts workers/src/renderers/countdown.tsx
git commit -m "feat(worker): implement countdown timer rendering handler"
```

---

### Task 5: Edge Function — create-dynamic-block

**Files:**
- Create: `supabase/functions/create-dynamic-block/index.ts`

**Context:** Authenticated edge function to create dynamic block records. Validates block type, config schema per type, and inserts into `dynamic_blocks`.

**Step 1: Create the edge function**

```typescript
// supabase/functions/create-dynamic-block/index.ts
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { corsHeaders } from '../_shared/cors.ts';

const VALID_BLOCK_TYPES = ['qr_code', 'countdown'] as const;
const VALID_QR_TYPES = ['url', 'vcard', 'text'];
const VALID_ERROR_CORRECTIONS = ['L', 'M', 'Q', 'H'];

interface QrCodeConfigInput {
  data: string;
  qrType: string;
  size?: number;
  foregroundColor?: string;
  backgroundColor?: string;
  errorCorrection?: string;
}

interface CountdownConfigInput {
  targetDate: string;
  label?: string;
  expiredText?: string;
  backgroundColor?: string;
  textColor?: string;
  accentColor?: string;
  width?: number;
  height?: number;
}

function validateQrConfig(config: QrCodeConfigInput): string | null {
  if (!config.data || typeof config.data !== 'string') return 'data is required';
  if (config.data.length > 2000) return 'data exceeds 2000 characters';
  if (!VALID_QR_TYPES.includes(config.qrType)) return `qrType must be one of: ${VALID_QR_TYPES.join(', ')}`;
  if (config.qrType === 'url') {
    try {
      const url = new URL(config.data);
      if (url.protocol !== 'http:' && url.protocol !== 'https:') return 'URL must use http or https protocol';
    } catch {
      return 'Invalid URL';
    }
  }
  if (config.size !== undefined && (config.size < 50 || config.size > 1000)) return 'size must be between 50 and 1000';
  if (config.errorCorrection && !VALID_ERROR_CORRECTIONS.includes(config.errorCorrection)) {
    return `errorCorrection must be one of: ${VALID_ERROR_CORRECTIONS.join(', ')}`;
  }
  return null;
}

function validateCountdownConfig(config: CountdownConfigInput): string | null {
  if (!config.targetDate) return 'targetDate is required';
  const date = new Date(config.targetDate);
  if (isNaN(date.getTime())) return 'targetDate is not a valid date';
  if (config.width !== undefined && (config.width < 200 || config.width > 800)) return 'width must be between 200 and 800';
  if (config.height !== undefined && (config.height < 40 || config.height > 200)) return 'height must be between 40 and 200';
  return null;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing authorization' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user }, error: authError } = await supabase.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const body = await req.json();
    const { blockType, config, signatureId, cacheTtl } = body;

    // Validate block type
    if (!VALID_BLOCK_TYPES.includes(blockType)) {
      return new Response(
        JSON.stringify({ error: `blockType must be one of: ${VALID_BLOCK_TYPES.join(', ')}` }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate config per type
    let configError: string | null = null;
    if (blockType === 'qr_code') {
      configError = validateQrConfig(config as QrCodeConfigInput);
    } else if (blockType === 'countdown') {
      configError = validateCountdownConfig(config as CountdownConfigInput);
    }

    if (configError) {
      return new Response(
        JSON.stringify({ error: configError }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Validate optional signatureId
    if (signatureId && !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(signatureId)) {
      return new Response(
        JSON.stringify({ error: 'Invalid signatureId format' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Insert
    const { data, error } = await supabase
      .from('dynamic_blocks')
      .insert({
        user_id: user.id,
        block_type: blockType,
        config,
        signature_id: signatureId ?? null,
        cache_ttl: cacheTtl ?? 300,
      })
      .select()
      .single();

    if (error) {
      return new Response(
        JSON.stringify({ error: error.message }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify(data), {
      status: 201,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
```

**Step 2: Commit**

```bash
git add supabase/functions/create-dynamic-block/index.ts
git commit -m "feat(edge): add create-dynamic-block edge function with validation"
```

---

### Task 6: Dynamic Block Store

**Files:**
- Create: `lib/stores/dynamic-blocks.ts`
- Test: `__tests__/stores/dynamic-blocks.test.ts`

**Context:** Zustand store for dynamic block CRUD. Same pattern as `lib/stores/banners.ts`. Uses `supabase.from('dynamic_blocks')` for direct reads and the edge function for creates.

**Step 1: Write the failing test**

```typescript
// __tests__/stores/dynamic-blocks.test.ts
import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';
import { supabase } from '../../lib/supabase';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    from: jest.fn(),
    functions: { invoke: jest.fn() },
  },
}));

const mockFrom = supabase.from as jest.Mock;
const mockInvoke = supabase.functions.invoke as jest.Mock;

beforeEach(() => {
  useDynamicBlockStore.setState({
    blocks: [],
    isLoading: false,
    error: null,
  });
  jest.clearAllMocks();
});

describe('DynamicBlockStore', () => {
  describe('loadBlocks', () => {
    it('fetches blocks and maps to records', async () => {
      const row = {
        id: 'db-1',
        user_id: 'u1',
        signature_id: null,
        block_type: 'qr_code',
        config: { data: 'https://example.com', qrType: 'url', size: 200, foregroundColor: '#000', backgroundColor: '#FFF', errorCorrection: 'M' },
        cache_ttl: 300,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      };
      mockFrom.mockReturnValue({
        select: jest.fn().mockReturnValue({
          order: jest.fn().mockResolvedValue({ data: [row], error: null }),
        }),
      });

      await useDynamicBlockStore.getState().loadBlocks();

      const { blocks, isLoading, error } = useDynamicBlockStore.getState();
      expect(blocks).toHaveLength(1);
      expect(blocks[0].id).toBe('db-1');
      expect(blocks[0].blockType).toBe('qr_code');
      expect(isLoading).toBe(false);
      expect(error).toBeNull();
    });
  });

  describe('createBlock', () => {
    it('calls edge function and adds block to store', async () => {
      const created = {
        id: 'db-2',
        user_id: 'u1',
        signature_id: null,
        block_type: 'countdown',
        config: { targetDate: '2026-03-15T00:00:00Z', label: 'Launch' },
        cache_ttl: 60,
        created_at: '2026-01-01T00:00:00Z',
        updated_at: '2026-01-01T00:00:00Z',
      };
      mockInvoke.mockResolvedValue({ data: created, error: null });

      await useDynamicBlockStore.getState().createBlock('countdown', { targetDate: '2026-03-15T00:00:00Z', label: 'Launch' });

      const { blocks } = useDynamicBlockStore.getState();
      expect(blocks).toHaveLength(1);
      expect(blocks[0].blockType).toBe('countdown');
      expect(mockInvoke).toHaveBeenCalledWith('create-dynamic-block', expect.objectContaining({
        body: expect.objectContaining({ blockType: 'countdown' }),
      }));
    });
  });

  describe('deleteBlock', () => {
    it('removes block from store', async () => {
      useDynamicBlockStore.setState({
        blocks: [{
          id: 'db-1', userId: 'u1', signatureId: null, blockType: 'qr_code',
          config: {}, cacheTtl: 300, createdAt: '', updatedAt: '',
        }],
      });
      mockFrom.mockReturnValue({
        delete: jest.fn().mockReturnValue({
          eq: jest.fn().mockResolvedValue({ error: null }),
        }),
      });

      await useDynamicBlockStore.getState().deleteBlock('db-1');

      expect(useDynamicBlockStore.getState().blocks).toHaveLength(0);
    });
  });

  describe('updateBlock', () => {
    it('updates block config in store', async () => {
      useDynamicBlockStore.setState({
        blocks: [{
          id: 'db-1', userId: 'u1', signatureId: null, blockType: 'qr_code',
          config: { data: 'old' }, cacheTtl: 300, createdAt: '', updatedAt: '',
        }],
      });
      mockFrom.mockReturnValue({
        update: jest.fn().mockReturnValue({
          eq: jest.fn().mockResolvedValue({ error: null }),
        }),
      });

      await useDynamicBlockStore.getState().updateBlock('db-1', { data: 'new' });

      const block = useDynamicBlockStore.getState().blocks[0];
      expect(block.config).toEqual({ data: 'new' });
    });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/stores/dynamic-blocks.test.ts --no-coverage`
Expected: FAIL

**Step 3: Implement the store**

```typescript
// lib/stores/dynamic-blocks.ts
import { create } from 'zustand';
import { supabase } from '../supabase';
import type { DynamicBlockRecord, DynamicBlockType } from '../types/dynamic-block';

interface DynamicBlockRow {
  id: string;
  user_id: string;
  signature_id: string | null;
  block_type: string;
  config: Record<string, unknown>;
  cache_ttl: number;
  created_at: string;
  updated_at: string;
}

function toRecord(row: DynamicBlockRow): DynamicBlockRecord {
  return {
    id: row.id,
    userId: row.user_id,
    signatureId: row.signature_id,
    blockType: row.block_type as DynamicBlockType,
    config: row.config,
    cacheTtl: row.cache_ttl,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

interface DynamicBlockState {
  blocks: DynamicBlockRecord[];
  isLoading: boolean;
  error: string | null;
  loadBlocks: () => Promise<void>;
  createBlock: (blockType: DynamicBlockType, config: Record<string, unknown>, signatureId?: string) => Promise<string | null>;
  updateBlock: (id: string, config: Record<string, unknown>) => Promise<void>;
  deleteBlock: (id: string) => Promise<void>;
  assignToSignature: (blockId: string, signatureId: string | null) => Promise<void>;
}

export const useDynamicBlockStore = create<DynamicBlockState>((set, get) => ({
  blocks: [],
  isLoading: false,
  error: null,

  loadBlocks: async () => {
    set({ isLoading: true, error: null });
    const { data, error } = await supabase
      .from('dynamic_blocks')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      set({ error: error.message, isLoading: false });
      return;
    }
    set({ blocks: (data as DynamicBlockRow[]).map(toRecord), isLoading: false });
  },

  createBlock: async (blockType, config, signatureId) => {
    set({ isLoading: true, error: null });
    const { data, error } = await supabase.functions.invoke('create-dynamic-block', {
      body: { blockType, config, signatureId },
    });

    if (error) {
      set({ error: error.message, isLoading: false });
      return null;
    }
    const record = toRecord(data as DynamicBlockRow);
    set((state) => ({ blocks: [record, ...state.blocks], isLoading: false }));
    return record.id;
  },

  updateBlock: async (id, config) => {
    const { error } = await supabase
      .from('dynamic_blocks')
      .update({ config })
      .eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }
    set((state) => ({
      blocks: state.blocks.map((b) =>
        b.id === id ? { ...b, config } : b
      ),
    }));
  },

  deleteBlock: async (id) => {
    const { error } = await supabase
      .from('dynamic_blocks')
      .delete()
      .eq('id', id);

    if (error) {
      set({ error: error.message });
      return;
    }
    set((state) => ({ blocks: state.blocks.filter((b) => b.id !== id) }));
  },

  assignToSignature: async (blockId, signatureId) => {
    const { error } = await supabase
      .from('dynamic_blocks')
      .update({ signature_id: signatureId })
      .eq('id', blockId);

    if (error) {
      set({ error: error.message });
      return;
    }
    set((state) => ({
      blocks: state.blocks.map((b) =>
        b.id === blockId ? { ...b, signatureId } : b
      ),
    }));
  },
}));
```

**Step 4: Run test to verify it passes**

Run: `npx jest __tests__/stores/dynamic-blocks.test.ts --no-coverage`
Expected: PASS (4 tests)

**Step 5: Commit**

```bash
git add lib/stores/dynamic-blocks.ts __tests__/stores/dynamic-blocks.test.ts
git commit -m "feat(dynamic): add dynamic block Zustand store with CRUD"
```

---

### Task 7: QR Code Config Screen

**Files:**
- Create: `app/dynamic/_layout.tsx`
- Create: `app/dynamic/qr.tsx`
- Modify: `app/_layout.tsx` (add `dynamic` route)
- Test: `__tests__/screens/dynamic-qr.test.tsx`

**Context:** Screen for creating/editing QR code dynamic blocks. User enters URL/vCard/text data, picks QR type, configures colors and size. Calls `createBlock('qr_code', config)`.

**Step 1: Write the failing test**

```typescript
// __tests__/screens/dynamic-qr.test.tsx
import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import QrScreen from '../../app/dynamic/qr';
import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
  useLocalSearchParams: () => ({}),
}));

jest.mock('../../lib/stores/dynamic-blocks', () => ({
  useDynamicBlockStore: jest.fn(),
}));

const mockStore = useDynamicBlockStore as unknown as jest.Mock;

beforeEach(() => {
  mockStore.mockReturnValue({
    createBlock: jest.fn().mockResolvedValue('new-id'),
    isLoading: false,
  });
});

describe('QR Code Config Screen', () => {
  const renderScreen = () =>
    render(
      <PaperProvider>
        <QrScreen />
      </PaperProvider>
    );

  it('renders QR type selector', () => {
    const { getByText } = renderScreen();
    expect(getByText('URL')).toBeTruthy();
    expect(getByText(/vcard/i)).toBeTruthy();
  });

  it('renders data input field', () => {
    const { getByPlaceholderText } = renderScreen();
    expect(getByPlaceholderText(/enter url/i)).toBeTruthy();
  });

  it('renders create button', () => {
    const { getByText } = renderScreen();
    expect(getByText(/generate qr/i)).toBeTruthy();
  });

  it('calls createBlock on submit', async () => {
    const createBlock = jest.fn().mockResolvedValue('new-id');
    mockStore.mockReturnValue({ createBlock, isLoading: false });

    const { getByPlaceholderText, getByText } = renderScreen();
    fireEvent.changeText(getByPlaceholderText(/enter url/i), 'https://example.com');
    fireEvent.press(getByText(/generate qr/i));

    await waitFor(() => {
      expect(createBlock).toHaveBeenCalledWith(
        'qr_code',
        expect.objectContaining({ data: 'https://example.com', qrType: 'url' })
      );
    });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/screens/dynamic-qr.test.tsx --no-coverage`
Expected: FAIL

**Step 3: Create the screen files**

Create `app/dynamic/_layout.tsx`:
```tsx
import { Stack } from 'expo-router';

export default function DynamicLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
```

Create `app/dynamic/qr.tsx`:
```tsx
import { useCallback, useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import {
  Text,
  TextInput,
  Button,
  Chip,
  Appbar,
  ActivityIndicator,
  useTheme,
} from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';
import { QR_TYPES, QR_ERROR_CORRECTIONS } from '../../lib/types/dynamic-block';
import type { QrType, QrErrorCorrection } from '../../lib/types/dynamic-block';
import { spacing, borderRadius } from '../../lib/constants/theme';

export default function QrConfigScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { createBlock, isLoading } = useDynamicBlockStore();

  const [qrType, setQrType] = useState<QrType>('url');
  const [data, setData] = useState('');
  const [size, setSize] = useState(200);
  const [fgColor, setFgColor] = useState('#000000');
  const [bgColor, setBgColor] = useState('#FFFFFF');
  const [errorCorrection, setErrorCorrection] = useState<QrErrorCorrection>('M');

  const placeholders: Record<QrType, string> = {
    url: 'Enter URL (e.g., https://example.com)',
    vcard: 'Enter vCard data (BEGIN:VCARD...)',
    text: 'Enter text to encode',
  };

  const handleCreate = useCallback(async () => {
    if (!data.trim()) return;

    const id = await createBlock('qr_code', {
      data: data.trim(),
      qrType,
      size,
      foregroundColor: fgColor,
      backgroundColor: bgColor,
      errorCorrection,
    });

    if (id) {
      router.push(`/dynamic/${id}`);
    }
  }, [data, qrType, size, fgColor, bgColor, errorCorrection, createBlock, router]);

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="Create QR Code" />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="titleMedium" style={styles.sectionTitle}>
          QR Type
        </Text>
        <View style={styles.chipRow}>
          {QR_TYPES.map((t) => (
            <Chip
              key={t.value}
              selected={qrType === t.value}
              onPress={() => setQrType(t.value)}
              style={styles.chip}
            >
              {t.label}
            </Chip>
          ))}
        </View>

        <TextInput
          label="Data"
          placeholder={placeholders[qrType]}
          value={data}
          onChangeText={setData}
          mode="outlined"
          multiline={qrType === 'vcard'}
          numberOfLines={qrType === 'vcard' ? 4 : 1}
          style={styles.input}
        />

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Error Correction
        </Text>
        <View style={styles.chipRow}>
          {QR_ERROR_CORRECTIONS.map((ec) => (
            <Chip
              key={ec.value}
              selected={errorCorrection === ec.value}
              onPress={() => setErrorCorrection(ec.value)}
              style={styles.chip}
            >
              {ec.label}
            </Chip>
          ))}
        </View>

        <TextInput
          label="Size (px)"
          value={String(size)}
          onChangeText={(v) => setSize(Number(v) || 200)}
          mode="outlined"
          keyboardType="numeric"
          style={styles.input}
        />

        <TextInput
          label="Foreground Color"
          value={fgColor}
          onChangeText={setFgColor}
          mode="outlined"
          style={styles.input}
        />

        <TextInput
          label="Background Color"
          value={bgColor}
          onChangeText={setBgColor}
          mode="outlined"
          style={styles.input}
        />

        {isLoading ? (
          <ActivityIndicator style={styles.loader} />
        ) : (
          <Button
            mode="contained"
            onPress={handleCreate}
            disabled={!data.trim()}
            style={styles.button}
          >
            Generate QR Code
          </Button>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: 80 },
  sectionTitle: { marginTop: spacing.md, marginBottom: spacing.sm },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  chip: { marginBottom: spacing.xs },
  input: { marginTop: spacing.sm },
  button: { marginTop: spacing.lg, borderRadius: borderRadius.md },
  loader: { marginTop: spacing.lg },
});
```

Add `dynamic` route to `app/_layout.tsx`:
```tsx
<Stack.Screen name="dynamic" options={{ headerShown: false }} />
```

**Step 4: Run test to verify it passes**

Run: `npx jest __tests__/screens/dynamic-qr.test.tsx --no-coverage`
Expected: PASS (4 tests)

**Step 5: Commit**

```bash
git add app/dynamic/_layout.tsx app/dynamic/qr.tsx app/_layout.tsx __tests__/screens/dynamic-qr.test.tsx
git commit -m "feat(dynamic): add QR code configuration screen"
```

---

### Task 8: Countdown Config Screen

**Files:**
- Create: `app/dynamic/countdown.tsx`
- Test: `__tests__/screens/dynamic-countdown.test.tsx`

**Context:** Screen for creating countdown timer blocks. User sets target date, label, colors, and dimensions.

**Step 1: Write the failing test**

```typescript
// __tests__/screens/dynamic-countdown.test.tsx
import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import CountdownScreen from '../../app/dynamic/countdown';
import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn(), push: jest.fn() }),
  useLocalSearchParams: () => ({}),
}));

jest.mock('../../lib/stores/dynamic-blocks', () => ({
  useDynamicBlockStore: jest.fn(),
}));

const mockStore = useDynamicBlockStore as unknown as jest.Mock;

beforeEach(() => {
  mockStore.mockReturnValue({
    createBlock: jest.fn().mockResolvedValue('new-id'),
    isLoading: false,
  });
});

describe('Countdown Config Screen', () => {
  const renderScreen = () =>
    render(
      <PaperProvider>
        <CountdownScreen />
      </PaperProvider>
    );

  it('renders target date input', () => {
    const { getByText } = renderScreen();
    expect(getByText(/target date/i)).toBeTruthy();
  });

  it('renders label input', () => {
    const { getByPlaceholderText } = renderScreen();
    expect(getByPlaceholderText(/product launch/i)).toBeTruthy();
  });

  it('renders create button', () => {
    const { getByText } = renderScreen();
    expect(getByText(/create countdown/i)).toBeTruthy();
  });

  it('calls createBlock on submit', async () => {
    const createBlock = jest.fn().mockResolvedValue('new-id');
    mockStore.mockReturnValue({ createBlock, isLoading: false });

    const { getByPlaceholderText, getByText } = renderScreen();
    fireEvent.changeText(getByPlaceholderText(/product launch/i), 'Big Sale');
    fireEvent.press(getByText(/create countdown/i));

    await waitFor(() => {
      expect(createBlock).toHaveBeenCalledWith(
        'countdown',
        expect.objectContaining({ label: 'Big Sale' })
      );
    });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/screens/dynamic-countdown.test.tsx --no-coverage`
Expected: FAIL

**Step 3: Create the screen**

```tsx
// app/dynamic/countdown.tsx
import { useCallback, useState } from 'react';
import { View, ScrollView, StyleSheet } from 'react-native';
import {
  Text,
  TextInput,
  Button,
  Appbar,
  ActivityIndicator,
  useTheme,
} from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';
import { spacing, borderRadius } from '../../lib/constants/theme';

export default function CountdownConfigScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { createBlock, isLoading } = useDynamicBlockStore();

  const [targetDate, setTargetDate] = useState('');
  const [label, setLabel] = useState('');
  const [expiredText, setExpiredText] = useState('LIVE NOW');
  const [bgColor, setBgColor] = useState('#1E293B');
  const [textColor, setTextColor] = useState('#FFFFFF');
  const [accentColor, setAccentColor] = useState('#3B82F6');

  const handleCreate = useCallback(async () => {
    // Default to 7 days from now if no date entered
    const date = targetDate.trim() || new Date(Date.now() + 7 * 86400000).toISOString();

    const id = await createBlock('countdown', {
      targetDate: date,
      label: label.trim(),
      expiredText: expiredText.trim() || 'LIVE NOW',
      backgroundColor: bgColor,
      textColor,
      accentColor,
      width: 400,
      height: 80,
    });

    if (id) {
      router.push(`/dynamic/${id}`);
    }
  }, [targetDate, label, expiredText, bgColor, textColor, accentColor, createBlock, router]);

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="Create Countdown" />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="titleMedium" style={styles.sectionTitle}>
          Target Date
        </Text>
        <TextInput
          label="Target Date (ISO format)"
          placeholder="2026-03-15T00:00:00Z"
          value={targetDate}
          onChangeText={setTargetDate}
          mode="outlined"
          style={styles.input}
        />

        <TextInput
          label="Label"
          placeholder="e.g., Product Launch"
          value={label}
          onChangeText={setLabel}
          mode="outlined"
          style={styles.input}
        />

        <TextInput
          label="Expired Text"
          placeholder="LIVE NOW"
          value={expiredText}
          onChangeText={setExpiredText}
          mode="outlined"
          style={styles.input}
        />

        <Text variant="titleMedium" style={styles.sectionTitle}>
          Colors
        </Text>

        <TextInput
          label="Background Color"
          value={bgColor}
          onChangeText={setBgColor}
          mode="outlined"
          style={styles.input}
        />

        <TextInput
          label="Text Color"
          value={textColor}
          onChangeText={setTextColor}
          mode="outlined"
          style={styles.input}
        />

        <TextInput
          label="Accent Color"
          value={accentColor}
          onChangeText={setAccentColor}
          mode="outlined"
          style={styles.input}
        />

        {isLoading ? (
          <ActivityIndicator style={styles.loader} />
        ) : (
          <Button
            mode="contained"
            onPress={handleCreate}
            style={styles.button}
          >
            Create Countdown
          </Button>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  content: { padding: spacing.md, paddingBottom: 80 },
  sectionTitle: { marginTop: spacing.md, marginBottom: spacing.sm },
  input: { marginTop: spacing.sm },
  button: { marginTop: spacing.lg, borderRadius: borderRadius.md },
  loader: { marginTop: spacing.lg },
});
```

**Step 4: Run test to verify it passes**

Run: `npx jest __tests__/screens/dynamic-countdown.test.tsx --no-coverage`
Expected: PASS (4 tests)

**Step 5: Commit**

```bash
git add app/dynamic/countdown.tsx __tests__/screens/dynamic-countdown.test.tsx
git commit -m "feat(dynamic): add countdown timer configuration screen"
```

---

### Task 9: Dynamic Block Detail Screen

**Files:**
- Create: `app/dynamic/[id].tsx`
- Test: `__tests__/screens/dynamic-detail.test.tsx`

**Context:** Detail screen showing a dynamic block's rendered preview (via the worker URL), its config, and actions (edit config, assign to signature, delete).

**Step 1: Write the failing test**

```typescript
// __tests__/screens/dynamic-detail.test.tsx
import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { PaperProvider } from 'react-native-paper';
import DynamicDetailScreen from '../../app/dynamic/[id]';
import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaProvider: ({ children }: { children: React.ReactNode }) => children,
}));

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn() }),
  useLocalSearchParams: () => ({ id: 'db-1' }),
}));

jest.mock('../../lib/stores/dynamic-blocks', () => ({
  useDynamicBlockStore: jest.fn(),
}));

const mockStore = useDynamicBlockStore as unknown as jest.Mock;

beforeEach(() => {
  mockStore.mockReturnValue({
    blocks: [
      {
        id: 'db-1',
        userId: 'u1',
        signatureId: null,
        blockType: 'qr_code',
        config: { data: 'https://example.com', qrType: 'url', size: 200 },
        cacheTtl: 300,
        createdAt: '2026-01-01T00:00:00Z',
        updatedAt: '2026-01-01T00:00:00Z',
      },
    ],
    deleteBlock: jest.fn(),
    assignToSignature: jest.fn(),
  });
});

describe('Dynamic Block Detail Screen', () => {
  const renderScreen = () =>
    render(
      <PaperProvider>
        <DynamicDetailScreen />
      </PaperProvider>
    );

  it('renders block type chip', () => {
    const { getByText } = renderScreen();
    expect(getByText(/qr code/i)).toBeTruthy();
  });

  it('renders data from config', () => {
    const { getByText } = renderScreen();
    expect(getByText('https://example.com')).toBeTruthy();
  });

  it('renders delete button', () => {
    const { getByText } = renderScreen();
    expect(getByText(/delete/i)).toBeTruthy();
  });

  it('shows not found for missing block', () => {
    mockStore.mockReturnValue({
      blocks: [],
      deleteBlock: jest.fn(),
      assignToSignature: jest.fn(),
    });
    const { getByText } = renderScreen();
    expect(getByText(/not found/i)).toBeTruthy();
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/screens/dynamic-detail.test.tsx --no-coverage`
Expected: FAIL

**Step 3: Create the detail screen**

```tsx
// app/dynamic/[id].tsx
import { useCallback } from 'react';
import { View, ScrollView, StyleSheet, Alert, Image } from 'react-native';
import { Text, Button, Chip, Appbar, Card, useTheme } from 'react-native-paper';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useDynamicBlockStore } from '../../lib/stores/dynamic-blocks';
import { spacing, borderRadius } from '../../lib/constants/theme';
import { DYNAMIC_BLOCK_TYPES } from '../../lib/types/dynamic-block';

export default function DynamicBlockDetailScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { blocks, deleteBlock, assignToSignature } = useDynamicBlockStore();

  const block = blocks.find((b) => b.id === id);

  const handleDelete = useCallback(() => {
    if (!block) return;
    Alert.alert('Delete Block', 'Delete this dynamic block? This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteBlock(block.id);
          router.back();
        },
      },
    ]);
  }, [block, deleteBlock, router]);

  if (!block) {
    return (
      <View style={styles.centered}>
        <Text variant="headlineSmall">Not Found</Text>
        <Text variant="bodyMedium" style={{ color: theme.colors.secondary }}>
          This dynamic block does not exist.
        </Text>
      </View>
    );
  }

  const typeLabel = DYNAMIC_BLOCK_TYPES.find((t) => t.value === block.blockType)?.label ?? block.blockType;
  const config = block.config as Record<string, unknown>;

  return (
    <View style={styles.container}>
      <Appbar.Header>
        <Appbar.BackAction onPress={() => router.back()} />
        <Appbar.Content title="Dynamic Block" />
      </Appbar.Header>

      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.chipRow}>
          <Chip icon="shape">{typeLabel}</Chip>
          <Chip icon="timer-sand">TTL: {block.cacheTtl}s</Chip>
        </View>

        <Card style={styles.card} mode="outlined">
          <Card.Title title="Configuration" />
          <Card.Content>
            {Object.entries(config).map(([key, value]) => (
              <View key={key} style={styles.configRow}>
                <Text variant="bodySmall" style={{ color: theme.colors.secondary }}>
                  {key}
                </Text>
                <Text variant="bodyMedium" numberOfLines={2}>
                  {String(value)}
                </Text>
              </View>
            ))}
          </Card.Content>
        </Card>

        {block.signatureId && (
          <Chip icon="link" style={styles.signatureChip}>
            Linked to signature
          </Chip>
        )}

        <Button
          mode="outlined"
          onPress={handleDelete}
          textColor={theme.colors.error}
          style={styles.deleteButton}
        >
          Delete Block
        </Button>
      </ScrollView>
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
  content: { padding: spacing.md, paddingBottom: 80 },
  chipRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  card: { marginBottom: spacing.md, borderRadius: borderRadius.md },
  configRow: { marginBottom: spacing.sm },
  signatureChip: { marginBottom: spacing.md },
  deleteButton: {
    marginTop: spacing.md,
    borderColor: '#EF4444',
    borderRadius: borderRadius.md,
  },
});
```

**Step 4: Run test to verify it passes**

Run: `npx jest __tests__/screens/dynamic-detail.test.tsx --no-coverage`
Expected: PASS (4 tests)

**Step 5: Commit**

```bash
git add app/dynamic/[id].tsx __tests__/screens/dynamic-detail.test.tsx
git commit -m "feat(dynamic): add dynamic block detail screen"
```

---

### Task 10: Full Test Suite, Format, Push

**Files:** All modified files

**Step 1: Run full test suite**

```bash
npx jest --no-coverage
```

Expected: All tests pass (should be ~820+ tests)

**Step 2: TypeScript check**

```bash
npx tsc --noEmit
```

Expected: Only pre-existing R2Bucket/KVNamespace errors from `workers/src/types.ts`

**Step 3: Format**

```bash
npx prettier --write "lib/types/dynamic-block.ts" "lib/stores/dynamic-blocks.ts" "app/dynamic/**/*.tsx" "__tests__/types/dynamic-block.test.ts" "__tests__/stores/dynamic-blocks.test.ts" "__tests__/screens/dynamic-*.test.tsx"
```

**Step 4: Commit formatting if needed**

```bash
git add -A && git commit -m "style: format phase 8 dynamic block files with prettier"
```

**Step 5: Push**

```bash
git push origin feat/phase2-block-system
```
