# Phase 3: Setup + Enrichment Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** New users enter their email and get an auto-populated signature in 60 seconds via free domain scraping and Gravatar headshot lookup.

**Architecture:** A Supabase Edge Function (`enrich`) accepts an email, scrapes the company domain for metadata/social links/logo, fetches Gravatar for headshot, caches results per-domain for 30 days, and returns an `EnrichmentResult`. The app presents a review flow, then auto-populates signature blocks.

**Tech Stack:** Supabase Edge Functions (Deno), Zustand 5, React Native Paper (MD3), Expo Router 6, Jest with jest-expo preset.

**Design doc:** `docs/plans/2026-02-23-phase3-setup-enrichment-design.md`

---

## Task 1: Enrichment Types

Define the shared types used by the Edge Function, the enrichment store, and the UI.

**Files:**
- Create: `lib/types/enrichment.ts`
- Test: `__tests__/types/enrichment.test.ts`

**Step 1: Write the failing test**

```typescript
// __tests__/types/enrichment.test.ts
import type { EnrichmentResult, SocialLink, CompanyEnrichment, IndividualEnrichment } from '../../lib/types/enrichment';

describe('enrichment types', () => {
  it('EnrichmentResult can be constructed with all fields', () => {
    const result: EnrichmentResult = {
      individual: {
        fullName: 'Spencer Steliga',
        headshotUrl: 'https://gravatar.com/avatar/abc?s=200',
        email: 'spencer@shuddl.com',
        confidence: { fullName: 0, headshotUrl: 70 },
      },
      company: {
        name: 'Shuddl',
        description: 'A tech company',
        logoUrl: 'https://shuddl.com/favicon.ico',
        website: 'https://shuddl.com',
        socialLinks: [{ platform: 'linkedin', url: 'https://linkedin.com/company/shuddl' }],
        brandColors: { primary: '#2563EB', secondary: null },
        phone: null,
        address: null,
        confidence: { name: 85, logoUrl: 70, socialLinks: 60 },
      },
      cachedAt: new Date().toISOString(),
    };
    expect(result.individual.email).toBe('spencer@shuddl.com');
    expect(result.company.name).toBe('Shuddl');
    expect(result.company.socialLinks).toHaveLength(1);
  });

  it('EnrichmentResult works with all nulls', () => {
    const result: EnrichmentResult = {
      individual: {
        fullName: null,
        headshotUrl: null,
        email: 'test@test.com',
        confidence: {},
      },
      company: {
        name: null,
        description: null,
        logoUrl: null,
        website: 'https://test.com',
        socialLinks: [],
        brandColors: { primary: null, secondary: null },
        phone: null,
        address: null,
        confidence: {},
      },
      cachedAt: new Date().toISOString(),
    };
    expect(result.individual.fullName).toBeNull();
    expect(result.company.socialLinks).toEqual([]);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/types/enrichment.test.ts --no-cache`
Expected: FAIL — module not found.

**Step 3: Write the types**

```typescript
// lib/types/enrichment.ts

export interface SocialLink {
  platform: string;
  url: string;
}

export interface IndividualEnrichment {
  fullName: string | null;
  headshotUrl: string | null;
  email: string;
  confidence: Record<string, number>;
}

export interface CompanyEnrichment {
  name: string | null;
  description: string | null;
  logoUrl: string | null;
  website: string;
  socialLinks: SocialLink[];
  brandColors: {
    primary: string | null;
    secondary: string | null;
  };
  phone: string | null;
  address: string | null;
  confidence: Record<string, number>;
}

export interface EnrichmentResult {
  individual: IndividualEnrichment;
  company: CompanyEnrichment;
  cachedAt: string;
}
```

**Step 4: Run test to verify it passes**

Run: `npx jest __tests__/types/enrichment.test.ts --no-cache`
Expected: PASS

**Step 5: Commit**

```bash
git add lib/types/enrichment.ts __tests__/types/enrichment.test.ts
git commit -m "feat(enrichment): add enrichment result types"
```

---

## Task 2: HTML Parsing Utilities

Create the pure functions that extract structured data from raw HTML. These run in the Edge Function (Deno) but are also testable with Node/Jest since they're pure string-in, data-out.

**Files:**
- Create: `lib/enrichment/parse-html.ts`
- Test: `__tests__/enrichment/parse-html.test.ts`

**Step 1: Write the failing tests**

```typescript
// __tests__/enrichment/parse-html.test.ts
import {
  extractTitle,
  extractMetaDescription,
  extractOgData,
  extractFavicon,
  extractSocialLinks,
  extractJsonLd,
  extractBrandColor,
} from '../../lib/enrichment/parse-html';

const SAMPLE_HTML = `
<!DOCTYPE html>
<html>
<head>
  <title>Shuddl - Innovation Platform</title>
  <meta name="description" content="Shuddl builds innovative solutions.">
  <meta property="og:title" content="Shuddl">
  <meta property="og:description" content="Innovation platform for teams.">
  <meta property="og:image" content="https://shuddl.com/og-image.png">
  <meta property="og:site_name" content="Shuddl">
  <meta name="theme-color" content="#2563EB">
  <link rel="icon" href="/favicon.ico">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <script type="application/ld+json">
  {
    "@type": "Organization",
    "name": "Shuddl",
    "telephone": "+1-555-0123",
    "address": {
      "streetAddress": "123 Main St",
      "addressLocality": "San Francisco",
      "addressRegion": "CA"
    }
  }
  </script>
</head>
<body>
  <a href="https://linkedin.com/company/shuddl">LinkedIn</a>
  <a href="https://twitter.com/shuddl">Twitter</a>
  <a href="https://github.com/shuddl">GitHub</a>
  <a href="https://www.instagram.com/shuddl/">Instagram</a>
  <a href="https://facebook.com/shuddl">Facebook</a>
  <a href="/about">About</a>
