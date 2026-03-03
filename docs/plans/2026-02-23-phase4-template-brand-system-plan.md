# Phase 4: Template + Brand System Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Users browse a template gallery, preview templates, apply them (with plan gating for premium), and customize brand colors/fonts with preset palettes.

**Architecture:** Templates are stored in the existing `templates` table as complete `SignatureConfig` JSONB. A plan store reads the user's subscription tier from `profiles.plan`. The template store fetches templates from Supabase, filters by category, and creates signatures from template configs. The StylePanel is enhanced with preset color palettes.

**Tech Stack:** React Native + Expo Router, Zustand, Supabase, React Native Paper (MD3), @gorhom/bottom-sheet

---

### Task 1: Template Types

**Files:**
- Create: `lib/types/template.ts`
- Test: `__tests__/types/template.test.ts`

**Step 1: Write the failing test**

```typescript
// __tests__/types/template.test.ts
import type { Template, TemplateCategory } from '../../lib/types/template';

describe('Template types', () => {
  it('should define Template with required fields', () => {
    const template: Template = {
      id: 'professional-classic',
      name: 'Classic Professional',
      category: 'professional',
      industry: null,
      config: {
        layout: 'vertical',
        blocks: [],
        styles: {
          primaryColor: '#0A1628',
          secondaryColor: '#64748B',
          fontFamily: 'Arial, Helvetica, sans-serif',
          fontSize: 14,
          lineHeight: 1.4,
          linkColor: '#2563EB',
          maxWidth: 600,
        },
      },
      previewUrl: null,
      isPremium: false,
      sortOrder: 0,
    };
    expect(template.id).toBe('professional-classic');
    expect(template.category).toBe('professional');
  });

  it('should define all template categories', () => {
    const categories: TemplateCategory[] = ['professional', 'creative', 'minimal', 'bold'];
    expect(categories).toHaveLength(4);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/types/template.test.ts --no-coverage`
Expected: FAIL — cannot find module `../../lib/types/template`

**Step 3: Write the implementation**

```typescript
// lib/types/template.ts
import type { SignatureConfig } from '../html-generator/types';

export type TemplateCategory = 'professional' | 'creative' | 'minimal' | 'bold';

export interface Template {
  id: string;
  name: string;
  category: TemplateCategory;
  industry: string | null;
  config: SignatureConfig;
  previewUrl: string | null;
  isPremium: boolean;
  sortOrder: number;
}

export type UserPlan = 'free' | 'pro' | 'business' | 'enterprise';
```

**Step 4: Run test to verify it passes**

Run: `npx jest __tests__/types/template.test.ts --no-coverage`
Expected: PASS

**Step 5: Commit**

```bash
git add lib/types/template.ts __tests__/types/template.test.ts
git commit -m "feat(templates): add template and plan types"
```

---

### Task 2: Brand Constants (Preset Palettes + Email-Safe Fonts)

**Files:**
- Create: `lib/constants/brand.ts`
- Test: `__tests__/constants/brand.test.ts`

**Step 1: Write the failing test**

```typescript
// __tests__/constants/brand.test.ts
import { BRAND_PALETTES, EMAIL_SAFE_FONTS } from '../../lib/constants/brand';

describe('Brand constants', () => {
  it('should define 8 brand palettes', () => {
    expect(BRAND_PALETTES).toHaveLength(8);
  });

  it('each palette should have name, primary, secondary, and link colors', () => {
    for (const palette of BRAND_PALETTES) {
      expect(palette.name).toBeTruthy();
      expect(palette.primary).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(palette.secondary).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(palette.link).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
  });

  it('should define email-safe fonts', () => {
    expect(EMAIL_SAFE_FONTS.length).toBeGreaterThanOrEqual(5);
  });

  it('each font should have label and value', () => {
    for (const font of EMAIL_SAFE_FONTS) {
      expect(font.label).toBeTruthy();
      expect(font.value).toBeTruthy();
    }
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/constants/brand.test.ts --no-coverage`
Expected: FAIL — cannot find module

**Step 3: Write the implementation**

