# Phase 2: Block System Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build the signature editor UI and persistence layer — users can create, edit, reorder blocks, preview live HTML, and save signatures to Supabase.

**Architecture:** Bottom-up, state-first. Build Zustand stores (editor + signatures) with full test coverage first, then Supabase persistence layer, then UI components (list screen, editor screen with canvas/block list/inspector/picker/style panel). The Phase 1 HTML generator pipeline is consumed as-is via `generateSignatureHTML()`.

**Tech Stack:** Zustand 5, React Native Paper (MD3), react-native-draggable-flatlist, react-native-webview, Expo Router 6, Supabase PostgreSQL + RLS, Jest with jest-expo preset.

**Design doc:** `docs/plans/2026-02-22-phase2-block-system-design.md`

---

## Dependencies to Install

Before starting, install the packages needed for Phase 2:

```bash
npx expo install react-native-webview react-native-draggable-flatlist @gorhom/bottom-sheet
```

Note: `react-native-draggable-flatlist` requires `react-native-reanimated` and `react-native-gesture-handler` (both already installed). `@gorhom/bottom-sheet` also depends on them.

---

## Task 1: Block Defaults Registry

Create the factory functions that provide default config for each block type. This is needed before the editor store.

**Files:**
- Create: `lib/editor/block-defaults.ts`
- Test: `__tests__/editor/block-defaults.test.ts`

**Step 1: Write the failing test**

```typescript
// __tests__/editor/block-defaults.test.ts
import { createDefaultBlock, BLOCK_METADATA } from '../../lib/editor/block-defaults';
import type { BlockType } from '../../lib/html-generator/types';

const ALL_BLOCK_TYPES: BlockType[] = [
  'identity', 'contact', 'social', 'logo', 'headshot', 'cta_button',
  'banner', 'announcement', 'divider', 'disclaimer', 'meeting_scheduler',
  'qr_code', 'video_thumbnail', 'testimonial', 'countdown', 'app_download',
  'green_dot',
];

describe('block-defaults', () => {
  describe('createDefaultBlock', () => {
    it.each(ALL_BLOCK_TYPES)('creates a valid block for type "%s"', (type) => {
      const block = createDefaultBlock(type);
      expect(block.id).toBeDefined();
      expect(block.type).toBe(type);
      expect(block.enabled).toBe(true);
      expect(block.order).toBe(0);
      expect(block.config).toBeDefined();
      expect(typeof block.config).toBe('object');
    });

    it('generates unique IDs for each call', () => {
      const a = createDefaultBlock('identity');
      const b = createDefaultBlock('identity');
      expect(a.id).not.toBe(b.id);
    });

    it('identity block has fullName default', () => {
      const block = createDefaultBlock('identity');
      expect(block.config).toHaveProperty('fullName', '');
    });

    it('contact block has layout default', () => {
      const block = createDefaultBlock('contact');
      expect(block.config).toHaveProperty('layout', 'horizontal');
    });

    it('social block has empty links array', () => {
      const block = createDefaultBlock('social');
      expect(block.config).toHaveProperty('links');
      expect(Array.isArray((block.config as any).links)).toBe(true);
    });
  });

  describe('BLOCK_METADATA', () => {
    it('has metadata for every block type', () => {
      for (const type of ALL_BLOCK_TYPES) {
        expect(BLOCK_METADATA[type]).toBeDefined();
        expect(BLOCK_METADATA[type].label).toBeDefined();
        expect(BLOCK_METADATA[type].icon).toBeDefined();
        expect(BLOCK_METADATA[type].category).toBeDefined();
      }
    });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/editor/block-defaults.test.ts --no-cache`
Expected: FAIL — module not found.

**Step 3: Write minimal implementation**

```typescript
// lib/editor/block-defaults.ts
import type { BlockType, SignatureBlock } from '../html-generator/types';

let idCounter = 0;

function generateId(): string {
  idCounter += 1;
  return `block_${Date.now()}_${idCounter}_${Math.random().toString(36).slice(2, 8)}`;
}

type BlockCategory = 'essential' | 'actions' | 'content' | 'utility';

interface BlockMeta {
  label: string;
  icon: string; // MaterialCommunityIcons name
  category: BlockCategory;
}

export const BLOCK_METADATA: Record<BlockType, BlockMeta> = {
  identity: { label: 'Identity', icon: 'account', category: 'essential' },
  contact: { label: 'Contact', icon: 'phone', category: 'essential' },
  social: { label: 'Social Links', icon: 'link-variant', category: 'essential' },
  logo: { label: 'Logo', icon: 'image', category: 'essential' },
  headshot: { label: 'Headshot', icon: 'account-circle', category: 'essential' },
  cta_button: { label: 'CTA Button', icon: 'cursor-default-click', category: 'actions' },
  banner: { label: 'Banner', icon: 'image-area', category: 'content' },
  announcement: { label: 'Announcement', icon: 'bullhorn', category: 'content' },
  divider: { label: 'Divider', icon: 'minus', category: 'utility' },
  disclaimer: { label: 'Disclaimer', icon: 'shield-check', category: 'utility' },
  meeting_scheduler: { label: 'Meeting Link', icon: 'calendar-clock', category: 'actions' },
  qr_code: { label: 'QR Code', icon: 'qrcode', category: 'utility' },
  video_thumbnail: { label: 'Video', icon: 'video', category: 'content' },
  testimonial: { label: 'Testimonial', icon: 'format-quote-close', category: 'content' },
  countdown: { label: 'Countdown', icon: 'timer-sand', category: 'utility' },
  app_download: { label: 'App Download', icon: 'download', category: 'actions' },
  green_dot: { label: 'Availability', icon: 'circle', category: 'utility' },
};

const DEFAULT_CONFIGS: Record<BlockType, () => Record<string, unknown>> = {
  identity: () => ({ fullName: '', title: '', company: '' }),
  contact: () => ({ email: '', phone: '', layout: 'horizontal', showIcons: true }),
  social: () => ({ links: [], iconStyle: 'filled', iconSize: 24, spacing: 8 }),
  logo: () => ({ imageUrl: '', width: 120, altText: 'Logo' }),
  headshot: () => ({ imageUrl: '', shape: 'circle', size: 80, altText: 'Headshot' }),
  cta_button: () => ({
    text: 'Book a Call',
    url: '',
    backgroundColor: '#2563EB',
    textColor: '#FFFFFF',
    borderRadius: 4,
    paddingX: 24,
    paddingY: 10,
  }),
  banner: () => ({ imageUrl: '', altText: 'Banner', width: 600 }),
  announcement: () => ({ text: '', backgroundColor: '#FEF3C7', textColor: '#92400E' }),
  divider: () => ({ style: 'line', color: '#CBD5E1', thickness: 1, width: '100%' }),
  disclaimer: () => ({ text: '', fontSize: 10, color: '#94A3B8' }),
  meeting_scheduler: () => ({
    bookingUrl: '',
    buttonText: 'Schedule a Meeting',
    platform: 'calendly',
  }),
  qr_code: () => ({ dataUrl: '', size: 100, foregroundColor: '#000000', backgroundColor: '#FFFFFF' }),
  video_thumbnail: () => ({ videoUrl: '', thumbnailUrl: '', width: 320, altText: 'Video' }),
  testimonial: () => ({ quote: '', author: '' }),
  countdown: () => ({ imageUrl: '', targetDate: '', label: '' }),
  app_download: () => ({ badgeHeight: 40 }),
  green_dot: () => ({ color: 'green', label: 'Available' }),
};

export function createDefaultBlock(type: BlockType): SignatureBlock {
  return {
    id: generateId(),
    type,
    enabled: true,
    order: 0,
    config: DEFAULT_CONFIGS[type](),
  };
}
```

**Step 4: Run test to verify it passes**

Run: `npx jest __tests__/editor/block-defaults.test.ts --no-cache`
Expected: PASS (all tests)

**Step 5: Commit**

```bash
git add lib/editor/block-defaults.ts __tests__/editor/block-defaults.test.ts
git commit -m "feat(editor): add block defaults registry with metadata"
```

---

## Task 2: Editor Store (Block Operations)

Build the Zustand store that manages the in-progress draft `SignatureConfig` and all block mutation actions (add, remove, reorder, toggle, edit config, layout, styles).

**Files:**
- Create: `lib/stores/editor.ts`
- Test: `__tests__/stores/editor.test.ts`

**Step 1: Write the failing test**

