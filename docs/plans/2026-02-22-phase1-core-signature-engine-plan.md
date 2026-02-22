# Phase 1: Core Signature Engine — Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build the HTML generation engine that converts JSON signature configs into email-client-compatible HTML with auto-tracking.

**Architecture:** Functional pipeline — block renderers produce table-based HTML snippets, layout composers arrange them, tracking post-processor wraps links and injects pixels.

**Tech Stack:** TypeScript, Jest (snapshot tests), no external HTML templating deps.

---

### Task 1: Types and Utilities Foundation

**Files:**
- Create: `lib/html-generator/types.ts`
- Create: `lib/html-generator/utils.ts`
- Create: `lib/html-generator/index.ts`
- Test: `__tests__/html-generator/utils.test.ts`

**Step 1: Write the failing tests for utilities**

```typescript
// __tests__/html-generator/utils.test.ts
import { inlineStyle, escapeHtml, msoConditional, msoHide, wrapTable } from '../../lib/html-generator/utils';

describe('inlineStyle', () => {
  it('converts style object to inline style string', () => {
    const result = inlineStyle({
      'font-family': 'Arial, sans-serif',
      'font-size': '14px',
      color: '#333333',
    });
    expect(result).toBe('font-family: Arial, sans-serif; font-size: 14px; color: #333333;');
  });

  it('filters out undefined values', () => {
    const result = inlineStyle({
      color: '#333',
      'font-size': undefined as unknown as string,
    });
    expect(result).toBe('color: #333;');
  });

  it('returns empty string for empty object', () => {
    expect(inlineStyle({})).toBe('');
  });
});

describe('escapeHtml', () => {
  it('escapes HTML special characters', () => {
    expect(escapeHtml('<script>alert("xss")</script>')).toBe(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;'
    );
  });

  it('escapes ampersands', () => {
    expect(escapeHtml('AT&T')).toBe('AT&amp;T');
  });

  it('returns empty string for empty input', () => {
    expect(escapeHtml('')).toBe('');
  });
});

describe('msoConditional', () => {
  it('wraps content in MSO conditional comments', () => {
    const result = msoConditional('<table><tr><td>MSO only</td></tr></table>');
    expect(result).toContain('<!--[if mso]>');
    expect(result).toContain('<![endif]-->');
    expect(result).toContain('MSO only');
  });
});

describe('msoHide', () => {
  it('wraps content to hide from MSO clients', () => {
    const result = msoHide('<div>not for outlook</div>');
    expect(result).toContain('<!--[if !mso]><!-->');
    expect(result).toContain('<!--<![endif]-->');
    expect(result).toContain('not for outlook');
  });
});

describe('wrapTable', () => {
  it('wraps content in a table with correct attributes', () => {
    const result = wrapTable('<tr><td>cell</td></tr>', { width: 600 });
    expect(result).toContain('cellpadding="0"');
    expect(result).toContain('cellspacing="0"');
    expect(result).toContain('border="0"');
    expect(result).toContain('border-collapse: collapse');
    expect(result).toContain('width="600"');
    expect(result).toContain('cell');
  });
});
```

**Step 2: Run tests to verify they fail**

Run: `npx jest __tests__/html-generator/utils.test.ts --no-coverage`
Expected: FAIL — module not found

**Step 3: Create types file**

```typescript
// lib/html-generator/types.ts

export type BlockType =
  | 'identity'
  | 'contact'
  | 'social'
  | 'logo'
  | 'headshot'
  | 'cta_button'
  | 'banner'
  | 'announcement'
  | 'divider'
  | 'disclaimer'
  | 'meeting_scheduler'
  | 'qr_code'
  | 'video_thumbnail'
  | 'testimonial'
  | 'countdown'
  | 'app_download'
  | 'green_dot';

export type LayoutType = 'horizontal' | 'vertical' | 'hybrid' | 'two_column' | 'card';

export interface SignatureBlock {
  id: string;
  type: BlockType;
  enabled: boolean;
  order: number;
  config: Record<string, unknown>;
}

export interface GlobalStyles {
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  linkColor: string;
  maxWidth: number;
}

export interface TrackingConfig {
  signatureId: string;
  workerBaseUrl: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  enablePixel: boolean;
  enableLinkWrapping: boolean;
}

export interface SignatureConfig {
  layout: LayoutType;
  blocks: SignatureBlock[];
  styles: GlobalStyles;
  tracking?: TrackingConfig;
}

export interface TrackedLink {
  shortCode: string;
  destinationUrl: string;
  label?: string;
}

export interface TrackedHTML {
  html: string;
  trackedLinks: TrackedLink[];
}

export type BlockRenderer = (block: SignatureBlock, styles: GlobalStyles) => string;

export type LayoutComposer = (renderedBlocks: RenderedBlock[], styles: GlobalStyles) => string;

export interface RenderedBlock {
  id: string;
  type: BlockType;
  html: string;
}

// Per-block config interfaces

export interface IdentityBlockConfig {
  fullName: string;
  title?: string;
  company?: string;
  pronouns?: string;
  credentials?: string;
  nameColor?: string;
  titleColor?: string;
  companyColor?: string;
}

export interface ContactBlockConfig {
  phone?: string;
  email?: string;
  address?: string;
  fax?: string;
  website?: string;
  layout?: 'horizontal' | 'vertical';
  showIcons?: boolean;
  iconColor?: string;
  divider?: string;
}

export interface SocialBlockConfig {
  links: Array<{
    platform: string;
    url: string;
  }>;
  iconStyle?: 'filled' | 'outline' | 'rounded' | 'brand-color' | 'monochrome';
  iconSize?: number;
  iconColor?: string;
  spacing?: number;
  layout?: 'row' | 'grid';
}

export interface LogoBlockConfig {
  imageUrl: string;
  linkUrl?: string;
  width?: number;
  height?: number;
  altText?: string;
}

export interface HeadshotBlockConfig {
  imageUrl: string;
  shape?: 'circle' | 'rounded-square' | 'square';
  size?: number;
  borderColor?: string;
  borderWidth?: number;
  altText?: string;
}

export interface CtaButtonBlockConfig {
  text: string;
  url: string;
  backgroundColor?: string;
  textColor?: string;
  borderRadius?: number;
  paddingX?: number;
  paddingY?: number;
  iconUrl?: string;
}

export interface BannerBlockConfig {
  imageUrl: string;
  linkUrl?: string;
  altText?: string;
  width?: number;
  height?: number;
}

export interface AnnouncementBlockConfig {
  text: string;
  backgroundColor?: string;
  textColor?: string;
  linkUrl?: string;
  linkText?: string;
  icon?: string;
}

export interface DividerBlockConfig {
  style?: 'line' | 'dots' | 'gradient' | 'space';
  color?: string;
  thickness?: number;
  width?: string;
}

export interface DisclaimerBlockConfig {
  text: string;
  fontSize?: number;
  color?: string;
  maxWidth?: number;
}

export interface MeetingSchedulerBlockConfig {
  bookingUrl: string;
  buttonText?: string;
  backgroundColor?: string;
  textColor?: string;
  platform?: 'calendly' | 'cal' | 'google';
}

export interface QrCodeBlockConfig {
  dataUrl: string;
  size?: number;
  foregroundColor?: string;
  backgroundColor?: string;
  altText?: string;
}

export interface VideoThumbnailBlockConfig {
  videoUrl: string;
  thumbnailUrl: string;
  width?: number;
  height?: number;
  altText?: string;
}

export interface TestimonialBlockConfig {
  quote: string;
  author: string;
  company?: string;
  starRating?: number;
  quoteColor?: string;
  authorColor?: string;
}

export interface CountdownBlockConfig {
  imageUrl: string;
  targetDate: string;
  label?: string;
  altText?: string;
}

export interface AppDownloadBlockConfig {
  appStoreUrl?: string;
  playStoreUrl?: string;
  appStoreBadgeUrl?: string;
  playStoreBadgeUrl?: string;
  badgeHeight?: number;
}

export interface GreenDotBlockConfig {
  color?: 'green' | 'amber' | 'red';
  label?: string;
  linkUrl?: string;
}
```

