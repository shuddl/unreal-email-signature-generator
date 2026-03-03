# Phase 6: Analytics V1 Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Wire the existing tracking pixel, link wrapping, and analytics schema together to deliver a trustworthy analytics dashboard with open/click tracking.

**Architecture:** Cloudflare Workers log open/click events to `analytics_events` via Supabase REST API (service-role key). A Supabase Edge Function (`analytics-summary`) aggregates data from the `analytics_daily` materialized view and `tracked_links` for the mobile dashboard. The app's Zustand analytics store calls this edge function. A pg_cron job refreshes the materialized view hourly.

**Tech Stack:** Cloudflare Workers, Supabase Edge Functions (Deno), Supabase PostgreSQL (pg_cron), Zustand 5, React Native Paper, react-native-chart-kit

---

### Task 1: Worker Shared Utilities — UA Parser and Geo Extractor

**Files:**
- Create: `workers/src/utils/parse-user-agent.ts`
- Create: `workers/src/utils/extract-geo.ts`
- Test: `__tests__/workers/parse-user-agent.test.ts`
- Test: `__tests__/workers/extract-geo.test.ts`

**Context:** The tracking worker needs to extract device type, email client, and geo data from incoming requests. These are pure functions testable with jest from the root project.

**Step 1: Write the failing tests**

`__tests__/workers/parse-user-agent.test.ts`:
```typescript
import { parseUserAgent } from '../../workers/src/utils/parse-user-agent';

describe('parseUserAgent', () => {
  it('detects Gmail on mobile', () => {
    const ua = 'Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 GoogleImageProxy';
    const result = parseUserAgent(ua);
    expect(result.emailClient).toBe('Gmail');
    expect(result.deviceType).toBe('mobile');
  });

  it('detects Outlook on desktop', () => {
    const ua = 'Microsoft Outlook 16.0';
    const result = parseUserAgent(ua);
    expect(result.emailClient).toBe('Outlook');
    expect(result.deviceType).toBe('desktop');
  });

  it('detects Apple Mail on mobile', () => {
    const ua = 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) AppleWebKit/605.1.15';
    const result = parseUserAgent(ua);
    expect(result.emailClient).toBe('Apple Mail');
    expect(result.deviceType).toBe('mobile');
  });

  it('detects Yahoo Mail', () => {
    const ua = 'YahooMailProxy; https://help.yahoo.com/kb/yahoo-mail';
    const result = parseUserAgent(ua);
    expect(result.emailClient).toBe('Yahoo Mail');
  });

  it('detects Thunderbird', () => {
    const ua = 'Thunderbird/115.0';
    const result = parseUserAgent(ua);
    expect(result.emailClient).toBe('Thunderbird');
    expect(result.deviceType).toBe('desktop');
  });

  it('returns unknown for unrecognized UA', () => {
    const result = parseUserAgent('some-random-bot/1.0');
    expect(result.emailClient).toBe('Unknown');
    expect(result.deviceType).toBe('unknown');
  });

  it('handles empty string', () => {
    const result = parseUserAgent('');
    expect(result.emailClient).toBe('Unknown');
    expect(result.deviceType).toBe('unknown');
  });

  it('detects tablet devices', () => {
    const ua = 'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15';
    const result = parseUserAgent(ua);
    expect(result.deviceType).toBe('tablet');
  });
});
```

`__tests__/workers/extract-geo.test.ts`:
```typescript
import { extractGeo } from '../../workers/src/utils/extract-geo';

describe('extractGeo', () => {
  it('extracts country and city from CF headers', () => {
    const headers = new Headers({
      'CF-IPCountry': 'US',
      'CF-IPCity': 'San Francisco',
    });
    const result = extractGeo(headers);
    expect(result.country).toBe('US');
    expect(result.city).toBe('San Francisco');
  });

  it('returns null for missing headers', () => {
    const headers = new Headers();
    const result = extractGeo(headers);
    expect(result.country).toBeNull();
    expect(result.city).toBeNull();
  });

  it('handles country only (no city)', () => {
    const headers = new Headers({ 'CF-IPCountry': 'DE' });
    const result = extractGeo(headers);
    expect(result.country).toBe('DE');
    expect(result.city).toBeNull();
  });
});
```

**Step 2: Run tests to verify they fail**

Run: `npx jest __tests__/workers/ --no-coverage`
Expected: FAIL — modules not found

**Step 3: Write minimal implementations**

`workers/src/utils/parse-user-agent.ts`:
```typescript
export interface ParsedUA {
  emailClient: string;
  deviceType: 'mobile' | 'tablet' | 'desktop' | 'unknown';
}

export function parseUserAgent(ua: string): ParsedUA {
  const lower = ua.toLowerCase();

  // Email client detection
  let emailClient = 'Unknown';
  if (lower.includes('googleimageproxy') || lower.includes('gmail')) {
    emailClient = 'Gmail';
  } else if (lower.includes('outlook') || lower.includes('microsoft')) {
    emailClient = 'Outlook';
  } else if (lower.includes('yahoomailproxy') || lower.includes('yahoo')) {
    emailClient = 'Yahoo Mail';
  } else if (lower.includes('thunderbird')) {
    emailClient = 'Thunderbird';
  } else if (
    lower.includes('applewebkit') &&
    (lower.includes('iphone') || lower.includes('ipad') || lower.includes('macintosh'))
  ) {
    emailClient = 'Apple Mail';
  }

  // Device type detection
  let deviceType: ParsedUA['deviceType'] = 'unknown';
  if (lower.includes('ipad') || lower.includes('tablet')) {
    deviceType = 'tablet';
  } else if (
    lower.includes('iphone') ||
    lower.includes('android') ||
    lower.includes('mobile')
  ) {
    deviceType = 'mobile';
  } else if (
    lower.includes('windows') ||
    lower.includes('macintosh') ||
    lower.includes('outlook') ||
    lower.includes('thunderbird') ||
    lower.includes('linux')
  ) {
    deviceType = 'desktop';
  }

  return { emailClient, deviceType };
}
```

`workers/src/utils/extract-geo.ts`:
```typescript
export interface GeoInfo {
  country: string | null;
  city: string | null;
}

export function extractGeo(headers: Headers): GeoInfo {
  return {
    country: headers.get('CF-IPCountry') || null,
    city: headers.get('CF-IPCity') || null,
  };
}
```

