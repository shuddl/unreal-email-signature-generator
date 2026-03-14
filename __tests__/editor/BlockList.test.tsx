import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { BlockList } from '../../lib/components/editor/BlockList';
import type { SignatureBlock } from '../../lib/html-generator/types';
import { colors as designColors } from '../../lib/constants/design';

const mockMoveBlock = jest.fn();
const mockToggleBlock = jest.fn();
const mockRemoveBlock = jest.fn();
const mockSelectBlock = jest.fn();
const mockOpenInspector = jest.fn();
const mockOpenBlockPicker = jest.fn();

jest.mock('../../lib/stores/editor', () => ({
  useEditorStore: () => ({
    moveBlock: mockMoveBlock,
    toggleBlock: mockToggleBlock,
    removeBlock: mockRemoveBlock,
    selectBlock: mockSelectBlock,
    openInspector: mockOpenInspector,
    openBlockPicker: mockOpenBlockPicker,
  }),
}));

jest.mock('react-native-gesture-handler', () => {
  const { View } = require('react-native');
  return {
    GestureHandlerRootView: ({ children, style }: any) => <View style={style}>{children}</View>,
  };
});

jest.mock('react-native-draggable-flatlist', () => {
  const { View } = require('react-native');
  return {
    __esModule: true,
    default: ({ data, renderItem }: any) => (
      <View>
        {data.map((item: any, index: number) => (
          <View key={item.id}>
            {renderItem({
              item,
              drag: jest.fn(),
              isActive: false,
              getIndex: () => index,
            })}
          </View>
        ))}
      </View>
    ),
  };
});

const blocks: SignatureBlock[] = [
  {
    id: 'block-1',
    type: 'identity',
    enabled: true,
    order: 0,
    config: {},
  },
];

describe('BlockList', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('uses a touch-safe canonical add action', () => {
    const screen = render(<BlockList blocks={blocks} selectedBlockId={null} />);

    const addButton = screen.getByTestId('block-list-add-button');
    const style = StyleSheet.flatten(addButton.props.style);

    expect(style.backgroundColor).toBe(designColors.surface);
    expect(style.borderRadius).toBe(0);
    expect(style.minHeight).toBe(44);

    fireEvent.press(addButton);
    expect(mockOpenBlockPicker).toHaveBeenCalledTimes(1);
  });
});