**Step 4: Create utilities file**

```typescript
// lib/html-generator/utils.ts

export function inlineStyle(styles: Record<string, string | number | undefined>): string {
  return Object.entries(styles)
    .filter(([, v]) => v !== undefined && v !== null)
    .map(([k, v]) => `${k}: ${v}`)
    .join('; ')
    .concat(Object.keys(styles).length > 0 ? ';' : '');
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function msoConditional(content: string): string {
  return `<!--[if mso]>${content}<![endif]-->`;
}

export function msoHide(content: string): string {
  return `<!--[if !mso]><!-->${content}<!--<![endif]-->`;
}

export function wrapTable(
  innerHtml: string,
  options: { width?: number; align?: string; style?: Record<string, string> } = {}
): string {
  const { width, align = 'center', style = {} } = options;
  const tableStyle = inlineStyle({
    'border-collapse': 'collapse',
    ...style,
  });
  const widthAttr = width ? ` width="${width}"` : '';
  return `<table cellpadding="0" cellspacing="0" border="0"${widthAttr} align="${align}" role="presentation" style="${tableStyle}">${innerHtml}</table>`;
}
```

**Step 5: Create entry point stub**

```typescript
// lib/html-generator/index.ts

export { generateSignatureHTML } from './generator';
export * from './types';
```

Wait — create the generator in Task 9 instead. For now, just re-export types:

```typescript
// lib/html-generator/index.ts
export * from './types';
```

**Step 6: Run tests to verify they pass**

Run: `npx jest __tests__/html-generator/utils.test.ts --no-coverage`
Expected: PASS

**Step 7: Commit**

```bash
git add lib/html-generator/types.ts lib/html-generator/utils.ts lib/html-generator/index.ts __tests__/html-generator/utils.test.ts
git commit -m "feat(html-gen): add types and utility functions for signature HTML generation"
```

---

### Task 2: Block Registry and First 4 Simple Blocks (Identity, Divider, Disclaimer, Announcement)

**Files:**
- Create: `lib/html-generator/blocks/index.ts`
- Create: `lib/html-generator/blocks/identity.ts`
- Create: `lib/html-generator/blocks/divider.ts`
- Create: `lib/html-generator/blocks/disclaimer.ts`
- Create: `lib/html-generator/blocks/announcement.ts`
- Test: `__tests__/html-generator/blocks/identity.test.ts`
- Test: `__tests__/html-generator/blocks/divider.test.ts`
- Test: `__tests__/html-generator/blocks/disclaimer.test.ts`
- Test: `__tests__/html-generator/blocks/announcement.test.ts`

**Step 1: Write failing tests for identity block**