**Step 4: Run tests to verify they pass**

Run: `npx jest __tests__/workers/ --no-coverage`
Expected: PASS (11 tests)

**Step 5: Commit**

```bash
git add workers/src/utils/ __tests__/workers/
git commit -m "feat(analytics): add UA parser and geo extractor worker utilities"
```

---

### Task 2: Worker Event Logger Utility

**Files:**
- Create: `workers/src/utils/log-event.ts`
- Modify: `workers/src/types.ts` — add `SUPABASE_SERVICE_KEY` to Env
- Modify: `workers/wrangler.toml` — document the new secret
- Test: `__tests__/workers/log-event.test.ts`

**Context:** A shared function that POSTs an analytics event to Supabase REST API using service-role key. Fire-and-forget — the caller doesn't await the result. Uses `waitUntil` pattern from CF Workers for non-blocking background work.

**Step 1: Write the failing test**

`__tests__/workers/log-event.test.ts`:
```typescript
import { buildEventPayload, type AnalyticsEventPayload } from '../../workers/src/utils/log-event';

describe('buildEventPayload', () => {
  it('builds a valid open event payload', () => {
    const payload = buildEventPayload({
      eventType: 'open',
      signatureId: 'sig_123',
      userAgent: 'Gmail/1.0',
      deviceType: 'mobile',
      emailClient: 'Gmail',
      country: 'US',
      city: 'NYC',
    });

    expect(payload.event_type).toBe('open');
    expect(payload.signature_id).toBe('sig_123');
    expect(payload.user_agent).toBe('Gmail/1.0');
    expect(payload.device_type).toBe('mobile');
    expect(payload.email_client).toBe('Gmail');
    expect(payload.country).toBe('US');
    expect(payload.city).toBe('NYC');
  });

  it('builds a click event with link_id', () => {
    const payload = buildEventPayload({
      eventType: 'click',
      signatureId: 'sig_456',
      linkId: 'link_789',
      userAgent: 'Outlook/16',
      deviceType: 'desktop',
      emailClient: 'Outlook',
      country: 'DE',
      city: null,
    });

    expect(payload.event_type).toBe('click');
    expect(payload.link_id).toBe('link_789');
    expect(payload.city).toBeNull();
  });

  it('omits optional fields when not provided', () => {
    const payload = buildEventPayload({
      eventType: 'open',
      signatureId: 'sig_123',
      userAgent: '',
      deviceType: 'unknown',
      emailClient: 'Unknown',
      country: null,
      city: null,
    });

    expect(payload.country).toBeNull();
    expect(payload.link_id).toBeUndefined();
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/workers/log-event.test.ts --no-coverage`
Expected: FAIL — module not found

**Step 3: Write implementations**

`workers/src/types.ts` (replace entire file):
```typescript
export interface Env {
  SUPABASE_URL: string;
  SUPABASE_SERVICE_KEY: string;
  ENVIRONMENT: string;
  ASSETS: R2Bucket;
  BLOCK_CONFIGS: KVNamespace;
}
```

Add comment to `workers/wrangler.toml` (append after existing config):
```toml
# Secret: SUPABASE_SERVICE_KEY (set via `wrangler secret put SUPABASE_SERVICE_KEY`)
```

`workers/src/utils/log-event.ts`:
```typescript
import type { Env } from '../types';

export interface EventInput {
  eventType: 'open' | 'click' | 'banner_impression' | 'banner_click' | 'qr_scan';
  signatureId: string;
  linkId?: string;
  bannerId?: string;
  campaignId?: string;
  userAgent: string;
  deviceType: string;
  emailClient: string;
  country: string | null;
  city: string | null;
}

export interface AnalyticsEventPayload {
  event_type: string;
  signature_id: string;
  link_id?: string;
  banner_id?: string;
  campaign_id?: string;
  user_agent: string;
  device_type: string;
  email_client: string;
  country: string | null;
  city: string | null;
}

export function buildEventPayload(input: EventInput): AnalyticsEventPayload {
  const payload: AnalyticsEventPayload = {
    event_type: input.eventType,
    signature_id: input.signatureId,
    user_agent: input.userAgent,
    device_type: input.deviceType,
    email_client: input.emailClient,
    country: input.country,
    city: input.city,
  };

  if (input.linkId) payload.link_id = input.linkId;
  if (input.bannerId) payload.banner_id = input.bannerId;
  if (input.campaignId) payload.campaign_id = input.campaignId;

  return payload;
}

/**
 * Logs an analytics event to Supabase via REST API.
 * Fire-and-forget — errors are logged but don't propagate.
 */
export async function logEvent(env: Env, input: EventInput): Promise<void> {
  const payload = buildEventPayload(input);

  try {
    await fetch(`${env.SUPABASE_URL}/rest/v1/analytics_events`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: env.SUPABASE_SERVICE_KEY,
        Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
        Prefer: 'return=minimal',
      },
      body: JSON.stringify(payload),
    });
  } catch {
    // Fire-and-forget — log but don't propagate
    console.error('Failed to log analytics event:', input.eventType);
  }
}
```

**Step 4: Run tests to verify they pass**

Run: `npx jest __tests__/workers/log-event.test.ts --no-coverage`
Expected: PASS (3 tests)

**Step 5: Commit**

```bash
git add workers/src/utils/log-event.ts workers/src/types.ts workers/wrangler.toml __tests__/workers/log-event.test.ts
git commit -m "feat(analytics): add event logger utility and update worker env types"
```

---

### Task 3: Implement Pixel Handler with Event Logging

**Files:**
- Modify: `workers/src/routes/pixel.ts` — add event logging

**Context:** The pixel handler already returns a 1x1 GIF. We add UA parsing, geo extraction, and fire-and-forget event logging. The `hash` parameter is the signatureId.

**Step 1: Update pixel handler**

