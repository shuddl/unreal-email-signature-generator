import { useEditorStore } from '../../lib/stores/editor';
import type { SignatureConfig, SignatureBlock } from '../../lib/html-generator/types';

// ─── Test Fixtures ──────────────────────────────────────────────────────────

function makeBlock(overrides: Partial<SignatureBlock> = {}): SignatureBlock {
  return {
    id: `block_${Math.random().toString(36).substring(2, 8)}`,
    type: 'identity',
    enabled: true,
    order: 0,
    config: { fullName: 'Test User' },
    ...overrides,
  };
}

function makeConfig(overrides: Partial<SignatureConfig> = {}): SignatureConfig {
  return {
    layout: 'horizontal',
    blocks: [
      makeBlock({ id: 'b1', type: 'identity', order: 0 }),
      makeBlock({ id: 'b2', type: 'contact', order: 1 }),
      makeBlock({ id: 'b3', type: 'social', order: 2 }),
    ],
    styles: {
      primaryColor: '#000000',
      secondaryColor: '#666666',
      fontFamily: 'Arial',
      fontSize: 14,
      lineHeight: 1.4,
      linkColor: '#2563EB',
      maxWidth: 600,
    },
    ...overrides,
  };
}

// ─── Reset store between tests ──────────────────────────────────────────────

beforeEach(() => {
  useEditorStore.setState({
    draft: null,
    isDirty: false,
    selectedBlockId: null,
    isInspectorOpen: false,
    isBlockPickerOpen: false,
    isStylePanelOpen: false,
  });
});

// ─── Initial State ──────────────────────────────────────────────────────────

