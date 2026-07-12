import React from 'react';
import { StyleSheet } from 'react-native';
import { render, fireEvent } from '@testing-library/react-native';
import { EditorHeader } from '../../lib/components/editor/EditorHeader';

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({
    back: mockBack,
    replace: mockReplace,
    canGoBack: mockCanGoBack,
  }),
}));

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

  beforeEach(() => {
    jest.clearAllMocks();
    mockCanGoBack.mockReturnValue(false);
  });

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

  it('keeps action buttons at the 44pt touch target minimum', () => {
    const { getByLabelText } = render(<EditorHeader {...defaultProps} />);
    const copyButton = getByLabelText('Copy');
    const style = StyleSheet.flatten(copyButton.props.style);

    expect(style.width).toBe(44);
    expect(style.height).toBe(44);
  });

  it('falls back to signatures when editor history is unavailable', () => {
    const { getByLabelText } = render(<EditorHeader {...defaultProps} />);

    fireEvent.press(getByLabelText('Go back'));

    expect(mockReplace).toHaveBeenCalledWith('/signatures');
    expect(mockBack).not.toHaveBeenCalled();
  });
});
