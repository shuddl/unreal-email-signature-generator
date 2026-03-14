import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';

import { BlockPicker } from '../../lib/components/editor/BlockPicker';
import { colors as designColors } from '../../lib/constants/design';

const mockStore = {
  isBlockPickerOpen: true,
  closeBlockPicker: jest.fn(),
  addBlock: jest.fn(),
  selectBlock: jest.fn(),
  openInspector: jest.fn(),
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

jest.mock('../../lib/stores/editor', () => {
  const useEditorStore = (selector: any) => selector(mockStore);
  useEditorStore.getState = () => ({ draft: { blocks: [] } });
  return { useEditorStore };
});

describe('BlockPicker', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('uses canonical surface styling for the sheet and block tiles', () => {
    const screen = render(<BlockPicker />);

    const sheet = screen.getByTestId('block-picker-sheet');
    const identityTile = screen.getByTestId('block-picker-item-identity');
    const identityIcon = screen.getByTestId('block-picker-item-icon-identity');

    const sheetStyle = StyleSheet.flatten(sheet.props.style);
    const tileStyle = StyleSheet.flatten(identityTile.props.style);
    const iconStyle = StyleSheet.flatten(identityIcon.props.style);

    expect(sheetStyle.backgroundColor).toBe(designColors.surface);
    expect(tileStyle.borderRadius).toBe(0);
    expect(tileStyle.minHeight).toBeGreaterThanOrEqual(44);
    expect(iconStyle.borderRadius).toBe(0);
    expect(iconStyle.backgroundColor).toBe(designColors.coralMuted);
  });
});