```typescript
// lib/constants/brand.ts

export interface BrandPalette {
  name: string;
  primary: string;
  secondary: string;
  link: string;
}

export const BRAND_PALETTES: BrandPalette[] = [
  { name: 'Ocean', primary: '#0EA5E9', secondary: '#64748B', link: '#0284C7' },
  { name: 'Forest', primary: '#059669', secondary: '#6B7280', link: '#047857' },
  { name: 'Sunset', primary: '#F97316', secondary: '#78716C', link: '#EA580C' },
  { name: 'Berry', primary: '#A855F7', secondary: '#6B7280', link: '#9333EA' },
  { name: 'Coral', primary: '#F43F5E', secondary: '#71717A', link: '#E11D48' },
  { name: 'Midnight', primary: '#1E293B', secondary: '#64748B', link: '#3B82F6' },
  { name: 'Gold', primary: '#D97706', secondary: '#78716C', link: '#B45309' },
  { name: 'Slate', primary: '#475569', secondary: '#94A3B8', link: '#334155' },
];

export interface EmailFont {
  label: string;
  value: string;
}

export const EMAIL_SAFE_FONTS: EmailFont[] = [
  { label: 'Arial', value: 'Arial, Helvetica, sans-serif' },
  { label: 'Georgia', value: "Georgia, 'Times New Roman', serif" },
  { label: 'Trebuchet', value: "'Trebuchet MS', Helvetica, sans-serif" },
  { label: 'Verdana', value: 'Verdana, Geneva, sans-serif' },
  { label: 'Courier', value: "'Courier New', Courier, monospace" },
  { label: 'Tahoma', value: 'Tahoma, Geneva, sans-serif' },
];
```

**Step 4: Run test to verify it passes**

Run: `npx jest __tests__/constants/brand.test.ts --no-coverage`
Expected: PASS

**Step 5: Commit**

```bash
git add lib/constants/brand.ts __tests__/constants/brand.test.ts
git commit -m "feat(brand): add preset color palettes and email-safe fonts"
```

---

### Task 3: Template Seed Data

**Files:**
- Create: `lib/templates/seed-data.ts`
- Test: `__tests__/templates/seed-data.test.ts`

**Context:** 13 templates (6 free, 7 premium) across 4 categories. Each template is a complete `SignatureConfig` with realistic placeholder blocks, curated colors, and specific layout.

**Step 1: Write the failing test**

```typescript
// __tests__/templates/seed-data.test.ts
import { SEED_TEMPLATES } from '../../lib/templates/seed-data';
import type { TemplateCategory } from '../../lib/types/template';

describe('Template seed data', () => {
  it('should contain 13 templates', () => {
    expect(SEED_TEMPLATES).toHaveLength(13);
  });

  it('should have 6 free and 7 premium templates', () => {
    const free = SEED_TEMPLATES.filter((t) => !t.isPremium);
    const premium = SEED_TEMPLATES.filter((t) => t.isPremium);
    expect(free).toHaveLength(6);
    expect(premium).toHaveLength(7);
  });

  it('should cover all 4 categories', () => {
    const categories = new Set(SEED_TEMPLATES.map((t) => t.category));
    expect(categories).toEqual(new Set(['professional', 'creative', 'minimal', 'bold']));
  });

  it('each template should have unique id', () => {
    const ids = SEED_TEMPLATES.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('each template should have at least 2 blocks', () => {
    for (const template of SEED_TEMPLATES) {
      expect(template.config.blocks.length).toBeGreaterThanOrEqual(2);
    }
  });

  it('each template should have valid layout', () => {
    const validLayouts = ['vertical', 'horizontal', 'hybrid', 'two_column', 'card'];
    for (const template of SEED_TEMPLATES) {
      expect(validLayouts).toContain(template.config.layout);
    }
  });

  it('each template should have valid styles', () => {
    for (const template of SEED_TEMPLATES) {
      expect(template.config.styles.primaryColor).toBeTruthy();
      expect(template.config.styles.fontFamily).toBeTruthy();
      expect(template.config.styles.fontSize).toBeGreaterThan(0);
    }
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/templates/seed-data.test.ts --no-coverage`
Expected: FAIL — cannot find module

