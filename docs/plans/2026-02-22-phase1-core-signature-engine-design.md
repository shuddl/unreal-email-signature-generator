# Phase 1: Core Signature Engine — Design Document

**Date:** 2026-02-22
**Phase:** 1 of 12
**Status:** Approved

---

## Goal

Build the HTML generation engine that converts a JSON signature config into
table-based, inline-styled HTML that renders correctly across Gmail, Outlook
(Word engine), Apple Mail, and Yahoo Mail. This is the core IP of Email Siggy.

## Architecture

Functional pipeline: `SignatureConfig → Block Renderers → Layout Composer → Tracking Post-Processor → HTML string`.

All functions are pure (config in, string out) with no side effects, making them
trivially testable via snapshot comparisons.

**Tech Stack:** TypeScript, Jest (snapshot tests), no external HTML templating
libraries.

---

## Approach

**Chosen: Functional pipeline with block renderers + layout composers**

Each of the 17 block types has a dedicated renderer function that accepts block
config and global styles, returning an HTML `<table>` snippet with inline styles.
Layout composers arrange rendered blocks into the correct table structure for
each of the 5 layout types. Tracking (link wrapping, UTM, pixel) is applied as
a post-processing step on the final HTML.

**Rejected: Class-based OOP** — over-engineered for what is essentially string
concatenation with config lookup. No polymorphism benefits.

**Rejected: Template strings (handlebars/mustache)** — adds a dependency, loses
TypeScript type checking, and email HTML is too irregular for templates.

---

## Core Types

```typescript
type BlockType =
  | 'identity' | 'contact' | 'social' | 'logo' | 'headshot'
  | 'cta_button' | 'banner' | 'announcement' | 'divider' | 'disclaimer'
  | 'meeting_scheduler' | 'qr_code' | 'video_thumbnail' | 'testimonial'
  | 'countdown' | 'app_download' | 'green_dot';

type LayoutType = 'horizontal' | 'vertical' | 'hybrid' | 'two_column' | 'card';

interface SignatureBlock {
  id: string;
  type: BlockType;
  enabled: boolean;
  order: number;
  config: Record<string, unknown>;
}

interface SignatureConfig {
  layout: LayoutType;
  blocks: SignatureBlock[];
  styles: GlobalStyles;
  tracking?: TrackingConfig;
}

interface GlobalStyles {
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  linkColor: string;
  maxWidth: number;
}

interface TrackingConfig {
  signatureId: string;
  workerBaseUrl: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  enablePixel: boolean;
  enableLinkWrapping: boolean;
}
```

---

## Block Renderers (17)

Each renderer follows `(block: SignatureBlock, styles: GlobalStyles) => string`.

| Block | HTML Pattern | Notes |
|-------|-------------|-------|
| Identity | `<td>` with name/title/company/pronouns | Font stacks, optional credentials suffix |
| Contact | `<a href="tel:">` / `<a href="mailto:">` | Icon images, horizontal or vertical layout |
| Social Icons | `<img>` grid linked with `<a>` tags | Configurable style (filled/outline/monochrome), size |
| Logo | `<img>` with link wrapper | Explicit width/height, optional click URL |
| Headshot | `<img>` with border-radius + VML circle fallback | MSO needs VML for rounded shapes |
| CTA Button | `<a>` styled as button + VML fallback | MSO VML for rounded corners + background color |
| Banner | `<img>` from CDN URL | Click tracking link, alt text |
| Announcement | Colored background `<td>` + text | Optional link, scheduled visibility (config only) |
| Divider | `border-bottom` on `<td>` | Style variants: line, dots, gradient, space |
| Disclaimer | Small gray `<td>` text | Compliance template text |
| Meeting Scheduler | Styled `<a>` button | Links to Calendly/Cal.com/Google Calendar |
| QR Code | `<img>` from QR endpoint | Configurable size, colors |
| Video Thumbnail | `<img>` with play overlay | Composite image from CDN |
| Testimonial | Italic quote `<td>` + attribution | Star rating optional |
| Countdown | Server-rendered `<img>` | From dynamic blocks worker endpoint |
| App Download | Store badge `<img>` | App Store + Google Play badges |
| Green Dot | Colored circle | VML for MSO, CSS border-radius otherwise |

---

## Layout Composers (5)

Each layout receives rendered block HTML strings (ordered) and composes them
into table structures.

