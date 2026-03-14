import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';

import { StylePanel } from '../../lib/components/editor/StylePanel';
import { colors as designColors } from '../../lib/constants/design';

const mockStore = {
  isStylePanelOpen: true,
  closeStylePanel: jest.fn(),
  draft: {
    layout: 'vertical',
    blocks: [],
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
  setLayout: jest.fn(),
  updateStyles: jest.fn(),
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

describe('StylePanel', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('uses canonical surface, segment, and input styling', () => {
    const screen = render(<StylePanel />);

    const sheet = screen.getByTestId('style-panel-sheet');
    const segment = screen.getByTestId('style-panel-layout-vertical');
    const input = screen.getByTestId('style-panel-input-primary-color');

    const sheetStyle = StyleSheet.flatten(sheet.props.style);
    const segmentStyle = StyleSheet.flatten(segment.props.style);
    const inputStyle = StyleSheet.flatten(input.props.style);

    expect(sheetStyle.backgroundColor).toBe(designColors.surface);
    expect(segmentStyle.borderRadius).toBe(0);
    expect(segmentStyle.minHeight).toBeGreaterThanOrEqual(44);
    expect(inputStyle.borderRadius).toBe(0);
    expect(inputStyle.borderColor).toBe(designColors.border);
  });
});