**Step 3: Write the implementation**

Create `lib/templates/seed-data.ts` with 13 `Template` objects. Each template has:
- Unique string ID (e.g., `professional-classic`, `creative-vibrant`)
- Name, category, isPremium, sortOrder
- Full `SignatureConfig` with:
  - Layout choice appropriate to the style
  - Pre-configured blocks (identity, contact, social, divider minimum; some include logo, headshot, cta_button, disclaimer)
  - Curated `GlobalStyles` with specific colors and font
  - Placeholder content in blocks (e.g., fullName: "Alex Thompson", company: "Acme Corp")

**Template list:**

| ID | Name | Category | Premium | Layout | Key Blocks |
|----|------|----------|---------|--------|------------|
| `professional-classic` | Classic Professional | professional | No | vertical | identity, contact, social, divider |
| `professional-executive` | Executive Suite | professional | Yes | two_column | headshot, identity, contact, social, divider, disclaimer |
| `professional-corporate` | Corporate Clean | professional | No | horizontal | logo, identity, contact, divider |
| `professional-consultant` | Consultant Pro | professional | Yes | hybrid | headshot, identity, contact, cta_button, social |
| `creative-vibrant` | Vibrant Creative | creative | No | vertical | identity, contact, social, banner, green_dot |
| `creative-designer` | Designer Showcase | creative | Yes | card | headshot, identity, contact, social, cta_button |
| `creative-studio` | Studio Style | creative | Yes | two_column | logo, identity, contact, social, announcement |
| `minimal-clean` | Clean Minimal | minimal | No | vertical | identity, contact, divider |
| `minimal-modern` | Modern Minimal | minimal | No | vertical | identity, contact, social |
| `minimal-elegant` | Elegant Minimal | minimal | Yes | horizontal | identity, contact, disclaimer |
| `bold-impact` | Bold Impact | bold | No | vertical | identity, contact, social, cta_button, divider |
| `bold-enterprise` | Enterprise Bold | bold | Yes | hybrid | logo, identity, contact, social, cta_button, banner |
| `bold-startup` | Startup Bold | bold | Yes | card | headshot, identity, contact, social, cta_button, green_dot |

**Step 4: Run test to verify it passes**

Run: `npx jest __tests__/templates/seed-data.test.ts --no-coverage`
Expected: PASS

**Step 5: Commit**

```bash
git add lib/templates/seed-data.ts __tests__/templates/seed-data.test.ts
git commit -m "feat(templates): add 13 template seed data configs"
```

---

### Task 4: Template Seed Migration

**Files:**
- Create: `supabase/migrations/20260223100000_seed_templates.sql`

**Context:** The `templates` table already exists from the initial schema migration. This migration populates it with the 13 seed templates. The config JSONB matches exactly what `lib/templates/seed-data.ts` defines.

**Step 1: Write the migration**

```sql
-- Seed 13 starter templates for the template gallery
-- Config JSONB matches SignatureConfig type exactly

INSERT INTO templates (id, name, category, industry, config, is_premium, sort_order) VALUES
('professional-classic', 'Classic Professional', 'professional', NULL, '<config_json>', false, 1),
('professional-executive', 'Executive Suite', 'professional', NULL, '<config_json>', true, 2),
-- ... (all 13 templates with full config JSONB)
ON CONFLICT (id) DO NOTHING;
```

Note: The actual config JSON in the migration must match the seed-data.ts configs exactly. The implementer should generate these from the seed data.

**Step 2: Commit**

```bash
git add supabase/migrations/20260223100000_seed_templates.sql
git commit -m "feat(templates): add seed migration for 13 starter templates"
```

---

### Task 5: Plan Store

**Files:**
- Create: `lib/stores/plan.ts`
- Test: `__tests__/stores/plan.test.ts`

**Context:** Reads `profiles.plan` from Supabase to determine user tier. The `profiles` table has `plan TEXT DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'business', 'enterprise'))`.