</body>
</html>`;

describe('extractTitle', () => {
  it('extracts title from <title> tag', () => {
    expect(extractTitle(SAMPLE_HTML)).toBe('Shuddl - Innovation Platform');
  });
  it('returns null for missing title', () => {
    expect(extractTitle('<html><head></head></html>')).toBeNull();
  });
});

describe('extractMetaDescription', () => {
  it('extracts meta description', () => {
    expect(extractMetaDescription(SAMPLE_HTML)).toBe('Shuddl builds innovative solutions.');
  });
  it('returns null when missing', () => {
    expect(extractMetaDescription('<html><head></head></html>')).toBeNull();
  });
});

describe('extractOgData', () => {
  it('extracts OG properties', () => {
    const og = extractOgData(SAMPLE_HTML);
    expect(og.title).toBe('Shuddl');
    expect(og.description).toBe('Innovation platform for teams.');
    expect(og.image).toBe('https://shuddl.com/og-image.png');
    expect(og.siteName).toBe('Shuddl');
  });
});

describe('extractFavicon', () => {
  it('extracts favicon URL', () => {
    const result = extractFavicon(SAMPLE_HTML, 'https://shuddl.com');
    expect(result).toBe('https://shuddl.com/favicon.ico');
  });
  it('prefers apple-touch-icon if no favicon', () => {
    const html = '<link rel="apple-touch-icon" href="/apple-icon.png">';
    expect(extractFavicon(html, 'https://example.com')).toBe('https://example.com/apple-icon.png');
  });
  it('returns null when no icon found', () => {
    expect(extractFavicon('<html></html>', 'https://example.com')).toBeNull();
  });
});

describe('extractSocialLinks', () => {
  it('extracts known social platform links', () => {
    const links = extractSocialLinks(SAMPLE_HTML);
    expect(links).toContainEqual({ platform: 'linkedin', url: 'https://linkedin.com/company/shuddl' });
    expect(links).toContainEqual({ platform: 'twitter', url: 'https://twitter.com/shuddl' });
    expect(links).toContainEqual({ platform: 'github', url: 'https://github.com/shuddl' });
    expect(links).toContainEqual({ platform: 'instagram', url: 'https://www.instagram.com/shuddl/' });
    expect(links).toContainEqual({ platform: 'facebook', url: 'https://facebook.com/shuddl' });
  });
  it('does not include non-social links', () => {
    const links = extractSocialLinks(SAMPLE_HTML);
    expect(links.find((l) => l.url.includes('/about'))).toBeUndefined();
  });
  it('deduplicates links to same platform', () => {
    const html = '<a href="https://linkedin.com/company/foo">A</a><a href="https://linkedin.com/company/foo">B</a>';
    expect(extractSocialLinks(html)).toHaveLength(1);
  });
});

describe('extractJsonLd', () => {
  it('extracts phone and address from Organization schema', () => {
    const data = extractJsonLd(SAMPLE_HTML);
    expect(data.phone).toBe('+1-555-0123');
    expect(data.address).toContain('123 Main St');
  });
  it('returns nulls when no JSON-LD', () => {
    const data = extractJsonLd('<html></html>');
    expect(data.phone).toBeNull();
    expect(data.address).toBeNull();
  });
});

describe('extractBrandColor', () => {
  it('extracts theme-color meta', () => {
    expect(extractBrandColor(SAMPLE_HTML)).toBe('#2563EB');
  });
  it('returns null when no theme-color', () => {
    expect(extractBrandColor('<html></html>')).toBeNull();
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/enrichment/parse-html.test.ts --no-cache`
Expected: FAIL — module not found.

**Step 3: Write the implementation**

```typescript
// lib/enrichment/parse-html.ts
import type { SocialLink } from '../types/enrichment';

export function extractTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  return match ? match[1].trim() : null;
}

export function extractMetaDescription(html: string): string | null {
  const match = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i);
  if (match) return match[1].trim();
  const match2 = html.match(/<meta\s+content=["']([^"']+)["']\s+name=["']description["']/i);
  return match2 ? match2[1].trim() : null;
}

export function extractOgData(html: string): {
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
} {
  const get = (prop: string): string | null => {
    const re = new RegExp(
      `<meta\\s+(?:property|name)=["']og:${prop}["']\\s+content=["']([^"']+)["']`,
      'i',
    );
    const m = html.match(re);
    if (m) return m[1].trim();
    const re2 = new RegExp(
      `<meta\\s+content=["']([^"']+)["']\\s+(?:property|name)=["']og:${prop}["']`,
      'i',
    );
    const m2 = html.match(re2);
    return m2 ? m2[1].trim() : null;
  };
  return {
    title: get('title'),
    description: get('description'),
    image: get('image'),
    siteName: get('site_name'),
  };
}