```typescript
// __tests__/stores/editor.test.ts
import { useEditorStore } from '../../lib/stores/editor';
import type { SignatureConfig, BlockType } from '../../lib/html-generator/types';

const makeConfig = (overrides?: Partial<SignatureConfig>): SignatureConfig => ({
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
  ...overrides,
});

beforeEach(() => {
  useEditorStore.getState().discardDraft();
});

describe('editor store', () => {
  describe('lifecycle', () => {
    it('starts with no draft', () => {
      expect(useEditorStore.getState().draft).toBeNull();
      expect(useEditorStore.getState().isDirty).toBe(false);
    });

    it('initDraft sets the draft and resets dirty', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);
      expect(useEditorStore.getState().draft).toEqual(config);
      expect(useEditorStore.getState().isDirty).toBe(false);
    });

    it('saveDraft returns current draft and resets dirty', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);
      useEditorStore.getState().addBlock('identity');
      expect(useEditorStore.getState().isDirty).toBe(true);

      const saved = useEditorStore.getState().saveDraft();
      expect(saved).toBeDefined();
      expect(saved!.blocks).toHaveLength(1);
      expect(useEditorStore.getState().isDirty).toBe(false);
    });

    it('discardDraft clears everything', () => {
      useEditorStore.getState().initDraft(makeConfig());
      useEditorStore.getState().addBlock('identity');
      useEditorStore.getState().selectBlock('some-id');
      useEditorStore.getState().discardDraft();

      const state = useEditorStore.getState();
      expect(state.draft).toBeNull();
      expect(state.isDirty).toBe(false);
      expect(state.selectedBlockId).toBeNull();
      expect(state.isInspectorOpen).toBe(false);
    });
  });

  describe('block operations', () => {
    beforeEach(() => {
      useEditorStore.getState().initDraft(makeConfig());
    });

    it('addBlock appends a block with correct order', () => {
      useEditorStore.getState().addBlock('identity');
      useEditorStore.getState().addBlock('contact');

      const blocks = useEditorStore.getState().draft!.blocks;
      expect(blocks).toHaveLength(2);
      expect(blocks[0].type).toBe('identity');
      expect(blocks[0].order).toBe(0);
      expect(blocks[1].type).toBe('contact');
      expect(blocks[1].order).toBe(1);
      expect(useEditorStore.getState().isDirty).toBe(true);
    });

    it('removeBlock removes and recomputes order', () => {
      useEditorStore.getState().addBlock('identity');
      useEditorStore.getState().addBlock('contact');
      useEditorStore.getState().addBlock('social');

      const blockId = useEditorStore.getState().draft!.blocks[1].id; // contact
      useEditorStore.getState().removeBlock(blockId);

      const blocks = useEditorStore.getState().draft!.blocks;
      expect(blocks).toHaveLength(2);
      expect(blocks[0].type).toBe('identity');
      expect(blocks[0].order).toBe(0);
      expect(blocks[1].type).toBe('social');
      expect(blocks[1].order).toBe(1);
    });

    it('removeBlock deselects if selected block is removed', () => {
      useEditorStore.getState().addBlock('identity');
      const blockId = useEditorStore.getState().draft!.blocks[0].id;
      useEditorStore.getState().selectBlock(blockId);

      useEditorStore.getState().removeBlock(blockId);
      expect(useEditorStore.getState().selectedBlockId).toBeNull();
    });

    it('moveBlock reorders blocks correctly', () => {
      useEditorStore.getState().addBlock('identity');
      useEditorStore.getState().addBlock('contact');
      useEditorStore.getState().addBlock('social');

      // Move social (index 2) to position 0
      useEditorStore.getState().moveBlock(2, 0);

      const blocks = useEditorStore.getState().draft!.blocks;
      expect(blocks[0].type).toBe('social');
      expect(blocks[0].order).toBe(0);
      expect(blocks[1].type).toBe('identity');
      expect(blocks[1].order).toBe(1);
      expect(blocks[2].type).toBe('contact');
      expect(blocks[2].order).toBe(2);
    });

    it('toggleBlock flips enabled state', () => {
      useEditorStore.getState().addBlock('identity');
      const blockId = useEditorStore.getState().draft!.blocks[0].id;

      expect(useEditorStore.getState().draft!.blocks[0].enabled).toBe(true);
      useEditorStore.getState().toggleBlock(blockId);
      expect(useEditorStore.getState().draft!.blocks[0].enabled).toBe(false);
      useEditorStore.getState().toggleBlock(blockId);
      expect(useEditorStore.getState().draft!.blocks[0].enabled).toBe(true);
    });

    it('updateBlockConfig merges config', () => {
      useEditorStore.getState().addBlock('identity');
      const blockId = useEditorStore.getState().draft!.blocks[0].id;

      useEditorStore.getState().updateBlockConfig(blockId, { fullName: 'Alice' });
      expect(useEditorStore.getState().draft!.blocks[0].config).toHaveProperty('fullName', 'Alice');

      // Merge, not replace
      useEditorStore.getState().updateBlockConfig(blockId, { title: 'CEO' });
      const config = useEditorStore.getState().draft!.blocks[0].config;
      expect(config).toHaveProperty('fullName', 'Alice');
      expect(config).toHaveProperty('title', 'CEO');
    });
  });

  describe('layout and styles', () => {
    beforeEach(() => {
      useEditorStore.getState().initDraft(makeConfig());
    });

    it('setLayout changes layout type', () => {
      useEditorStore.getState().setLayout('horizontal');
      expect(useEditorStore.getState().draft!.layout).toBe('horizontal');
      expect(useEditorStore.getState().isDirty).toBe(true);
    });

    it('updateStyles merges style changes', () => {
      useEditorStore.getState().updateStyles({ primaryColor: '#FF0000' });
      expect(useEditorStore.getState().draft!.styles.primaryColor).toBe('#FF0000');
      expect(useEditorStore.getState().draft!.styles.fontFamily).toBe('Arial, Helvetica, sans-serif');
    });
  });

  describe('UI state', () => {
    it('selectBlock sets selectedBlockId', () => {
      useEditorStore.getState().selectBlock('abc');
      expect(useEditorStore.getState().selectedBlockId).toBe('abc');
    });

    it('selectBlock with null deselects', () => {
      useEditorStore.getState().selectBlock('abc');
      useEditorStore.getState().selectBlock(null);
      expect(useEditorStore.getState().selectedBlockId).toBeNull();
    });

    it('openInspector/closeInspector toggle', () => {
      useEditorStore.getState().openInspector();
      expect(useEditorStore.getState().isInspectorOpen).toBe(true);
      useEditorStore.getState().closeInspector();
      expect(useEditorStore.getState().isInspectorOpen).toBe(false);
    });

    it('openBlockPicker/closeBlockPicker toggle', () => {
      useEditorStore.getState().openBlockPicker();
      expect(useEditorStore.getState().isBlockPickerOpen).toBe(true);
      useEditorStore.getState().closeBlockPicker();
      expect(useEditorStore.getState().isBlockPickerOpen).toBe(false);
    });

    it('openStylePanel/closeStylePanel toggle', () => {
      useEditorStore.getState().openStylePanel();
      expect(useEditorStore.getState().isStylePanelOpen).toBe(true);
      useEditorStore.getState().closeStylePanel();
      expect(useEditorStore.getState().isStylePanelOpen).toBe(false);
    });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/stores/editor.test.ts --no-cache`
Expected: FAIL — module not found.

**Step 3: Write minimal implementation**

```typescript
// lib/stores/editor.ts
import { create } from 'zustand';
import type { SignatureConfig, BlockType, LayoutType, GlobalStyles } from '../html-generator/types';
import { createDefaultBlock } from '../editor/block-defaults';

interface EditorStore {
  // Draft config
  draft: SignatureConfig | null;
  isDirty: boolean;

  // UI state
  selectedBlockId: string | null;
  isInspectorOpen: boolean;
  isBlockPickerOpen: boolean;
  isStylePanelOpen: boolean;

  // Lifecycle
  initDraft: (config: SignatureConfig) => void;
  saveDraft: () => SignatureConfig | null;
  discardDraft: () => void;

  // Block operations
  addBlock: (type: BlockType) => void;
  removeBlock: (id: string) => void;
  moveBlock: (fromIndex: number, toIndex: number) => void;
  toggleBlock: (id: string) => void;
  updateBlockConfig: (id: string, config: Record<string, unknown>) => void;

  // Layout & styles
  setLayout: (layout: LayoutType) => void;
  updateStyles: (styles: Partial<GlobalStyles>) => void;

  // UI actions
  selectBlock: (id: string | null) => void;
  openInspector: () => void;
  closeInspector: () => void;
  openBlockPicker: () => void;
  closeBlockPicker: () => void;
  openStylePanel: () => void;
  closeStylePanel: () => void;
}

function recomputeOrder(blocks: SignatureConfig['blocks']): SignatureConfig['blocks'] {
  return blocks.map((block, index) => ({ ...block, order: index }));
}

export const useEditorStore = create<EditorStore>((set, get) => ({
  draft: null,
  isDirty: false,
  selectedBlockId: null,
  isInspectorOpen: false,
  isBlockPickerOpen: false,
  isStylePanelOpen: false,

  initDraft: (config) =>
    set({
      draft: JSON.parse(JSON.stringify(config)),
      isDirty: false,
      selectedBlockId: null,
      isInspectorOpen: false,
      isBlockPickerOpen: false,
      isStylePanelOpen: false,
    }),

  saveDraft: () => {
    const { draft } = get();
    if (!draft) return null;
    set({ isDirty: false });
    return JSON.parse(JSON.stringify(draft));
  },

  discardDraft: () =>
    set({
      draft: null,
      isDirty: false,
      selectedBlockId: null,
      isInspectorOpen: false,
      isBlockPickerOpen: false,
      isStylePanelOpen: false,
    }),

  addBlock: (type) => {
    const { draft } = get();
    if (!draft) return;
    const newBlock = createDefaultBlock(type);
    newBlock.order = draft.blocks.length;
    set({
      draft: { ...draft, blocks: [...draft.blocks, newBlock] },
      isDirty: true,
    });
  },

  removeBlock: (id) => {
    const { draft, selectedBlockId } = get();
    if (!draft) return;
    const filtered = draft.blocks.filter((b) => b.id !== id);
    set({
      draft: { ...draft, blocks: recomputeOrder(filtered) },
      isDirty: true,
      selectedBlockId: selectedBlockId === id ? null : selectedBlockId,
    });
  },

  moveBlock: (fromIndex, toIndex) => {
    const { draft } = get();
    if (!draft) return;
    const blocks = [...draft.blocks];
    const [moved] = blocks.splice(fromIndex, 1);
    blocks.splice(toIndex, 0, moved);
    set({
      draft: { ...draft, blocks: recomputeOrder(blocks) },
      isDirty: true,
    });
  },

  toggleBlock: (id) => {
    const { draft } = get();
    if (!draft) return;
    set({
      draft: {
        ...draft,
        blocks: draft.blocks.map((b) => (b.id === id ? { ...b, enabled: !b.enabled } : b)),
      },
      isDirty: true,
    });
  },

  updateBlockConfig: (id, config) => {
    const { draft } = get();
    if (!draft) return;
    set({
      draft: {
        ...draft,
        blocks: draft.blocks.map((b) =>
          b.id === id ? { ...b, config: { ...b.config, ...config } } : b,
        ),
      },
      isDirty: true,
    });
  },

  setLayout: (layout) => {
    const { draft } = get();
    if (!draft) return;
    set({ draft: { ...draft, layout }, isDirty: true });
  },

  updateStyles: (styles) => {
    const { draft } = get();
    if (!draft) return;
    set({
      draft: { ...draft, styles: { ...draft.styles, ...styles } },
      isDirty: true,
    });
  },

  selectBlock: (id) => set({ selectedBlockId: id }),
  openInspector: () => set({ isInspectorOpen: true }),
  closeInspector: () => set({ isInspectorOpen: false }),
  openBlockPicker: () => set({ isBlockPickerOpen: true }),
  closeBlockPicker: () => set({ isBlockPickerOpen: false }),
  openStylePanel: () => set({ isStylePanelOpen: true }),
  closeStylePanel: () => set({ isStylePanelOpen: false }),
}));
```