**Step 1: Write the failing test**

```typescript
// __tests__/stores/plan.test.ts
import { usePlanStore } from '../../lib/stores/plan';
import { supabase } from '../../lib/supabase';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    from: jest.fn(),
    auth: { getUser: jest.fn() },
  },
}));

describe('Plan store', () => {
  beforeEach(() => {
    usePlanStore.setState({ plan: 'free', isLoading: false, error: null });
  });

  it('should initialize with free plan', () => {
    const state = usePlanStore.getState();
    expect(state.plan).toBe('free');
    expect(state.isLoading).toBe(false);
  });

  it('canAccessPremium should return false for free plan', () => {
    const state = usePlanStore.getState();
    expect(state.canAccessPremium()).toBe(false);
  });

  it('canAccessPremium should return true for pro plan', () => {
    usePlanStore.setState({ plan: 'pro' });
    expect(usePlanStore.getState().canAccessPremium()).toBe(true);
  });

  it('canAccessPremium should return true for business plan', () => {
    usePlanStore.setState({ plan: 'business' });
    expect(usePlanStore.getState().canAccessPremium()).toBe(true);
  });

  it('canAccessPremium should return true for enterprise plan', () => {
    usePlanStore.setState({ plan: 'enterprise' });
    expect(usePlanStore.getState().canAccessPremium()).toBe(true);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/stores/plan.test.ts --no-coverage`
Expected: FAIL

**Step 3: Write the implementation**

```typescript
// lib/stores/plan.ts
import { create } from 'zustand';
import { supabase } from '../supabase';
import type { UserPlan } from '../types/template';

interface PlanStore {
  plan: UserPlan;
  isLoading: boolean;
  error: string | null;
  loadPlan: () => Promise<void>;
  canAccessPremium: () => boolean;
}

export const usePlanStore = create<PlanStore>((set, get) => ({
  plan: 'free',
  isLoading: false,
  error: null,

  loadPlan: async () => {
    set({ isLoading: true, error: null });

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      set({ isLoading: false, error: 'Not authenticated' });
      return;
    }

    const { data, error } = await supabase
      .from('profiles')
      .select('plan')
      .eq('id', user.id)
      .single();

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({ plan: (data?.plan as UserPlan) ?? 'free', isLoading: false });
  },

  canAccessPremium: () => {
    const { plan } = get();
    return plan !== 'free';
  },
}));
```

**Step 4: Run test to verify it passes**

Run: `npx jest __tests__/stores/plan.test.ts --no-coverage`
Expected: PASS

**Step 5: Commit**

```bash
git add lib/stores/plan.ts __tests__/stores/plan.test.ts
git commit -m "feat(plan): add plan store with premium access check"
```

---

### Task 6: Template Store

**Files:**
- Create: `lib/stores/templates.ts`
- Test: `__tests__/stores/templates.test.ts`

**Context:** Fetches templates from Supabase, filters by category, and has `applyTemplate` that creates a new signature from a template config.

**Step 1: Write the failing test**