`workers/src/routes/pixel.ts` (replace entire file):
```typescript
import type { Env } from '../types';
import { parseUserAgent } from '../utils/parse-user-agent';
import { extractGeo } from '../utils/extract-geo';
import { logEvent } from '../utils/log-event';

const TRANSPARENT_GIF = new Uint8Array([
  0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x80, 0x00, 0x00, 0xff, 0xff, 0xff,
  0x00, 0x00, 0x00, 0x21, 0xf9, 0x04, 0x01, 0x00, 0x00, 0x00, 0x00, 0x2c, 0x00, 0x00, 0x00, 0x00,
  0x01, 0x00, 0x01, 0x00, 0x00, 0x02, 0x02, 0x44, 0x01, 0x00, 0x3b,
]);

export async function handlePixel(request: Request, signatureId: string, env: Env): Promise<Response> {
  const ua = request.headers.get('User-Agent') ?? '';
  const { emailClient, deviceType } = parseUserAgent(ua);
  const { country, city } = extractGeo(request.headers);

  // Fire-and-forget: log the open event without blocking the response
  logEvent(env, {
    eventType: 'open',
    signatureId,
    userAgent: ua,
    deviceType,
    emailClient,
    country,
    city,
  });

  return new Response(TRANSPARENT_GIF, {
    headers: {
      'Content-Type': 'image/gif',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  });
}
```

**Step 2: Verify TypeScript compiles**

Run: `cd workers && npx tsc --noEmit && cd ..`
Expected: No errors

**Step 3: Commit**

```bash
git add workers/src/routes/pixel.ts
git commit -m "feat(analytics): add event logging to pixel handler"
```

---

### Task 4: Implement Click Handler

**Files:**
- Modify: `workers/src/routes/click.ts` — full click tracking implementation

**Context:** The click handler receives a short_code, looks up the destination URL from `tracked_links` via Supabase REST, logs a click event, increments the click counter, and 302 redirects to the destination.

**Step 1: Implement click handler**

`workers/src/routes/click.ts` (replace entire file):
```typescript
import type { Env } from '../types';
import { parseUserAgent } from '../utils/parse-user-agent';
import { extractGeo } from '../utils/extract-geo';
import { logEvent } from '../utils/log-event';

interface TrackedLinkRow {
  id: string;
  signature_id: string;
  destination_url: string;
  clicks: number;
}

export async function handleClick(request: Request, shortCode: string, env: Env): Promise<Response> {
  // Look up the tracked link by short_code
  const lookupUrl = `${env.SUPABASE_URL}/rest/v1/tracked_links?short_code=eq.${encodeURIComponent(shortCode)}&select=id,signature_id,destination_url,clicks&limit=1`;
  const lookupRes = await fetch(lookupUrl, {
    headers: {
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
    },
  });

  const rows: TrackedLinkRow[] = await lookupRes.json();

  if (!rows.length) {
    // Short code not found — redirect to app homepage
    return new Response(null, {
      status: 302,
      headers: { Location: 'https://emailsiggy.com' },
    });
  }

  const link = rows[0];
  const ua = request.headers.get('User-Agent') ?? '';
  const { emailClient, deviceType } = parseUserAgent(ua);
  const { country, city } = extractGeo(request.headers);

  // Fire-and-forget: log click event and increment counter
  logEvent(env, {
    eventType: 'click',
    signatureId: link.signature_id,
    linkId: link.id,
    userAgent: ua,
    deviceType,
    emailClient,
    country,
    city,
  });

  // Increment click counter (fire-and-forget)
  fetch(`${env.SUPABASE_URL}/rest/v1/tracked_links?id=eq.${link.id}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      apikey: env.SUPABASE_SERVICE_KEY,
      Authorization: `Bearer ${env.SUPABASE_SERVICE_KEY}`,
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({ clicks: link.clicks + 1 }),
  }).catch(() => {});

  return new Response(null, {
    status: 302,
    headers: { Location: link.destination_url },
  });
}
```

**Step 2: Verify TypeScript compiles**

Run: `cd workers && npx tsc --noEmit && cd ..`
Expected: No errors

**Step 3: Commit**

```bash
git add workers/src/routes/click.ts
git commit -m "feat(analytics): implement click handler with event logging and redirect"
```

---

### Task 5: Persist Tracked Links on Signature Save

**Files:**
- Modify: `lib/stores/signatures.ts:141-199` — upsert tracked links after save
- Modify: `__tests__/stores/signatures.test.ts` — add tracked links mock and test

**Context:** When `updateSignature` runs, `generateSignatureHTML` returns `{ html, trackedLinks }`. Currently `trackedLinks` is ignored. We need to upsert them to the `tracked_links` table so the click handler can resolve short codes. The `short_code` column has a UNIQUE constraint, so we use Supabase's `upsert` with `onConflict: 'short_code'`.

**Step 1: Add test for tracked links persistence**

Add to `__tests__/stores/signatures.test.ts` inside the `updateSignature` describe block:

```typescript
it('upserts tracked links from generated HTML', async () => {
  // Override generateSignatureHTML mock to return tracked links
  const { generateSignatureHTML } = require('../../lib/html-generator');
  (generateSignatureHTML as jest.Mock).mockReturnValueOnce({
    html: '<div>updated</div>',
    trackedLinks: [
      { shortCode: 'abc12345', destinationUrl: 'https://example.com', label: 'Example' },
    ],
  });

  const id = await useSignatureStore.getState().createSignature('Links Test');

  const newConfig = {
    layout: 'horizontal' as const,
    blocks: [],
    styles: {
      primaryColor: '#FF0000',
      secondaryColor: '#64748B',
      fontFamily: 'Arial, Helvetica, sans-serif',
      fontSize: 14,
      lineHeight: 1.4,
      linkColor: '#2563EB',
      maxWidth: 600,
    },
  };

  await useSignatureStore.getState().updateSignature(id, newConfig);

  const { supabase } = require('../../lib/supabase');
  const fromCalls = (supabase.from as jest.Mock).mock.calls.map((c: any[]) => c[0]);
  expect(fromCalls).toContain('tracked_links');
});
```

**Step 2: Update the Supabase mock**

In `__tests__/stores/signatures.test.ts`, add a `tracked_links` branch to the `from` mock (alongside the existing `signature_versions` branch):

```typescript
if (table === 'tracked_links') {
  return {
    upsert: jest.fn().mockResolvedValue({ error: null }),
  };
}
```

**Step 3: Update `updateSignature` in `lib/stores/signatures.ts`**

Change line 144 from:
```typescript
const { html } = generateSignatureHTML(config);
```
to:
```typescript
const { html, trackedLinks } = generateSignatureHTML(config);
```

After the existing `update` call (after line 199, before the `set` call), add tracked links upsert:

```typescript
// Upsert tracked links so the click handler can resolve short codes
if (trackedLinks.length > 0) {
  await supabase.from('tracked_links').upsert(
    trackedLinks.map((link) => ({
      signature_id: id,
      destination_url: link.destinationUrl,
      label: link.label ?? null,
      short_code: link.shortCode,
    })),
    { onConflict: 'short_code' }
  );
}
```

**Step 4: Run tests**

Run: `npx jest __tests__/stores/signatures.test.ts --no-coverage`
Expected: PASS

**Step 5: Commit**

```bash
git add lib/stores/signatures.ts __tests__/stores/signatures.test.ts
git commit -m "feat(analytics): persist tracked links on signature save"
```

---

### Task 6: Analytics Types

**Files:**
- Create: `lib/types/analytics.ts`
- Modify: `lib/types/database.ts` — add analytics_events and tracked_links table types
- Test: `__tests__/types/analytics.test.ts`

**Context:** Define the AnalyticsSummary type used by the store and dashboard, and add missing DB table types.

**Step 1: Write the test**

`__tests__/types/analytics.test.ts`:
```typescript
import type { AnalyticsSummary, DailySeries, LinkSummary, BreakdownItem } from '../../lib/types/analytics';