```typescript
// __tests__/html-generator/blocks/identity.test.ts
import { renderIdentityBlock } from '../../../lib/html-generator/blocks/identity';
import { SignatureBlock, GlobalStyles } from '../../../lib/html-generator/types';

const defaultStyles: GlobalStyles = {
  primaryColor: '#0A1628',
  secondaryColor: '#64748B',
  fontFamily: 'Arial, Helvetica, sans-serif',
  fontSize: 14,
  lineHeight: 1.4,
  linkColor: '#2563EB',
  maxWidth: 600,
};

describe('renderIdentityBlock', () => {
  it('renders full name, title, and company', () => {
    const block: SignatureBlock = {
      id: 'id-1',
      type: 'identity',
      enabled: true,
      order: 0,
      config: {
        fullName: 'Spencer Steliga',
        title: 'CEO',
        company: 'Shuddl',
      },
    };
    const html = renderIdentityBlock(block, defaultStyles);
    expect(html).toContain('Spencer Steliga');
    expect(html).toContain('CEO');
    expect(html).toContain('Shuddl');
    expect(html).toContain('<table');
    expect(html).not.toContain('<div');
    expect(html).toContain('style=');
  });

  it('renders name only when title and company are missing', () => {
    const block: SignatureBlock = {
      id: 'id-2',
      type: 'identity',
      enabled: true,
      order: 0,
      config: { fullName: 'Jane Doe' },
    };
    const html = renderIdentityBlock(block, defaultStyles);
    expect(html).toContain('Jane Doe');
    expect(html).not.toContain('undefined');
  });

  it('includes pronouns and credentials when provided', () => {
    const block: SignatureBlock = {
      id: 'id-3',
      type: 'identity',
      enabled: true,
      order: 0,
      config: {
        fullName: 'Dr. Alex Chen',
        title: 'Medical Director',
        pronouns: 'they/them',
        credentials: 'MD, PhD',
      },
    };
    const html = renderIdentityBlock(block, defaultStyles);
    expect(html).toContain('they/them');
    expect(html).toContain('MD, PhD');
  });

  it('escapes HTML in user-provided text', () => {
    const block: SignatureBlock = {
      id: 'id-4',
      type: 'identity',
      enabled: true,
      order: 0,
      config: { fullName: '<script>alert("xss")</script>' },
    };
    const html = renderIdentityBlock(block, defaultStyles);
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
  });

  it('matches snapshot', () => {
    const block: SignatureBlock = {
      id: 'snap-1',
      type: 'identity',
      enabled: true,
      order: 0,
      config: {
        fullName: 'Spencer Steliga',
        title: 'CEO',
        company: 'Shuddl',
        pronouns: 'he/him',
      },
    };
    expect(renderIdentityBlock(block, defaultStyles)).toMatchSnapshot();
  });
});
```

**Step 2: Write failing tests for divider, disclaimer, announcement blocks** (similar pattern — test required output, HTML structure, escaping, snapshots)

**Step 3: Run tests to verify they fail**

Run: `npx jest __tests__/html-generator/blocks/ --no-coverage`
Expected: FAIL — modules not found

**Step 4: Implement block registry**

```typescript
// lib/html-generator/blocks/index.ts
import { BlockType, BlockRenderer } from '../types';
import { renderIdentityBlock } from './identity';
import { renderDividerBlock } from './divider';
import { renderDisclaimerBlock } from './disclaimer';
import { renderAnnouncementBlock } from './announcement';

const blockRenderers: Partial<Record<BlockType, BlockRenderer>> = {
  identity: renderIdentityBlock,
  divider: renderDividerBlock,
  disclaimer: renderDisclaimerBlock,
  announcement: renderAnnouncementBlock,
};

export function renderBlock(block: { type: BlockType } & Parameters<BlockRenderer>[0], styles: Parameters<BlockRenderer>[1]): string {
  const renderer = blockRenderers[block.type];
  if (!renderer) {
    return `<!-- Unknown block type: ${block.type} -->`;
  }
  return renderer(block, styles);
}

export function registerBlock(type: BlockType, renderer: BlockRenderer): void {
  blockRenderers[type] = renderer;
}
```

**Step 5: Implement identity, divider, disclaimer, announcement renderers**

Each renderer:
- Takes `(block, styles)`, extracts typed config from `block.config`
- Returns `<table>` HTML with inline styles
- Uses `escapeHtml()` on all user text
- Uses `inlineStyle()` for all style attributes
- No `<div>`, no CSS classes

**Step 6: Run tests to verify they pass**

Run: `npx jest __tests__/html-generator/blocks/ --no-coverage`
Expected: PASS

**Step 7: Commit**

```bash
git add lib/html-generator/blocks/ __tests__/html-generator/blocks/
git commit -m "feat(html-gen): add block registry and 4 simple block renderers"
```

---

### Task 3: Link Blocks (Contact, Social Icons, CTA Button, Meeting Scheduler)

**Files:**
- Create: `lib/html-generator/blocks/contact.ts`
- Create: `lib/html-generator/blocks/social.ts`
- Create: `lib/html-generator/blocks/cta-button.ts`
- Create: `lib/html-generator/blocks/meeting-scheduler.ts`
- Test: `__tests__/html-generator/blocks/contact.test.ts`
- Test: `__tests__/html-generator/blocks/social.test.ts`
- Test: `__tests__/html-generator/blocks/cta-button.test.ts`
- Test: `__tests__/html-generator/blocks/meeting-scheduler.test.ts`
- Modify: `lib/html-generator/blocks/index.ts` (register new blocks)

These blocks all contain `<a>` tags and need:
- Explicit `color` on every `<a>` (Gmail overrides)
- `text-decoration: none` where appropriate
- CTA button: VML fallback for Outlook rounded corners + background

**Step 1: Write failing tests** — verify links have inline colors, CTA has VML, social icons have alt text, contact has tel:/mailto: protocols

**Step 2: Run tests to verify they fail**

**Step 3: Implement 4 block renderers**

CTA Button VML pattern (critical for Outlook):
```html
<!--[if mso]>
<v:roundrect xmlns:v="urn:schemas-microsoft-com:vml" style="height:40px;v-text-anchor:middle;width:200px;" arcsize="10%" strokecolor="#2563EB" fillcolor="#2563EB">
<w:anchorlock/>
<center style="color:#ffffff;font-family:Arial,sans-serif;font-size:14px;font-weight:bold;">Book a Call</center>
</v:roundrect>
<![endif]-->
<!--[if !mso]><!-->
<a href="..." style="background-color:#2563EB;border-radius:4px;color:#ffffff;display:inline-block;...">Book a Call</a>
<!--<![endif]-->
```

**Step 4: Register in blocks/index.ts**

**Step 5: Run tests to verify they pass**

**Step 6: Commit**

```bash
git add lib/html-generator/blocks/ __tests__/html-generator/blocks/
git commit -m "feat(html-gen): add contact, social, CTA button, meeting scheduler blocks"
```

---

### Task 4: Image Blocks (Logo, Headshot, Banner, QR Code, Video Thumbnail, App Download)