```typescript
// __tests__/stores/templates.test.ts
import { useTemplateStore } from '../../lib/stores/templates';
import { supabase } from '../../lib/supabase';
import { useSignatureStore } from '../../lib/stores/signatures';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    from: jest.fn(),
  },
}));

jest.mock('../../lib/stores/signatures', () => ({
  useSignatureStore: {
    getState: jest.fn(),
  },
}));

const mockTemplate = {
  id: 'test-template',
  name: 'Test Template',
  category: 'professional',
  industry: null,
  config: {
    layout: 'vertical',
    blocks: [{ id: 'b1', type: 'identity', enabled: true, order: 0, config: { fullName: 'Test' } }],
    styles: {
      primaryColor: '#000',
      secondaryColor: '#666',
      fontFamily: 'Arial',
      fontSize: 14,
      lineHeight: 1.4,
      linkColor: '#00F',
      maxWidth: 600,
    },
  },
  preview_url: null,
  is_premium: false,
  sort_order: 1,
  created_at: '2026-01-01T00:00:00Z',
};

describe('Template store', () => {
  beforeEach(() => {
    useTemplateStore.setState({
      templates: [],
      isLoading: false,
      error: null,
      selectedCategory: null,
    });
    jest.clearAllMocks();
  });

  it('should initialize with empty templates', () => {
    const state = useTemplateStore.getState();
    expect(state.templates).toEqual([]);
    expect(state.selectedCategory).toBeNull();
  });

  it('should load templates from supabase', async () => {
    const mockSelect = jest.fn().mockReturnValue({
      order: jest.fn().mockResolvedValue({ data: [mockTemplate], error: null }),
    });
    (supabase.from as jest.Mock).mockReturnValue({ select: mockSelect });

    await useTemplateStore.getState().loadTemplates();

    expect(supabase.from).toHaveBeenCalledWith('templates');
    const state = useTemplateStore.getState();
    expect(state.templates).toHaveLength(1);
    expect(state.templates[0].id).toBe('test-template');
    expect(state.templates[0].isPremium).toBe(false);
  });

  it('should filter templates by category', () => {
    useTemplateStore.setState({
      templates: [
        { id: 'a', name: 'A', category: 'professional', industry: null, config: {} as any, previewUrl: null, isPremium: false, sortOrder: 1 },
        { id: 'b', name: 'B', category: 'creative', industry: null, config: {} as any, previewUrl: null, isPremium: false, sortOrder: 2 },
      ],
      selectedCategory: 'professional',
    });

    const filtered = useTemplateStore.getState().filteredTemplates();
    expect(filtered).toHaveLength(1);
    expect(filtered[0].id).toBe('a');
  });

  it('should return all templates when no category selected', () => {
    useTemplateStore.setState({
      templates: [
        { id: 'a', name: 'A', category: 'professional', industry: null, config: {} as any, previewUrl: null, isPremium: false, sortOrder: 1 },
        { id: 'b', name: 'B', category: 'creative', industry: null, config: {} as any, previewUrl: null, isPremium: false, sortOrder: 2 },
      ],
      selectedCategory: null,
    });

    const filtered = useTemplateStore.getState().filteredTemplates();
    expect(filtered).toHaveLength(2);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/stores/templates.test.ts --no-coverage`
Expected: FAIL

**Step 3: Write the implementation**

```typescript
// lib/stores/templates.ts
import { create } from 'zustand';
import { supabase } from '../supabase';
import { useSignatureStore } from './signatures';
import type { Template, TemplateCategory } from '../types/template';
import type { SignatureConfig } from '../html-generator/types';

interface TemplateRow {
  id: string;
  name: string;
  category: string;
  industry: string | null;
  config: unknown;
  preview_url: string | null;
  is_premium: boolean;
  sort_order: number;
  created_at: string;
}

function toTemplate(row: TemplateRow): Template {
  return {
    id: row.id,
    name: row.name,
    category: row.category as TemplateCategory,
    industry: row.industry,
    config: row.config as SignatureConfig,
    previewUrl: row.preview_url,
    isPremium: row.is_premium,
    sortOrder: row.sort_order,
  };
}

interface TemplateStore {
  templates: Template[];
  isLoading: boolean;
  error: string | null;
  selectedCategory: TemplateCategory | null;

  loadTemplates: () => Promise<void>;
  filteredTemplates: () => Template[];
  setCategory: (category: TemplateCategory | null) => void;
  applyTemplate: (templateId: string) => Promise<string>;
}

export const useTemplateStore = create<TemplateStore>((set, get) => ({
  templates: [],
  isLoading: false,
  error: null,
  selectedCategory: null,

  loadTemplates: async () => {
    set({ isLoading: true, error: null });

    const { data, error } = await supabase
      .from('templates')
      .select()
      .order('sort_order', { ascending: true });

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }

    set({
      templates: (data ?? []).map(toTemplate),
      isLoading: false,
    });
  },

  filteredTemplates: () => {
    const { templates, selectedCategory } = get();
    if (!selectedCategory) return templates;
    return templates.filter((t) => t.category === selectedCategory);
  },

  setCategory: (category) => set({ selectedCategory: category }),

  applyTemplate: async (templateId: string) => {
    const { templates } = get();
    const template = templates.find((t) => t.id === templateId);
    if (!template) throw new Error('Template not found');

    const config: SignatureConfig = JSON.parse(JSON.stringify(template.config));
    const sigStore = useSignatureStore.getState();
    const id = await sigStore.createSignature(`${template.name} Signature`);
    await sigStore.updateSignature(id, config);
    return id;
  },
}));
```

