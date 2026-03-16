import React from 'react';
import { render } from '@testing-library/react-native';
import { Button } from '../../components/ui/Button';
import { colors } from '../../lib/constants/design';

describe('Button', () => {
  it('renders primary buttons with a filled background', () => {
    const { getByTestId } = render(
      <Button label="Next" onPress={() => undefined} mode="primary" testID="primary-button" />
    );

    expect(getByTestId('primary-button-surface')).toHaveStyle({
      backgroundColor: colors.fg,
    });
  });

  it('renders ghost buttons with an explicit border treatment', () => {
    const { getByTestId } = render(
      <Button label="Skip" onPress={() => undefined} mode="ghost" testID="ghost-button" />
    );

    expect(getByTestId('ghost-button-surface')).toHaveStyle({
      borderColor: colors.border,
      borderWidth: 0.5,
    });
  });
});