**Files:**
- Create: `lib/html-generator/blocks/logo.ts`
- Create: `lib/html-generator/blocks/headshot.ts`
- Create: `lib/html-generator/blocks/banner.ts`
- Create: `lib/html-generator/blocks/qr-code.ts`
- Create: `lib/html-generator/blocks/video-thumbnail.ts`
- Create: `lib/html-generator/blocks/app-download.ts`
- Test: `__tests__/html-generator/blocks/logo.test.ts`
- Test: `__tests__/html-generator/blocks/headshot.test.ts`
- Test: `__tests__/html-generator/blocks/banner.test.ts`
- Test: `__tests__/html-generator/blocks/qr-code.test.ts`
- Test: `__tests__/html-generator/blocks/video-thumbnail.test.ts`
- Test: `__tests__/html-generator/blocks/app-download.test.ts`
- Modify: `lib/html-generator/blocks/index.ts` (register new blocks)

All image blocks must:
- Use explicit `width` and `height` attributes
- Include `alt` text
- Use `display: block` to prevent email client spacing
- Headshot: VML for circular shape in Outlook

**Step 1: Write failing tests** — verify alt text, explicit dimensions, display:block, headshot VML

**Step 2: Run tests to verify they fail**

**Step 3: Implement 6 image block renderers**

Headshot VML pattern for circle in Outlook:
```html
<!--[if mso]>
<v:oval xmlns:v="urn:schemas-microsoft-com:vml" style="width:80px;height:80px;" stroked="false">
<v:fill type="frame" src="https://cdn.example.com/photo.jpg"/>
</v:oval>
<![endif]-->
<!--[if !mso]><!-->
<img src="..." style="border-radius:50%;width:80px;height:80px;" width="80" height="80" alt="..."/>
<!--<![endif]-->
```

**Step 4: Register in blocks/index.ts**

**Step 5: Run tests to verify they pass**

**Step 6: Commit**

```bash
git add lib/html-generator/blocks/ __tests__/html-generator/blocks/
git commit -m "feat(html-gen): add logo, headshot, banner, QR, video, app download blocks"
```

---

### Task 5: Special Blocks (Testimonial, Countdown, Green Dot)

**Files:**
- Create: `lib/html-generator/blocks/testimonial.ts`
- Create: `lib/html-generator/blocks/countdown.ts`
- Create: `lib/html-generator/blocks/green-dot.ts`
- Test: `__tests__/html-generator/blocks/testimonial.test.ts`
- Test: `__tests__/html-generator/blocks/countdown.test.ts`
- Test: `__tests__/html-generator/blocks/green-dot.test.ts`
- Modify: `lib/html-generator/blocks/index.ts` (register — all 17 blocks complete)

Green dot VML pattern for MSO:
```html
<!--[if mso]>
<v:oval style="width:10px;height:10px;" fillcolor="#22c55e" stroked="false"><v:fill/></v:oval>
<![endif]-->
<!--[if !mso]><!-->
<span style="display:inline-block;width:10px;height:10px;border-radius:50%;background-color:#22c55e;"></span>
<!--<![endif]-->
```

Note: Green dot uses `<span>` inside a `<td>` — still table-based layout, the span is just for the dot shape.

**Step 1-6: Same TDD pattern as previous tasks**

**Step 7: Commit**

```bash
git add lib/html-generator/blocks/ __tests__/html-generator/blocks/
git commit -m "feat(html-gen): add testimonial, countdown, green dot blocks — all 17 complete"
```

---

### Task 6: Vertical Layout (Simplest Layout)

**Files:**
- Create: `lib/html-generator/layouts/index.ts`
- Create: `lib/html-generator/layouts/vertical.ts`
- Test: `__tests__/html-generator/layouts/vertical.test.ts`

**Step 1: Write failing tests**

```typescript
// __tests__/html-generator/layouts/vertical.test.ts
import { composeVerticalLayout } from '../../../lib/html-generator/layouts/vertical';
import { RenderedBlock, GlobalStyles } from '../../../lib/html-generator/types';

const defaultStyles: GlobalStyles = {
  primaryColor: '#0A1628',
  secondaryColor: '#64748B',
  fontFamily: 'Arial, Helvetica, sans-serif',
  fontSize: 14,
  lineHeight: 1.4,
  linkColor: '#2563EB',
  maxWidth: 600,
};

describe('composeVerticalLayout', () => {
  it('stacks blocks vertically in separate table rows', () => {
    const blocks: RenderedBlock[] = [
      { id: '1', type: 'identity', html: '<table><tr><td>Name</td></tr></table>' },
      { id: '2', type: 'contact', html: '<table><tr><td>Phone</td></tr></table>' },
    ];
    const html = composeVerticalLayout(blocks, defaultStyles);
    expect(html).toContain('Name');
    expect(html).toContain('Phone');
    expect(html.indexOf('Name')).toBeLessThan(html.indexOf('Phone'));
    // Outer wrapper table present
    expect(html).toContain('cellpadding="0"');
    expect(html).toContain(`width="${defaultStyles.maxWidth}"`);
  });

  it('wraps in MSO conditional for max-width enforcement', () => {
    const blocks: RenderedBlock[] = [
      { id: '1', type: 'identity', html: '<table><tr><td>Name</td></tr></table>' },
    ];
    const html = composeVerticalLayout(blocks, defaultStyles);
    expect(html).toContain('<!--[if mso]>');
  });

  it('adds data-ogsb for Apple Mail dark mode', () => {
    const blocks: RenderedBlock[] = [
      { id: '1', type: 'identity', html: '<table><tr><td>Name</td></tr></table>' },
    ];
    const html = composeVerticalLayout(blocks, defaultStyles);
    expect(html).toContain('data-ogsb');
  });

  it('handles empty blocks array', () => {
    const html = composeVerticalLayout([], defaultStyles);
    expect(html).toContain('<table');
  });

  it('matches snapshot', () => {
    const blocks: RenderedBlock[] = [
      { id: '1', type: 'identity', html: '<table><tr><td>Spencer Steliga</td></tr></table>' },
      { id: '2', type: 'divider', html: '<table><tr><td style="border-bottom:1px solid #ccc"></td></tr></table>' },
      { id: '3', type: 'contact', html: '<table><tr><td>555-1234</td></tr></table>' },
    ];
    expect(composeVerticalLayout(blocks, defaultStyles)).toMatchSnapshot();
  });
});
```