describe('Analytics types', () => {
  it('AnalyticsSummary has required shape', () => {
    const summary: AnalyticsSummary = {
      totals: { opens: 100, uniqueOpens: 80, clicks: 50, uniqueClicks: 40 },
      dailySeries: [{ day: '2026-02-20', opens: 10, clicks: 5 }],
      topLinks: [{ url: 'https://example.com', label: 'Example', clicks: 25 }],
      deviceBreakdown: [{ name: 'mobile', count: 60 }],
      emailClientBreakdown: [{ name: 'Gmail', count: 45 }],
    };
    expect(summary.totals.opens).toBe(100);
    expect(summary.dailySeries).toHaveLength(1);
    expect(summary.topLinks[0].label).toBe('Example');
  });

  it('DailySeries has required fields', () => {
    const item: DailySeries = { day: '2026-02-23', opens: 5, clicks: 2 };
    expect(item.day).toBe('2026-02-23');
  });
});
```

**Step 2: Create types**

`lib/types/analytics.ts`:
```typescript
export interface AnalyticsTotals {
  opens: number;
  uniqueOpens: number;
  clicks: number;
  uniqueClicks: number;
}

export interface DailySeries {
  day: string;
  opens: number;
  clicks: number;
}

export interface LinkSummary {
  url: string;
  label: string | null;
  clicks: number;
}

export interface BreakdownItem {
  name: string;
  count: number;
}

