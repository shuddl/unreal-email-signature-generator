import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';

import { MetricCard } from '../../lib/components/MetricCard';
import { colors as designColors } from '../../lib/constants/design';

describe('MetricCard', () => {
  it('uses canonical surface styling for the card container', () => {
    const { getByTestId } = render(<MetricCard label="Open rate" value="42%" />);

    const card = getByTestId('metric-card');
    const style = StyleSheet.flatten(card.props.style);

    expect(style.backgroundColor).toBe(designColors.surface);
    expect(style.borderRadius).toBe(0);
  });
});