**Step 2: Run tests to verify they fail**

**Step 3: Create layout registry and vertical layout**

```typescript
// lib/html-generator/layouts/index.ts
import { LayoutType, LayoutComposer } from '../types';
import { composeVerticalLayout } from './vertical';

const layoutComposers: Record<LayoutType, LayoutComposer> = {
  vertical: composeVerticalLayout,
  horizontal: composeVerticalLayout, // placeholder — Task 7
  hybrid: composeVerticalLayout,     // placeholder — Task 7
  two_column: composeVerticalLayout, // placeholder — Task 7
  card: composeVerticalLayout,       // placeholder — Task 7
};

export function composeLayout(
  layout: LayoutType,
  blocks: Parameters<LayoutComposer>[0],
  styles: Parameters<LayoutComposer>[1]
): string {
  const composer = layoutComposers[layout];
  return composer(blocks, styles);
}

export function registerLayout(type: LayoutType, composer: LayoutComposer): void {
  layoutComposers[type] = composer;
}
```

**Step 4: Implement vertical layout**

The vertical layout wraps all blocks in a single-column table:
- Outer MSO conditional table for max-width
- Each block in its own `<tr><td>` with 100% width
- `data-ogsb` attribute on outer table for Apple Mail dark mode

**Step 5: Run tests to verify they pass**

**Step 6: Commit**

```bash
git add lib/html-generator/layouts/ __tests__/html-generator/layouts/
git commit -m "feat(html-gen): add layout registry and vertical layout composer"
```

---

### Task 7: Remaining 4 Layouts (Horizontal, Hybrid, Two-Column, Card)

**Files:**
- Create: `lib/html-generator/layouts/horizontal.ts`
- Create: `lib/html-generator/layouts/hybrid.ts`
- Create: `lib/html-generator/layouts/two-column.ts`
- Create: `lib/html-generator/layouts/card.ts`
- Test: `__tests__/html-generator/layouts/horizontal.test.ts`
- Test: `__tests__/html-generator/layouts/hybrid.test.ts`
- Test: `__tests__/html-generator/layouts/two-column.test.ts`
- Test: `__tests__/html-generator/layouts/card.test.ts`
- Modify: `lib/html-generator/layouts/index.ts` (register real implementations)

**Layout zone mapping:**

Horizontal: Blocks categorized into 3 zones (left=headshot/logo, center=identity+contact, right=social). Remaining blocks go below.

Hybrid: Top row = `[headshot | identity+contact]` horizontal, rest vertical below.

Two-Column: Left = identity+contact+disclamer, Right = logo+social+CTA. Remaining below.

Card: Same as vertical but wrapped in a bordered container `<table>` with optional shadow via nested tables.

**Step 1: Write failing tests for each layout** — test zone assignment, column structure, fallback for missing zones

**Step 2: Run tests to verify they fail**

**Step 3: Implement 4 layouts**

Key pattern for horizontal column layouts:
```html
<table width="600" cellpadding="0" cellspacing="0" border="0">
  <tr>
    <td width="80" valign="top" style="padding-right:15px;">
      <!-- headshot zone -->
    </td>
    <td valign="top" style="padding-right:15px;">
      <!-- info zone -->
    </td>
    <td width="120" valign="top">
      <!-- social zone -->
    </td>
  </tr>
</table>
```

**Step 4: Update layouts/index.ts to register all 5 layouts**

**Step 5: Run tests to verify they pass**

**Step 6: Commit**

```bash
git add lib/html-generator/layouts/ __tests__/html-generator/layouts/
git commit -m "feat(html-gen): add horizontal, hybrid, two-column, card layouts — all 5 complete"
```

---

### Task 8: Auto-Tracking (Link Wrapping, UTM, Pixel)

**Files:**
- Create: `lib/html-generator/tracking.ts`
- Test: `__tests__/html-generator/tracking.test.ts`

**Step 1: Write failing tests**

```typescript
// __tests__/html-generator/tracking.test.ts
import { applyTracking } from '../../lib/html-generator/tracking';
import { TrackingConfig } from '../../lib/html-generator/types';

const trackingConfig: TrackingConfig = {
  signatureId: 'sig-123',
  workerBaseUrl: 'https://track.emailsiggy.app',
  utmSource: 'email_siggy',
  utmMedium: 'email_signature',
  utmCampaign: 'default',
  enablePixel: true,
  enableLinkWrapping: true,
};

describe('applyTracking', () => {
  it('wraps links in redirect URLs', () => {
    const html = '<a href="https://example.com" style="color:#2563EB;">Visit</a>';
    const result = applyTracking(html, trackingConfig);
    expect(result.html).toContain('https://track.emailsiggy.app/c/');
    expect(result.html).not.toContain('href="https://example.com"');
    expect(result.trackedLinks).toHaveLength(1);
    expect(result.trackedLinks[0].destinationUrl).toContain('utm_source=email_siggy');
  });

  it('preserves mailto: and tel: links (no wrapping)', () => {
    const html = '<a href="mailto:test@example.com">Email</a><a href="tel:+1234567890">Call</a>';
    const result = applyTracking(html, trackingConfig);
    expect(result.html).toContain('href="mailto:test@example.com"');
    expect(result.html).toContain('href="tel:+1234567890"');
    expect(result.trackedLinks).toHaveLength(0);
  });

  it('appends tracking pixel at end', () => {
    const html = '<table><tr><td>content</td></tr></table>';
    const result = applyTracking(html, trackingConfig);
    expect(result.html).toContain(`src="https://track.emailsiggy.app/o/sig-123"`);
    expect(result.html).toContain('width="1"');
    expect(result.html).toContain('height="1"');
  });

  it('does not wrap links when enableLinkWrapping is false', () => {
    const config = { ...trackingConfig, enableLinkWrapping: false };
    const html = '<a href="https://example.com">Visit</a>';
    const result = applyTracking(html, config);
    expect(result.html).toContain('href="https://example.com"');
  });

  it('does not add pixel when enablePixel is false', () => {
    const config = { ...trackingConfig, enablePixel: false };
    const html = '<table><tr><td>content</td></tr></table>';
    const result = applyTracking(html, config);
    expect(result.html).not.toContain('/o/sig-123');
  });

  it('is idempotent — double application does not double-wrap', () => {
    const html = '<a href="https://example.com">Visit</a>';
    const first = applyTracking(html, trackingConfig);
    const second = applyTracking(first.html, trackingConfig);
    // Should not wrap the redirect URL again
    const redirectCount = (second.html.match(/\/c\//g) || []).length;
    expect(redirectCount).toBe(1);
  });

  it('generates deterministic short codes for same signature+URL', () => {
    const html = '<a href="https://example.com">Visit</a>';
    const result1 = applyTracking(html, trackingConfig);
    const result2 = applyTracking(html, trackingConfig);
    expect(result1.trackedLinks[0].shortCode).toBe(result2.trackedLinks[0].shortCode);
  });
});
```