export interface AnalyticsSummary {
  totals: AnalyticsTotals;
  dailySeries: DailySeries[];
  topLinks: LinkSummary[];
  deviceBreakdown: BreakdownItem[];
  emailClientBreakdown: BreakdownItem[];
}
```

Add to `lib/types/database.ts` inside `Database.public.Tables` (after the `signature_versions` table):

```typescript
analytics_events: {
  Row: {
    id: number;
    signature_id: string;
    user_id: string | null;
    org_id: string | null;
    event_type: string;
    link_id: string | null;
    banner_id: string | null;
    campaign_id: string | null;
    recipient_hash: string | null;
    user_agent: string | null;
    device_type: string | null;
    email_client: string | null;
    country: string | null;
    city: string | null;
    timezone: string | null;
    ab_variant: string | null;
    created_at: string;
  };
  Insert: {
    signature_id: string;
    event_type: string;
    user_id?: string | null;
    org_id?: string | null;
    link_id?: string | null;
    banner_id?: string | null;
    campaign_id?: string | null;
    recipient_hash?: string | null;
    user_agent?: string | null;
    device_type?: string | null;
    email_client?: string | null;
    country?: string | null;
    city?: string | null;
    timezone?: string | null;
    ab_variant?: string | null;
  };
  Update: {
    event_type?: string;
    user_agent?: string | null;
    device_type?: string | null;
    email_client?: string | null;
  };
  Relationships: [];
};
tracked_links: {
  Row: {
    id: string;
    signature_id: string;
    destination_url: string;
    label: string | null;
    short_code: string;
    utm_source: string | null;
    utm_medium: string | null;
    utm_campaign: string | null;
    clicks: number;
    created_at: string;
  };
  Insert: {
    id?: string;
    signature_id: string;
    destination_url: string;
    short_code: string;
    label?: string | null;
    utm_source?: string | null;
    utm_medium?: string | null;
    utm_campaign?: string | null;
    clicks?: number;
  };
  Update: {
    destination_url?: string;
    label?: string | null;
    clicks?: number;
  };
  Relationships: [];
};
```

**Step 3: Run tests**

Run: `npx jest __tests__/types/analytics.test.ts --no-coverage`
Expected: PASS (2 tests)

**Step 4: Commit**

```bash
git add lib/types/analytics.ts lib/types/database.ts __tests__/types/analytics.test.ts
git commit -m "feat(analytics): add analytics summary types and database type definitions"
```

---

### Task 7: Edge Function — analytics-summary

**Files:**
- Create: `supabase/functions/analytics-summary/index.ts`

**Context:** Authenticated edge function that queries `analytics_daily` materialized view and `tracked_links` to produce the `AnalyticsSummary` response. Uses user-scoped client with auth header passthrough so RLS enforces data access. Follows the same pattern as `supabase/functions/send-test-email/index.ts`.

**Step 1: Create the edge function**

`supabase/functions/analytics-summary/index.ts`:
```typescript
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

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
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // User-scoped client for auth check
    const userClient = createClient(supabaseUrl, Deno.env.get('SUPABASE_ANON_KEY')!, {
      global: { headers: { Authorization: authHeader } },
    });

    const { data: { user }, error: authError } = await userClient.auth.getUser();
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const { signatureId, days = 30 } = await req.json();
    const since = new Date();
    since.setDate(since.getDate() - days);
    const sinceISO = since.toISOString();

    // Service-role client for querying materialized view (not accessible via RLS)
    const db = createClient(supabaseUrl, supabaseServiceKey);

    // Build signature filter: either specific signature or all user's signatures
    let signatureIds: string[];
    if (signatureId) {
      // Verify user owns this signature
      const { data: sig } = await userClient.from('signatures').select('id').eq('id', signatureId).single();
      if (!sig) {
        return new Response(JSON.stringify({ error: 'Signature not found' }), {
          status: 404,
          headers: { 'Content-Type': 'application/json', ...corsHeaders },
        });
      }
      signatureIds = [signatureId];
    } else {
      // Get all user's signatures
      const { data: sigs } = await userClient.from('signatures').select('id');
      signatureIds = (sigs ?? []).map((s: { id: string }) => s.id);
    }

    if (signatureIds.length === 0) {
      return new Response(JSON.stringify({
        totals: { opens: 0, uniqueOpens: 0, clicks: 0, uniqueClicks: 0 },
        dailySeries: [],
        topLinks: [],
        deviceBreakdown: [],
        emailClientBreakdown: [],
      }), {
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    // Query analytics_daily materialized view via raw SQL
    const { data: dailyRows, error: dailyError } = await db.rpc('get_analytics_summary', {
      p_signature_ids: signatureIds,
      p_since: sinceISO,
    });

    // If the RPC doesn't exist yet, fall back to direct query on analytics_events
    let totals = { opens: 0, uniqueOpens: 0, clicks: 0, uniqueClicks: 0 };
    let dailySeries: Array<{ day: string; opens: number; clicks: number }> = [];
    let deviceBreakdown: Array<{ name: string; count: number }> = [];
    let emailClientBreakdown: Array<{ name: string; count: number }> = [];

    if (!dailyError && dailyRows) {
      // Process RPC results
      for (const row of dailyRows) {
        if (row.event_type === 'open') {
          totals.opens += Number(row.event_count);
          totals.uniqueOpens += Number(row.unique_count);
        } else if (row.event_type === 'click') {
          totals.clicks += Number(row.event_count);
          totals.uniqueClicks += Number(row.unique_count);
        }
      }
    } else {
      // Fallback: query analytics_events directly
      const { data: events } = await db
        .from('analytics_events')
        .select('event_type, device_type, email_client, created_at')
        .in('signature_id', signatureIds)
        .gte('created_at', sinceISO)
        .order('created_at', { ascending: true });

      if (events) {
        const dayMap = new Map<string, { opens: number; clicks: number }>();
        const deviceMap = new Map<string, number>();
        const clientMap = new Map<string, number>();

        for (const event of events) {
          // Totals
          if (event.event_type === 'open') totals.opens++;
          if (event.event_type === 'click') totals.clicks++;

          // Daily series
          const day = event.created_at.slice(0, 10);
          const entry = dayMap.get(day) ?? { opens: 0, clicks: 0 };
          if (event.event_type === 'open') entry.opens++;
          if (event.event_type === 'click') entry.clicks++;
          dayMap.set(day, entry);

          // Device breakdown
          const device = event.device_type ?? 'unknown';
          deviceMap.set(device, (deviceMap.get(device) ?? 0) + 1);

          // Email client breakdown
          const client = event.email_client ?? 'Unknown';
          clientMap.set(client, (clientMap.get(client) ?? 0) + 1);
        }

        // Unique counts are approximate from raw events (no recipient_hash grouping for now)
        totals.uniqueOpens = totals.opens;
        totals.uniqueClicks = totals.clicks;

        dailySeries = Array.from(dayMap.entries())
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([day, counts]) => ({ day, ...counts }));

        deviceBreakdown = Array.from(deviceMap.entries())
          .sort(([, a], [, b]) => b - a)
          .map(([name, count]) => ({ name, count }));

        emailClientBreakdown = Array.from(clientMap.entries())
          .sort(([, a], [, b]) => b - a)
          .map(([name, count]) => ({ name, count }));
      }
    }

    // Top links
    const { data: links } = await userClient
      .from('tracked_links')
      .select('destination_url, label, clicks')
      .in('signature_id', signatureIds)
      .order('clicks', { ascending: false })
      .limit(10);

    const topLinks = (links ?? []).map((l: { destination_url: string; label: string | null; clicks: number }) => ({
      url: l.destination_url,
      label: l.label,
      clicks: l.clicks,
    }));

    return new Response(JSON.stringify({
      totals,
      dailySeries,
      topLinks,
      deviceBreakdown,
      emailClientBreakdown,
    }), {
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Internal error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
});
```

**Step 2: Commit**

```bash
git add supabase/functions/analytics-summary/
git commit -m "feat(analytics): add analytics-summary edge function"
```

---

### Task 8: Analytics Store

**Files:**
- Create: `lib/stores/analytics.ts`
- Test: `__tests__/stores/analytics.test.ts`

**Context:** Zustand store that calls the `analytics-summary` edge function and manages dashboard state (selected signature, date range, loading/error).

**Step 1: Write the failing tests**

`__tests__/stores/analytics.test.ts`:
```typescript
let mockSummaryResponse: any = null;
let mockShouldError = false;

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn().mockResolvedValue({
        data: { session: { access_token: 'test-token' } },
      }),
    },
    functions: {
      invoke: jest.fn().mockImplementation(() => {
        if (mockShouldError) {
          return Promise.resolve({ data: null, error: { message: 'Function error' } });
        }
        return Promise.resolve({ data: mockSummaryResponse, error: null });
      }),
    },
  },
}));

import { useAnalyticsStore } from '../../lib/stores/analytics';

beforeEach(() => {
  mockSummaryResponse = {
    totals: { opens: 100, uniqueOpens: 80, clicks: 50, uniqueClicks: 40 },
    dailySeries: [{ day: '2026-02-20', opens: 10, clicks: 5 }],
    topLinks: [{ url: 'https://example.com', label: 'Example', clicks: 25 }],
    deviceBreakdown: [{ name: 'mobile', count: 60 }],
    emailClientBreakdown: [{ name: 'Gmail', count: 45 }],
  };
  mockShouldError = false;

  useAnalyticsStore.setState({
    summary: null,
    selectedSignatureId: null,
    dateRange: 30,
    isLoading: false,
    error: null,
  });
});

