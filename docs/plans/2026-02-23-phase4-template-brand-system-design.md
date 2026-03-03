# Phase 4: Template + Brand System Design

## Goal

Users can browse a gallery of professionally designed email signature templates, preview them, and apply them instantly. Premium templates are gated by plan. Users can customize brand colors and fonts through an intuitive brand editor. Exit criteria from AGENTS.md: **"Template apply/edit/save works with plan restrictions."**

## Architecture

Templates are stored as seed data in the `templates` table (already exists in schema). Each template is a complete `SignatureConfig` (blocks + styles + layout). The gallery is a client-side screen that fetches templates from Supabase, shows previews, and applies them by creating a new signature from the template config. Plan gating checks the user's `plan` field from the `profiles` table before allowing premium template use.

```
User opens Template Gallery
  → App fetches templates from Supabase (cached locally)
  → Gallery shows templates grouped by category
  → Premium templates show lock badge
  → User taps template → full-screen preview
  → "Use This Template" button:
      1. Check user plan vs template.is_premium
      2. If gated → show upgrade prompt
      3. If allowed → create new signature from template config
      4. Navigate to editor for customization
```

---

## Template Data Model

The `templates` table already exists in the initial schema:

```sql
CREATE TABLE templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  industry TEXT,
  config JSONB NOT NULL,       -- Full SignatureConfig
  preview_url TEXT,
  is_premium BOOLEAN DEFAULT false,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);
```

### Template Categories

| Category | Description | Free / Premium Mix |
|----------|------------|-------------------|
| `professional` | Clean corporate looks | 2 free, 2 premium |
| `creative` | Colorful, design-forward | 1 free, 2 premium |
| `minimal` | Ultra-simple, text-focused | 2 free, 1 premium |
| `bold` | Strong colors, prominent branding | 1 free, 2 premium |

**Total: 13 templates (6 free, 7 premium)**

Each template config includes:
- A set of pre-configured blocks (identity, contact, social, etc.)
- Layout choice (vertical, horizontal, hybrid, two_column, or card)
- GlobalStyles with curated color palette and font pairing

---

## Plan Gating

### Plan Store

```typescript
// lib/stores/plan.ts
interface PlanStore {
  plan: 'free' | 'pro' | 'business' | 'enterprise';
  isLoading: boolean;
  loadPlan: () => Promise<void>;
  canAccessPremium: () => boolean;
}
```

- Reads from `profiles.plan` via Supabase
- `canAccessPremium()` returns `true` for pro, business, enterprise
- No RevenueCat integration yet (Phase 12) — just reads database field
- The `plan` field already exists in profiles table with CHECK constraint

### Gating Behavior

- Free templates: available to everyone
- Premium templates: shown in gallery with lock icon overlay
- Tapping a premium template as free user → modal with:
  - Template preview
  - "Upgrade to Pro to unlock this template"
  - "Browse Free Templates" button
- No hard block — users can see all templates, just can't apply premium ones

---

## Brand Editor

### Color Customization

Extend the existing Style Panel in the editor with a dedicated brand section:

- **Primary Color**: Color picker with hex input (maps to `styles.primaryColor`)
- **Secondary Color**: Color picker (maps to `styles.secondaryColor`)
- **Link Color**: Color picker (maps to `styles.linkColor`)
- **Preset Palettes**: 8 curated color combinations users can tap to apply instantly

### Font Customization

Email-safe font picker (limited to fonts that render consistently across email clients):

| Font | Category |
|------|----------|
| Arial, Helvetica, sans-serif | Sans-serif (default) |
| Georgia, 'Times New Roman', serif | Serif |
| 'Trebuchet MS', Helvetica, sans-serif | Sans-serif |
| Verdana, Geneva, sans-serif | Sans-serif |
| 'Courier New', Courier, monospace | Monospace |
| Tahoma, Geneva, sans-serif | Sans-serif |

### Preset Color Palettes