**Step 4: Run test to verify it passes**

Run: `npx jest __tests__/stores/editor.test.ts --no-cache`
Expected: PASS (all tests)

**Step 5: Commit**

```bash
git add lib/stores/editor.ts __tests__/stores/editor.test.ts
git commit -m "feat(editor): add editor store with block operations"
```

---

## Task 3: Database Types + Signature Store

Add the `signatures` table types and build the Zustand store for CRUD operations against Supabase. The store uses the supabase client from `lib/supabase.ts`.

**Files:**
- Modify: `lib/types/database.ts` (add signatures table types)
- Create: `lib/stores/signatures.ts`
- Test: `__tests__/stores/signatures.test.ts`

**Step 1: Write the failing test**

```typescript
// __tests__/stores/signatures.test.ts
import { useSignatureStore } from '../../lib/stores/signatures';
import type { SignatureConfig } from '../../lib/html-generator/types';

// Mock supabase
jest.mock('../../lib/supabase', () => {
  const mockData: any[] = [];
  let idCounter = 0;

  const createMockQuery = () => {
    let filters: any = {};
    let queryData = [...mockData];

    const query: any = {
      select: jest.fn().mockReturnThis(),
      insert: jest.fn((rows: any[]) => {
        const inserted = rows.map((r) => {
          const row = {
            id: `mock-id-${++idCounter}`,
            user_id: 'mock-user',
            name: r.name ?? 'Untitled Signature',
            config: r.config,
            html: r.html ?? null,
            version: 1,
            is_default: r.is_default ?? false,
            created_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
          };
          mockData.push(row);
          return row;
        });
        return { data: inserted, error: null, select: () => ({ data: inserted, error: null }) };
      }),
      update: jest.fn((updates: any) => ({
        eq: jest.fn((col: string, val: string) => {
          const idx = mockData.findIndex((r) => r[col] === val);
          if (idx >= 0) {
            Object.assign(mockData[idx], updates, { updated_at: new Date().toISOString() });
            return { data: [mockData[idx]], error: null };
          }
          return { data: null, error: { message: 'not found' } };
        }),
      })),
      delete: jest.fn(() => ({
        eq: jest.fn((col: string, val: string) => {
          const idx = mockData.findIndex((r) => r[col] === val);
          if (idx >= 0) mockData.splice(idx, 1);
          return { data: null, error: null };
        }),
      })),
      order: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
    };

    // select().order() returns the query data
    query.select.mockImplementation(() => ({
      order: jest.fn(() => ({ data: [...mockData], error: null })),
      eq: jest.fn(() => ({ data: mockData.length > 0 ? mockData[0] : null, error: null })),
    }));

    return query;
  };

  return {
    supabase: {
      from: jest.fn(() => createMockQuery()),
      auth: {
        getUser: jest.fn(() => Promise.resolve({ data: { user: { id: 'mock-user' } }, error: null })),
      },
    },
  };
});

const makeConfig = (): SignatureConfig => ({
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
});

beforeEach(() => {
  useSignatureStore.setState({
    signatures: [],
    currentId: null,
    isLoading: false,
    error: null,
  });
});

describe('signature store', () => {
  it('starts with empty state', () => {
    const state = useSignatureStore.getState();
    expect(state.signatures).toEqual([]);
    expect(state.currentId).toBeNull();
    expect(state.isLoading).toBe(false);
  });

  it('createSignature returns an id', async () => {
    const id = await useSignatureStore.getState().createSignature('My Sig');
    expect(id).toBeDefined();
    expect(typeof id).toBe('string');
  });

  it('setCurrentId sets current signature', () => {
    useSignatureStore.getState().setCurrentId('abc');
    expect(useSignatureStore.getState().currentId).toBe('abc');
  });

  it('getCurrentConfig returns null when no current', () => {
    expect(useSignatureStore.getState().getCurrentConfig()).toBeNull();
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/stores/signatures.test.ts --no-cache`
Expected: FAIL — module not found.

**Step 3: Update database types**

Add the `signatures` table to `lib/types/database.ts`:

```typescript
// lib/types/database.ts — add inside Database.public.Tables, after profiles
      signatures: {
        Row: {
          id: string;
          user_id: string;
          name: string;
          config: Json;
          html: string | null;
          version: number;
          is_default: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          user_id?: string;
          name?: string;
          config: Json;
          html?: string | null;
          is_default?: boolean;
        };
        Update: {
          name?: string;
          config?: Json;
          html?: string | null;
          version?: number;
          is_default?: boolean;
        };
      };
```

**Step 4: Write the store implementation**

```typescript
// lib/stores/signatures.ts
import { create } from 'zustand';
import { supabase } from '../supabase';
import type { SignatureConfig } from '../html-generator/types';
import { generateSignatureHTML } from '../html-generator';

interface SignatureRecord {
  id: string;
  name: string;
  config: SignatureConfig;
  html: string | null;
  version: number;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

interface SignatureStore {
  signatures: SignatureRecord[];
  currentId: string | null;
  isLoading: boolean;
  error: string | null;

  loadSignatures: () => Promise<void>;
  createSignature: (name?: string) => Promise<string>;
  updateSignature: (id: string, config: SignatureConfig) => Promise<void>;
  deleteSignature: (id: string) => Promise<void>;
  renameSignature: (id: string, name: string) => Promise<void>;
  setDefault: (id: string) => Promise<void>;
  setCurrentId: (id: string | null) => void;
  getCurrentConfig: () => SignatureConfig | null;
}

const DEFAULT_CONFIG: SignatureConfig = {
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
};

function toRecord(row: any): SignatureRecord {
  return {
    id: row.id,
    name: row.name,
    config: row.config as SignatureConfig,
    html: row.html,
    version: row.version,
    isDefault: row.is_default,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export const useSignatureStore = create<SignatureStore>((set, get) => ({
  signatures: [],
  currentId: null,
  isLoading: false,
  error: null,

  loadSignatures: async () => {
    set({ isLoading: true, error: null });
    const { data, error } = await supabase
      .from('signatures')
      .select()
      .order('updated_at', { ascending: false });

    if (error) {
      set({ isLoading: false, error: error.message });
      return;
    }
    set({ signatures: (data ?? []).map(toRecord), isLoading: false });
  },

  createSignature: async (name = 'Untitled Signature') => {
    const config = { ...DEFAULT_CONFIG };
    const { html } = generateSignatureHTML(config);

    const { data, error } = await supabase
      .from('signatures')
      .insert([{ name, config: config as any, html }])
      .select();

    if (error) {
      set({ error: error.message });
      throw new Error(error.message);
    }

    const record = toRecord(data![0]);
    set((state) => ({ signatures: [record, ...state.signatures] }));
    return record.id;
  },

  updateSignature: async (id, config) => {
    const { html } = generateSignatureHTML(config);

    const { error } = await supabase
      .from('signatures')
      .update({ config: config as any, html, version: undefined })
      .eq('id', id);

    if (error) {
      set({ error: error.message });
      throw new Error(error.message);
    }

    set((state) => ({
      signatures: state.signatures.map((s) =>
        s.id === id
          ? { ...s, config, html, version: s.version + 1, updatedAt: new Date().toISOString() }
          : s,
      ),
    }));
  },

  deleteSignature: async (id) => {
    const { error } = await supabase.from('signatures').delete().eq('id', id);

    if (error) {
      set({ error: error.message });
      throw new Error(error.message);
    }

    set((state) => ({
      signatures: state.signatures.filter((s) => s.id !== id),
      currentId: state.currentId === id ? null : state.currentId,
    }));
  },

  renameSignature: async (id, name) => {
    const { error } = await supabase.from('signatures').update({ name }).eq('id', id);

    if (error) {
      set({ error: error.message });
      throw new Error(error.message);
    }

    set((state) => ({
      signatures: state.signatures.map((s) => (s.id === id ? { ...s, name } : s)),
    }));
  },

  setDefault: async (id) => {
    // Reset all, then set the one
    const { signatures } = get();
    for (const sig of signatures) {
      if (sig.isDefault) {
        await supabase.from('signatures').update({ is_default: false }).eq('id', sig.id);
      }
    }
    await supabase.from('signatures').update({ is_default: true }).eq('id', id);

    set((state) => ({
      signatures: state.signatures.map((s) => ({
        ...s,
        isDefault: s.id === id,
      })),
    }));
  },

  setCurrentId: (id) => set({ currentId: id }),

  getCurrentConfig: () => {
    const { signatures, currentId } = get();
    if (!currentId) return null;
    const sig = signatures.find((s) => s.id === currentId);
    return sig?.config ?? null;
  },
}));
```

