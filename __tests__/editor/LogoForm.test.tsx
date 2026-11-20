import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { LogoForm } from '../../lib/components/editor/forms/LogoForm';

const mockGenerate = jest.fn();
let mockState: {
  generate: jest.Mock;
  isGenerating: boolean;
  error: string | null;
  result: unknown;
  clear: jest.Mock;
};

jest.mock('../../lib/stores/animated-logo', () => ({
  useAnimatedLogoStore: () => mockState,
}));

beforeEach(() => {
  jest.clearAllMocks();
  mockState = {
    generate: mockGenerate,
    isGenerating: false,
    error: null,
    result: null,
    clear: jest.fn(),
  };
});

describe('LogoForm animated controls', () => {
  it('renders the animated logo section with presets and an animate button', () => {
    const screen = render(<LogoForm config={{}} onChange={() => undefined} />);

    expect(screen.getByTestId('logo-form-prompt')).toBeTruthy();
    expect(screen.getByTestId('logo-form-preset-shimmer')).toBeTruthy();
    expect(screen.getByTestId('logo-form-preset-fade')).toBeTruthy();
    expect(screen.getByTestId('logo-form-animate')).toBeTruthy();
  });

  it('generates from a prompt and applies the animated fields on success', async () => {
    mockGenerate.mockResolvedValue({
      assetId: 'a1',
      animatedImageUrl: 'https://w/assets/a.gif',
      staticFallbackUrl: 'https://w/assets/a.png',
      firstFrameUrl: 'https://w/assets/a.png',
      width: 240,
      height: 120,
      altText: '',
      byteSize: 1,
      frameCount: 12,
      durationMs: 1,
    });
    const onChange = jest.fn();
    const screen = render(<LogoForm config={{}} onChange={onChange} />);

    fireEvent.changeText(screen.getByTestId('logo-form-prompt'), 'Acme rocket');
    fireEvent.press(screen.getByTestId('logo-form-animate'));

    await waitFor(() =>
      expect(mockGenerate).toHaveBeenCalledWith(
        expect.objectContaining({ prompt: 'Acme rocket', animationPreset: 'shimmer' })
      )
    );
    await waitFor(() =>
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({
          assetId: 'a1',
          animatedImageUrl: 'https://w/assets/a.gif',
          staticFallbackUrl: 'https://w/assets/a.png',
          animationMode: 'animated',
        })
      )
    );
  });

  it('animates the existing image with the selected preset when no prompt is given', async () => {
    mockGenerate.mockResolvedValue(null);
    const screen = render(
      <LogoForm config={{ imageUrl: 'https://cdn/logo.png' }} onChange={() => undefined} />
    );

    fireEvent.press(screen.getByTestId('logo-form-preset-pulse'));
    fireEvent.press(screen.getByTestId('logo-form-animate'));

    await waitFor(() =>
      expect(mockGenerate).toHaveBeenCalledWith(
        expect.objectContaining({
          animationPreset: 'pulse',
          sourceImageUrl: 'https://cdn/logo.png',
        })
      )
    );
  });

  it('shows a store error message', () => {
    mockState.error = 'The animated logo is too large for email. Try smaller dimensions.';
    const screen = render(<LogoForm config={{}} onChange={() => undefined} />);

    expect(screen.getByTestId('logo-form-animate-error')).toBeTruthy();
  });

  it('previews the animated logo and can remove the animation', () => {
    const onChange = jest.fn();
    const screen = render(
      <LogoForm
        config={{ animatedImageUrl: 'https://w/assets/a.gif', animationMode: 'animated' }}
        onChange={onChange}
      />
    );

    expect(screen.getByTestId('logo-form-animated-preview')).toBeTruthy();

    fireEvent.press(screen.getByTestId('logo-form-remove-animation'));
    expect(onChange).toHaveBeenCalledWith(
      expect.objectContaining({ animatedImageUrl: undefined, animationMode: 'static' })
    );
  });
});