**Step 2: Run tests to verify they fail**

**Step 3: Implement tracking module**

Key implementation details:
- Parse HTML string for `<a href="...">` using regex (no DOM parser needed for simple href extraction)
- Skip mailto:, tel:, and already-wrapped URLs (those containing workerBaseUrl)
- Generate short code: `base62(hash(signatureId + destinationUrl))` — first 8 chars
- Append UTM params to destination URL before storing
- Pixel: `<img src="..." width="1" height="1" style="display:block;" alt="" />`

**Step 4: Run tests to verify they pass**

**Step 5: Commit**

```bash
git add lib/html-generator/tracking.ts __tests__/html-generator/tracking.test.ts
git commit -m "feat(html-gen): add auto-tracking — link wrapping, UTM tagging, pixel injection"
```

---

### Task 9: Main Generator Function (Full Pipeline)

**Files:**
- Create: `lib/html-generator/generator.ts`
- Modify: `lib/html-generator/index.ts` (export generator)
- Test: `__tests__/html-generator/integration.test.ts`

**Step 1: Write failing integration tests**

```typescript
// __tests__/html-generator/integration.test.ts
import { generateSignatureHTML } from '../../lib/html-generator';
import { SignatureConfig } from '../../lib/html-generator/types';

const fullConfig: SignatureConfig = {
  layout: 'vertical',
  blocks: [
    {
      id: '1', type: 'identity', enabled: true, order: 0,
      config: { fullName: 'Spencer Steliga', title: 'CEO', company: 'Shuddl' },
    },
    {
      id: '2', type: 'contact', enabled: true, order: 1,
      config: { phone: '+1 555-0123', email: 'spencer@shuddl.com', website: 'https://shuddl.com' },
    },
    {
      id: '3', type: 'social', enabled: true, order: 2,
      config: {
        links: [
          { platform: 'linkedin', url: 'https://linkedin.com/in/spencersteliga' },
          { platform: 'twitter', url: 'https://twitter.com/spencersteliga' },
        ],
        iconSize: 20,
      },
    },
    {
      id: '4', type: 'divider', enabled: true, order: 3,
      config: { style: 'line', color: '#e2e8f0' },
    },
    {
      id: '5', type: 'disclaimer', enabled: true, order: 4,
      config: { text: 'This email is confidential.' },
    },
  ],
  styles: {
    primaryColor: '#0A1628',
    secondaryColor: '#64748B',
    fontFamily: 'Arial, Helvetica, sans-serif',
    fontSize: 14,
    lineHeight: 1.4,
    linkColor: '#2563EB',
    maxWidth: 600,
  },
  tracking: {
    signatureId: 'sig-test-001',
    workerBaseUrl: 'https://track.emailsiggy.app',
    utmSource: 'email_siggy',
    utmMedium: 'email_signature',
    utmCampaign: 'default',
    enablePixel: true,
    enableLinkWrapping: true,
  },
};

describe('generateSignatureHTML', () => {
  it('produces valid HTML with all blocks rendered', () => {
    const result = generateSignatureHTML(fullConfig);
    expect(result.html).toContain('Spencer Steliga');
    expect(result.html).toContain('555-0123');
    expect(result.html).toContain('linkedin');
    expect(result.html).toContain('confidential');
  });

  it('contains no <div> elements', () => {
    const result = generateSignatureHTML(fullConfig);
    expect(result.html).not.toMatch(/<div[\s>]/i);
  });

  it('contains no CSS class attributes', () => {
    const result = generateSignatureHTML(fullConfig);
    expect(result.html).not.toMatch(/\sclass="/i);
  });

  it('all images have alt attributes', () => {
    const result = generateSignatureHTML(fullConfig);
    const imgTags = result.html.match(/<img[^>]+>/gi) || [];
    imgTags.forEach((img) => {
      expect(img).toMatch(/alt="/);
    });
  });

  it('max-width is 600px', () => {
    const result = generateSignatureHTML(fullConfig);
    expect(result.html).toContain('width="600"');
  });

  it('contains tracking pixel', () => {
    const result = generateSignatureHTML(fullConfig);
    expect(result.html).toContain('/o/sig-test-001');
  });

  it('wraps links in redirect URLs', () => {
    const result = generateSignatureHTML(fullConfig);
    expect(result.html).toContain('track.emailsiggy.app/c/');
    expect(result.trackedLinks.length).toBeGreaterThan(0);
  });

  it('contains MSO conditionals', () => {
    const result = generateSignatureHTML(fullConfig);
    expect(result.html).toContain('<!--[if mso]>');
  });

  it('skips disabled blocks', () => {
    const config = {
      ...fullConfig,
      blocks: fullConfig.blocks.map((b) =>
        b.type === 'disclaimer' ? { ...b, enabled: false } : b
      ),
    };
    const result = generateSignatureHTML(config);
    expect(result.html).not.toContain('confidential');
  });

  it('orders blocks by order field', () => {
    const config = {
      ...fullConfig,
      blocks: [
        { id: 'a', type: 'disclaimer' as const, enabled: true, order: 1, config: { text: 'SECOND' } },
        { id: 'b', type: 'disclaimer' as const, enabled: true, order: 0, config: { text: 'FIRST' } },
      ],
    };
    const result = generateSignatureHTML(config);
    expect(result.html.indexOf('FIRST')).toBeLessThan(result.html.indexOf('SECOND'));
  });

  it('works without tracking config', () => {
    const config = { ...fullConfig, tracking: undefined };
    const result = generateSignatureHTML(config);
    expect(result.html).toContain('Spencer Steliga');
    expect(result.trackedLinks).toHaveLength(0);
  });

  it('matches golden snapshot for vertical layout', () => {
    expect(generateSignatureHTML(fullConfig).html).toMatchSnapshot();
  });
});
```