**Step 5: Run test to verify it passes**

Run: `npx jest __tests__/stores/signatures.test.ts --no-cache`
Expected: PASS

**Step 6: Commit**

```bash
git add lib/types/database.ts lib/stores/signatures.ts __tests__/stores/signatures.test.ts
git commit -m "feat(store): add signature store with Supabase CRUD"
```

---

## Task 4: Supabase Migration for Signatures Table

Create the SQL migration file and instructions for applying it. Since this is a mobile app with remote Supabase, the migration is applied via the Supabase dashboard or CLI.

**Files:**
- Create: `supabase/migrations/20260222000000_create_signatures_table.sql`

**Step 1: Write the migration SQL**

```sql
-- supabase/migrations/20260222000000_create_signatures_table.sql

-- Create signatures table
CREATE TABLE IF NOT EXISTS public.signatures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL DEFAULT 'Untitled Signature',
  config JSONB NOT NULL DEFAULT '{}',
  html TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  is_default BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_signatures_user_id ON public.signatures(user_id);
CREATE INDEX IF NOT EXISTS idx_signatures_updated_at ON public.signatures(updated_at DESC);

-- Enable RLS
ALTER TABLE public.signatures ENABLE ROW LEVEL SECURITY;

-- RLS policies: users can only access their own signatures
CREATE POLICY "Users can read own signatures"
  ON public.signatures FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own signatures"
  ON public.signatures FOR INSERT
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can update own signatures"
  ON public.signatures FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users can delete own signatures"
  ON public.signatures FOR DELETE
  USING (auth.uid() = user_id);

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_signatures_updated_at
  BEFORE UPDATE ON public.signatures
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_updated_at();
```

**Step 2: Commit**

```bash
mkdir -p supabase/migrations
git add supabase/migrations/20260222000000_create_signatures_table.sql
git commit -m "feat(db): add signatures table migration with RLS"
```

---

## Task 5: Install Phase 2 Dependencies

Install the npm packages needed for the editor UI.

**Step 1: Install packages**

```bash
npx expo install react-native-webview @gorhom/bottom-sheet
npm install react-native-draggable-flatlist
```

Note: `react-native-draggable-flatlist` is not in Expo's blessed package list so use `npm install` directly. `react-native-webview` and `@gorhom/bottom-sheet` should be installed via `npx expo install` to get compatible versions.

**Step 2: Verify installation**

Run: `npx tsc --noEmit`
Expected: Clean (exit code 0). If there are type errors from new packages, they are likely due to version mismatches — resolve by checking `@types/*` packages.

**Step 3: Commit**

```bash
git add package.json package-lock.json
git commit -m "chore: install phase 2 deps (webview, bottom-sheet, draggable-flatlist)"
```

---

## Task 6: Editor Route + Navigation Setup

Add the editor screen route to Expo Router and update the signatures list to navigate to it.

**Files:**
- Create: `app/editor/[id].tsx` (editor screen placeholder)
- Create: `app/editor/_layout.tsx` (editor layout — modal presentation)
- Modify: `app/_layout.tsx` (add editor route to Stack)

**Step 1: Create editor layout**

```typescript
// app/editor/_layout.tsx
import { Stack } from 'expo-router';

export default function EditorLayout() {
  return (
    <Stack screenOptions={{ headerShown: false, presentation: 'modal' }}>
      <Stack.Screen name="[id]" />
    </Stack>
  );
}
```

**Step 2: Create editor screen placeholder**

```typescript
// app/editor/[id].tsx
import { View, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import { useLocalSearchParams } from 'expo-router';
import { spacing } from '../../lib/constants/theme';

export default function EditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <View style={styles.container}>
      <Text variant="headlineSmall">Editor</Text>
      <Text variant="bodyMedium">Signature ID: {id}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
});
```

**Step 3: Add editor route to root layout**

In `app/_layout.tsx`, add a `Stack.Screen` for the editor group inside the `<Stack>`:

```typescript
// Add after the existing Stack.Screen entries:
<Stack.Screen name="editor" options={{ headerShown: false, presentation: 'modal' }} />
```

**Step 4: Verify the app compiles**

Run: `npx tsc --noEmit`
Expected: Clean

**Step 5: Commit**

```bash
git add app/editor/_layout.tsx app/editor/[id].tsx app/_layout.tsx
git commit -m "feat(nav): add editor route with modal presentation"
```

---

## Task 7: Signatures List Screen

Replace the placeholder signatures screen with a real list that shows the user's signatures and a FAB to create new ones.

**Files:**
- Modify: `app/(tabs)/signatures/index.tsx`

**Step 1: Implement the signatures list**

```typescript
// app/(tabs)/signatures/index.tsx
import { useCallback, useEffect } from 'react';
import { View, FlatList, StyleSheet, RefreshControl } from 'react-native';
import { Text, Card, FAB, IconButton, useTheme, ActivityIndicator } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { useSignatureStore } from '../../../lib/stores/signatures';
import { spacing, borderRadius } from '../../../lib/constants/theme';

export default function SignaturesScreen() {
  const router = useRouter();
  const theme = useTheme();
  const { signatures, isLoading, loadSignatures, createSignature, deleteSignature } =
    useSignatureStore();

  useEffect(() => {
    loadSignatures();
  }, [loadSignatures]);

  const handleCreate = useCallback(async () => {
    const id = await createSignature();
    router.push(`/editor/${id}`);
  }, [createSignature, router]);

  const handleOpen = useCallback(
    (id: string) => {
      router.push(`/editor/${id}`);
    },
    [router],
  );

  if (isLoading && signatures.length === 0) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {signatures.length === 0 ? (
        <View style={styles.centered}>
          <Text variant="headlineSmall" style={styles.emptyTitle}>
            No Signatures Yet
          </Text>
          <Text variant="bodyMedium" style={{ color: theme.colors.onSurfaceVariant }}>
            Tap + to create your first signature.
          </Text>
        </View>
      ) : (
        <FlatList
          data={signatures}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl refreshing={isLoading} onRefresh={loadSignatures} />
          }
          renderItem={({ item }) => (
            <Card style={styles.card} onPress={() => handleOpen(item.id)}>
              <Card.Title
                title={item.name}
                subtitle={`${item.config.blocks.length} blocks · v${item.version}`}
                right={(props) => (
                  <IconButton
                    {...props}
                    icon="delete-outline"
                    onPress={() => deleteSignature(item.id)}
                  />
                )}
              />
            </Card>
          )}
        />
      )}
      <FAB icon="plus" style={styles.fab} onPress={handleCreate} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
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
  list: {
    padding: spacing.md,
  },
  card: {
    marginBottom: spacing.sm,
    borderRadius: borderRadius.md,
  },
  fab: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
  },
});
```

**Step 2: Verify TypeScript**

Run: `npx tsc --noEmit`
Expected: Clean

**Step 3: Commit**

```bash
git add app/(tabs)/signatures/index.tsx
git commit -m "feat(ui): implement signatures list with CRUD and FAB"
```

---

## Task 8: Editor Screen — Canvas + Block List

Build the main editor screen with the live HTML preview canvas and the draggable block list.

**Files:**
- Modify: `app/editor/[id].tsx` (full editor implementation)
- Create: `lib/components/editor/EditorCanvas.tsx`
- Create: `lib/components/editor/BlockList.tsx`
- Create: `lib/components/editor/BlockListItem.tsx`
- Create: `lib/components/editor/EditorHeader.tsx`

**Step 1: Create EditorHeader**

