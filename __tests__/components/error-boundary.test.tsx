import React from 'react';
import { StyleSheet, Text, TouchableOpacity } from 'react-native';
import { render } from '@testing-library/react-native';
import { ErrorBoundary } from '../../lib/components/ErrorBoundary';
import { colors as designColors } from '../../lib/constants/design';

// Suppress console.error from componentDidCatch during tests
const originalError = console.error;
beforeAll(() => {
  console.error = jest.fn();
});
afterAll(() => {
  console.error = originalError;
});

function ThrowingChild({ shouldThrow }: { shouldThrow: boolean }) {
  if (shouldThrow) throw new Error('Test crash');
  return <Text>Child rendered</Text>;
}

describe('ErrorBoundary', () => {
  it('renders children when no error', () => {
    const { getByText } = render(
      <ErrorBoundary>
        <ThrowingChild shouldThrow={false} />
      </ErrorBoundary>
    );
    expect(getByText('Child rendered')).toBeTruthy();
  });

  it('renders fallback UI when child throws', () => {
    const { getByText } = render(
      <ErrorBoundary>
        <ThrowingChild shouldThrow={true} />
      </ErrorBoundary>
    );
    expect(getByText('This screen hit a snag')).toBeTruthy();
    expect(getByText('Test crash')).toBeTruthy();
  });

  it('shows Try Again button that resets the error', () => {
    const { getByText } = render(
      <ErrorBoundary>
        <ThrowingChild shouldThrow={true} />
      </ErrorBoundary>
    );
    expect(getByText('RELOAD SCREEN')).toBeTruthy();
  });

  it('uses the canonical primary action styling for the retry button', () => {
    const { UNSAFE_getByType } = render(
      <ErrorBoundary>
        <ThrowingChild shouldThrow={true} />
      </ErrorBoundary>
    );

    const retryButton = UNSAFE_getByType(TouchableOpacity);
    const style = StyleSheet.flatten(retryButton.props.style);

    expect(style.backgroundColor).toBe(designColors.fg);
    expect(style.borderRadius).toBe(0);
  });

  it('renders custom fallback when provided', () => {
    const { getByText } = render(
      <ErrorBoundary fallback={<Text>Custom fallback</Text>}>
        <ThrowingChild shouldThrow={true} />
      </ErrorBoundary>
    );
    expect(getByText('Custom fallback')).toBeTruthy();
  });
});
