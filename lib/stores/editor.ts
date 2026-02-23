import { create } from 'zustand';
import type {
  SignatureConfig,
  BlockType,
  LayoutType,
  GlobalStyles,
} from '../html-generator/types';
import { createDefaultBlock } from '../editor/block-defaults';

// ─── Helper ─────────────────────────────────────────────────────────────────

function recomputeOrder(draft: SignatureConfig): void {
  draft.blocks.forEach((block, index) => {
    block.order = index;
  });
}

// ─── Store Interface ────────────────────────────────────────────────────────

interface EditorStore {
  // Draft config (local copy, saved on explicit save)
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

// ─── Store ──────────────────────────────────────────────────────────────────

export const useEditorStore = create<EditorStore>((set, get) => ({
  // ─── Initial State ──────────────────────────────────────────────────────

  draft: null,
  isDirty: false,
  selectedBlockId: null,
  isInspectorOpen: false,
  isBlockPickerOpen: false,
  isStylePanelOpen: false,

  // ─── Lifecycle ──────────────────────────────────────────────────────────

  initDraft: (config) => {
    const deepCopy: SignatureConfig = JSON.parse(JSON.stringify(config));
    set({ draft: deepCopy, isDirty: false });
  },

  saveDraft: () => {
    const { draft } = get();
    if (!draft) return null;

    const deepCopy: SignatureConfig = JSON.parse(JSON.stringify(draft));
    set({ isDirty: false });
    return deepCopy;
  },

  discardDraft: () => {
    set({
      draft: null,
      isDirty: false,
      selectedBlockId: null,
      isInspectorOpen: false,
      isBlockPickerOpen: false,
      isStylePanelOpen: false,
    });
  },

  // ─── Block Operations ───────────────────────────────────────────────────

  addBlock: (type) => {
    const { draft } = get();
    if (!draft) return;

    const newBlock = createDefaultBlock(type);
    newBlock.order = draft.blocks.length;

    set({
      draft: {
        ...draft,
        blocks: [...draft.blocks, newBlock],
      },
      isDirty: true,
    });
  },

  removeBlock: (id) => {
    const { draft, selectedBlockId } = get();
    if (!draft) return;

    const filtered = draft.blocks.filter((b) => b.id !== id);
    const updatedDraft = { ...draft, blocks: filtered };
    recomputeOrder(updatedDraft);

    set({
      draft: updatedDraft,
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

    const updatedDraft = { ...draft, blocks };
    recomputeOrder(updatedDraft);

    set({ draft: updatedDraft, isDirty: true });
  },

  toggleBlock: (id) => {
    const { draft } = get();
    if (!draft) return;

    set({
      draft: {
        ...draft,
        blocks: draft.blocks.map((b) =>
          b.id === id ? { ...b, enabled: !b.enabled } : b,
        ),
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

  // ─── Layout & Styles ───────────────────────────────────────────────────

  setLayout: (layout) => {
    const { draft } = get();
    if (!draft) return;

    set({
      draft: { ...draft, layout },
      isDirty: true,
    });
  },

  updateStyles: (styles) => {
    const { draft } = get();
    if (!draft) return;

    set({
      draft: {
        ...draft,
        styles: { ...draft.styles, ...styles },
      },
      isDirty: true,
    });
  },

  // ─── UI Actions ─────────────────────────────────────────────────────────

  selectBlock: (id) => set({ selectedBlockId: id }),
  openInspector: () => set({ isInspectorOpen: true }),
  closeInspector: () => set({ isInspectorOpen: false }),
  openBlockPicker: () => set({ isBlockPickerOpen: true }),
  closeBlockPicker: () => set({ isBlockPickerOpen: false }),
  openStylePanel: () => set({ isStylePanelOpen: true }),
  closeStylePanel: () => set({ isStylePanelOpen: false }),
}));