```typescript
// lib/components/editor/EditorHeader.tsx
import { View, StyleSheet } from 'react-native';
import { Appbar, TextInput } from 'react-native-paper';
import { useRouter } from 'expo-router';
import { spacing } from '../../constants/theme';

interface Props {
  name: string;
  onNameChange: (name: string) => void;
  onSave: () => void;
  isDirty: boolean;
}

export function EditorHeader({ name, onNameChange, onSave, isDirty }: Props) {
  const router = useRouter();

  return (
    <Appbar.Header>
      <Appbar.BackAction onPress={() => router.back()} />
      <Appbar.Content
        title={
          <TextInput
            value={name}
            onChangeText={onNameChange}
            mode="flat"
            dense
            style={styles.nameInput}
          />
        }
      />
      <Appbar.Action icon="content-save" onPress={onSave} disabled={!isDirty} />
    </Appbar.Header>
  );
}

const styles = StyleSheet.create({
  nameInput: {
    backgroundColor: 'transparent',
    fontSize: 16,
    height: 40,
    paddingHorizontal: spacing.xs,
  },
});
```

**Step 2: Create EditorCanvas**

```typescript
// lib/components/editor/EditorCanvas.tsx
import { useRef, useMemo } from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import { WebView } from 'react-native-webview';
import type { SignatureConfig } from '../../html-generator/types';
import { generateSignatureHTML } from '../../html-generator';
import { spacing } from '../../constants/theme';

interface Props {
  config: SignatureConfig | null;
}

export function EditorCanvas({ config }: Props) {
  const webViewRef = useRef<WebView>(null);

  const htmlContent = useMemo(() => {
    if (!config || config.blocks.filter((b) => b.enabled).length === 0) {
      return '<html><body style="display:flex;align-items:center;justify-content:center;height:100vh;font-family:sans-serif;color:#94A3B8;"><p>Add blocks to see a preview</p></body></html>';
    }
    // Generate without tracking for preview
    const previewConfig = { ...config, tracking: undefined };
    const { html } = generateSignatureHTML(previewConfig);
    return `<html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:16px;background:#fff;">${html}</body></html>`;
  }, [config]);

  return (
    <View style={styles.container}>
      <Text variant="labelSmall" style={styles.label}>
        Preview
      </Text>
      <WebView
        ref={webViewRef}
        source={{ html: htmlContent }}
        style={styles.webview}
        scrollEnabled={true}
        scalesPageToFit={false}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  label: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xs,
    color: '#64748B',
  },
  webview: {
    flex: 1,
    backgroundColor: '#FFFFFF',
  },
});
```

**Step 3: Create BlockListItem**

```typescript
// lib/components/editor/BlockListItem.tsx
import { View, StyleSheet, TouchableOpacity } from 'react-native';
import { Text, Switch, IconButton, useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { SignatureBlock } from '../../html-generator/types';
import { BLOCK_METADATA } from '../../editor/block-defaults';
import { spacing, borderRadius } from '../../constants/theme';

interface Props {
  block: SignatureBlock;
  isSelected: boolean;
  onPress: () => void;
  onToggle: () => void;
  onDelete: () => void;
  drag: () => void;
  isActive: boolean;
}

export function BlockListItem({ block, isSelected, onPress, onToggle, onDelete, drag, isActive }: Props) {
  const theme = useTheme();
  const meta = BLOCK_METADATA[block.type];

  return (
    <TouchableOpacity
      onPress={onPress}
      onLongPress={drag}
      style={[
        styles.container,
        isSelected && { borderColor: theme.colors.primary, borderWidth: 2 },
        isActive && { backgroundColor: theme.colors.primaryContainer, opacity: 0.9 },
      ]}
    >
      <MaterialCommunityIcons
        name="drag-horizontal-variant"
        size={20}
        color="#94A3B8"
        style={styles.dragHandle}
      />
      <MaterialCommunityIcons name={meta.icon as any} size={20} color={theme.colors.primary} />
      <Text variant="bodyMedium" style={styles.label} numberOfLines={1}>
        {meta.label}
      </Text>
      <Switch value={block.enabled} onValueChange={onToggle} />
      <IconButton icon="close" size={18} onPress={onDelete} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    backgroundColor: '#FFFFFF',
    borderRadius: borderRadius.sm,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: spacing.xs,
  },
  dragHandle: {
    marginRight: spacing.sm,
  },
  label: {
    flex: 1,
    marginLeft: spacing.sm,
  },
});
```

**Step 4: Create BlockList**

```typescript
// lib/components/editor/BlockList.tsx
import { View, StyleSheet } from 'react-native';
import { Button, Text } from 'react-native-paper';
import DraggableFlatList, { RenderItemParams } from 'react-native-draggable-flatlist';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import type { SignatureBlock } from '../../html-generator/types';
import { BlockListItem } from './BlockListItem';
import { useEditorStore } from '../../stores/editor';
import { spacing } from '../../constants/theme';

export function BlockList() {
  const draft = useEditorStore((s) => s.draft);
  const selectedBlockId = useEditorStore((s) => s.selectedBlockId);
  const { moveBlock, removeBlock, toggleBlock, selectBlock, openInspector, openBlockPicker } =
    useEditorStore();

  const blocks = draft?.blocks ?? [];

  const handlePress = (id: string) => {
    selectBlock(id);
    openInspector();
  };

  const renderItem = ({ item, drag, isActive }: RenderItemParams<SignatureBlock>) => (
    <BlockListItem
      block={item}
      isSelected={item.id === selectedBlockId}
      onPress={() => handlePress(item.id)}
      onToggle={() => toggleBlock(item.id)}
      onDelete={() => removeBlock(item.id)}
      drag={drag}
      isActive={isActive}
    />
  );

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text variant="labelSmall" style={styles.label}>
          Blocks ({blocks.length})
        </Text>
        <Button icon="plus" mode="text" compact onPress={openBlockPicker}>
          Add
        </Button>
      </View>
      {blocks.length === 0 ? (
        <View style={styles.empty}>
          <Text variant="bodyMedium" style={styles.emptyText}>
            No blocks yet. Tap "Add" to get started.
          </Text>
        </View>
      ) : (
        <GestureHandlerRootView style={{ flex: 1 }}>
          <DraggableFlatList
            data={blocks}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            onDragEnd={({ from, to }) => moveBlock(from, to)}
            contentContainerStyle={styles.listContent}
          />
        </GestureHandlerRootView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
  },
  label: {
    color: '#64748B',
  },
  empty: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  emptyText: {
    color: '#94A3B8',
  },
  listContent: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xxl,
  },
});
```

**Step 5: Wire up the editor screen**

```typescript
// app/editor/[id].tsx
import { useCallback, useEffect, useState } from 'react';
import { View, StyleSheet, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSignatureStore } from '../../lib/stores/signatures';
import { useEditorStore } from '../../lib/stores/editor';
import { EditorHeader } from '../../lib/components/editor/EditorHeader';
import { EditorCanvas } from '../../lib/components/editor/EditorCanvas';
import { BlockList } from '../../lib/components/editor/BlockList';
import { spacing } from '../../lib/constants/theme';

export default function EditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { signatures, updateSignature, renameSignature } = useSignatureStore();
  const { draft, isDirty, initDraft, saveDraft, discardDraft } = useEditorStore();

  const signature = signatures.find((s) => s.id === id);
  const [name, setName] = useState(signature?.name ?? 'Untitled Signature');

  useEffect(() => {
    if (signature) {
      initDraft(signature.config);
      setName(signature.name);
    }
    return () => {
      discardDraft();
    };
  }, [id]);

  const handleSave = useCallback(async () => {
    if (!id || !draft) return;
    const config = saveDraft();
    if (config) {
      await updateSignature(id, config);
    }
    if (name !== signature?.name) {
      await renameSignature(id, name);
    }
  }, [id, draft, name, signature?.name, saveDraft, updateSignature, renameSignature]);

  return (
    <View style={styles.container}>
      <EditorHeader
        name={name}
        onNameChange={setName}
        onSave={handleSave}
        isDirty={isDirty || name !== signature?.name}
      />
      <View style={styles.canvas}>
        <EditorCanvas config={draft} />
      </View>
      <View style={styles.blockList}>
        <BlockList />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  canvas: {
    flex: 2,
  },
  blockList: {
    flex: 3,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
});
```

**Step 6: Verify TypeScript**

Run: `npx tsc --noEmit`
Expected: Clean

**Step 7: Commit**

```bash
git add lib/components/editor/EditorHeader.tsx lib/components/editor/EditorCanvas.tsx lib/components/editor/BlockListItem.tsx lib/components/editor/BlockList.tsx app/editor/[id].tsx
git commit -m "feat(editor): add editor screen with canvas and draggable block list"
```

---

## Task 9: Block Picker Bottom Sheet

Add the bottom sheet that shows all 17 block types in a categorized grid for adding blocks.

**Files:**
- Create: `lib/components/editor/BlockPicker.tsx`
- Modify: `app/editor/[id].tsx` (render BlockPicker)

**Step 1: Create BlockPicker**

```typescript
// lib/components/editor/BlockPicker.tsx
import { useCallback, useMemo, useRef } from 'react';
import { View, StyleSheet, FlatList, TouchableOpacity } from 'react-native';
import { Text, useTheme } from 'react-native-paper';
import BottomSheet, { BottomSheetView } from '@gorhom/bottom-sheet';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import type { BlockType } from '../../html-generator/types';
import { BLOCK_METADATA } from '../../editor/block-defaults';
import { useEditorStore } from '../../stores/editor';
import { spacing, borderRadius } from '../../constants/theme';

