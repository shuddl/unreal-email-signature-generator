import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn() }),
}));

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
    const { getByLabelText } = render(<EditorHeader {...defaultProps} />);
    expect(getByLabelText('Copy')).toBeTruthy();
  });

  it('renders history button', () => {
    const { getByLabelText } = render(<EditorHeader {...defaultProps} />);
    expect(getByLabelText('History')).toBeTruthy();
  });

  it('calls onCopyPress when copy button pressed', () => {
    const { getByLabelText } = render(<EditorHeader {...defaultProps} />);
    fireEvent.press(getByLabelText('Copy'));
    expect(defaultProps.onCopyPress).toHaveBeenCalledTimes(1);
  });

  it('calls onHistoryPress when history button pressed', () => {
    const { getByLabelText } = render(<EditorHeader {...defaultProps} />);
    fireEvent.press(getByLabelText('History'));
    expect(defaultProps.onHistoryPress).toHaveBeenCalledTimes(1);
  });

  it('disables save when not dirty', () => {
    const { getByLabelText } = render(<EditorHeader {...defaultProps} isDirty={false} />);
    const saveButton = getByLabelText('Save');
    expect(saveButton.props.disabled || saveButton.props.accessibilityState?.disabled).toBe(true);
  });
});