describe('analytics store', () => {
  describe('initial state', () => {
    it('starts with null summary', () => {
      expect(useAnalyticsStore.getState().summary).toBeNull();
    });

    it('starts with 30-day date range', () => {
      expect(useAnalyticsStore.getState().dateRange).toBe(30);
    });

    it('starts with no signature filter', () => {
      expect(useAnalyticsStore.getState().selectedSignatureId).toBeNull();
    });
  });

  describe('loadSummary', () => {
    it('loads analytics summary from edge function', async () => {
      await useAnalyticsStore.getState().loadSummary();

      const state = useAnalyticsStore.getState();
      expect(state.summary).not.toBeNull();
      expect(state.summary!.totals.opens).toBe(100);
      expect(state.summary!.dailySeries).toHaveLength(1);
      expect(state.summary!.topLinks).toHaveLength(1);
      expect(state.isLoading).toBe(false);
    });

    it('sets error on failure', async () => {
      mockShouldError = true;
      await useAnalyticsStore.getState().loadSummary();

      expect(useAnalyticsStore.getState().error).toBe('Function error');
      expect(useAnalyticsStore.getState().summary).toBeNull();
    });

    it('sets error when not authenticated', async () => {
      const { supabase } = require('../../lib/supabase');
      (supabase.auth.getSession as jest.Mock).mockResolvedValueOnce({
        data: { session: null },
      });

      await useAnalyticsStore.getState().loadSummary();
      expect(useAnalyticsStore.getState().error).toBe('Not authenticated');
    });
  });

  describe('setSignatureFilter', () => {
    it('sets selected signature id', () => {
      useAnalyticsStore.getState().setSignatureFilter('sig_123');
      expect(useAnalyticsStore.getState().selectedSignatureId).toBe('sig_123');
    });

    it('clears filter with null', () => {
      useAnalyticsStore.getState().setSignatureFilter('sig_123');
      useAnalyticsStore.getState().setSignatureFilter(null);
      expect(useAnalyticsStore.getState().selectedSignatureId).toBeNull();
    });
  });

  describe('setDateRange', () => {
    it('sets date range', () => {
      useAnalyticsStore.getState().setDateRange(7);
      expect(useAnalyticsStore.getState().dateRange).toBe(7);
    });
  });
});
```

**Step 2: Run tests to verify they fail**

Run: `npx jest __tests__/stores/analytics.test.ts --no-coverage`
Expected: FAIL — module not found

**Step 3: Create the store**

`lib/stores/analytics.ts`:
```typescript
import { create } from 'zustand';
import { supabase } from '../supabase';
import type { AnalyticsSummary } from '../types/analytics';

interface AnalyticsStore {
  summary: AnalyticsSummary | null;
  selectedSignatureId: string | null;
  dateRange: number;
  isLoading: boolean;
  error: string | null;

  loadSummary: () => Promise<void>;
  setSignatureFilter: (id: string | null) => void;
  setDateRange: (days: number) => void;
}

export const useAnalyticsStore = create<AnalyticsStore>((set, get) => ({
  summary: null,
  selectedSignatureId: null,
  dateRange: 30,
  isLoading: false,
  error: null,

  loadSummary: async () => {
    set({ isLoading: true, error: null });

    const {
      data: { session },
    } = await supabase.auth.getSession();
    if (!session) {
      set({ isLoading: false, error: 'Not authenticated' });
      return;
    }

    const { selectedSignatureId, dateRange } = get();

    const { data, error } = await supabase.functions.invoke('analytics-summary', {
      body: {
        signatureId: selectedSignatureId,
        days: dateRange,
      },
    });

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({ isLoading: false, summary: data as AnalyticsSummary });
  },

  setSignatureFilter: (id: string | null) => {
    set({ selectedSignatureId: id });
  },

  setDateRange: (days: number) => {
    set({ dateRange: days });
  },
}));
```

**Step 4: Run tests to verify they pass**

Run: `npx jest __tests__/stores/analytics.test.ts --no-coverage`
Expected: PASS (8 tests)

**Step 5: Commit**

```bash
git add lib/stores/analytics.ts __tests__/stores/analytics.test.ts
git commit -m "feat(analytics): add analytics Zustand store"
```

---

### Task 9: Analytics Dashboard UI

**Files:**
- Modify: `app/(tabs)/analytics/index.tsx` — full dashboard implementation
- Test: `__tests__/screens/analytics.test.tsx`

**Context:** Replace the placeholder analytics screen with a full dashboard. Shows summary cards, daily trend chart, top links table, and device/email client breakdowns. Uses the analytics store and signature store for data and filtering. Depends on `react-native-chart-kit` for the line chart.

**Step 1: Install chart library**

Run: `npx expo install react-native-chart-kit react-native-svg`

**Step 2: Write the screen test**

`__tests__/screens/analytics.test.tsx`:
```typescript
import React from 'react';
import { render } from '@testing-library/react-native';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: { getSession: jest.fn().mockResolvedValue({ data: { session: null } }) },
    functions: { invoke: jest.fn().mockResolvedValue({ data: null, error: null }) },
  },
}));

jest.mock('../../lib/stores/analytics', () => {
  const { create } = require('zustand');
  return {
    useAnalyticsStore: create(() => ({
      summary: null,
      selectedSignatureId: null,
      dateRange: 30,
      isLoading: false,
      error: null,
      loadSummary: jest.fn(),
      setSignatureFilter: jest.fn(),
      setDateRange: jest.fn(),
    })),
  };
});

jest.mock('../../lib/stores/signatures', () => {
  const { create } = require('zustand');
  return {
    useSignatureStore: create(() => ({
      signatures: [],
      loadSignatures: jest.fn(),
    })),
  };
});

jest.mock('react-native-chart-kit', () => ({
  LineChart: () => null,
}));

jest.mock('react-native-svg', () => ({}));

import AnalyticsScreen from '../../app/(tabs)/analytics/index';
import { useAnalyticsStore } from '../../lib/stores/analytics';

