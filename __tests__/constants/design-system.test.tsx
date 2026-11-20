import React from 'react';
import { StyleSheet } from 'react-native';
import { render } from '@testing-library/react-native';

import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { colors as designColors, spacing as designSpacing } from '../../lib/constants/design';
import {
  borderRadius,
  colors as themeColors,
  spacing as themeSpacing,
} from '../../lib/constants/theme';

describe('design system contract', () => {
  it('bridges shared theme surfaces back to the canonical design tokens', () => {
    expect(themeColors.background).toBe(designColors.bg);
    expect(themeColors.surface).toBe(designColors.surface);
    expect(themeColors.onSurface).toBe(designColors.fg);
    expect(themeColors.onSurfaceVariant).toBe(designColors.fgSecondary);
    expect(themeColors.border).toBe(designColors.border);
    expect(themeColors.primary).toBe(designColors.coral);
    expect(themeSpacing).toEqual(designSpacing);
    expect(borderRadius.none).toBe(0);
  });

  it('keeps button touch targets production-safe and square-edged', () => {
    const screen = render(<Button label="Save" onPress={() => undefined} testID="save-button" />);
    const surface = screen.getByTestId('save-button-surface');
    const idleStyle = StyleSheet.flatten(surface.props.style);

    expect(idleStyle.minHeight).toBe(44);
    expect(idleStyle.borderRadius).toBe(0);
  });

  it('uses a full coral border for input error state', () => {
    const screen = render(
      <Input
        label="Email"
        value=""
        onChangeText={() => undefined}
        placeholder="Email address"
        error="Required"
      />
    );

    const input = screen.getByPlaceholderText('Email address');
    const style = StyleSheet.flatten(input.props.style);

    expect(style.borderColor).toBe(designColors.coral);
  });
});