**Step 4: Run test to verify it passes**

Run: `npx jest __tests__/stores/templates.test.ts --no-coverage`
Expected: PASS

**Step 5: Commit**

```bash
git add lib/stores/templates.ts __tests__/stores/templates.test.ts
git commit -m "feat(templates): add template store with filtering and apply"
```

---

### Task 7: Upgrade Prompt Component

**Files:**
- Create: `lib/components/UpgradePrompt.tsx`
- Test: `__tests__/components/UpgradePrompt.test.tsx`

**Context:** A reusable modal component shown when a free user taps a premium template. Shows the template name and an upgrade call-to-action.

**Step 1: Write the failing test**

```typescript
// __tests__/components/UpgradePrompt.test.tsx
import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { UpgradePrompt } from '../../lib/components/UpgradePrompt';

// Mock react-native-paper
jest.mock('react-native-paper', () => {
  const RN = require('react-native');
  return {
    Portal: ({ children }: any) => children,
    Modal: ({ visible, children, onDismiss }: any) =>
      visible ? <RN.View testID="modal">{children}</RN.View> : null,
    Text: RN.Text,
    Button: ({ children, onPress, ...props }: any) => (
      <RN.TouchableOpacity onPress={onPress} {...props}>
        <RN.Text>{children}</RN.Text>
      </RN.TouchableOpacity>
    ),
    useTheme: () => ({ colors: { primary: '#2563EB', surface: '#FFF', onSurface: '#000' } }),
  };
});

describe('UpgradePrompt', () => {
  it('renders when visible', () => {
    const { getByText } = render(
      <UpgradePrompt visible={true} templateName="Executive Suite" onDismiss={jest.fn()} onBrowseFree={jest.fn()} />,
    );
    expect(getByText('Executive Suite')).toBeTruthy();
  });

  it('does not render when not visible', () => {
    const { queryByTestId } = render(
      <UpgradePrompt visible={false} templateName="Executive Suite" onDismiss={jest.fn()} onBrowseFree={jest.fn()} />,
    );
    expect(queryByTestId('modal')).toBeNull();
  });

  it('calls onBrowseFree when browse button pressed', () => {
    const onBrowseFree = jest.fn();
    const { getByText } = render(
      <UpgradePrompt visible={true} templateName="Test" onDismiss={jest.fn()} onBrowseFree={onBrowseFree} />,
    );
    fireEvent.press(getByText('Browse Free Templates'));
    expect(onBrowseFree).toHaveBeenCalled();
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/components/UpgradePrompt.test.tsx --no-coverage`
Expected: FAIL

**Step 3: Write the implementation**