export function extractFavicon(html: string, baseUrl: string): string | null {
  // Try <link rel="icon"> first
  const iconMatch = html.match(/<link\s[^>]*rel=["'](?:shortcut )?icon["'][^>]*href=["']([^"']+)["']/i);
  if (!iconMatch) {
    // Try alternate order
    const iconMatch2 = html.match(/<link\s[^>]*href=["']([^"']+)["'][^>]*rel=["'](?:shortcut )?icon["']/i);
    if (!iconMatch2) {
      // Try apple-touch-icon
      const appleMatch = html.match(/<link\s[^>]*rel=["']apple-touch-icon["'][^>]*href=["']([^"']+)["']/i);
      if (!appleMatch) {
        const appleMatch2 = html.match(/<link\s[^>]*href=["']([^"']+)["'][^>]*rel=["']apple-touch-icon["']/i);
        if (!appleMatch2) return null;
        return resolveUrl(appleMatch2[1], baseUrl);
      }
      return resolveUrl(appleMatch[1], baseUrl);
    }
    return resolveUrl(iconMatch2[1], baseUrl);
  }
  return resolveUrl(iconMatch[1], baseUrl);
}

function resolveUrl(href: string, baseUrl: string): string {
  if (href.startsWith('http://') || href.startsWith('https://')) return href;
  const base = baseUrl.replace(/\/+$/, '');
  const path = href.startsWith('/') ? href : `/${href}`;
  return `${base}${path}`;
}

const SOCIAL_DOMAINS: Record<string, string> = {
  'linkedin.com': 'linkedin',
  'twitter.com': 'twitter',
  'x.com': 'twitter',
  'facebook.com': 'facebook',
  'instagram.com': 'instagram',
  'youtube.com': 'youtube',
  'github.com': 'github',
  'tiktok.com': 'tiktok',
};

export function extractSocialLinks(html: string): SocialLink[] {
  const hrefRegex = /href=["'](https?:\/\/[^"']+)["']/gi;
  const seen = new Set<string>();
  const links: SocialLink[] = [];

  let match;
  while ((match = hrefRegex.exec(html)) !== null) {
    const url = match[1];
    for (const [domain, platform] of Object.entries(SOCIAL_DOMAINS)) {
      if (url.includes(domain) && !seen.has(url)) {
        seen.add(url);
        links.push({ platform, url });
        break;
      }
    }
  }
  return links;
}

export function extractJsonLd(html: string): { phone: string | null; address: string | null } {
  const match = html.match(/<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!match) return { phone: null, address: null };

  try {
    const data = JSON.parse(match[1]);
    const phone = data.telephone ?? null;
    let address: string | null = null;
    if (data.address) {
      const a = data.address;
      const parts = [a.streetAddress, a.addressLocality, a.addressRegion, a.postalCode].filter(
        Boolean,
      );
      address = parts.length > 0 ? parts.join(', ') : null;
    }
    return { phone, address };
  } catch {
    return { phone: null, address: null };
  }
}

export function extractBrandColor(html: string): string | null {
  const match = html.match(/<meta\s+name=["']theme-color["']\s+content=["']([^"']+)["']/i);
  if (match) return match[1].trim();
  const match2 = html.match(/<meta\s+content=["']([^"']+)["']\s+name=["']theme-color["']/i);
  return match2 ? match2[1].trim() : null;
}
```

**Step 4: Run test to verify it passes**

Run: `npx jest __tests__/enrichment/parse-html.test.ts --no-cache`
Expected: PASS (all tests)

**Step 5: Commit**

```bash
git add lib/enrichment/parse-html.ts __tests__/enrichment/parse-html.test.ts
git commit -m "feat(enrichment): add HTML parsing utilities for domain scraping"
```

---

## Task 3: Gravatar Utility

Create a utility to generate Gravatar URLs from email addresses.

**Files:**
- Create: `lib/enrichment/gravatar.ts`
- Test: `__tests__/enrichment/gravatar.test.ts`

**Step 1: Write the failing test**

```typescript
// __tests__/enrichment/gravatar.test.ts
import { getGravatarUrl, md5Hash } from '../../lib/enrichment/gravatar';

describe('md5Hash', () => {
  it('hashes a known string correctly', () => {
    // MD5 of "test@example.com" (lowercased, trimmed)
    expect(md5Hash('test@example.com')).toBe('973dfe463ec85785f5f95af5ba3906ee');
  });
});

describe('getGravatarUrl', () => {
  it('generates a gravatar URL from email', () => {
    const url = getGravatarUrl('Test@Example.com');
    expect(url).toContain('gravatar.com/avatar/973dfe463ec85785f5f95af5ba3906ee');
    expect(url).toContain('s=200');
    expect(url).toContain('d=404');
  });

  it('trims and lowercases email', () => {
    const url1 = getGravatarUrl('  Test@Example.com  ');
    const url2 = getGravatarUrl('test@example.com');
    expect(url1).toBe(url2);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/enrichment/gravatar.test.ts --no-cache`
Expected: FAIL — module not found.

**Step 3: Write the implementation**

Note: We need an MD5 implementation. Since this runs in both Node (tests) and Deno (Edge Function), use a pure JS implementation. For simplicity, use Node's `crypto` module which is available in jest-expo.

```typescript
// lib/enrichment/gravatar.ts
import { createHash } from 'crypto';

export function md5Hash(input: string): string {
  return createHash('md5').update(input).digest('hex');
}

export function getGravatarUrl(email: string, size = 200): string {
  const normalized = email.trim().toLowerCase();
  const hash = md5Hash(normalized);
  return `https://gravatar.com/avatar/${hash}?s=${size}&d=404`;
}
```

**Step 4: Run test to verify it passes**

Run: `npx jest __tests__/enrichment/gravatar.test.ts --no-cache`
Expected: PASS

**Step 5: Commit**

```bash
git add lib/enrichment/gravatar.ts __tests__/enrichment/gravatar.test.ts
git commit -m "feat(enrichment): add Gravatar URL utility with MD5 hashing"
```

---

## Task 4: Enrichment Orchestrator

Create the function that ties together HTML parsing, Gravatar lookup, and confidence scoring into a single `EnrichmentResult`. This is the core logic — the Edge Function will be a thin wrapper around it.

**Files:**
- Create: `lib/enrichment/enrich.ts`
- Test: `__tests__/enrichment/enrich.test.ts`

**Step 1: Write the failing test**

```typescript
// __tests__/enrichment/enrich.test.ts
import { buildEnrichmentResult } from '../../lib/enrichment/enrich';

const SAMPLE_HTML = `
<!DOCTYPE html>
<html>
<head>
  <title>Acme Corp</title>
  <meta name="description" content="Leading provider of everything.">
  <meta property="og:site_name" content="Acme Corporation">
  <meta property="og:image" content="https://acme.com/og.png">
  <meta name="theme-color" content="#FF6600">
  <link rel="icon" href="/favicon.ico">
  <script type="application/ld+json">{"@type":"Organization","telephone":"+1-800-ACME"}</script>
</head>
<body>
  <a href="https://linkedin.com/company/acme">LinkedIn</a>
  <a href="https://twitter.com/acme">Twitter</a>
</body>
</html>`;

describe('buildEnrichmentResult', () => {
  it('builds a complete result from HTML and email', () => {
    const result = buildEnrichmentResult({
      email: 'john@acme.com',
      domain: 'acme.com',
      html: SAMPLE_HTML,
      gravatarExists: true,
    });

    // Company
    expect(result.company.name).toBe('Acme Corporation'); // og:site_name preferred
    expect(result.company.description).toBe('Leading provider of everything.');
    expect(result.company.logoUrl).toBe('https://acme.com/favicon.ico');
    expect(result.company.website).toBe('https://acme.com');
    expect(result.company.phone).toBe('+1-800-ACME');
    expect(result.company.brandColors.primary).toBe('#FF6600');
    expect(result.company.socialLinks).toHaveLength(2);
    expect(result.company.socialLinks).toContainEqual({
      platform: 'linkedin',
      url: 'https://linkedin.com/company/acme',
    });

    // Individual
    expect(result.individual.email).toBe('john@acme.com');
    expect(result.individual.headshotUrl).toContain('gravatar.com/avatar');
    expect(result.individual.fullName).toBeNull();

    // Confidence
    expect(result.company.confidence.name).toBeGreaterThanOrEqual(70);
    expect(result.company.confidence.logoUrl).toBeGreaterThanOrEqual(50);
    expect(result.cachedAt).toBeDefined();
  });

  it('handles empty HTML gracefully', () => {
    const result = buildEnrichmentResult({
      email: 'user@blank.com',
      domain: 'blank.com',
      html: '<html><head></head><body></body></html>',
      gravatarExists: false,
    });

    expect(result.company.name).toBeNull();
    expect(result.company.logoUrl).toBeNull();
    expect(result.company.socialLinks).toEqual([]);
    expect(result.individual.headshotUrl).toBeNull();
  });

  it('prefers og:site_name over <title> for company name', () => {
    const html = '<html><head><title>Page Title</title><meta property="og:site_name" content="Brand Name"></head></html>';
    const result = buildEnrichmentResult({
      email: 'a@b.com',
      domain: 'b.com',
      html,
      gravatarExists: false,
    });
    expect(result.company.name).toBe('Brand Name');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/enrichment/enrich.test.ts --no-cache`
Expected: FAIL — module not found.

**Step 3: Write the implementation**

```typescript
// lib/enrichment/enrich.ts
import type { EnrichmentResult } from '../types/enrichment';
import {
  extractTitle,
  extractMetaDescription,
  extractOgData,
  extractFavicon,
  extractSocialLinks,
  extractJsonLd,
  extractBrandColor,
} from './parse-html';
import { getGravatarUrl } from './gravatar';

interface EnrichInput {
  email: string;
  domain: string;
  html: string;
  gravatarExists: boolean;
}

export function buildEnrichmentResult(input: EnrichInput): EnrichmentResult {
  const { email, domain, html, gravatarExists } = input;
  const baseUrl = `https://${domain}`;

  // Parse HTML
  const title = extractTitle(html);
  const description = extractMetaDescription(html);
  const og = extractOgData(html);
  const favicon = extractFavicon(html, baseUrl);
  const socialLinks = extractSocialLinks(html);
  const jsonLd = extractJsonLd(html);
  const brandColor = extractBrandColor(html);

  // Company name: prefer og:site_name > og:title > <title>
  const companyName = og.siteName ?? og.title ?? title ?? null;

  // Company description: prefer meta description > og:description
  const companyDescription = description ?? og.description ?? null;

  // Logo: prefer og:image > favicon > apple-touch-icon
  const logoUrl = og.image ?? favicon ?? null;

  // Confidence scoring
  const companyConfidence: Record<string, number> = {};
  if (companyName) {
    companyConfidence.name = og.siteName ? 85 : og.title ? 75 : 55;
  }
  if (companyDescription) {
    companyConfidence.description = description ? 80 : 70;
  }
  if (logoUrl) {
    companyConfidence.logoUrl = og.image ? 80 : 60;
  }
  if (socialLinks.length > 0) {
    companyConfidence.socialLinks = 65;
  }
  if (jsonLd.phone) {
    companyConfidence.phone = 90;
  }
  if (jsonLd.address) {
    companyConfidence.address = 90;
  }
  if (brandColor) {
    companyConfidence.brandColors = 85;
  }

  const individualConfidence: Record<string, number> = {};
  if (gravatarExists) {
    individualConfidence.headshotUrl = 75;
  }

  return {
    individual: {
      fullName: null,
      headshotUrl: gravatarExists ? getGravatarUrl(email) : null,
      email,
      confidence: individualConfidence,
    },
    company: {
      name: companyName,
      description: companyDescription,
      logoUrl,
      website: baseUrl,
      socialLinks,
      brandColors: { primary: brandColor, secondary: null },
      phone: jsonLd.phone,
      address: jsonLd.address,
      confidence: companyConfidence,
    },
    cachedAt: new Date().toISOString(),
  };
}
```

**Step 4: Run test to verify it passes**

Run: `npx jest __tests__/enrichment/enrich.test.ts --no-cache`
Expected: PASS

**Step 5: Commit**

```bash
git add lib/enrichment/enrich.ts __tests__/enrichment/enrich.test.ts
git commit -m "feat(enrichment): add enrichment orchestrator with confidence scoring"
```

---

## Task 5: Supabase Edge Function

Create the Supabase Edge Function that serves as the HTTP endpoint. It validates the email, checks the cache, fetches the domain HTML, calls the orchestrator, and caches the result.

**Files:**
- Create: `supabase/functions/enrich/index.ts`
- Create: `supabase/migrations/20260223000000_create_enrichment_cache.sql`

**Step 1: Create the migration**

```sql
-- supabase/migrations/20260223000000_create_enrichment_cache.sql

CREATE TABLE IF NOT EXISTS public.enrichment_cache (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  domain TEXT NOT NULL UNIQUE,
  result JSONB NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  expires_at TIMESTAMPTZ DEFAULT now() + interval '30 days'
);

CREATE INDEX IF NOT EXISTS idx_enrichment_cache_domain ON public.enrichment_cache(domain);
```

**Step 2: Create the Edge Function**

```typescript
// supabase/functions/enrich/index.ts
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// --- Inline parsing functions (can't import from lib/ in Edge Functions) ---
// These are copies of the pure functions from lib/enrichment/parse-html.ts
// and lib/enrichment/gravatar.ts, adapted for Deno.

function extractTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  return match ? match[1].trim() : null;
}

function extractMetaContent(html: string, nameOrProp: string): string | null {
  const re1 = new RegExp(`<meta\\s+(?:name|property)=["']${nameOrProp}["']\\s+content=["']([^"']+)["']`, 'i');
  const m1 = html.match(re1);
  if (m1) return m1[1].trim();
  const re2 = new RegExp(`<meta\\s+content=["']([^"']+)["']\\s+(?:name|property)=["']${nameOrProp}["']`, 'i');
  const m2 = html.match(re2);
  return m2 ? m2[1].trim() : null;
}

function extractFavicon(html: string, baseUrl: string): string | null {
  const patterns = [
    /<link\s[^>]*rel=["'](?:shortcut )?icon["'][^>]*href=["']([^"']+)["']/i,
    /<link\s[^>]*href=["']([^"']+)["'][^>]*rel=["'](?:shortcut )?icon["']/i,
    /<link\s[^>]*rel=["']apple-touch-icon["'][^>]*href=["']([^"']+)["']/i,
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m) {
      const href = m[1];
      if (href.startsWith('http')) return href;
      return `${baseUrl.replace(/\/+$/, '')}${href.startsWith('/') ? '' : '/'}${href}`;
    }
  }
  return null;
}

const SOCIAL_DOMAINS: Record<string, string> = {
  'linkedin.com': 'linkedin',
  'twitter.com': 'twitter',
  'x.com': 'twitter',
  'facebook.com': 'facebook',
  'instagram.com': 'instagram',
  'youtube.com': 'youtube',
  'github.com': 'github',
  'tiktok.com': 'tiktok',
};

function extractSocialLinks(html: string): { platform: string; url: string }[] {
  const re = /href=["'](https?:\/\/[^"']+)["']/gi;
  const seen = new Set<string>();
  const links: { platform: string; url: string }[] = [];
  let m;
  while ((m = re.exec(html)) !== null) {
    const url = m[1];
    for (const [domain, platform] of Object.entries(SOCIAL_DOMAINS)) {
      if (url.includes(domain) && !seen.has(url)) {
        seen.add(url);
        links.push({ platform, url });
        break;
      }
    }
  }
  return links;
}

function extractJsonLd(html: string): { phone: string | null; address: string | null } {
  const match = html.match(/<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i);
  if (!match) return { phone: null, address: null };
  try {
    const data = JSON.parse(match[1]);
    const phone = data.telephone ?? null;
    let address: string | null = null;
    if (data.address) {
      const a = data.address;
      const parts = [a.streetAddress, a.addressLocality, a.addressRegion, a.postalCode].filter(Boolean);
      address = parts.length > 0 ? parts.join(', ') : null;
    }
    return { phone, address };
  } catch {
    return { phone: null, address: null };
  }
}

// --- MD5 for Gravatar (using Web Crypto API in Deno) ---
async function md5Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await crypto.subtle.digest('MD5', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

// --- Main handler ---
Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'POST', 'Access-Control-Allow-Headers': 'authorization, content-type' },
    });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
  }

  try {
    const { email } = await req.json();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return new Response(JSON.stringify({ error: 'Invalid email' }), { status: 400 });
    }

    const domain = email.split('@')[1].toLowerCase();
    const baseUrl = `https://${domain}`;

    // Check cache
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const db = createClient(supabaseUrl, supabaseKey);

    const { data: cached } = await db
      .from('enrichment_cache')
      .select('result, expires_at')
      .eq('domain', domain)
      .single();

    if (cached && new Date(cached.expires_at) > new Date()) {
      return new Response(JSON.stringify(cached.result), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Fetch domain HTML
    let html = '';
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(baseUrl, {
        signal: controller.signal,
        headers: { 'User-Agent': 'EmailSiggy/1.0 (enrichment bot)' },
      });
      clearTimeout(timeout);
      if (res.ok) {
        html = await res.text();
      }
    } catch {
      // Fetch failed — continue with empty HTML
    }

    // Parse
    const title = extractTitle(html);
    const ogSiteName = extractMetaContent(html, 'og:site_name');
    const ogTitle = extractMetaContent(html, 'og:title');
    const ogDesc = extractMetaContent(html, 'og:description');
    const ogImage = extractMetaContent(html, 'og:image');
    const metaDesc = extractMetaContent(html, 'description');
    const themeColor = extractMetaContent(html, 'theme-color');
    const favicon = extractFavicon(html, baseUrl);
    const socialLinks = extractSocialLinks(html);
    const jsonLd = extractJsonLd(html);

    const companyName = ogSiteName ?? ogTitle ?? title ?? null;
    const companyDescription = metaDesc ?? ogDesc ?? null;
    const logoUrl = ogImage ?? favicon ?? null;

    // Gravatar
    const emailHash = await md5Hex(email.trim().toLowerCase());
    const gravatarUrl = `https://gravatar.com/avatar/${emailHash}?s=200&d=404`;
    let gravatarExists = false;
    try {
      const gRes = await fetch(gravatarUrl, { method: 'HEAD' });
      gravatarExists = gRes.ok;
    } catch {
      // Gravatar check failed
    }

    // Confidence
    const companyConf: Record<string, number> = {};
    if (companyName) companyConf.name = ogSiteName ? 85 : ogTitle ? 75 : 55;
    if (companyDescription) companyConf.description = metaDesc ? 80 : 70;
    if (logoUrl) companyConf.logoUrl = ogImage ? 80 : 60;
    if (socialLinks.length > 0) companyConf.socialLinks = 65;
    if (jsonLd.phone) companyConf.phone = 90;
    if (jsonLd.address) companyConf.address = 90;
    if (themeColor) companyConf.brandColors = 85;

    const result = {
      individual: {
        fullName: null,
        headshotUrl: gravatarExists ? gravatarUrl : null,
        email,
        confidence: gravatarExists ? { headshotUrl: 75 } : {},
      },
      company: {
        name: companyName,
        description: companyDescription,
        logoUrl,
        website: baseUrl,
        socialLinks,
        brandColors: { primary: themeColor, secondary: null },
        phone: jsonLd.phone,
        address: jsonLd.address,
        confidence: companyConf,
      },
      cachedAt: new Date().toISOString(),
    };

    // Upsert cache
    await db.from('enrichment_cache').upsert(
      { domain, result, expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString() },
      { onConflict: 'domain' },
    );

    return new Response(JSON.stringify(result), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: 'Internal error' }), { status: 500 });
  }
});
```

**Step 3: Commit**

```bash
mkdir -p supabase/functions/enrich
git add supabase/functions/enrich/index.ts supabase/migrations/20260223000000_create_enrichment_cache.sql
git commit -m "feat(enrichment): add Supabase Edge Function and cache migration"
```

---

## Task 6: Enrichment Store

Create the Zustand store that calls the Edge Function and manages enrichment state.

**Files:**
- Create: `lib/stores/enrichment.ts`
- Test: `__tests__/stores/enrichment.test.ts`

**Step 1: Write the failing test**

```typescript
// __tests__/stores/enrichment.test.ts
import { useEnrichmentStore } from '../../lib/stores/enrichment';
import type { EnrichmentResult } from '../../lib/types/enrichment';

const mockResult: EnrichmentResult = {
  individual: {
    fullName: null,
    headshotUrl: 'https://gravatar.com/avatar/abc?s=200&d=404',
    email: 'test@acme.com',
    confidence: { headshotUrl: 75 },
  },
  company: {
    name: 'Acme Corp',
    description: 'A test company',
    logoUrl: 'https://acme.com/favicon.ico',
    website: 'https://acme.com',
    socialLinks: [{ platform: 'linkedin', url: 'https://linkedin.com/company/acme' }],
    brandColors: { primary: '#FF0000', secondary: null },
    phone: null,
    address: null,
    confidence: { name: 85, logoUrl: 60 },
  },
  cachedAt: new Date().toISOString(),
};

jest.mock('../../lib/supabase', () => ({
  supabase: {
    functions: {
      invoke: jest.fn().mockResolvedValue({ data: mockResult, error: null }),
    },
  },
}));

beforeEach(() => {
  useEnrichmentStore.setState({
    result: null,
    isLoading: false,
    error: null,
  });
});

describe('enrichment store', () => {
  it('starts with no result', () => {
    const state = useEnrichmentStore.getState();
    expect(state.result).toBeNull();
    expect(state.isLoading).toBe(false);
    expect(state.error).toBeNull();
  });

  it('enrich sets loading then result', async () => {
    await useEnrichmentStore.getState().enrich('test@acme.com');
    const state = useEnrichmentStore.getState();
    expect(state.result).toEqual(mockResult);
    expect(state.isLoading).toBe(false);
    expect(state.error).toBeNull();
  });

  it('clear resets state', async () => {
    await useEnrichmentStore.getState().enrich('test@acme.com');
    useEnrichmentStore.getState().clear();
    expect(useEnrichmentStore.getState().result).toBeNull();
  });

  it('handles errors', async () => {
    const { supabase } = require('../../lib/supabase');
    supabase.functions.invoke.mockResolvedValueOnce({
      data: null,
      error: { message: 'Edge Function failed' },
    });

    await useEnrichmentStore.getState().enrich('bad@email.com');
    const state = useEnrichmentStore.getState();
    expect(state.error).toBe('Edge Function failed');
    expect(state.result).toBeNull();
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/stores/enrichment.test.ts --no-cache`
Expected: FAIL — module not found.

**Step 3: Write the implementation**

```typescript
// lib/stores/enrichment.ts
import { create } from 'zustand';
import { supabase } from '../supabase';
import type { EnrichmentResult } from '../types/enrichment';

interface EnrichmentStore {
  result: EnrichmentResult | null;
  isLoading: boolean;
  error: string | null;
  enrich: (email: string) => Promise<void>;
  clear: () => void;
}

export const useEnrichmentStore = create<EnrichmentStore>((set) => ({
  result: null,
  isLoading: false,
  error: null,

  enrich: async (email: string) => {
    set({ isLoading: true, error: null });

    const { data, error } = await supabase.functions.invoke('enrich', {
      body: { email },
    });

    if (error) {
      set({ isLoading: false, error: error.message, result: null });
      return;
    }

    set({ isLoading: false, result: data as EnrichmentResult });
  },

  clear: () => set({ result: null, isLoading: false, error: null }),
}));
```

**Step 4: Run test to verify it passes**

Run: `npx jest __tests__/stores/enrichment.test.ts --no-cache`
Expected: PASS

**Step 5: Commit**

```bash
git add lib/stores/enrichment.ts __tests__/stores/enrichment.test.ts
git commit -m "feat(enrichment): add enrichment store with Edge Function integration"
```

---

## Task 7: Enrichment-to-Signature Builder

Create a function that converts an `EnrichmentResult` into a `SignatureConfig` with pre-populated blocks. This bridges the enrichment data to the Phase 2 block system.

**Files:**
- Create: `lib/enrichment/build-signature.ts`
- Test: `__tests__/enrichment/build-signature.test.ts`

**Step 1: Write the failing test**

```typescript
// __tests__/enrichment/build-signature.test.ts
import { buildSignatureFromEnrichment } from '../../lib/enrichment/build-signature';
import type { EnrichmentResult } from '../../lib/types/enrichment';

const fullResult: EnrichmentResult = {
  individual: {
    fullName: null,
    headshotUrl: 'https://gravatar.com/avatar/abc?s=200',
    email: 'john@acme.com',
    confidence: { headshotUrl: 75 },
  },
  company: {
    name: 'Acme Corp',
    description: 'We make things',
    logoUrl: 'https://acme.com/logo.png',
    website: 'https://acme.com',
    socialLinks: [
      { platform: 'linkedin', url: 'https://linkedin.com/company/acme' },
      { platform: 'twitter', url: 'https://twitter.com/acme' },
    ],
    brandColors: { primary: '#FF6600', secondary: null },
    phone: '+1-555-0123',
    address: '123 Main St, SF, CA',
    confidence: {},
  },
  cachedAt: new Date().toISOString(),
};

describe('buildSignatureFromEnrichment', () => {
  it('creates a config with expected blocks', () => {
    const config = buildSignatureFromEnrichment(fullResult);
    expect(config.layout).toBe('vertical');
    expect(config.blocks.length).toBeGreaterThanOrEqual(4);

    const types = config.blocks.map((b) => b.type);
    expect(types).toContain('identity');
    expect(types).toContain('contact');
    expect(types).toContain('social');
    expect(types).toContain('logo');
    expect(types).toContain('headshot');
  });

  it('populates identity block with company name', () => {
    const config = buildSignatureFromEnrichment(fullResult);
    const identity = config.blocks.find((b) => b.type === 'identity');
    expect(identity?.config).toHaveProperty('company', 'Acme Corp');
  });

  it('populates contact block with email and phone', () => {
    const config = buildSignatureFromEnrichment(fullResult);
    const contact = config.blocks.find((b) => b.type === 'contact');
    expect(contact?.config).toHaveProperty('email', 'john@acme.com');
    expect(contact?.config).toHaveProperty('phone', '+1-555-0123');
  });

  it('populates social block with links', () => {
    const config = buildSignatureFromEnrichment(fullResult);
    const social = config.blocks.find((b) => b.type === 'social');
    const links = social?.config.links as any[];
    expect(links).toHaveLength(2);
    expect(links[0].platform).toBe('linkedin');
  });

  it('uses brand color as primary style', () => {
    const config = buildSignatureFromEnrichment(fullResult);
    expect(config.styles.primaryColor).toBe('#FF6600');
  });

  it('skips headshot block when no gravatar', () => {
    const noHeadshot: EnrichmentResult = {
      ...fullResult,
      individual: { ...fullResult.individual, headshotUrl: null },
    };
    const config = buildSignatureFromEnrichment(noHeadshot);
    expect(config.blocks.find((b) => b.type === 'headshot')).toBeUndefined();
  });

  it('skips logo block when no logo URL', () => {
    const noLogo: EnrichmentResult = {
      ...fullResult,
      company: { ...fullResult.company, logoUrl: null },
    };
    const config = buildSignatureFromEnrichment(noLogo);
    expect(config.blocks.find((b) => b.type === 'logo')).toBeUndefined();
  });

  it('skips social block when no social links', () => {
    const noSocial: EnrichmentResult = {
      ...fullResult,
      company: { ...fullResult.company, socialLinks: [] },
    };
    const config = buildSignatureFromEnrichment(noSocial);
    expect(config.blocks.find((b) => b.type === 'social')).toBeUndefined();
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/enrichment/build-signature.test.ts --no-cache`
Expected: FAIL — module not found.

**Step 3: Write the implementation**

```typescript
// lib/enrichment/build-signature.ts
import type { SignatureConfig, SignatureBlock } from '../html-generator/types';
import type { EnrichmentResult } from '../types/enrichment';
import { createDefaultBlock } from '../editor/block-defaults';

export function buildSignatureFromEnrichment(result: EnrichmentResult): SignatureConfig {
  const blocks: SignatureBlock[] = [];
  let order = 0;

  // Identity block (always present)
  const identity = createDefaultBlock('identity');
  identity.order = order++;
  identity.config = {
    ...identity.config,
    fullName: result.individual.fullName ?? '',
    company: result.company.name ?? '',
  };
  blocks.push(identity);

  // Contact block (always present)
  const contact = createDefaultBlock('contact');
  contact.order = order++;
  contact.config = {
    ...contact.config,
    email: result.individual.email,
    phone: result.company.phone ?? '',
    website: result.company.website,
    layout: 'horizontal',
    showIcons: true,
  };
  blocks.push(contact);

  // Divider
  const divider = createDefaultBlock('divider');
  divider.order = order++;
  blocks.push(divider);

  // Social block (only if links exist)
  if (result.company.socialLinks.length > 0) {
    const social = createDefaultBlock('social');
    social.order = order++;
    social.config = {
      ...social.config,
      links: result.company.socialLinks.map((l) => ({ platform: l.platform, url: l.url })),
      iconStyle: 'filled',
      iconSize: 24,
    };
    blocks.push(social);
  }

  // Logo block (only if logo URL exists)
  if (result.company.logoUrl) {
    const logo = createDefaultBlock('logo');
    logo.order = order++;
    logo.config = {
      ...logo.config,
      imageUrl: result.company.logoUrl,
      altText: result.company.name ? `${result.company.name} logo` : 'Company logo',
      width: 120,
    };
    blocks.push(logo);
  }

  // Headshot block (only if Gravatar exists)
  if (result.individual.headshotUrl) {
    const headshot = createDefaultBlock('headshot');
    headshot.order = order++;
    headshot.config = {
      ...headshot.config,
      imageUrl: result.individual.headshotUrl,
      shape: 'circle',
      size: 80,
      altText: result.individual.fullName ?? 'Profile photo',
    };
    blocks.push(headshot);
  }

  // Styles — use brand colors if available
  const primaryColor = result.company.brandColors.primary ?? '#0A1628';

  return {
    layout: 'vertical',
    blocks,
    styles: {
      primaryColor,
      secondaryColor: '#64748B',
      fontFamily: 'Arial, Helvetica, sans-serif',
      fontSize: 14,
      lineHeight: 1.4,
      linkColor: '#2563EB',
      maxWidth: 600,
    },
  };
}
```

**Step 4: Run test to verify it passes**

Run: `npx jest __tests__/enrichment/build-signature.test.ts --no-cache`
Expected: PASS

**Step 5: Commit**

```bash
git add lib/enrichment/build-signature.ts __tests__/enrichment/build-signature.test.ts
git commit -m "feat(enrichment): add enrichment-to-signature builder"
```

---

## Task 8: Setup Screen (Email Input)

Create the setup screen where new users enter their email to trigger enrichment.

**Files:**
- Create: `app/setup/index.tsx`
- Create: `app/setup/_layout.tsx`
- Modify: `app/_layout.tsx` (add setup route)

**Step 1: Create layout**

```typescript
// app/setup/_layout.tsx
import { Stack } from 'expo-router';

export default function SetupLayout() {
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="review" />
    </Stack>
  );
}
```

**Step 2: Create setup screen**

```typescript
// app/setup/index.tsx
import { useState, useCallback } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { Text, TextInput, Button, ActivityIndicator, useTheme } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useEnrichmentStore } from '../../lib/stores/enrichment';
import { spacing, borderRadius } from '../../lib/constants/theme';

export default function SetupScreen() {
  const theme = useTheme();
  const router = useRouter();
  const [email, setEmail] = useState('');
  const { isLoading, error, enrich } = useEnrichmentStore();

  const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

  const handleEnrich = useCallback(async () => {
    await enrich(email);
    const result = useEnrichmentStore.getState().result;
    if (result) {
      router.push('/setup/review');
    }
  }, [email, enrich, router]);

  const handleSkip = useCallback(() => {
    router.replace('/(tabs)/signatures');
  }, [router]);

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={styles.content}>
        <Text variant="headlineMedium" style={styles.title}>
          Let's build your signature
        </Text>
        <Text variant="bodyLarge" style={[styles.subtitle, { color: theme.colors.onSurfaceVariant }]}>
          Enter your work email and we'll auto-populate your signature with your company's info.
        </Text>

        <TextInput
          label="Work Email"
          value={email}
          onChangeText={setEmail}
          mode="outlined"
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
          style={styles.input}
          disabled={isLoading}
        />

        {error && (
          <Text variant="bodySmall" style={[styles.error, { color: theme.colors.error }]}>
            {error}
          </Text>
        )}

        {isLoading ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" />
            <Text variant="bodyMedium" style={styles.loadingText}>
              Looking up your company...
            </Text>
          </View>
        ) : (
          <Button
            mode="contained"
            onPress={handleEnrich}
            disabled={!isValidEmail}
            style={styles.button}
          >
            Let's Go
          </Button>
        )}

        <Button mode="text" onPress={handleSkip} style={styles.skipButton}>
          Skip — I'll set up manually
        </Button>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  title: {
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  subtitle: {
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  input: {
    marginBottom: spacing.md,
    backgroundColor: '#FFFFFF',
  },
  error: {
    marginBottom: spacing.sm,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: spacing.lg,
  },
  loadingText: {
    marginTop: spacing.sm,
    color: '#64748B',
  },
  button: {
    borderRadius: borderRadius.sm,
    paddingVertical: spacing.xs,
  },
  skipButton: {
    marginTop: spacing.md,
  },
});
```

**Step 3: Add setup route to root layout**

In `app/_layout.tsx`, add inside `<Stack>`:

```typescript
<Stack.Screen name="setup" options={{ headerShown: false }} />
```

**Step 4: Verify TypeScript**

Run: `npx tsc --noEmit`
Expected: Clean

**Step 5: Commit**

```bash
git add app/setup/_layout.tsx app/setup/index.tsx app/_layout.tsx
git commit -m "feat(setup): add email input screen for enrichment flow"
```

---

## Task 9: Enrichment Review Screen

Create the review screen that shows enriched data and lets users confirm before creating their signature.

**Files:**
- Create: `app/setup/review.tsx`

**Step 1: Create review screen**

```typescript
// app/setup/review.tsx
import { useCallback } from 'react';
import { View, ScrollView, StyleSheet, Image } from 'react-native';
import { Text, Button, Card, Switch, Divider, useTheme } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useEnrichmentStore } from '../../lib/stores/enrichment';
import { useSignatureStore } from '../../lib/stores/signatures';
import { useEditorStore } from '../../lib/stores/editor';
import { buildSignatureFromEnrichment } from '../../lib/enrichment/build-signature';
import { spacing, borderRadius } from '../../lib/constants/theme';

export default function EnrichmentReviewScreen() {
  const theme = useTheme();
  const router = useRouter();
  const result = useEnrichmentStore((s) => s.result);
  const { createSignature, updateSignature } = useSignatureStore();

  const handleCreateSignature = useCallback(async () => {
    if (!result) return;

    const config = buildSignatureFromEnrichment(result);
    const sigName = result.company.name
      ? `${result.company.name} Signature`
      : 'My Signature';

    const id = await createSignature(sigName);
    await updateSignature(id, config);
    router.replace(`/editor/${id}`);
  }, [result, createSignature, updateSignature, router]);

  const handleSkip = useCallback(() => {
    router.replace('/(tabs)/signatures');
  }, [router]);

  if (!result) {
    router.replace('/setup');
    return null;
  }

  const { company, individual } = result;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <Text variant="headlineSmall" style={styles.title}>
        Here's what we found
      </Text>

      {/* Company Info */}
      <Card style={styles.card}>
        <Card.Title title="Company" />
        <Card.Content>
          {company.logoUrl && (
            <Image
              source={{ uri: company.logoUrl }}
              style={styles.logo}
              resizeMode="contain"
            />
          )}
          {company.name && (
            <Text variant="titleMedium">{company.name}</Text>
          )}
          {company.description && (
            <Text variant="bodyMedium" style={styles.description}>
              {company.description}
            </Text>
          )}
          <Text variant="bodySmall" style={styles.website}>
            {company.website}
          </Text>
        </Card.Content>
      </Card>

      {/* Social Links */}
      {company.socialLinks.length > 0 && (
        <Card style={styles.card}>
          <Card.Title title="Social Links" />
          <Card.Content>
            {company.socialLinks.map((link, i) => (
              <View key={i} style={styles.socialRow}>
                <Text variant="bodyMedium" style={styles.platform}>
                  {link.platform}
                </Text>
                <Text variant="bodySmall" style={styles.url} numberOfLines={1}>
                  {link.url}
                </Text>
              </View>
            ))}
          </Card.Content>
        </Card>
      )}

      {/* Personal */}
      <Card style={styles.card}>
        <Card.Title title="Personal" />
        <Card.Content>
          {individual.headshotUrl && (
            <Image
              source={{ uri: individual.headshotUrl }}
              style={styles.headshot}
            />
          )}
          <Text variant="bodyMedium">{individual.email}</Text>
          {company.phone && (
            <Text variant="bodyMedium">{company.phone}</Text>
          )}
        </Card.Content>
      </Card>

      {/* Brand Colors */}
      {company.brandColors.primary && (
        <Card style={styles.card}>
          <Card.Title title="Brand Colors" />
          <Card.Content style={styles.colorsRow}>
            <View
              style={[styles.colorSwatch, { backgroundColor: company.brandColors.primary }]}
            />
            <Text variant="bodyMedium">{company.brandColors.primary}</Text>
          </Card.Content>
        </Card>
      )}

      <Button
        mode="contained"
        onPress={handleCreateSignature}
        style={styles.createButton}
      >
        Create My Signature
      </Button>
      <Button mode="text" onPress={handleSkip} style={styles.skipButton}>
        Edit Manually Instead
      </Button>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxl,
  },
  title: {
    textAlign: 'center',
    marginBottom: spacing.lg,
    marginTop: spacing.xl,
  },
  card: {
    marginBottom: spacing.md,
    borderRadius: borderRadius.md,
  },
  logo: {
    width: 80,
    height: 80,
    marginBottom: spacing.sm,
    borderRadius: borderRadius.sm,
  },
  description: {
    color: '#64748B',
    marginTop: spacing.xs,
  },
  website: {
    color: '#94A3B8',
    marginTop: spacing.xs,
  },
  socialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  platform: {
    width: 80,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  url: {
    flex: 1,
    color: '#64748B',
  },
  headshot: {
    width: 64,
    height: 64,
    borderRadius: 32,
    marginBottom: spacing.sm,
  },
  colorsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  colorSwatch: {
    width: 32,
    height: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  createButton: {
    marginTop: spacing.lg,
    borderRadius: borderRadius.sm,
    paddingVertical: spacing.xs,
  },
  skipButton: {
    marginTop: spacing.sm,
  },
});
```

**Step 2: Verify TypeScript**

Run: `npx tsc --noEmit`
Expected: Clean

**Step 3: Commit**

```bash
git add app/setup/review.tsx
git commit -m "feat(setup): add enrichment review screen with company data display"
```

---

## Task 10: Setup Flow Navigation Integration

Wire the setup flow into the app's navigation so first-time users (no signatures) are directed to setup.

**Files:**
- Modify: `app/index.tsx` (add setup redirect logic)

**Step 1: Update index.tsx**

```typescript
// app/index.tsx
import { useEffect, useState } from 'react';
import { Redirect } from 'expo-router';
import { useAuthStore } from '../lib/stores/auth';
import { useSignatureStore } from '../lib/stores/signatures';

export default function Index() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { signatures, loadSignatures, isLoading } = useSignatureStore();
  const [hasChecked, setHasChecked] = useState(false);

  useEffect(() => {
    if (isAuthenticated && !hasChecked) {
      loadSignatures().then(() => setHasChecked(true));
    }
  }, [isAuthenticated, hasChecked, loadSignatures]);

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  if (!hasChecked || isLoading) {
    return null; // Still loading
  }

  // First-time user → setup flow
  if (signatures.length === 0) {
    return <Redirect href="/setup" />;
  }

  return <Redirect href="/(tabs)/signatures" />;
}
```

**Step 2: Verify TypeScript**

Run: `npx tsc --noEmit`
Expected: Clean

**Step 3: Commit**

```bash
git add app/index.tsx
git commit -m "feat(setup): redirect first-time users to enrichment setup flow"
```

---

## Task 11: Final Verification and Cleanup

Run all tests, TypeScript, format, and verify everything works together.

**Step 1: Run all tests**

Run: `npx jest --no-cache`
Expected: All tests pass (632 existing + ~30 new ≈ 660+)

**Step 2: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: Clean

**Step 3: Format code**

Run: `npx prettier --write "lib/**/*.ts" "lib/**/*.tsx" "__tests__/**/*.ts" "app/**/*.tsx" "supabase/**/*.sql" "supabase/**/*.ts"`

**Step 4: Re-run tests after formatting**

Run: `npx jest --no-cache`
Expected: All tests still pass

**Step 5: Commit formatting**

```bash
git add -A
git commit -m "style: format phase 3 files with Prettier"
```

---

## Summary

| Task | Description | New Files | Tests |
|------|-------------|-----------|-------|
| 1 | Enrichment types | `lib/types/enrichment.ts` | ~2 |
| 2 | HTML parsing utilities | `lib/enrichment/parse-html.ts` | ~15 |
| 3 | Gravatar utility | `lib/enrichment/gravatar.ts` | ~3 |
| 4 | Enrichment orchestrator | `lib/enrichment/enrich.ts` | ~4 |
| 5 | Supabase Edge Function + migration | `supabase/functions/enrich/index.ts` | 0 |
| 6 | Enrichment store | `lib/stores/enrichment.ts` | ~4 |
| 7 | Enrichment-to-signature builder | `lib/enrichment/build-signature.ts` | ~8 |
| 8 | Setup screen (email input) | `app/setup/index.tsx`, `app/setup/_layout.tsx` | 0 |
| 9 | Review screen | `app/setup/review.tsx` | 0 |
| 10 | Navigation integration | `app/index.tsx` (modify) | 0 |
| 11 | Final verification | — | verify all |

**Total new files:** ~12
**Estimated new tests:** ~36
**Exit criteria:** New user can auto-populate profile and generate first signature.
