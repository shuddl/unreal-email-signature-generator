# Phase 3: Setup + Enrichment Design

## Goal

New users enter their email and get an auto-populated signature within 60 seconds. The system scrapes public domain data to fill in company info, logo, social links, and uses Gravatar for headshots. Exit criteria from AGENTS.md: **"New user can auto-populate profile and generate first signature."**

## Architecture

Domain scraping runs server-side in a Supabase Edge Function (Deno). Results are cached per-domain for 30 days. No paid APIs — free sources only (website HTML, Gravatar).

```
User enters email (e.g., spencer@shuddl.com)
  → App calls Supabase Edge Function: POST /enrich
  → Edge Function:
      1. Extract domain (shuddl.com)
      2. Check enrichment_cache (return cached if fresh)
      3. Fetch https://shuddl.com HTML (5s timeout)
      4. Parse: meta tags, OG data, favicon, social links, structured data
      5. Fetch Gravatar for headshot (email MD5 hash)
      6. Score confidence per field (0-100)
      7. Cache results in enrichment_cache
      8. Return EnrichmentResult
  → App shows Enrichment Review screen
  → User confirms/edits fields
  → App creates signature with enriched blocks
  → Navigate to editor for final tweaks
```

## Data Sources (Free Only)

| Source | Data Extracted | Method |
|--------|---------------|--------|
| Website HTML | Company name, description, social links | `<title>`, `<meta>`, `og:*`, `<a href>` matching social domains |
| Favicon / OG image | Company logo | `<link rel="icon">`, `<link rel="apple-touch-icon">`, `og:image` |
| JSON-LD / microdata | Phone, address | `<script type="application/ld+json">` structured data |
| Gravatar | Headshot photo | MD5(email) → `gravatar.com/avatar/{hash}?d=404` |
| Email domain | Company website URL | Direct domain |

---

## Types

```typescript
interface EnrichmentResult {
  individual: {
    fullName: string | null;
    headshotUrl: string | null;
    email: string;
    confidence: Record<string, number>;
  };
  company: {
    name: string | null;
    description: string | null;
    logoUrl: string | null;
    website: string;
    socialLinks: { platform: string; url: string }[];
    brandColors: { primary: string | null; secondary: string | null };
    phone: string | null;
    address: string | null;
    confidence: Record<string, number>;
  };
  cachedAt: string;
}
```

---

## Database

```sql
CREATE TABLE enrichment_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  domain TEXT NOT NULL UNIQUE,
  result JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ DEFAULT now() + interval '30 days'
);

CREATE INDEX idx_enrichment_cache_domain ON enrichment_cache(domain);
```

Cached per-domain (not per-user) since company data is shared across employees. Expires after 30 days. No RLS needed — the Edge Function accesses this table with the service role key.

---

## Supabase Edge Function

**Function:** `supabase/functions/enrich/index.ts`

- Accepts `POST { email: string }`
- Validates email format with regex
- Extracts domain from email
- Checks `enrichment_cache` table (returns cached if not expired)
- Fetches domain root URL HTML with 5-second timeout
- Parses HTML using string/regex matching:
  - `<title>` → company name
  - `<meta name="description">` / `og:description` → description
  - `<link rel="icon">` / `<link rel="apple-touch-icon">` / `og:image` → logo URL
  - `<a href>` containing linkedin.com, twitter.com, facebook.com, instagram.com, youtube.com, github.com, tiktok.com → social links
  - `<script type="application/ld+json">` → phone, address from Organization schema
- Fetches Gravatar: `https://gravatar.com/avatar/{md5(email)}?s=200&d=404`
  - 200 response → headshot URL exists
  - 404 response → no headshot
- Computes confidence scores (0-100):
  - 90+ if from structured data (JSON-LD)
  - 70-89 if from OG tags
  - 50-69 if from basic meta/title
  - 30-49 if inferred (e.g., social link found but unverified)
- Caches result in `enrichment_cache`
- Returns `EnrichmentResult` JSON

---

## Enrichment Store (Zustand)

```typescript
// lib/stores/enrichment.ts
interface EnrichmentStore {
  result: EnrichmentResult | null;
  isLoading: boolean;
  error: string | null;
  enrich: (email: string) => Promise<void>;
  clear: () => void;
}
```

The `enrich` action calls the Edge Function via `supabase.functions.invoke('enrich', { body: { email } })`.

---

## UI Flow

### Screen 1: Setup Screen (`app/setup/index.tsx`)

- Full-screen with the app branding
- Single email input field
- "Let's Go" primary button
- Loading state: animated progress with status messages ("Looking up company...", "Finding social links...", "Checking headshot...")
- Error state: message + retry button
- "Skip" link at bottom → goes directly to empty editor

### Screen 2: Enrichment Review (`app/setup/review.tsx`)

- **Company Section:** Logo preview, company name (editable), description, website
- **Social Links Section:** List of discovered social links, each with a toggle switch (on/off) and the URL. Users can remove links they don't want in their signature.
- **Personal Section:** Gravatar headshot preview (or placeholder), email address
- **Colors Section:** Primary/secondary color swatches extracted from the site (or theme defaults)
- **"Create My Signature" button** at bottom
- **"Edit Manually" link** → skip enrichment, go to empty editor

### Screen 3: → Editor (existing)

On "Create My Signature":
1. Call `createSignature(companyName + ' Signature')`
2. Populate blocks:
   - `identity` block: fullName (from enrichment or empty), company name
   - `contact` block: email, phone (if found)
   - `social` block: enabled social links
   - `logo` block: logo URL (if found)
   - `headshot` block: Gravatar URL (if found)
   - `divider` block between identity and social
3. Apply brand colors to global styles (if extracted)
4. Navigate to `/editor/[id]`

---

## Navigation

```
After auth → /setup (if no signatures exist)
           → /(tabs)/signatures (if signatures exist)

/setup → /setup/review → /editor/[id]
```

Add a check in the signatures tab: if `signatures.length === 0` and user just signed up, redirect to `/setup`.

---

## Scope Boundaries

### In Scope
- Supabase Edge Function for domain scraping (HTML, meta, OG, JSON-LD, social links)
- Gravatar headshot lookup
- Enrichment cache table + migration
- Enrichment types (`lib/types/enrichment.ts`)
- Enrichment store (Zustand)
- Setup flow screens (email input → review → create signature)
- Auto-populate signature blocks from enrichment data
- Confidence scoring per field

### Out of Scope (Later Phases)
- Paid API integration (Proxycurl, Clearbit)
- LinkedIn profile scraping
- Monthly re-enrichment / social auto-update
- Organization-wide enrichment
- Brand color extraction from CSS files (just meta/OG colors)
- Per-field individual vs. company toggle (simplified: company data only for free sources)

---

## Success Criteria

1. User enters email on setup screen
2. Edge Function scrapes company website and returns enriched data
3. Gravatar headshot is shown if available
4. Review screen displays all enriched fields with toggles
5. "Create My Signature" auto-populates a signature with enriched blocks
6. Signature opens in editor ready for customization
7. Cache prevents repeated scraping of the same domain
8. Edge Function tests cover parsing logic
9. Store tests cover enrichment flow
