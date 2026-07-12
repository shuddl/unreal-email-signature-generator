import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn();
const mockUpdateSignature = jest.fn().mockResolvedValue(undefined);
const mockRenameSignature = jest.fn().mockResolvedValue(undefined);
const mockInitDraft = jest.fn();
const mockSaveDraft = jest.fn(() => ({ blocks: [] }));
const mockDiscardDraft = jest.fn();
const mockOpenStylePanel = jest.fn();
const mockOpenBlockPicker = jest.fn();

const mockSignatureState = {
  signatures: [
    {
      id: 'sig-123',
      name: 'Primary Signature',
      config: { blocks: [] },
    },
  ],
  updateSignature: mockUpdateSignature,
  renameSignature: mockRenameSignature,
};

const mockEditorState = {
  draft: { blocks: [] },
  isDirty: true,
  selectedBlockId: null,
  initDraft: mockInitDraft,
  saveDraft: mockSaveDraft,
  discardDraft: mockDiscardDraft,
  openStylePanel: mockOpenStylePanel,
  openBlockPicker: mockOpenBlockPicker,
};

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: 'sig-123' }),
  useRouter: () => ({
    push: mockPush,
    back: mockBack,
    replace: mockReplace,
    canGoBack: mockCanGoBack,
  }),
}));

jest.mock('../../lib/stores/signatures', () => ({
  useSignatureStore: Object.assign(
    (selector: (state: typeof mockSignatureState) => unknown) => selector(mockSignatureState),
    { getState: () => mockSignatureState }
  ),
}));

jest.mock('../../lib/stores/editor', () => ({
  useEditorStore: Object.assign(
    (selector: (state: typeof mockEditorState) => unknown) => selector(mockEditorState),
    { getState: () => mockEditorState }
  ),
}));

jest.mock('../../lib/components/editor/EditorCanvas', () => ({
  EditorCanvas: () => null,
}));

jest.mock('../../lib/components/editor/BlockList', () => ({
  BlockList: () => null,
}));

jest.mock('../../lib/components/editor/BlockPicker', () => ({
  BlockPicker: () => null,
}));

jest.mock('../../lib/components/editor/BlockInspector', () => ({
  BlockInspector: () => null,
}));

jest.mock('../../lib/components/editor/StylePanel', () => ({
  StylePanel: () => null,
}));

jest.mock('react-native-safe-area-context', () => {
  const insets = { top: 0, bottom: 0, left: 0, right: 0 };
  const frame = { x: 0, y: 0, width: 390, height: 844 };
  return {
    SafeAreaProvider: ({ children }: any) => children,
    SafeAreaView: ({ children }: any) => children,
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => frame,
    initialWindowMetrics: { insets, frame },
  };
});

const EditorScreen = require('../../app/editor/[id]').default;

describe('EditorScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCanGoBack.mockReturnValue(false);
  });

  it('routes the forward CTA into the real install flow after saving the draft', async () => {
    const { getByText } = render(<EditorScreen />);

    fireEvent.press(getByText('INSTALL SIGNATURE'));

    await waitFor(() =>
      expect(mockUpdateSignature).toHaveBeenCalledWith('sig-123', { blocks: [] })
    );
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/signature/sig-123/install'));
  });

  it('opens the block picker from the primary authoring action', () => {
    const { getByText } = render(<EditorScreen />);

    fireEvent.press(getByText('ADD BLOCK'));

    expect(mockOpenBlockPicker).toHaveBeenCalledTimes(1);
    expect(mockOpenStylePanel).not.toHaveBeenCalled();
  });
});