```typescript
// lib/components/UpgradePrompt.tsx
import { View, StyleSheet } from 'react-native';
import { Portal, Modal, Text, Button, useTheme } from 'react-native-paper';
import { spacing, borderRadius } from '../constants/theme';

interface UpgradePromptProps {
  visible: boolean;
  templateName: string;
  onDismiss: () => void;
  onBrowseFree: () => void;
}

export function UpgradePrompt({ visible, templateName, onDismiss, onBrowseFree }: UpgradePromptProps) {
  const theme = useTheme();

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={onDismiss}
        contentContainerStyle={[styles.container, { backgroundColor: theme.colors.surface }]}
      >
        <Text variant="headlineSmall" style={styles.title}>
          Premium Template
        </Text>
        <Text variant="titleMedium" style={styles.templateName}>
          {templateName}
        </Text>
        <Text variant="bodyMedium" style={styles.description}>
          Upgrade to Pro to unlock this template and all premium designs.
        </Text>
        <Button mode="contained" style={styles.upgradeButton} onPress={onDismiss}>
          Upgrade to Pro
        </Button>
        <Button mode="text" onPress={onBrowseFree}>
          Browse Free Templates
        </Button>
      </Modal>
    </Portal>
  );
}

const styles = StyleSheet.create({
  container: {
    margin: spacing.lg,
    padding: spacing.lg,
    borderRadius: borderRadius.md,
  },
  title: {
    textAlign: 'center',
    fontWeight: '600',
  },
  templateName: {
    textAlign: 'center',
    marginTop: spacing.sm,
    color: '#64748B',
  },
  description: {
    textAlign: 'center',
    marginTop: spacing.md,
    marginBottom: spacing.lg,
    color: '#64748B',
  },
  upgradeButton: {
    marginBottom: spacing.sm,
    borderRadius: borderRadius.sm,
  },
});
```

**Step 4: Run test to verify it passes**

Run: `npx jest __tests__/components/UpgradePrompt.test.tsx --no-coverage`
Expected: PASS

**Step 5: Commit**

```bash
git add lib/components/UpgradePrompt.tsx __tests__/components/UpgradePrompt.test.tsx
git commit -m "feat(templates): add upgrade prompt modal component"
```

---

### Task 8: Template Gallery Screen + Tab Integration

**Files:**
- Create: `app/(tabs)/templates/index.tsx`
- Modify: `app/(tabs)/_layout.tsx` — add Templates tab

**Context:** New tab screen showing template cards in a 2-column grid. Category filter pills at top. Each card shows template name, category badge, premium lock icon, and a color preview strip. Tapping a card navigates to the template preview.

**Step 1: Create the template gallery screen**

```typescript
// app/(tabs)/templates/index.tsx
```

Key implementation details:
- Uses `FlatList` with `numColumns={2}` for the grid
- Category filter: horizontal `ScrollView` with `Chip` components (All, Professional, Creative, Minimal, Bold)
- Each card is a `Card` (react-native-paper) with:
  - Template name
  - Category label
  - Premium lock icon (MaterialCommunityIcons `lock` if `isPremium`)
  - Color preview strip: 3 small color swatches showing primary, secondary, link colors
- `useEffect` calls `loadTemplates()` on mount
- Tapping a card: `router.push(`/template/${template.id}`)`
- Loading state: `ActivityIndicator`
- Error state: error text + retry button

**Step 2: Add Templates tab to tab layout**

Modify `app/(tabs)/_layout.tsx` to add a new `Tabs.Screen` between "signatures" and "analytics":

```tsx
<Tabs.Screen
  name="templates/index"
  options={{
    title: 'Templates',
    tabBarIcon: ({ color, size }) => (
      <MaterialCommunityIcons name="palette-swatch-variant" size={size} color={color} />
    ),
  }}
/>
```

**Step 3: Commit**

```bash
git add app/(tabs)/templates/index.tsx app/(tabs)/_layout.tsx
git commit -m "feat(templates): add template gallery tab with category filtering"
```

---

### Task 9: Template Preview Screen

**Files:**
- Create: `app/template/[id].tsx`
- Modify: `app/_layout.tsx` — add template route to Stack

**Context:** Full-screen preview when user taps a template card. Shows the template's generated HTML in a WebView (same as EditorCanvas), plus template details and an action button. Handles plan gating.

**Step 1: Create the template preview screen**

```typescript
// app/template/[id].tsx
```

Key implementation details:
- `useLocalSearchParams<{ id: string }>()` to get template ID
- Reads template from `useTemplateStore`
- Reads plan from `usePlanStore`
- Shows:
  - Header with back button + template name
  - WebView preview of `generateSignatureHTML(template.config).html`
  - Template info section: layout type, block count, color palette swatches
  - Premium badge if applicable
