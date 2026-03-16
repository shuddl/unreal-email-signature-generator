import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockCreateSignature = jest.fn();
const mockUpdateSignature = jest.fn();

jest.mock('expo-router', () => ({
  useRouter: () => ({ replace: mockReplace, back: mockBack, push: jest.fn() }),
}));

jest.mock('react-native-safe-area-context', () => {
  const insets = { top: 0, bottom: 0, left: 0, right: 0 };
  const frame = { x: 0, y: 0, width: 390, height: 844 };
  return {
    SafeAreaProvider: ({ children }: any) => children,
    SafeAreaView: ({ children }: any) => children,
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => frame,
    initialWindowMetrics: { insets, frame },
  };
});

jest.mock('../../lib/stores/ai-signature-generator', () => {
  const { create } = require('zustand');
  return {
    useAiSignatureGeneratorStore: create(() => ({
      generatedConfig: null,
      reasoning: null,
      isLoading: false,
      error: null,
      brief: '',
      setBrief: jest.fn(),
      generate: jest.fn(),
      clear: jest.fn(),
    })),
  };
});

jest.mock('../../lib/stores/signatures', () => {
  const { create } = require('zustand');
  return {
    useSignatureStore: create(() => ({
      createSignature: (...args: any[]) => mockCreateSignature(...args),
      updateSignature: (...args: any[]) => mockUpdateSignature(...args),
    })),
  };
});

const AiGenerateScreen = require('../../app/(tabs)/signatures/ai-generate').default;

describe('AiGenerateScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    const { useAiSignatureGeneratorStore } = require('../../lib/stores/ai-signature-generator');
    useAiSignatureGeneratorStore.setState({
      generatedConfig: null,
      reasoning: null,
      isLoading: false,
      error: null,
      brief: '',
      setBrief: jest.fn(),
      generate: jest.fn(),
      clear: jest.fn(),
    });
    mockCreateSignature.mockResolvedValue('sig-123');
    mockUpdateSignature.mockResolvedValue(true);
  });

  it('shows brief guidance before the minimum detail threshold is met', () => {
    const { useAiSignatureGeneratorStore } = require('../../lib/stores/ai-signature-generator');
    useAiSignatureGeneratorStore.setState({ brief: 'short brief' });

    const { getByText } = render(<AiGenerateScreen />);
    expect(getByText('Add a few more details so the generator has enough context.')).toBeTruthy();
  });

  it('shows inline generation failure with retry action', () => {
    const mockGenerate = jest.fn();
    const { useAiSignatureGeneratorStore } = require('../../lib/stores/ai-signature-generator');
    useAiSignatureGeneratorStore.setState({
      error: 'service unavailable',
      generate: mockGenerate,
    });

    const { getByText } = render(<AiGenerateScreen />);
    expect(getByText('AI generation failed')).toBeTruthy();
    expect(getByText('service unavailable')).toBeTruthy();

    fireEvent.press(getByText('RETRY'));
    expect(mockGenerate).toHaveBeenCalled();
  });

  it('navigates directly to the editor after saving a generated signature', async () => {
    const { useAiSignatureGeneratorStore } = require('../../lib/stores/ai-signature-generator');
    useAiSignatureGeneratorStore.setState({
      generatedConfig: {
        layout: 'vertical',
        blocks: [],
        styles: {
          primaryColor: '#000000',
          secondaryColor: '#666666',
          fontFamily: 'Arial, Helvetica, sans-serif',
          fontSize: 14,
          lineHeight: 1.4,
          linkColor: '#0000FF',
          maxWidth: 600,
        },
      },
      clear: jest.fn(),
    });

    const { getByText } = render(<AiGenerateScreen />);
    fireEvent.press(getByText('SAVE SIGNATURE'));

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith('/editor/sig-123');
    });
  });

  it('shows inline save failure when signature persistence fails', async () => {
    const { useAiSignatureGeneratorStore } = require('../../lib/stores/ai-signature-generator');
    useAiSignatureGeneratorStore.setState({
      generatedConfig: {
        layout: 'vertical',
        blocks: [],
        styles: {
          primaryColor: '#000000',
          secondaryColor: '#666666',
          fontFamily: 'Arial, Helvetica, sans-serif',
          fontSize: 14,
          lineHeight: 1.4,
          linkColor: '#0000FF',
          maxWidth: 600,
        },
      },
    });
    mockCreateSignature.mockRejectedValueOnce(new Error('save offline'));

    const { getByText } = render(<AiGenerateScreen />);
    fireEvent.press(getByText('SAVE SIGNATURE'));

    await waitFor(() => {
      expect(getByText('Signature save failed')).toBeTruthy();
    });

    expect(getByText('save offline')).toBeTruthy();
  });
});