| Layout | Structure |
|--------|-----------|
| Horizontal | `[Photo \| Info \| Social]` — single-row, multi-column table |
| Vertical | Stacked rows — each block in its own `<tr>` |
| Hybrid | Top: `[Photo \| Info]` horizontal; below: remaining blocks vertical |
| Two-Column | `[Info left \| Social+Logo right]` — two-cell table |
| Card | Everything wrapped in a bordered/shadowed container table |

Layouts categorize blocks into "zones" (e.g., horizontal layout has
photo-zone, info-zone, social-zone). Blocks not matching a zone fall through to
a generic vertical stack below the primary layout.

---

## Auto-Tracking

Post-processing step after HTML generation:

1. **Link wrapping:** Parse `<a href="...">`, replace with
   `{workerBaseUrl}/c/{shortCode}`, store original URL + UTMs in tracked_links
2. **UTM tagging:** Append `utm_source`, `utm_medium`, `utm_campaign` to
   original destination URLs
3. **Pixel injection:** Append 1x1 transparent image at end:
   `<img src="{workerBaseUrl}/o/{signatureId}" width="1" height="1">`
4. **Short code generation:** Deterministic hash from signature_id + URL

```typescript
function applyTracking(html: string, config: TrackingConfig): {
  html: string;
  trackedLinks: Array<{ shortCode: string; destinationUrl: string; label?: string }>;
}
```

---

## Email Client Compatibility (16 Non-Negotiable Rules)

Built into renderers, not a separate layer:

1. Tables only — no `<div>`, no flexbox, no grid, no CSS classes
2. Inline styles only — every element gets `style="..."`
3. Table nesting for complex layouts
4. All images from HTTPS CDN URLs (no base64, no cid:)
5. Font stacks with fallbacks
6. No background images
7. Explicit widths on every `<td>` and `<img>`
8. `border-collapse: collapse` on all tables
9. `cellpadding="0" cellspacing="0"`, padding on `<td>`
10. Link colors explicitly set on every `<a>`
11. Alt text on every `<img>`
12. Max width 600px
13. MSO conditionals for Outlook rendering fixes
14. Auto-tracking on all links
15. UTM auto-tagging on all links
16. `data-ogsb` for Apple Mail dark mode

---

## File Structure

```
lib/
├── html-generator/
│   ├── index.ts              # generateSignatureHTML() entry point
│   ├── types.ts              # All type definitions
│   ├── blocks/
│   │   ├── index.ts          # Block registry + renderBlock() dispatcher
│   │   ├── identity.ts
│   │   ├── contact.ts
│   │   ├── social.ts
│   │   ├── logo.ts
│   │   ├── headshot.ts
│   │   ├── cta-button.ts
│   │   ├── banner.ts
│   │   ├── announcement.ts
│   │   ├── divider.ts
│   │   ├── disclaimer.ts
│   │   ├── meeting-scheduler.ts
│   │   ├── qr-code.ts
│   │   ├── video-thumbnail.ts
│   │   ├── testimonial.ts
│   │   ├── countdown.ts
│   │   ├── app-download.ts
│   │   └── green-dot.ts
│   ├── layouts/
│   │   ├── index.ts          # Layout registry + composeLayout() dispatcher
│   │   ├── horizontal.ts
│   │   ├── vertical.ts
│   │   ├── hybrid.ts
│   │   ├── two-column.ts
│   │   └── card.ts
│   ├── tracking.ts           # applyTracking(), link wrapping, UTM, pixel
│   └── utils.ts              # inlineStyle(), msoConditional(), escapeHtml()
```

---

## Testing Strategy

**Golden HTML snapshot tests** (Phase 1 exit criteria):
- Fixture configs for each of 17 block types → snapshot rendered HTML
- Fixture configs for each of 5 layouts with representative blocks → snapshot
- Snapshot tests run in CI, catch regressions

**Unit tests per block:**
- Required fields produce correct HTML
- Optional fields omitted gracefully
- Special characters escaped
- Long text doesn't break layout

**Tracking tests:**
- Link wrapping produces correct redirect URLs
- UTM params applied correctly
- Pixel injected at correct position
- Double-application is idempotent

**Integration tests:**
- Full `generateSignatureHTML(config)` → valid HTML
- Non-negotiable rules verified programmatically (no divs, no classes, all
  styles inline, all images have alt, max-width 600, etc.)

---

## Out of Scope (Phase 2+)

- Editor UI (Phase 2)
- Drag-and-drop reordering UI (Phase 2)
- Social enrichment (Phase 3)
- Template gallery (Phase 5)
- Signature CRUD / persistence (Phase 6)
- Actual tracking worker implementation (Phase 7 — stubs exist)