describe('editor store', () => {
  describe('initial state', () => {
    it('starts with null draft and isDirty false', () => {
      const state = useEditorStore.getState();
      expect(state.draft).toBeNull();
      expect(state.isDirty).toBe(false);
    });

    it('starts with no block selected', () => {
      const state = useEditorStore.getState();
      expect(state.selectedBlockId).toBeNull();
    });

    it('starts with all panels closed', () => {
      const state = useEditorStore.getState();
      expect(state.isInspectorOpen).toBe(false);
      expect(state.isBlockPickerOpen).toBe(false);
      expect(state.isStylePanelOpen).toBe(false);
    });
  });

  // ─── Lifecycle ──────────────────────────────────────────────────────────

  describe('initDraft', () => {
    it('sets draft and resets isDirty to false', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);

      const state = useEditorStore.getState();
      expect(state.draft).not.toBeNull();
      expect(state.draft!.layout).toBe('horizontal');
      expect(state.draft!.blocks).toHaveLength(3);
      expect(state.isDirty).toBe(false);
    });

    it('deep copies the config (mutations do not affect original)', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);

      const state = useEditorStore.getState();
      // Mutate the draft; original should be unaffected
      state.draft!.blocks[0].config.fullName = 'Mutated';
      expect(config.blocks[0].config.fullName).toBe('Test User');
    });

    it('resets isDirty even if it was previously true', () => {
      // Make it dirty first
      useEditorStore.setState({ isDirty: true });
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);

      expect(useEditorStore.getState().isDirty).toBe(false);
    });
  });

  describe('saveDraft', () => {
    it('returns deep copy of current draft and resets isDirty', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);

      // Mark dirty
      useEditorStore.getState().addBlock('divider');
      expect(useEditorStore.getState().isDirty).toBe(true);

      const saved = useEditorStore.getState().saveDraft();
      expect(saved).not.toBeNull();
      expect(saved!.blocks).toHaveLength(4); // 3 original + 1 added
      expect(useEditorStore.getState().isDirty).toBe(false);

      // Verify deep copy (mutating saved does not affect store)
      saved!.layout = 'vertical';
      expect(useEditorStore.getState().draft!.layout).toBe('horizontal');
    });

    it('returns null when no draft exists', () => {
      const saved = useEditorStore.getState().saveDraft();
      expect(saved).toBeNull();
    });
  });

  describe('discardDraft', () => {
    it('clears draft, selectedBlockId, isDirty, and all panel booleans', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);
      useEditorStore.getState().selectBlock('b1');
      useEditorStore.getState().openInspector();
      useEditorStore.getState().openBlockPicker();
      useEditorStore.getState().openStylePanel();
      useEditorStore.setState({ isDirty: true });

      useEditorStore.getState().discardDraft();

      const state = useEditorStore.getState();
      expect(state.draft).toBeNull();
      expect(state.isDirty).toBe(false);
      expect(state.selectedBlockId).toBeNull();
      expect(state.isInspectorOpen).toBe(false);
      expect(state.isBlockPickerOpen).toBe(false);
      expect(state.isStylePanelOpen).toBe(false);
    });
  });

  // ─── Block Operations ───────────────────────────────────────────────────

  describe('addBlock', () => {
    it('appends a new block with order = blocks.length', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);

      useEditorStore.getState().addBlock('divider');

      const state = useEditorStore.getState();
      const blocks = state.draft!.blocks;
      expect(blocks).toHaveLength(4);
      expect(blocks[3].type).toBe('divider');
      expect(blocks[3].order).toBe(3);
      expect(blocks[3].enabled).toBe(true);
    });

    it('marks isDirty as true', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);
      expect(useEditorStore.getState().isDirty).toBe(false);

      useEditorStore.getState().addBlock('divider');
      expect(useEditorStore.getState().isDirty).toBe(true);
    });

    it('does nothing when no draft exists', () => {
      useEditorStore.getState().addBlock('divider');
      expect(useEditorStore.getState().draft).toBeNull();
    });
  });

  describe('removeBlock', () => {
    it('removes the block and recomputes order', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);

      useEditorStore.getState().removeBlock('b2');

      const blocks = useEditorStore.getState().draft!.blocks;
      expect(blocks).toHaveLength(2);
      expect(blocks[0].id).toBe('b1');
      expect(blocks[0].order).toBe(0);
      expect(blocks[1].id).toBe('b3');
      expect(blocks[1].order).toBe(1);
    });

    it('marks isDirty as true', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);

      useEditorStore.getState().removeBlock('b1');
      expect(useEditorStore.getState().isDirty).toBe(true);
    });

    it('deselects if the removed block was selected', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);
      useEditorStore.getState().selectBlock('b2');

      useEditorStore.getState().removeBlock('b2');

      expect(useEditorStore.getState().selectedBlockId).toBeNull();
    });

    it('keeps selection if a different block was removed', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);
      useEditorStore.getState().selectBlock('b1');

      useEditorStore.getState().removeBlock('b2');

      expect(useEditorStore.getState().selectedBlockId).toBe('b1');
    });

    it('does nothing when no draft exists', () => {
      useEditorStore.getState().removeBlock('b1');
      expect(useEditorStore.getState().draft).toBeNull();
    });
  });

  describe('moveBlock', () => {
    it('reorders blocks correctly (move last to first)', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);

      // Move b3 (index 2) to index 0
      useEditorStore.getState().moveBlock(2, 0);

      const blocks = useEditorStore.getState().draft!.blocks;
      expect(blocks[0].id).toBe('b3');
      expect(blocks[1].id).toBe('b1');
      expect(blocks[2].id).toBe('b2');

      // Order fields recomputed
      expect(blocks[0].order).toBe(0);
      expect(blocks[1].order).toBe(1);
      expect(blocks[2].order).toBe(2);
    });

    it('reorders blocks correctly (move first to last)', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);

      // Move b1 (index 0) to index 2
      useEditorStore.getState().moveBlock(0, 2);

      const blocks = useEditorStore.getState().draft!.blocks;
      expect(blocks[0].id).toBe('b2');
      expect(blocks[1].id).toBe('b3');
      expect(blocks[2].id).toBe('b1');
    });

    it('marks isDirty as true', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);

      useEditorStore.getState().moveBlock(0, 2);
      expect(useEditorStore.getState().isDirty).toBe(true);
    });

    it('does nothing when no draft exists', () => {
      useEditorStore.getState().moveBlock(0, 1);
      expect(useEditorStore.getState().draft).toBeNull();
    });
  });

  describe('toggleBlock', () => {
    it('flips enabled from true to false', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);

      useEditorStore.getState().toggleBlock('b1');

      const block = useEditorStore.getState().draft!.blocks.find((b) => b.id === 'b1');
      expect(block!.enabled).toBe(false);
    });

    it('flips enabled from false to true', () => {
      const config = makeConfig({
        blocks: [makeBlock({ id: 'b1', enabled: false })],
      });
      useEditorStore.getState().initDraft(config);

      useEditorStore.getState().toggleBlock('b1');

      const block = useEditorStore.getState().draft!.blocks.find((b) => b.id === 'b1');
      expect(block!.enabled).toBe(true);
    });

    it('marks isDirty as true', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);

      useEditorStore.getState().toggleBlock('b1');
      expect(useEditorStore.getState().isDirty).toBe(true);
    });

    it('does nothing when no draft exists', () => {
      useEditorStore.getState().toggleBlock('b1');
      expect(useEditorStore.getState().draft).toBeNull();
    });
  });

  describe('updateBlockConfig', () => {
    it('shallow merges config for the target block', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);

      useEditorStore.getState().updateBlockConfig('b1', { title: 'CEO' });

      const block = useEditorStore.getState().draft!.blocks.find((b) => b.id === 'b1');
      expect(block!.config.fullName).toBe('Test User'); // preserved
      expect(block!.config.title).toBe('CEO'); // added
    });

    it('preserves previously merged fields on subsequent updates', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);

      useEditorStore.getState().updateBlockConfig('b1', { title: 'CEO' });
      useEditorStore.getState().updateBlockConfig('b1', { company: 'Acme' });

      const block = useEditorStore.getState().draft!.blocks.find((b) => b.id === 'b1');
      expect(block!.config.fullName).toBe('Test User');
      expect(block!.config.title).toBe('CEO');
      expect(block!.config.company).toBe('Acme');
    });

    it('marks isDirty as true', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);

      useEditorStore.getState().updateBlockConfig('b1', { title: 'CEO' });
      expect(useEditorStore.getState().isDirty).toBe(true);
    });

    it('does nothing when no draft exists', () => {
      useEditorStore.getState().updateBlockConfig('b1', { title: 'CEO' });
      expect(useEditorStore.getState().draft).toBeNull();
    });
  });

  // ─── Layout & Styles ───────────────────────────────────────────────────

  describe('setLayout', () => {
    it('changes the layout type', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);

      useEditorStore.getState().setLayout('vertical');
      expect(useEditorStore.getState().draft!.layout).toBe('vertical');
    });

    it('marks isDirty as true', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);

      useEditorStore.getState().setLayout('card');
      expect(useEditorStore.getState().isDirty).toBe(true);
    });

    it('does nothing when no draft exists', () => {
      useEditorStore.getState().setLayout('vertical');
      expect(useEditorStore.getState().draft).toBeNull();
    });
  });

  describe('updateStyles', () => {
    it('shallow merges styles', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);

      useEditorStore.getState().updateStyles({ primaryColor: '#FF0000' });

      const styles = useEditorStore.getState().draft!.styles;
      expect(styles.primaryColor).toBe('#FF0000');
      expect(styles.fontFamily).toBe('Arial'); // preserved
    });

    it('preserves previously merged fields on subsequent updates', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);

      useEditorStore.getState().updateStyles({ primaryColor: '#FF0000' });
      useEditorStore.getState().updateStyles({ fontSize: 16 });

      const styles = useEditorStore.getState().draft!.styles;
      expect(styles.primaryColor).toBe('#FF0000');
      expect(styles.fontSize).toBe(16);
      expect(styles.fontFamily).toBe('Arial');
    });

    it('marks isDirty as true', () => {
      const config = makeConfig();
      useEditorStore.getState().initDraft(config);

      useEditorStore.getState().updateStyles({ fontSize: 16 });
      expect(useEditorStore.getState().isDirty).toBe(true);
    });

    it('does nothing when no draft exists', () => {
      useEditorStore.getState().updateStyles({ fontSize: 16 });
      expect(useEditorStore.getState().draft).toBeNull();
    });
  });

  // ─── UI Actions ─────────────────────────────────────────────────────────

  describe('selectBlock', () => {
    it('sets selectedBlockId', () => {
      useEditorStore.getState().selectBlock('b1');
      expect(useEditorStore.getState().selectedBlockId).toBe('b1');
    });

    it('clears selectedBlockId with null', () => {
      useEditorStore.getState().selectBlock('b1');
      useEditorStore.getState().selectBlock(null);
      expect(useEditorStore.getState().selectedBlockId).toBeNull();
    });
  });

  describe('inspector toggle', () => {
    it('openInspector sets isInspectorOpen to true', () => {
      useEditorStore.getState().openInspector();
      expect(useEditorStore.getState().isInspectorOpen).toBe(true);
    });

    it('closeInspector sets isInspectorOpen to false', () => {
      useEditorStore.getState().openInspector();
      useEditorStore.getState().closeInspector();
      expect(useEditorStore.getState().isInspectorOpen).toBe(false);
    });
  });

  describe('block picker toggle', () => {
    it('openBlockPicker sets isBlockPickerOpen to true', () => {
      useEditorStore.getState().openBlockPicker();
      expect(useEditorStore.getState().isBlockPickerOpen).toBe(true);
    });

    it('closeBlockPicker sets isBlockPickerOpen to false', () => {
      useEditorStore.getState().openBlockPicker();
      useEditorStore.getState().closeBlockPicker();
      expect(useEditorStore.getState().isBlockPickerOpen).toBe(false);
    });
  });

  describe('style panel toggle', () => {
    it('openStylePanel sets isStylePanelOpen to true', () => {
      useEditorStore.getState().openStylePanel();
      expect(useEditorStore.getState().isStylePanelOpen).toBe(true);
    });

    it('closeStylePanel sets isStylePanelOpen to false', () => {
      useEditorStore.getState().openStylePanel();
      useEditorStore.getState().closeStylePanel();
      expect(useEditorStore.getState().isStylePanelOpen).toBe(false);
    });
  });
});