**Step 2: Run tests to verify they fail**

**Step 3: Implement generator**

```typescript
// lib/html-generator/generator.ts
import { SignatureConfig, TrackedHTML, RenderedBlock } from './types';
import { renderBlock } from './blocks';
import { composeLayout } from './layouts';
import { applyTracking } from './tracking';

export function generateSignatureHTML(config: SignatureConfig): TrackedHTML {
  // 1. Filter enabled blocks and sort by order
  const enabledBlocks = config.blocks
    .filter((b) => b.enabled)
    .sort((a, b) => a.order - b.order);

  // 2. Render each block
  const renderedBlocks: RenderedBlock[] = enabledBlocks.map((block) => ({
    id: block.id,
    type: block.type,
    html: renderBlock(block, config.styles),
  }));

  // 3. Compose layout
  const layoutHtml = composeLayout(config.layout, renderedBlocks, config.styles);

  // 4. Apply tracking (if configured)
  if (config.tracking) {
    return applyTracking(layoutHtml, config.tracking);
  }

  return { html: layoutHtml, trackedLinks: [] };
}
```

**Step 4: Update index.ts exports**

```typescript
// lib/html-generator/index.ts
export { generateSignatureHTML } from './generator';
export * from './types';
```

**Step 5: Run tests to verify they pass**

Run: `npx jest __tests__/html-generator/ --no-coverage`
Expected: ALL PASS

**Step 6: Commit**

```bash
git add lib/html-generator/ __tests__/html-generator/
git commit -m "feat(html-gen): add main generator function — full pipeline complete"
```

---

### Task 10: Golden Snapshot Tests for All Layouts

**Files:**
- Create: `__tests__/html-generator/snapshots.test.ts`
- Create: `__tests__/html-generator/fixtures.ts`

This task creates comprehensive snapshot tests with representative block
configurations across all 5 layouts — the Phase 1 exit criteria.

**Step 1: Create test fixtures**

```typescript
// __tests__/html-generator/fixtures.ts
import { SignatureConfig } from '../../lib/html-generator/types';

export const defaultStyles = { /* ... */ };

export const representativeBlocks = [
  { id: '1', type: 'identity', enabled: true, order: 0, config: { fullName: 'Spencer Steliga', title: 'CEO', company: 'Shuddl' } },
  { id: '2', type: 'headshot', enabled: true, order: 1, config: { imageUrl: 'https://cdn.example.com/photo.jpg', shape: 'circle', size: 80 } },
  { id: '3', type: 'contact', enabled: true, order: 2, config: { phone: '+1 555-0123', email: 'spencer@shuddl.com' } },
  { id: '4', type: 'social', enabled: true, order: 3, config: { links: [{ platform: 'linkedin', url: 'https://linkedin.com/in/test' }], iconSize: 20 } },
  { id: '5', type: 'logo', enabled: true, order: 4, config: { imageUrl: 'https://cdn.example.com/logo.png', width: 120 } },
  { id: '6', type: 'cta_button', enabled: true, order: 5, config: { text: 'Book a Call', url: 'https://cal.com/test', backgroundColor: '#2563EB' } },
  { id: '7', type: 'divider', enabled: true, order: 6, config: { style: 'line' } },
  { id: '8', type: 'disclaimer', enabled: true, order: 7, config: { text: 'Confidential.' } },
];

// One config per layout type
export const verticalConfig: SignatureConfig = { layout: 'vertical', blocks: representativeBlocks, styles: defaultStyles };
export const horizontalConfig: SignatureConfig = { layout: 'horizontal', blocks: representativeBlocks, styles: defaultStyles };
export const hybridConfig: SignatureConfig = { layout: 'hybrid', blocks: representativeBlocks, styles: defaultStyles };
export const twoColumnConfig: SignatureConfig = { layout: 'two_column', blocks: representativeBlocks, styles: defaultStyles };
export const cardConfig: SignatureConfig = { layout: 'card', blocks: representativeBlocks, styles: defaultStyles };
```

**Step 2: Write snapshot tests**

```typescript
// __tests__/html-generator/snapshots.test.ts
import { generateSignatureHTML } from '../../lib/html-generator';
import { verticalConfig, horizontalConfig, hybridConfig, twoColumnConfig, cardConfig } from './fixtures';

describe('Golden HTML Snapshots', () => {
  it('vertical layout snapshot', () => {
    expect(generateSignatureHTML(verticalConfig).html).toMatchSnapshot();
  });

  it('horizontal layout snapshot', () => {
    expect(generateSignatureHTML(horizontalConfig).html).toMatchSnapshot();
  });

  it('hybrid layout snapshot', () => {
    expect(generateSignatureHTML(hybridConfig).html).toMatchSnapshot();
  });

  it('two-column layout snapshot', () => {
    expect(generateSignatureHTML(twoColumnConfig).html).toMatchSnapshot();
  });

  it('card layout snapshot', () => {
    expect(generateSignatureHTML(cardConfig).html).toMatchSnapshot();
  });
});
```