```typescript
const BRAND_PALETTES = [
  { name: 'Ocean', primary: '#0EA5E9', secondary: '#64748B', link: '#0284C7' },
  { name: 'Forest', primary: '#059669', secondary: '#6B7280', link: '#047857' },
  { name: 'Sunset', primary: '#F97316', secondary: '#78716C', link: '#EA580C' },
  { name: 'Berry', primary: '#A855F7', secondary: '#6B7280', link: '#9333EA' },
  { name: 'Coral', primary: '#F43F5E', secondary: '#71717A', link: '#E11D48' },
  { name: 'Midnight', primary: '#1E293B', secondary: '#64748B', link: '#3B82F6' },
  { name: 'Gold', primary: '#D97706', secondary: '#78716C', link: '#B45309' },
  { name: 'Slate', primary: '#475569', secondary: '#94A3B8', link: '#334155' },
];
```

---

## Template Gallery UI

### Screen: Template Gallery (`app/(tabs)/templates.tsx`)

New tab in the main tab navigator:

- **Header**: "Templates" title
- **Category Filters**: Horizontal pill tabs (All, Professional, Creative, Minimal, Bold)
- **Template Grid**: 2-column grid of template cards
  - Card shows: template name, category tag, mini-preview (colored blocks representation), premium badge if applicable
- **Pull to refresh**: Re-fetches templates

### Screen: Template Preview (`app/template/[id].tsx`)

Full-screen preview when tapping a template:

- **Header**: Template name + category
- **Preview Area**: Rendered signature HTML in WebView (same as editor preview)
- **Details**: Layout type, number of blocks, color palette swatches
- **Action Button**: "Use This Template" (or "Upgrade to Unlock" for premium)
- **Back Button**: Return to gallery

---

## Template Store

```typescript
// lib/stores/templates.ts
interface TemplateStore {
  templates: Template[];
  isLoading: boolean;
  error: string | null;
  selectedCategory: string | null;
  loadTemplates: () => Promise<void>;
  filteredTemplates: () => Template[];
  setCategory: (category: string | null) => void;
  applyTemplate: (templateId: string) => Promise<string>; // returns new signature id
}
```

`applyTemplate`:
1. Finds template by ID
2. Checks plan gating
3. Creates new signature with template name
4. Copies template config into signature
5. Returns signature ID for navigation to editor

---

## Template Seed Data

A Supabase migration populates the templates table with 13 starter templates. Each template is a complete `SignatureConfig` with realistic placeholder content:

- Identity blocks use placeholder names like "Alex Thompson"
- Contact blocks use placeholder emails/phones
- Social links use placeholder URLs
- Colors and fonts are curated per template style

This is seed data, not user-editable — templates are read-only. Users apply them to create new signatures, then customize from there.

---

## Navigation Changes

```
Current tabs: Signatures | Editor
New tabs:     Signatures | Templates | Editor (hidden)
```

- Add "Templates" as a new tab between Signatures and any future tabs
- Template gallery is always accessible
- Tapping "Use This Template" creates a signature and opens the editor

---

## Scope Boundaries

### In Scope
- Template types and store
- Template gallery screen with category filtering
- Template preview screen with HTML rendering
- Plan store reading from profiles.plan
- Premium template gating with upgrade prompt
- Template seed migration (13 templates)
- Brand editor (color pickers + font picker)
- Preset color palettes
- Email-safe font selector

### Out of Scope (Later Phases)
- RevenueCat subscription management (Phase 12)
- Custom template creation by users
- Template sharing/marketplace
- Organization brand kit enforcement (Phase 11)
- AI-generated templates
- Industry-specific template recommendations
- Template analytics (which templates are most popular)

---

## Success Criteria

1. Template gallery shows 13 templates across 4 categories
2. Category filter correctly shows/hides templates
3. Template preview renders the signature HTML accurately
4. Free users can apply free templates
5. Free users see upgrade prompt for premium templates
6. Pro/business/enterprise users can apply any template
7. Applied template creates new signature with correct config
8. Brand editor allows customizing primary, secondary, link colors
9. Preset palettes apply all three colors at once
10. Font picker shows 6 email-safe fonts
11. All changes persist through save flow
