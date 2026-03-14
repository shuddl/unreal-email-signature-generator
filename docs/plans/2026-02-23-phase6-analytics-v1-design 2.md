# Phase 6: Analytics V1 Design

## Context

Phase 5 shipped signature lifecycle (version snapshots, install flow, rollback). The HTML generator already wraps links through a tracking worker and appends a tracking pixel. The Cloudflare Worker router exists with a working pixel endpoint (returns 1x1 GIF) and a stub click endpoint. The database schema includes `analytics_events`, `analytics_daily` (materialized view), and `tracked_links` tables with RLS policies. The Analytics tab exists as a placeholder screen.

Phase 6 wires these pieces together to deliver trustworthy performance visibility.

## Decision

**Approach A: Worker Event Logging + Edge Function Aggregation.**

Workers log raw events to `analytics_events` via Supabase REST API (service-role key, since workers run without user auth context). A Supabase Edge Function aggregates data for the mobile dashboard. The app's Zustand store calls the edge function.

**Rejected alternatives:**
- **B: Cloudflare Queue + Batch Insert** — Higher throughput but overkill for MVP volume. Can retrofit later.
- **C: Client-Side Only** — No real open tracking, defeats existing pixel/link infrastructure.

## Architecture

```
Email Client
  → GET /o/{signatureId}  (tracking pixel)
  → GET /c/{shortCode}    (click redirect)
       ↓
  Cloudflare Worker
  → Parse user-agent → device_type, email_client
  → Read CF-IPCountry header → country
  → POST analytics_events via Supabase REST (service role, fire-and-forget)
  → Return: 1x1 GIF (pixel) or 302 redirect (click)

Mobile App
  → Supabase Edge Function: analytics-summary
  → Queries analytics_daily materialized view + tracked_links
  → Returns: totals, daily series, top links, device/client breakdowns

pg_cron
  → REFRESH MATERIALIZED VIEW CONCURRENTLY analytics_daily (hourly)
```

## Components

### 1. Worker: Event Logging

**Pixel handler** (`/o/{signatureId}`): Log `open` event. Extract user_agent, device_type, email_client, country from request. Return 1x1 GIF. Fire-and-forget — don't block the response on the DB write.

**Click handler** (`/c/{shortCode}`): Look up `tracked_links` by short_code via Supabase REST. Log `click` event. Increment `tracked_links.clicks`. 302 redirect to `destination_url`. Fallback to app homepage if short_code not found.

**Shared utilities:**
- `parseUserAgent(ua: string)` → `{ deviceType, emailClient }` — Simple keyword matching (Outlook, Gmail, Apple Mail, Thunderbird; desktop, mobile, tablet).
- `extractGeo(request: Request)` → `{ country, city }` — From Cloudflare headers `CF-IPCountry`, `CF-IPCity`.
- `logEvent(env, event)` — POST to Supabase `analytics_events` via REST API.

**Env addition:** `SUPABASE_SERVICE_KEY` secret binding in wrangler.toml.

### 2. Tracked Links Persistence

When `updateSignature` saves a signature, the `trackedLinks` array from HTML generation gets upserted to the `tracked_links` table. Uses `short_code` as the conflict key (`ON CONFLICT (short_code) DO UPDATE`). This ensures the click handler can resolve short codes.

### 3. Edge Function: analytics-summary

**Input:** `{ signatureId?: string, days?: number }` (defaults: all user signatures, 30 days).

**Output:**
```json
{
  "totals": { "opens": 0, "uniqueOpens": 0, "clicks": 0, "uniqueClicks": 0 },
  "dailySeries": [{ "day": "2026-02-20", "opens": 12, "clicks": 3 }],
  "topLinks": [{ "url": "https://...", "label": "Website", "clicks": 45 }],
  "deviceBreakdown": [{ "device": "mobile", "count": 120 }],
  "emailClientBreakdown": [{ "client": "Gmail", "count": 200 }]
}
```

Uses user-scoped client (auth header passthrough) so RLS enforces data access. Queries `analytics_daily` for totals/series/breakdowns. Queries `tracked_links` for top links.

### 4. Analytics Store (Zustand)

```typescript
interface AnalyticsSummary {
  totals: { opens: number; uniqueOpens: number; clicks: number; uniqueClicks: number };
  dailySeries: Array<{ day: string; opens: number; clicks: number }>;
  topLinks: Array<{ url: string; label: string; clicks: number }>;
  deviceBreakdown: Array<{ device: string; count: number }>;
  emailClientBreakdown: Array<{ client: string; count: number }>;
}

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
```

### 5. Dashboard UI

Single scrollable screen:
- **Signature picker** — SegmentedButtons or dropdown. "All" default + each signature by name.
- **Date range toggle** — 7d / 30d / 90d chips.
- **Summary cards** — 4-card row: Opens, Unique Opens, Clicks, Unique Clicks. Use Paper `Card` with large number + label.
- **Daily trend** — Simple bar chart or sparkline using `react-native-chart-kit` or custom SVG. Shows opens + clicks per day.
- **Top Links** — FlatList with destination URL (truncated), label, click count.
- **Device & Email Client** — Two compact lists showing breakdown percentages.

Loading, empty ("No analytics data yet. Send some emails with tracked signatures!"), and error states.

### 6. Materialized View Refresh

Migration adds pg_cron schedule to refresh `analytics_daily` every hour:
```sql
CREATE EXTENSION IF NOT EXISTS pg_cron;
SELECT cron.schedule('refresh-analytics-daily', '0 * * * *',
  'REFRESH MATERIALIZED VIEW CONCURRENTLY analytics_daily');
```

## Testing

- **Worker handlers:** Unit tests with mocked fetch for Supabase REST calls. Test UA parsing, geo extraction, event logging, click redirect.
- **Edge function:** Test query construction and response shaping.
- **Analytics store:** Mock edge function, test loading/filtering/error states.
- **Dashboard UI:** Render tests for loading, empty, data, error states.
- **Tracked links upsert:** Test in signatures store — verify links get persisted on save.

## Risks

- **Materialized view staleness:** Up to 1 hour delay. Acceptable for V1; can add manual refresh button.
- **Worker → Supabase latency:** Fire-and-forget avoids blocking, but events could be lost if Supabase is down. Accept for V1; queue-based batching can be added later.
- **UA parsing accuracy:** Simple keyword matching won't catch every email client. Good enough for V1; can improve with a proper UA parser library later.
