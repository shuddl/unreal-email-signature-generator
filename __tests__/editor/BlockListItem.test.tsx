import React from 'react';
import { StyleSheet } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';

import { BlockListItem } from '../../lib/components/editor/BlockListItem';
import type { SignatureBlock } from '../../lib/html-generator/types';
import { colors as designColors } from '../../lib/constants/design';

const block: SignatureBlock = {
  id: 'block-1',
  type: 'identity',
  enabled: true,
  order: 0,
  config: {},
};

describe('BlockListItem', () => {
  it('uses canonical surface styling and touch-safe delete affordance', () => {
    const onDelete = jest.fn();
    const screen = render(
      <BlockListItem
        block={block}
        isSelected={false}
        onPress={() => undefined}
        onToggle={() => undefined}
        onDelete={onDelete}
        drag={() => undefined}
        isActive={false}
      />
    );

    const container = screen.getByTestId('block-list-item');
    const deleteButton = screen.getByTestId('block-list-item-delete');
    const containerStyle = StyleSheet.flatten(container.props.style);
    const deleteStyle = StyleSheet.flatten(deleteButton.props.style);

    expect(containerStyle.backgroundColor).toBe(designColors.surface);
    expect(containerStyle.borderRadius).toBe(0);
    expect(deleteStyle.minHeight).toBe(44);
    expect(deleteStyle.minWidth).toBe(44);

    fireEvent.press(deleteButton);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });
});