describe('AnalyticsScreen', () => {
  it('renders loading state', () => {
    useAnalyticsStore.setState({ isLoading: true });
    const { getByTestId } = render(<AnalyticsScreen />);
    expect(getByTestId('analytics-loading')).toBeTruthy();
  });

  it('renders empty state when no data', () => {
    useAnalyticsStore.setState({ isLoading: false, summary: null });
    const { getByText } = render(<AnalyticsScreen />);
    expect(getByText(/no analytics data/i)).toBeTruthy();
  });

  it('renders summary cards when data is loaded', () => {
    useAnalyticsStore.setState({
      isLoading: false,
      summary: {
        totals: { opens: 100, uniqueOpens: 80, clicks: 50, uniqueClicks: 40 },
        dailySeries: [{ day: '2026-02-20', opens: 10, clicks: 5 }],
        topLinks: [{ url: 'https://example.com', label: 'Example', clicks: 25 }],
        deviceBreakdown: [{ name: 'mobile', count: 60 }],
        emailClientBreakdown: [{ name: 'Gmail', count: 45 }],
      },
    });
    const { getByText } = render(<AnalyticsScreen />);
    expect(getByText('100')).toBeTruthy();
    expect(getByText('50')).toBeTruthy();
  });

  it('renders error state', () => {
    useAnalyticsStore.setState({ isLoading: false, error: 'Something went wrong' });
    const { getByText } = render(<AnalyticsScreen />);
    expect(getByText(/something went wrong/i)).toBeTruthy();
  });
});
```

**Step 3: Implement the dashboard**

`app/(tabs)/analytics/index.tsx` (replace entire file):
```typescript
import { useCallback, useEffect } from 'react';
import { View, FlatList, ScrollView, StyleSheet, Dimensions } from 'react-native';
import {
  Text,
  Card,
  Chip,
  ActivityIndicator,
  useTheme,
  SegmentedButtons,
} from 'react-native-paper';
import { LineChart } from 'react-native-chart-kit';
import { useAnalyticsStore } from '../../../lib/stores/analytics';
import { useSignatureStore } from '../../../lib/stores/signatures';
import { spacing, borderRadius } from '../../../lib/constants/theme';

const DATE_RANGES = [
  { value: '7', label: '7d' },
  { value: '30', label: '30d' },
  { value: '90', label: '90d' },
];

