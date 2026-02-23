import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn() }),
}));

jest.mock('react-native-paper', () => {
  const { View, Text, TouchableOpacity, TextInput } = require('react-native');
  return {
    MD3LightTheme: {
      colors: {
        background: '#FFF',
        surface: '#FFF',
        primary: '#2563EB',
        onSurface: '#000',
        onSurfaceVariant: '#666',
        error: '#EF4444',
      },
      roundness: 12,
    },
    Appbar: {
      Header: ({ children, ...props }: any) => <View {...props}>{children}</View>,
      BackAction: ({ onPress }: any) => (
        <TouchableOpacity onPress={onPress} testID="back-action">
          <Text>Back</Text>
        </TouchableOpacity>
      ),
      Action: ({ icon, onPress, disabled, ...props }: any) => (
        <TouchableOpacity
          onPress={onPress}
          disabled={disabled}
          testID={`action-${icon}`}
          {...props}
        >
          <Text>{icon}</Text>
        </TouchableOpacity>
      ),
    },
    TextInput: (props: any) => <TextInput {...props} />,
  };
});

import { EditorHeader } from '../../lib/components/editor/EditorHeader';

describe('EditorHeader', () => {
  const defaultProps = {
    name: 'Test Sig',
    onNameChange: jest.fn(),
    onSave: jest.fn(),
    isDirty: false,
    onStylePress: jest.fn(),
    onCopyPress: jest.fn(),
    onHistoryPress: jest.fn(),
  };

  it('renders copy button', () => {
    const { getByTestId } = render(<EditorHeader {...defaultProps} />);
    expect(getByTestId('action-content-copy')).toBeTruthy();
  });

  it('renders history button', () => {
    const { getByTestId } = render(<EditorHeader {...defaultProps} />);
    expect(getByTestId('action-history')).toBeTruthy();
  });

  it('calls onCopyPress when copy button pressed', () => {
    const { getByTestId } = render(<EditorHeader {...defaultProps} />);
    fireEvent.press(getByTestId('action-content-copy'));
    expect(defaultProps.onCopyPress).toHaveBeenCalledTimes(1);
  });

  it('calls onHistoryPress when history button pressed', () => {
    const { getByTestId } = render(<EditorHeader {...defaultProps} />);
    fireEvent.press(getByTestId('action-history'));
    expect(defaultProps.onHistoryPress).toHaveBeenCalledTimes(1);
  });

  it('disables save when not dirty', () => {
    const { getByTestId } = render(<EditorHeader {...defaultProps} isDirty={false} />);
    const saveButton = getByTestId('action-content-save');
    expect(
      saveButton.props.disabled ||
      saveButton.props.accessibilityState?.disabled
    ).toBe(true);
  });
});