- Action button:
  - If free template or premium user: "Use This Template" → calls `applyTemplate(id)` → `router.replace(`/editor/${newId}`)`
  - If premium template and free user: "Use This Template" → shows `UpgradePrompt`
- `loadPlan()` called on mount

**Step 2: Add template route to root layout**

In `app/_layout.tsx`, add:
```tsx
<Stack.Screen name="template" options={{ headerShown: false }} />
```

**Step 3: Commit**

```bash
git add app/template/[id].tsx app/_layout.tsx
git commit -m "feat(templates): add template preview screen with plan gating"
```

---

### Task 10: Enhanced Style Panel (Preset Palettes)

**Files:**
- Modify: `lib/components/editor/StylePanel.tsx`

**Context:** Add a "Preset Palettes" section to the existing StylePanel. Shows 8 color palette swatches that users can tap to instantly apply primary, secondary, and link colors. Also update the font selector to use the `EMAIL_SAFE_FONTS` constant.

**Step 1: Update StylePanel**

Add between the Layout section and the existing Colors section:

```tsx
{/* Preset Palettes */}
<View style={panelStyles.section}>
  <Text variant="labelMedium" style={panelStyles.sectionLabel}>
    Preset Palettes
  </Text>
  <View style={panelStyles.paletteGrid}>
    {BRAND_PALETTES.map((palette) => (
      <TouchableOpacity
        key={palette.name}
        style={panelStyles.paletteItem}
        onPress={() => updateStyles({
          primaryColor: palette.primary,
          secondaryColor: palette.secondary,
          linkColor: palette.link,
        })}
      >
        <View style={panelStyles.paletteSwatches}>
          <View style={[panelStyles.swatch, { backgroundColor: palette.primary }]} />
          <View style={[panelStyles.swatch, { backgroundColor: palette.secondary }]} />
          <View style={[panelStyles.swatch, { backgroundColor: palette.link }]} />
        </View>
        <Text variant="labelSmall" style={panelStyles.paletteName}>
          {palette.name}
        </Text>
      </TouchableOpacity>
    ))}
  </View>
</View>
```

Also update the Font section to use `EMAIL_SAFE_FONTS` from `lib/constants/brand.ts` instead of hardcoded values:

```tsx
<SegmentedButtons
  value={globalStyles.fontFamily}
  onValueChange={(v) => updateStyles({ fontFamily: v })}
  buttons={EMAIL_SAFE_FONTS.map((font) => ({
    value: font.value,
    label: font.label,
  }))}
  density="small"
/>
```

**Step 2: Add palette styles**

```typescript
paletteGrid: {
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: spacing.sm,
},
paletteItem: {
  alignItems: 'center',
  width: 72,
},
paletteSwatches: {
  flexDirection: 'row',
  borderRadius: 6,
  overflow: 'hidden',
},
swatch: {
  width: 20,
  height: 28,
},
paletteName: {
  marginTop: 4,
  color: '#64748B',
  fontSize: 10,
},
```

**Step 3: Commit**

```bash
git add lib/components/editor/StylePanel.tsx
git commit -m "feat(brand): add preset color palettes and email-safe font list to StylePanel"
```

---

### Task 11: Final Verification

**Step 1: Run full test suite**

```bash
npx jest --no-coverage
```

Expected: All tests pass (previous 667 + new tests)

**Step 2: Run TypeScript check**

```bash
npx tsc --noEmit
```

Expected: Clean (0 errors)

**Step 3: Run Prettier**

```bash
npx prettier --write "lib/types/template.ts" "lib/constants/brand.ts" "lib/templates/seed-data.ts" "lib/stores/plan.ts" "lib/stores/templates.ts" "lib/components/UpgradePrompt.tsx" "lib/components/editor/StylePanel.tsx" "app/(tabs)/templates/index.tsx" "app/(tabs)/_layout.tsx" "app/template/[id].tsx" "app/_layout.tsx" "supabase/migrations/20260223100000_seed_templates.sql"
```

**Step 4: Commit any formatting fixes**

```bash
git add -A
git commit -m "style: format phase 4 files with Prettier"
```