export default function AnalyticsScreen() {
  const theme = useTheme();
  const {
    summary,
    selectedSignatureId,
    dateRange,
    isLoading,
    error,
    loadSummary,
    setSignatureFilter,
    setDateRange,
  } = useAnalyticsStore();
  const { signatures, loadSignatures } = useSignatureStore();

  useEffect(() => {
    loadSignatures();
    loadSummary();
  }, [loadSignatures, loadSummary]);

  useEffect(() => {
    loadSummary();
  }, [selectedSignatureId, dateRange, loadSummary]);

  const handleDateRangeChange = useCallback(
    (value: string) => {
      setDateRange(Number(value));
    },
    [setDateRange]
  );

  // Loading state
  if (isLoading && !summary) {
    return (
      <View style={styles.centered} testID="analytics-loading">
        <ActivityIndicator size="large" />
      </View>
    );
  }

  // Error state
  if (error && !summary) {
    return (
      <View style={styles.centered}>
        <Text variant="bodyLarge" style={{ color: theme.colors.error }}>
          {error}
        </Text>
      </View>
    );
  }

  // Empty state
  if (!summary) {
    return (
      <View style={styles.centered}>
        <Text variant="headlineSmall" style={styles.emptyTitle}>
          No Analytics Data
        </Text>
        <Text variant="bodyMedium" style={{ color: theme.colors.secondary }}>
          Send some emails with tracked signatures to see analytics here.
        </Text>
      </View>
    );
  }

  const screenWidth = Dimensions.get('window').width - spacing.md * 2;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Signature filter */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
        <Chip
          selected={!selectedSignatureId}
          onPress={() => setSignatureFilter(null)}
          style={styles.chip}
        >
          All Signatures
        </Chip>
        {signatures.map((sig) => (
          <Chip
            key={sig.id}
            selected={selectedSignatureId === sig.id}
            onPress={() => setSignatureFilter(sig.id)}
            style={styles.chip}
          >
            {sig.name}
          </Chip>
        ))}
      </ScrollView>

      {/* Date range toggle */}
      <SegmentedButtons
        value={String(dateRange)}
        onValueChange={handleDateRangeChange}
        buttons={DATE_RANGES}
        style={styles.dateRange}
      />

      {/* Summary cards */}
      <View style={styles.cardRow}>
        <Card style={styles.summaryCard} mode="outlined">
          <Card.Content style={styles.cardContent}>
            <Text variant="headlineMedium" style={{ color: theme.colors.primary }}>
              {summary.totals.opens}
            </Text>
            <Text variant="labelSmall" style={{ color: theme.colors.secondary }}>
              Opens
            </Text>
          </Card.Content>
        </Card>
        <Card style={styles.summaryCard} mode="outlined">
          <Card.Content style={styles.cardContent}>
            <Text variant="headlineMedium" style={{ color: theme.colors.primary }}>
              {summary.totals.uniqueOpens}
            </Text>
            <Text variant="labelSmall" style={{ color: theme.colors.secondary }}>
              Unique Opens
            </Text>
          </Card.Content>
        </Card>
      </View>
      <View style={styles.cardRow}>
        <Card style={styles.summaryCard} mode="outlined">
          <Card.Content style={styles.cardContent}>
            <Text variant="headlineMedium" style={{ color: theme.colors.primary }}>
              {summary.totals.clicks}
            </Text>
            <Text variant="labelSmall" style={{ color: theme.colors.secondary }}>
              Clicks
            </Text>
          </Card.Content>
        </Card>
        <Card style={styles.summaryCard} mode="outlined">
          <Card.Content style={styles.cardContent}>
            <Text variant="headlineMedium" style={{ color: theme.colors.primary }}>
              {summary.totals.uniqueClicks}
            </Text>
            <Text variant="labelSmall" style={{ color: theme.colors.secondary }}>
              Unique Clicks
            </Text>
          </Card.Content>
        </Card>
      </View>

      {/* Daily trend chart */}
      {summary.dailySeries.length > 0 && (
        <Card style={styles.section} mode="outlined">
          <Card.Title title="Daily Trend" />
          <Card.Content>
            <LineChart
              data={{
                labels: summary.dailySeries.slice(-7).map((d) => d.day.slice(5)),
                datasets: [
                  { data: summary.dailySeries.slice(-7).map((d) => d.opens), color: () => theme.colors.primary },
                  { data: summary.dailySeries.slice(-7).map((d) => d.clicks), color: () => theme.colors.tertiary },
                ],
                legend: ['Opens', 'Clicks'],
              }}
              width={screenWidth - spacing.md * 2}
              height={200}
              chartConfig={{
                backgroundColor: theme.colors.surface,
                backgroundGradientFrom: theme.colors.surface,
                backgroundGradientTo: theme.colors.surface,
                decimalPlaces: 0,
                color: () => theme.colors.primary,
                labelColor: () => theme.colors.secondary,
              }}
              bezier
              style={styles.chart}
            />
          </Card.Content>
        </Card>
      )}

      {/* Top Links */}
      {summary.topLinks.length > 0 && (
        <Card style={styles.section} mode="outlined">
          <Card.Title title="Top Links" />
          <Card.Content>
            {summary.topLinks.map((link, idx) => (
              <View key={idx} style={styles.linkRow}>
                <View style={styles.linkInfo}>
                  <Text variant="bodyMedium" numberOfLines={1} style={styles.linkUrl}>
                    {link.label || link.url}
                  </Text>
                  {link.label && (
                    <Text variant="bodySmall" numberOfLines={1} style={{ color: theme.colors.secondary }}>
                      {link.url}
                    </Text>
                  )}
                </View>
                <Text variant="titleMedium" style={{ color: theme.colors.primary }}>
                  {link.clicks}
                </Text>
              </View>
            ))}
          </Card.Content>
        </Card>
      )}

      {/* Device Breakdown */}
      {summary.deviceBreakdown.length > 0 && (
        <Card style={styles.section} mode="outlined">
          <Card.Title title="Devices" />
          <Card.Content>
            {summary.deviceBreakdown.map((item, idx) => (
              <View key={idx} style={styles.breakdownRow}>
                <Text variant="bodyMedium" style={styles.breakdownName}>
                  {item.name}
                </Text>
                <Text variant="bodyMedium" style={{ color: theme.colors.secondary }}>
                  {item.count}
                </Text>
              </View>
            ))}
          </Card.Content>
        </Card>
      )}

      {/* Email Client Breakdown */}
      {summary.emailClientBreakdown.length > 0 && (
        <Card style={styles.section} mode="outlined">
          <Card.Title title="Email Clients" />
          <Card.Content>
            {summary.emailClientBreakdown.map((item, idx) => (
              <View key={idx} style={styles.breakdownRow}>
                <Text variant="bodyMedium" style={styles.breakdownName}>
                  {item.name}
                </Text>
                <Text variant="bodyMedium" style={{ color: theme.colors.secondary }}>
                  {item.count}
                </Text>
              </View>
            ))}
          </Card.Content>
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: spacing.md,
    paddingBottom: spacing.xxl,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  emptyTitle: {
    marginBottom: spacing.sm,
  },
  filterRow: {
    flexDirection: 'row',
    marginBottom: spacing.sm,
  },
  chip: {
    marginRight: spacing.xs,
  },
  dateRange: {
    marginBottom: spacing.md,
  },
  cardRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginBottom: spacing.sm,
  },
  summaryCard: {
    flex: 1,
    borderRadius: borderRadius.md,
  },
  cardContent: {
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  section: {
    marginBottom: spacing.md,
    borderRadius: borderRadius.md,
  },
  chart: {
    borderRadius: borderRadius.md,
  },
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: '#E2E8F0',
  },
  linkInfo: {
    flex: 1,
    marginRight: spacing.md,
  },
  linkUrl: {
    fontWeight: '500',
  },
  breakdownRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  breakdownName: {
    textTransform: 'capitalize',
  },
});
```

**Step 4: Run tests**

Run: `npx jest __tests__/screens/analytics.test.tsx --no-coverage`
Expected: PASS (4 tests)

**Step 5: Commit**

```bash
git add app/\(tabs\)/analytics/index.tsx __tests__/screens/analytics.test.tsx package.json
git commit -m "feat(analytics): implement analytics dashboard with charts and breakdowns"
```

---

### Task 10: Migration — pg_cron Materialized View Refresh

**Files:**
- Create: `supabase/migrations/20260223210000_add_analytics_cron.sql`

**Context:** The `analytics_daily` materialized view was created in the initial schema migration but has no automatic refresh. Add a pg_cron schedule to refresh it hourly. Also add an INSERT policy on `analytics_events` for service-role writes (the worker uses service-role key, which bypasses RLS, but document it explicitly).

**Step 1: Create migration**

`supabase/migrations/20260223210000_add_analytics_cron.sql`:
```sql
-- ============================================================
-- Phase 6: Analytics V1 — Materialized View Refresh
-- ============================================================

-- Enable pg_cron extension (available on Supabase Pro+ plans)
-- On free tier, materialized view will need manual refresh
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Refresh analytics_daily every hour
-- CONCURRENTLY allows reads during refresh (requires UNIQUE index, which exists)
SELECT cron.schedule(
  'refresh-analytics-daily',
  '0 * * * *',
  'REFRESH MATERIALIZED VIEW CONCURRENTLY analytics_daily'
);

-- Add index on tracked_links.short_code for fast lookups by click handler
-- (short_code already has a UNIQUE constraint which creates an index,
-- but this is here for documentation)

-- Add INSERT policy on analytics_events for service-role
-- (Service role bypasses RLS, but document the intent)
COMMENT ON TABLE analytics_events IS 'Events are inserted by Cloudflare Workers using service-role key. SELECT is user-scoped via RLS.';
```

**Step 2: Commit**

```bash
git add supabase/migrations/20260223210000_add_analytics_cron.sql
git commit -m "feat(analytics): add pg_cron materialized view refresh migration"
```

---

### Task 11: Run Full Test Suite and Format

**Step 1: Run all tests**

Run: `npx jest --no-coverage`
Expected: All tests pass

**Step 2: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: No errors

**Step 3: Run Prettier**

Run: `npx prettier --write .`

**Step 4: Final commit**

```bash
git add -A
git commit -m "style: format phase 6 analytics files with prettier"
```

**Step 5: Push**

```bash
git push origin feat/phase2-block-system
```