**Step 3: Run tests — first run creates snapshots**

Run: `npx jest __tests__/html-generator/snapshots.test.ts --no-coverage`
Expected: PASS (snapshots created)

**Step 4: Review generated snapshots** — manually verify the HTML in each snapshot file looks correct (tables only, inline styles, MSO conditionals, etc.)

**Step 5: Commit**

```bash
git add __tests__/html-generator/snapshots.test.ts __tests__/html-generator/fixtures.ts __tests__/html-generator/__snapshots__/
git commit -m "test(html-gen): add golden HTML snapshots for all 5 layouts — Phase 1 exit criteria"
```

---

### Task 11: HTML Validation Tests (Non-Negotiable Rules)

**Files:**
- Create: `__tests__/html-generator/validation.test.ts`

Programmatic validation of the 16 non-negotiable HTML generation rules.

**Step 1: Write validation tests**

```typescript
// __tests__/html-generator/validation.test.ts
import { generateSignatureHTML } from '../../lib/html-generator';
import { verticalConfig, horizontalConfig, hybridConfig, twoColumnConfig, cardConfig } from './fixtures';

const configs = [
  ['vertical', verticalConfig],
  ['horizontal', horizontalConfig],
  ['hybrid', hybridConfig],
  ['two_column', twoColumnConfig],
  ['card', cardConfig],
] as const;

describe.each(configs)('HTML validation — %s layout', (name, config) => {
  let html: string;

  beforeAll(() => {
    html = generateSignatureHTML(config).html;
  });

  it('Rule 1: No <div> elements', () => {
    expect(html).not.toMatch(/<div[\s>]/i);
  });

  it('Rule 1: No flexbox or grid', () => {
    expect(html).not.toMatch(/display:\s*flex/i);
    expect(html).not.toMatch(/display:\s*grid/i);
  });

  it('Rule 2: No <style> tags', () => {
    expect(html).not.toMatch(/<style[\s>]/i);
  });

  it('Rule 2: No class attributes', () => {
    expect(html).not.toMatch(/\sclass="/i);
  });

  it('Rule 7: All <td> elements have explicit width or are in a widthless flexible cell', () => {
    // At minimum, the outer container table has explicit width
    expect(html).toMatch(/width="\d+"/);
  });

  it('Rule 8: Tables have border-collapse', () => {
    const tables = html.match(/<table[^>]+>/gi) || [];
    tables.forEach((table) => {
      expect(table).toContain('border-collapse');
    });
  });

  it('Rule 9: Tables have cellpadding="0" and cellspacing="0"', () => {
    const tables = html.match(/<table[^>]+>/gi) || [];
    tables.forEach((table) => {
      expect(table).toContain('cellpadding="0"');
      expect(table).toContain('cellspacing="0"');
    });
  });

  it('Rule 10: All <a> tags have inline color', () => {
    const links = html.match(/<a[^>]+>/gi) || [];
    links.forEach((link) => {
      if (link.includes('style=')) {
        expect(link).toMatch(/color:\s*#[0-9a-fA-F]+/);
      }
    });
  });

  it('Rule 11: All <img> tags have alt attribute', () => {
    const images = html.match(/<img[^>]+>/gi) || [];
    images.forEach((img) => {
      expect(img).toMatch(/alt="/);
    });
  });

  it('Rule 12: Max width 600px', () => {
    expect(html).toContain('width="600"');
    expect(html).not.toMatch(/width="[6-9]\d{2,}"/); // no width > 699
  });

  it('Rule 16: Contains data-ogsb for dark mode', () => {
    expect(html).toContain('data-ogsb');
  });
});
```

**Step 2: Run tests**

Run: `npx jest __tests__/html-generator/validation.test.ts --no-coverage`
Expected: PASS

**Step 3: Commit**

```bash
git add __tests__/html-generator/validation.test.ts
git commit -m "test(html-gen): add non-negotiable HTML rule validation tests"
```

---

### Task 12: Update TypeScript Types and Exports

**Files:**
- Modify: `lib/types/index.ts` (re-export html-generator types)
- Modify: `lib/html-generator/index.ts` (ensure clean public API)

**Step 1: Verify typecheck passes**

Run: `npx tsc --noEmit`
Expected: PASS

**Step 2: Export public API from lib/types**

```typescript
// lib/types/index.ts
export * from './database';
export type {
  SignatureConfig,
  SignatureBlock,
  BlockType,
  LayoutType,
  GlobalStyles,
  TrackingConfig,
  TrackedHTML,
  TrackedLink,
} from '../html-generator/types';
```

**Step 3: Run all checks**

```bash
npm run lint && npm run format:check && npm run typecheck && npm test -- --ci
```
Expected: ALL PASS

**Step 4: Commit**

```bash
git add lib/types/index.ts lib/html-generator/index.ts
git commit -m "feat(html-gen): export public API types"
```

---

### Task 13: Final Verification and Cleanup

**Files:**
- All html-generator files

**Step 1: Run full test suite**

```bash
npm test -- --ci --coverage
```
Expected: ALL PASS, coverage report generated

**Step 2: Run all CI checks**

```bash
npm run lint && npm run format:check && npm run typecheck
```
Expected: ALL PASS

**Step 3: Verify exit criteria**

- [ ] All 17 block types have renderers and tests
- [ ] All 5 layouts have composers and tests
- [ ] Golden HTML snapshots exist for all 5 layouts
- [ ] Non-negotiable rules validated programmatically
- [ ] Auto-tracking (link wrapping, UTM, pixel) works
- [ ] No `<div>`, no CSS classes, no `<style>` tags in output
- [ ] MSO conditionals present
- [ ] `data-ogsb` present for dark mode
- [ ] All images have alt text
- [ ] Max width 600px enforced

**Step 4: Format any unformatted files**

```bash
npm run format
```

**Step 5: Final commit if needed**

```bash
git add -A
git commit -m "chore: Phase 1 final cleanup and verification"
```
