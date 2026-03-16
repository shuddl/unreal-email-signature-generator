import React from 'react';
import { render } from '@testing-library/react-native';
import { StyleSheet, View } from 'react-native';
import { ListItem } from '../../components/ui/ListItem';

describe('ListItem', () => {
  it('uses a stable two-column row so long copy never collapses the right rail', () => {
    const { UNSAFE_getAllByType } = render(
      <ListItem
        title="ORGANIZATION"
        subtitle="TEAM MANAGEMENT AND BRAND KIT"
        showArrow
      />
    );

    const views = UNSAFE_getAllByType(View)
      .map((node) => StyleSheet.flatten(node.props.style))
      .filter(Boolean);

    expect(views[0]).toEqual(expect.objectContaining({
      width: '100%',
      alignSelf: 'stretch',
      flexDirection: 'row',
      minHeight: 44,
      paddingHorizontal: 24,
    }));
    expect(views).toEqual(expect.arrayContaining([expect.objectContaining({ minWidth: 0 })]));
    expect(views).toEqual(expect.arrayContaining([expect.objectContaining({ flexShrink: 0 })]));
  });
});
