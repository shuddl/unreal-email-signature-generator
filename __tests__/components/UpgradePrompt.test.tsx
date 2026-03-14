import React from 'react';
import { StyleSheet, TouchableOpacity } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import { UpgradePrompt } from '../../lib/components/UpgradePrompt';
import { colors as designColors } from '../../lib/constants/design';

describe('UpgradePrompt', () => {
  const defaultProps = {
    visible: true,
    templateName: 'Executive Pro',
    onDismiss: jest.fn(),
    onBrowseFree: jest.fn(),
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders when visible is true', () => {
    const { getByText } = render(<UpgradePrompt {...defaultProps} />);
    expect(getByText('Premium Template')).toBeTruthy();
    expect(getByText('Executive Pro')).toBeTruthy();
    expect(
      getByText('Upgrade to Pro to unlock this template and all premium designs.')
    ).toBeTruthy();
    expect(getByText(/Upgrade Coming Soon/)).toBeTruthy();
    expect(getByText('Browse Free Templates')).toBeTruthy();
  });

  it('does not render content when visible is false', () => {
    const { queryByText } = render(<UpgradePrompt {...defaultProps} visible={false} />);
    expect(queryByText('Premium Template')).toBeNull();
  });

  it('calls onBrowseFree when browse button is pressed', () => {
    const { getByText } = render(<UpgradePrompt {...defaultProps} />);
    fireEvent.press(getByText('Browse Free Templates'));
    expect(defaultProps.onBrowseFree).toHaveBeenCalledTimes(1);
  });

  it('calls onDismiss when upgrade button is pressed', () => {
    const { getByText } = render(<UpgradePrompt {...defaultProps} />);
    fireEvent.press(getByText(/Upgrade Coming Soon/));
    expect(defaultProps.onDismiss).toHaveBeenCalledTimes(1);
  });

  it('displays the provided template name', () => {
    const { getByText } = render(<UpgradePrompt {...defaultProps} templateName="Bold Creative" />);
    expect(getByText('Bold Creative')).toBeTruthy();
  });

  it('uses the canonical primary CTA styling for the upgrade action', () => {
    const { UNSAFE_getAllByType } = render(<UpgradePrompt {...defaultProps} />);
    const [upgradeButton] = UNSAFE_getAllByType(TouchableOpacity);
    const style = StyleSheet.flatten(upgradeButton.props.style);

    expect(style.backgroundColor).toBe(designColors.fg);
    expect(style.borderRadius).toBe(0);
    expect(style.minHeight).toBe(44);
  });
});