type BlockCategory = 'essential' | 'actions' | 'content' | 'utility';

const CATEGORY_LABELS: Record<BlockCategory, string> = {
  essential: 'Essential',
  actions: 'Actions',
  content: 'Content',
  utility: 'Utility',
};

const CATEGORY_ORDER: BlockCategory[] = ['essential', 'actions', 'content', 'utility'];

export function BlockPicker() {
  const theme = useTheme();
  const sheetRef = useRef<BottomSheet>(null);
  const isOpen = useEditorStore((s) => s.isBlockPickerOpen);
  const { addBlock, closeBlockPicker, selectBlock, openInspector } = useEditorStore();

  const grouped = useMemo(() => {
    const groups: Record<BlockCategory, { type: BlockType; label: string; icon: string }[]> = {
      essential: [],
      actions: [],
      content: [],
      utility: [],
    };
    for (const [type, meta] of Object.entries(BLOCK_METADATA)) {
      groups[meta.category].push({ type: type as BlockType, label: meta.label, icon: meta.icon });
    }
    return groups;
  }, []);

  const handleSelect = useCallback(
    (type: BlockType) => {
      addBlock(type);
      closeBlockPicker();
      // Select the newly added block and open inspector
      const draft = useEditorStore.getState().draft;
      if (draft && draft.blocks.length > 0) {
        const lastBlock = draft.blocks[draft.blocks.length - 1];
        selectBlock(lastBlock.id);
        openInspector();
      }
    },
    [addBlock, closeBlockPicker, selectBlock, openInspector],
  );

  if (!isOpen) return null;

  return (
    <BottomSheet
      ref={sheetRef}
      snapPoints={['60%', '90%']}
      enablePanDownToClose
      onClose={closeBlockPicker}
    >
      <BottomSheetView style={styles.content}>
        <Text variant="titleMedium" style={styles.title}>
          Add Block
        </Text>
        {CATEGORY_ORDER.map((category) => (
          <View key={category} style={styles.section}>
            <Text variant="labelMedium" style={styles.categoryLabel}>
              {CATEGORY_LABELS[category]}
            </Text>
            <View style={styles.grid}>
              {grouped[category].map((item) => (
                <TouchableOpacity
                  key={item.type}
                  style={styles.gridItem}
                  onPress={() => handleSelect(item.type)}
                >
                  <View style={[styles.iconContainer, { backgroundColor: theme.colors.primaryContainer }]}>
                    <MaterialCommunityIcons
                      name={item.icon as any}
                      size={24}
                      color={theme.colors.primary}
                    />
                  </View>
                  <Text variant="labelSmall" numberOfLines={1} style={styles.itemLabel}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}
      </BottomSheetView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    flex: 1,
    paddingHorizontal: spacing.md,
  },
  title: {
    marginBottom: spacing.md,
  },
  section: {
    marginBottom: spacing.md,
  },
  categoryLabel: {
    color: '#64748B',
    marginBottom: spacing.sm,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
  },
  gridItem: {
    alignItems: 'center',
    width: 72,
    marginBottom: spacing.sm,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  itemLabel: {
    textAlign: 'center',
  },
});
```

**Step 2: Add BlockPicker to editor screen**

In `app/editor/[id].tsx`, import and render `<BlockPicker />` at the end of the View, after BlockList:

```typescript
import { BlockPicker } from '../../lib/components/editor/BlockPicker';

// Inside the return, after the blockList View:
<BlockPicker />
```

**Step 3: Verify TypeScript**

Run: `npx tsc --noEmit`
Expected: Clean

**Step 4: Commit**

```bash
git add lib/components/editor/BlockPicker.tsx app/editor/[id].tsx
git commit -m "feat(editor): add block picker bottom sheet with categorized grid"
```

---

## Task 10: Block Inspector — Framework + Identity/Contact Forms

Build the block inspector bottom sheet with per-type config forms. Start with the framework and the first two forms (identity and contact).

**Files:**
- Create: `lib/components/editor/BlockInspector.tsx`
- Create: `lib/components/editor/forms/IdentityForm.tsx`
- Create: `lib/components/editor/forms/ContactForm.tsx`
- Modify: `app/editor/[id].tsx` (render BlockInspector)

**Step 1: Create IdentityForm**

```typescript
// lib/components/editor/forms/IdentityForm.tsx
import { View, StyleSheet } from 'react-native';
import { TextInput } from 'react-native-paper';
import { spacing } from '../../../constants/theme';

interface Props {
  config: Record<string, unknown>;
  onChange: (config: Record<string, unknown>) => void;
}

export function IdentityForm({ config, onChange }: Props) {
  const update = (key: string, value: string) => onChange({ [key]: value });

  return (
    <View style={styles.container}>
      <TextInput
        label="Full Name *"
        value={(config.fullName as string) ?? ''}
        onChangeText={(v) => update('fullName', v)}
        mode="outlined"
        dense
        style={styles.input}
      />
      <TextInput
        label="Title"
        value={(config.title as string) ?? ''}
        onChangeText={(v) => update('title', v)}
        mode="outlined"
        dense
        style={styles.input}
      />
      <TextInput
        label="Company"
        value={(config.company as string) ?? ''}
        onChangeText={(v) => update('company', v)}
        mode="outlined"
        dense
        style={styles.input}
      />
      <TextInput
        label="Pronouns"
        value={(config.pronouns as string) ?? ''}
        onChangeText={(v) => update('pronouns', v)}
        mode="outlined"
        dense
        style={styles.input}
      />
      <TextInput
        label="Credentials"
        value={(config.credentials as string) ?? ''}
        onChangeText={(v) => update('credentials', v)}
        mode="outlined"
        dense
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  input: { backgroundColor: '#FFFFFF' },
});
```

**Step 2: Create ContactForm**

```typescript
// lib/components/editor/forms/ContactForm.tsx
import { View, StyleSheet } from 'react-native';
import { TextInput, SegmentedButtons } from 'react-native-paper';
import { spacing } from '../../../constants/theme';

interface Props {
  config: Record<string, unknown>;
  onChange: (config: Record<string, unknown>) => void;
}

export function ContactForm({ config, onChange }: Props) {
  const update = (key: string, value: unknown) => onChange({ [key]: value });

  return (
    <View style={styles.container}>
      <TextInput
        label="Email"
        value={(config.email as string) ?? ''}
        onChangeText={(v) => update('email', v)}
        mode="outlined"
        dense
        keyboardType="email-address"
        style={styles.input}
      />
      <TextInput
        label="Phone"
        value={(config.phone as string) ?? ''}
        onChangeText={(v) => update('phone', v)}
        mode="outlined"
        dense
        keyboardType="phone-pad"
        style={styles.input}
      />
      <TextInput
        label="Address"
        value={(config.address as string) ?? ''}
        onChangeText={(v) => update('address', v)}
        mode="outlined"
        dense
        style={styles.input}
      />
      <TextInput
        label="Website"
        value={(config.website as string) ?? ''}
        onChangeText={(v) => update('website', v)}
        mode="outlined"
        dense
        keyboardType="url"
        style={styles.input}
      />
      <SegmentedButtons
        value={(config.layout as string) ?? 'horizontal'}
        onValueChange={(v) => update('layout', v)}
        buttons={[
          { value: 'horizontal', label: 'Horizontal' },
          { value: 'vertical', label: 'Vertical' },
        ]}
        density="small"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  input: { backgroundColor: '#FFFFFF' },
});
```

**Step 3: Create BlockInspector**

```typescript
// lib/components/editor/BlockInspector.tsx
import { useRef } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { Text, TextInput } from 'react-native-paper';
import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { useEditorStore } from '../../stores/editor';
import { BLOCK_METADATA } from '../../editor/block-defaults';
import { IdentityForm } from './forms/IdentityForm';
import { ContactForm } from './forms/ContactForm';
import { spacing } from '../../constants/theme';

function GenericForm({ config, onChange }: { config: Record<string, unknown>; onChange: (c: Record<string, unknown>) => void }) {
  return (
    <View style={{ gap: spacing.sm }}>
      {Object.entries(config).map(([key, value]) => {
        if (typeof value === 'string' || typeof value === 'number') {
          return (
            <TextInput
              key={key}
              label={key}
              value={String(value)}
              onChangeText={(v) => onChange({ [key]: typeof value === 'number' ? Number(v) || 0 : v })}
              mode="outlined"
              dense
              style={{ backgroundColor: '#FFFFFF' }}
            />
          );
        }
        return null;
      })}
    </View>
  );
}

const FORM_REGISTRY: Record<string, React.FC<{ config: Record<string, unknown>; onChange: (c: Record<string, unknown>) => void }>> = {
  identity: IdentityForm,
  contact: ContactForm,
};

export function BlockInspector() {
  const sheetRef = useRef<BottomSheet>(null);
  const isOpen = useEditorStore((s) => s.isInspectorOpen);
  const selectedBlockId = useEditorStore((s) => s.selectedBlockId);
  const draft = useEditorStore((s) => s.draft);
  const { updateBlockConfig, closeInspector } = useEditorStore();

  const block = draft?.blocks.find((b) => b.id === selectedBlockId);

  if (!isOpen || !block) return null;

  const meta = BLOCK_METADATA[block.type];
  const FormComponent = FORM_REGISTRY[block.type] ?? GenericForm;

  const handleChange = (config: Record<string, unknown>) => {
    updateBlockConfig(block.id, config);
  };

  return (
    <BottomSheet
      ref={sheetRef}
      snapPoints={['50%', '80%']}
      enablePanDownToClose
      onClose={closeInspector}
    >
      <BottomSheetScrollView contentContainerStyle={styles.content}>
        <Text variant="titleMedium" style={styles.title}>
          {meta.label}
        </Text>
        <FormComponent config={block.config} onChange={handleChange} />
      </BottomSheetScrollView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xxl,
  },
  title: {
    marginBottom: spacing.md,
  },
});
```

**Step 4: Add BlockInspector to editor screen**

In `app/editor/[id].tsx`, import and render `<BlockInspector />` after `<BlockPicker />`:

```typescript
import { BlockInspector } from '../../lib/components/editor/BlockInspector';

// Inside the return, after BlockPicker:
<BlockInspector />
```

**Step 5: Verify TypeScript**

Run: `npx tsc --noEmit`
Expected: Clean

**Step 6: Commit**

```bash
git add lib/components/editor/forms/IdentityForm.tsx lib/components/editor/forms/ContactForm.tsx lib/components/editor/BlockInspector.tsx app/editor/[id].tsx
git commit -m "feat(editor): add block inspector with identity and contact forms"
```

---

## Task 11: Block Inspector — Remaining Essential Forms

Add the 4 remaining typed forms: social, logo, headshot, cta_button.

**Files:**
- Create: `lib/components/editor/forms/SocialForm.tsx`
- Create: `lib/components/editor/forms/LogoForm.tsx`
- Create: `lib/components/editor/forms/HeadshotForm.tsx`
- Create: `lib/components/editor/forms/CtaButtonForm.tsx`
- Modify: `lib/components/editor/BlockInspector.tsx` (register forms)

**Step 1: Create SocialForm**

```typescript
// lib/components/editor/forms/SocialForm.tsx
import { View, StyleSheet } from 'react-native';
import { TextInput, IconButton, Button, SegmentedButtons } from 'react-native-paper';
import { spacing } from '../../../constants/theme';

interface SocialLink {
  platform: string;
  url: string;
}

interface Props {
  config: Record<string, unknown>;
  onChange: (config: Record<string, unknown>) => void;
}

export function SocialForm({ config, onChange }: Props) {
  const links = (config.links as SocialLink[]) ?? [];
  const iconStyle = (config.iconStyle as string) ?? 'filled';

  const updateLink = (index: number, field: keyof SocialLink, value: string) => {
    const updated = links.map((link, i) =>
      i === index ? { ...link, [field]: value } : link,
    );
    onChange({ links: updated });
  };

  const addLink = () => {
    onChange({ links: [...links, { platform: '', url: '' }] });
  };

  const removeLink = (index: number) => {
    onChange({ links: links.filter((_, i) => i !== index) });
  };

  return (
    <View style={styles.container}>
      {links.map((link, index) => (
        <View key={index} style={styles.linkRow}>
          <TextInput
            label="Platform"
            value={link.platform}
            onChangeText={(v) => updateLink(index, 'platform', v)}
            mode="outlined"
            dense
            style={[styles.input, { flex: 1 }]}
          />
          <TextInput
            label="URL"
            value={link.url}
            onChangeText={(v) => updateLink(index, 'url', v)}
            mode="outlined"
            dense
            keyboardType="url"
            style={[styles.input, { flex: 2 }]}
          />
          <IconButton icon="close" size={18} onPress={() => removeLink(index)} />
        </View>
      ))}
      <Button icon="plus" mode="outlined" compact onPress={addLink}>
        Add Link
      </Button>
      <SegmentedButtons
        value={iconStyle}
        onValueChange={(v) => onChange({ iconStyle: v })}
        buttons={[
          { value: 'filled', label: 'Filled' },
          { value: 'outline', label: 'Outline' },
          { value: 'brand-color', label: 'Brand' },
        ]}
        density="small"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  input: { backgroundColor: '#FFFFFF' },
});
```

**Step 2: Create LogoForm**

```typescript
// lib/components/editor/forms/LogoForm.tsx
import { View, StyleSheet } from 'react-native';
import { TextInput } from 'react-native-paper';
import { spacing } from '../../../constants/theme';

interface Props {
  config: Record<string, unknown>;
  onChange: (config: Record<string, unknown>) => void;
}

export function LogoForm({ config, onChange }: Props) {
  const update = (key: string, value: unknown) => onChange({ [key]: value });

  return (
    <View style={styles.container}>
      <TextInput
        label="Image URL *"
        value={(config.imageUrl as string) ?? ''}
        onChangeText={(v) => update('imageUrl', v)}
        mode="outlined"
        dense
        keyboardType="url"
        style={styles.input}
      />
      <TextInput
        label="Link URL"
        value={(config.linkUrl as string) ?? ''}
        onChangeText={(v) => update('linkUrl', v)}
        mode="outlined"
        dense
        keyboardType="url"
        style={styles.input}
      />
      <TextInput
        label="Width (px)"
        value={String((config.width as number) ?? 120)}
        onChangeText={(v) => update('width', Number(v) || 0)}
        mode="outlined"
        dense
        keyboardType="numeric"
        style={styles.input}
      />
      <TextInput
        label="Alt Text"
        value={(config.altText as string) ?? ''}
        onChangeText={(v) => update('altText', v)}
        mode="outlined"
        dense
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  input: { backgroundColor: '#FFFFFF' },
});
```

**Step 3: Create HeadshotForm**

```typescript
// lib/components/editor/forms/HeadshotForm.tsx
import { View, StyleSheet } from 'react-native';
import { TextInput, SegmentedButtons } from 'react-native-paper';
import { spacing } from '../../../constants/theme';

interface Props {
  config: Record<string, unknown>;
  onChange: (config: Record<string, unknown>) => void;
}

export function HeadshotForm({ config, onChange }: Props) {
  const update = (key: string, value: unknown) => onChange({ [key]: value });

  return (
    <View style={styles.container}>
      <TextInput
        label="Image URL *"
        value={(config.imageUrl as string) ?? ''}
        onChangeText={(v) => update('imageUrl', v)}
        mode="outlined"
        dense
        keyboardType="url"
        style={styles.input}
      />
      <SegmentedButtons
        value={(config.shape as string) ?? 'circle'}
        onValueChange={(v) => update('shape', v)}
        buttons={[
          { value: 'circle', label: 'Circle' },
          { value: 'rounded-square', label: 'Rounded' },
          { value: 'square', label: 'Square' },
        ]}
        density="small"
      />
      <TextInput
        label="Size (px)"
        value={String((config.size as number) ?? 80)}
        onChangeText={(v) => update('size', Number(v) || 0)}
        mode="outlined"
        dense
        keyboardType="numeric"
        style={styles.input}
      />
      <TextInput
        label="Alt Text"
        value={(config.altText as string) ?? ''}
        onChangeText={(v) => update('altText', v)}
        mode="outlined"
        dense
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  input: { backgroundColor: '#FFFFFF' },
});
```

**Step 4: Create CtaButtonForm**

```typescript
// lib/components/editor/forms/CtaButtonForm.tsx
import { View, StyleSheet } from 'react-native';
import { TextInput } from 'react-native-paper';
import { spacing } from '../../../constants/theme';

interface Props {
  config: Record<string, unknown>;
  onChange: (config: Record<string, unknown>) => void;
}

export function CtaButtonForm({ config, onChange }: Props) {
  const update = (key: string, value: unknown) => onChange({ [key]: value });

  return (
    <View style={styles.container}>
      <TextInput
        label="Button Text *"
        value={(config.text as string) ?? ''}
        onChangeText={(v) => update('text', v)}
        mode="outlined"
        dense
        style={styles.input}
      />
      <TextInput
        label="URL *"
        value={(config.url as string) ?? ''}
        onChangeText={(v) => update('url', v)}
        mode="outlined"
        dense
        keyboardType="url"
        style={styles.input}
      />
      <TextInput
        label="Background Color"
        value={(config.backgroundColor as string) ?? '#2563EB'}
        onChangeText={(v) => update('backgroundColor', v)}
        mode="outlined"
        dense
        style={styles.input}
      />
      <TextInput
        label="Text Color"
        value={(config.textColor as string) ?? '#FFFFFF'}
        onChangeText={(v) => update('textColor', v)}
        mode="outlined"
        dense
        style={styles.input}
      />
      <TextInput
        label="Border Radius (px)"
        value={String((config.borderRadius as number) ?? 4)}
        onChangeText={(v) => update('borderRadius', Number(v) || 0)}
        mode="outlined"
        dense
        keyboardType="numeric"
        style={styles.input}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.sm },
  input: { backgroundColor: '#FFFFFF' },
});
```

**Step 5: Register all forms in BlockInspector**

In `lib/components/editor/BlockInspector.tsx`, add the new imports and register them:

```typescript
import { SocialForm } from './forms/SocialForm';
import { LogoForm } from './forms/LogoForm';
import { HeadshotForm } from './forms/HeadshotForm';
import { CtaButtonForm } from './forms/CtaButtonForm';

const FORM_REGISTRY: Record<string, React.FC<{ config: Record<string, unknown>; onChange: (c: Record<string, unknown>) => void }>> = {
  identity: IdentityForm,
  contact: ContactForm,
  social: SocialForm,
  logo: LogoForm,
  headshot: HeadshotForm,
  cta_button: CtaButtonForm,
};
```

**Step 6: Verify TypeScript**

Run: `npx tsc --noEmit`
Expected: Clean

**Step 7: Commit**

```bash
git add lib/components/editor/forms/SocialForm.tsx lib/components/editor/forms/LogoForm.tsx lib/components/editor/forms/HeadshotForm.tsx lib/components/editor/forms/CtaButtonForm.tsx lib/components/editor/BlockInspector.tsx
git commit -m "feat(editor): add social, logo, headshot, and CTA button inspector forms"
```

---

## Task 12: Style Panel

Build the bottom sheet for editing global styles (layout, colors, fonts).

**Files:**
- Create: `lib/components/editor/StylePanel.tsx`
- Modify: `app/editor/[id].tsx` (render StylePanel, add toolbar button)

**Step 1: Create StylePanel**

```typescript
// lib/components/editor/StylePanel.tsx
import { useRef } from 'react';
import { View, StyleSheet } from 'react-native';
import { Text, TextInput, SegmentedButtons } from 'react-native-paper';
import BottomSheet, { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import type { LayoutType } from '../../html-generator/types';
import { useEditorStore } from '../../stores/editor';
import { spacing } from '../../constants/theme';

const EMAIL_SAFE_FONTS = [
  { value: 'Arial, Helvetica, sans-serif', label: 'Arial' },
  { value: 'Georgia, serif', label: 'Georgia' },
  { value: 'Verdana, Geneva, sans-serif', label: 'Verdana' },
  { value: 'Tahoma, Geneva, sans-serif', label: 'Tahoma' },
  { value: "'Times New Roman', Times, serif", label: 'Times' },
];

const LAYOUT_OPTIONS: { value: LayoutType; label: string }[] = [
  { value: 'vertical', label: 'Vertical' },
  { value: 'horizontal', label: 'Horizontal' },
  { value: 'hybrid', label: 'Hybrid' },
  { value: 'two_column', label: '2-Column' },
  { value: 'card', label: 'Card' },
];

export function StylePanel() {
  const sheetRef = useRef<BottomSheet>(null);
  const isOpen = useEditorStore((s) => s.isStylePanelOpen);
  const draft = useEditorStore((s) => s.draft);
  const { setLayout, updateStyles, closeStylePanel } = useEditorStore();

  if (!isOpen || !draft) return null;

  const { styles: globalStyles, layout } = draft;

  return (
    <BottomSheet
      ref={sheetRef}
      snapPoints={['50%', '80%']}
      enablePanDownToClose
      onClose={closeStylePanel}
    >
      <BottomSheetScrollView contentContainerStyle={panelStyles.content}>
        <Text variant="titleMedium" style={panelStyles.title}>
          Signature Style
        </Text>

        <Text variant="labelMedium" style={panelStyles.sectionLabel}>
          Layout
        </Text>
        <SegmentedButtons
          value={layout}
          onValueChange={(v) => setLayout(v as LayoutType)}
          buttons={LAYOUT_OPTIONS}
          density="small"
          style={panelStyles.segmented}
        />

        <Text variant="labelMedium" style={panelStyles.sectionLabel}>
          Font
        </Text>
        <SegmentedButtons
          value={globalStyles.fontFamily}
          onValueChange={(v) => updateStyles({ fontFamily: v })}
          buttons={EMAIL_SAFE_FONTS}
          density="small"
          style={panelStyles.segmented}
        />

        <Text variant="labelMedium" style={panelStyles.sectionLabel}>
          Colors
        </Text>
        <TextInput
          label="Primary Color"
          value={globalStyles.primaryColor}
          onChangeText={(v) => updateStyles({ primaryColor: v })}
          mode="outlined"
          dense
          style={panelStyles.input}
        />
        <TextInput
          label="Secondary Color"
          value={globalStyles.secondaryColor}
          onChangeText={(v) => updateStyles({ secondaryColor: v })}
          mode="outlined"
          dense
          style={panelStyles.input}
        />
        <TextInput
          label="Link Color"
          value={globalStyles.linkColor}
          onChangeText={(v) => updateStyles({ linkColor: v })}
          mode="outlined"
          dense
          style={panelStyles.input}
        />

        <Text variant="labelMedium" style={panelStyles.sectionLabel}>
          Typography
        </Text>
        <TextInput
          label="Font Size (px)"
          value={String(globalStyles.fontSize)}
          onChangeText={(v) => updateStyles({ fontSize: Number(v) || 14 })}
          mode="outlined"
          dense
          keyboardType="numeric"
          style={panelStyles.input}
        />
        <TextInput
          label="Max Width (px)"
          value={String(globalStyles.maxWidth)}
          onChangeText={(v) => updateStyles({ maxWidth: Number(v) || 600 })}
          mode="outlined"
          dense
          keyboardType="numeric"
          style={panelStyles.input}
        />
      </BottomSheetScrollView>
    </BottomSheet>
  );
}

const panelStyles = StyleSheet.create({
  content: {
    paddingHorizontal: spacing.md,
    paddingBottom: spacing.xxl,
  },
  title: {
    marginBottom: spacing.md,
  },
  sectionLabel: {
    color: '#64748B',
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  segmented: {
    marginBottom: spacing.sm,
  },
  input: {
    backgroundColor: '#FFFFFF',
    marginBottom: spacing.sm,
  },
});
```

**Step 2: Add StylePanel + toolbar button to editor screen**

In `app/editor/[id].tsx`:

1. Import StylePanel and the `openStylePanel` action
2. Add a style button in EditorHeader (or add a small toolbar below the canvas)
3. Render `<StylePanel />` after BlockInspector

```typescript
import { StylePanel } from '../../lib/components/editor/StylePanel';

// In the editor header area, add a style button:
// Modify EditorHeader to accept onStylePress, or add a small toolbar:
const { openStylePanel } = useEditorStore();

// Render at end:
<StylePanel />
```

Also update `EditorHeader` to accept an optional `onStylePress` prop and render a palette icon:

```typescript
// In EditorHeader, add:
<Appbar.Action icon="palette" onPress={onStylePress} />
```

**Step 3: Verify TypeScript**

Run: `npx tsc --noEmit`
Expected: Clean

**Step 4: Commit**

```bash
git add lib/components/editor/StylePanel.tsx lib/components/editor/EditorHeader.tsx app/editor/[id].tsx
git commit -m "feat(editor): add style panel for layout, colors, and typography"
```

---

## Task 13: Final Verification and Cleanup

Run the full test suite, TypeScript check, and lint. Fix any issues. Format code.

**Step 1: Run existing tests**

Run: `npx jest --no-cache`
Expected: All 498+ tests pass (Phase 1 tests still green, plus new store tests)

**Step 2: Run TypeScript check**

Run: `npx tsc --noEmit`
Expected: Clean (exit code 0)

**Step 3: Run Prettier**

Run: `npx prettier --write "lib/**/*.ts" "lib/**/*.tsx" "__tests__/**/*.ts" "app/**/*.tsx"`
Expected: Files formatted

**Step 4: Re-run tests after formatting**

Run: `npx jest --no-cache`
Expected: All tests still pass

**Step 5: Commit formatting if changed**

```bash
git add -A
git commit -m "style: format phase 2 files with Prettier"
```

**Step 6: Run full verification**

```bash
npx tsc --noEmit && npx jest --no-cache && echo "ALL CHECKS PASS"
```

Expected: "ALL CHECKS PASS"

---

## Summary

| Task | Description | New Files | Tests |
|------|-------------|-----------|-------|
| 1 | Block defaults registry | `lib/editor/block-defaults.ts` | ~20 |
| 2 | Editor store (block ops) | `lib/stores/editor.ts` | ~20 |
| 3 | Database types + signature store | `lib/stores/signatures.ts`, `lib/types/database.ts` | ~5 |
| 4 | Supabase migration | `supabase/migrations/*.sql` | 0 |
| 5 | Install dependencies | `package.json` | 0 |
| 6 | Editor route + navigation | `app/editor/[id].tsx`, `app/editor/_layout.tsx` | 0 |
| 7 | Signatures list screen | `app/(tabs)/signatures/index.tsx` | 0 |
| 8 | Editor screen (canvas + block list) | 4 component files | 0 |
| 9 | Block picker bottom sheet | `BlockPicker.tsx` | 0 |
| 10 | Block inspector + identity/contact forms | 3 component files | 0 |
| 11 | Social/logo/headshot/CTA forms | 4 form files | 0 |
| 12 | Style panel | `StylePanel.tsx` | 0 |
| 13 | Final verification & cleanup | — | verify all |

**Total new files:** ~20
**Estimated new tests:** ~45 (stores)
**Exit criteria:** Add/remove/reorder blocks persists and renders correctly.
