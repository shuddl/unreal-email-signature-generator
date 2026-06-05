import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';

import { BlockInspector } from '../../lib/components/editor/BlockInspector';
import { colors as designColors } from '../../lib/constants/design';

// LogoForm (rendered via BlockInspector) imports the animated-logo store, which
// imports the Supabase client. Stub it so the client isn't constructed at import.
jest.mock('../../lib/supabase', () => ({
  supabase: { functions: { invoke: jest.fn() } },
}));

const mockStore = {
  isInspectorOpen: true,
  closeInspector: jest.fn(),
  selectedBlockId: 'block-1',
  draft: {
    layout: 'vertical',
    blocks: [
      {
        id: 'block-1',
        type: 'identity',
        enabled: true,
        order: 0,
        config: {
          fullName: 'Ada Lovelace',
          title: 'Founder',
        },
      },
    ],
    styles: {
      primaryColor: '#2563EB',
      secondaryColor: '#64748B',
      linkColor: '#2563EB',
      fontFamily: 'Arial, sans-serif',
      fontSize: 14,
      lineHeight: 20,
      maxWidth: 600,
    },
  },
  updateBlockConfig: jest.fn(),
};

jest.mock('@gorhom/bottom-sheet', () => {
  const React = require('react');
  const { View } = require('react-native');

  const BottomSheet = React.forwardRef(({ children, ...props }: any, ref: any) => (
    <View ref={ref} {...props}>
      {children}
    </View>
  ));
  BottomSheet.displayName = 'MockBottomSheet';

  return {
    __esModule: true,
    default: BottomSheet,
    BottomSheetScrollView: ({ children, contentContainerStyle }: any) => (
      <View style={contentContainerStyle}>{children}</View>
    ),
  };
});

jest.mock('../../lib/stores/editor', () => ({
  useEditorStore: (selector: any) => selector(mockStore),
}));

describe('BlockInspector', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('uses the canonical sheet surface', () => {
    const screen = render(<BlockInspector />);

    const sheet = screen.getByTestId('block-inspector-sheet');
    const style = StyleSheet.flatten(sheet.props.style);

    expect(screen.getByText('Identity')).toBeTruthy();
    expect(style.backgroundColor).toBe(designColors.surface);
  });
});
