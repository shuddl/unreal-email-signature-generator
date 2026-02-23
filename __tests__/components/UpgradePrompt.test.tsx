import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import { UpgradePrompt } from '../../lib/components/UpgradePrompt';

// Mock react-native-paper components
jest.mock('react-native-paper', () => {
  const { View, Text, TouchableOpacity } = require('react-native');

  const mockColors = {
    surface: '#FFFFFF',
    tertiary: '#F59E0B',
    onSurfaceVariant: '#475569',
    primary: '#2563EB',
    onSurface: '#0F172A',
    background: '#0A1628',
    onBackground: '#FFFFFF',
    onPrimary: '#FFFFFF',
    outline: '#CBD5E1',
    surfaceVariant: '#F1F5F9',
    primaryContainer: '#DBEAFE',
    secondary: '#64748B',
    tertiaryContainer: '#FEF3C7',
    error: '#EF4444',
    errorContainer: '#FEE2E2',
    elevation: {
      level0: 'transparent',
      level1: '#FFFFFF',
      level2: '#F8FAFC',
      level3: '#F1F5F9',
      level4: '#E2E8F0',
      level5: '#CBD5E1',
    },
  };

  return {
    MD3LightTheme: { colors: mockColors },
    PaperProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    Portal: ({ children }: { children: React.ReactNode }) => <>{children}</>,
    Modal: ({
      visible,
      children,
    }: {
      visible: boolean;
      children: React.ReactNode;
      onDismiss?: () => void;
      contentContainerStyle?: unknown;
    }) => (visible ? <View testID="modal">{children}</View> : null),
    Text: ({
      children,
      ...props
    }: {
      children: React.ReactNode;
      variant?: string;
      style?: unknown;
    }) => <Text {...props}>{children}</Text>,
    Button: ({
      children,
      onPress,
      ...props
    }: {
      children: React.ReactNode;
      onPress?: () => void;
      mode?: string;
      style?: unknown;
      icon?: string;
    }) => (
      <TouchableOpacity onPress={onPress} {...props}>
        <Text>{children}</Text>
      </TouchableOpacity>
    ),
    useTheme: () => ({
      colors: mockColors,
    }),
  };
});

// Mock @expo/vector-icons
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => {
  const { View } = require('react-native');
  return (props: { name: string; size: number; color: string }) => (
    <View testID={`icon-${props.name}`} />
  );
});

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
    const { getByText, getByTestId } = render(
      <UpgradePrompt {...defaultProps} />,
    );

    expect(getByTestId('modal')).toBeTruthy();
    expect(getByText('Premium Template')).toBeTruthy();
    expect(getByText('Executive Pro')).toBeTruthy();
    expect(
      getByText(
        'Upgrade to Pro to unlock this template and all premium designs.',
      ),
    ).toBeTruthy();
    expect(getByText('Upgrade to Pro')).toBeTruthy();
    expect(getByText('Browse Free Templates')).toBeTruthy();
  });

  it('does not render when visible is false', () => {
    const { queryByTestId } = render(
      <UpgradePrompt {...defaultProps} visible={false} />,
    );

    expect(queryByTestId('modal')).toBeNull();
  });

  it('calls onBrowseFree when browse button is pressed', () => {
    const { getByText } = render(<UpgradePrompt {...defaultProps} />);

    fireEvent.press(getByText('Browse Free Templates'));

    expect(defaultProps.onBrowseFree).toHaveBeenCalledTimes(1);
  });

  it('calls onDismiss when upgrade button is pressed', () => {
    const { getByText } = render(<UpgradePrompt {...defaultProps} />);

    fireEvent.press(getByText('Upgrade to Pro'));

    expect(defaultProps.onDismiss).toHaveBeenCalledTimes(1);
  });

  it('displays the provided template name', () => {
    const { getByText } = render(
      <UpgradePrompt {...defaultProps} templateName="Bold Creative" />,
    );

    expect(getByText('Bold Creative')).toBeTruthy();
  });
});
