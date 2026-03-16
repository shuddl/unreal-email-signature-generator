import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockCopySignatureHTML = jest.fn().mockResolvedValue(undefined);
const mockSendTestEmail = jest.fn().mockResolvedValue(undefined);

let mockSignatureId: string | undefined = 'sig-1';
let mockInstallState: any = {};

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: mockSignatureId }),
  useRouter: () => ({ back: mockBack, replace: mockReplace }),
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

jest.mock('../../lib/stores/install', () => ({
  useInstallStore: Object.assign(
    jest.fn((selector: (state: any) => unknown) => selector(mockInstallState)),
    {
      getState: () => mockInstallState,
    }
  ),
}));

const InstallGuideScreen = require('../../app/signature/[id]/install').default;

describe('InstallGuideScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockSignatureId = 'sig-1';
    mockInstallState = {
      isCopying: false,
      isSendingTest: false,
      copyError: null,
      testEmailError: null,
      copySignatureHTML: (...args: any[]) => mockCopySignatureHTML(...args),
      sendTestEmail: (...args: any[]) => mockSendTestEmail(...args),
    };
  });

  it('renders title and guide sections', () => {
    const { getByText } = render(<InstallGuideScreen />);
    expect(getByText('INSTALL')).toBeTruthy();
    expect(getByText('Install checklist')).toBeTruthy();
    expect(
      getByText(
        'Copy the HTML, open the email client guide you need, then send yourself a test before installing it broadly.'
      )
    ).toBeTruthy();
    expect(getByText('CHOOSE YOUR EMAIL CLIENT')).toBeTruthy();
    expect(getByText('GMAIL')).toBeTruthy();
    expect(getByText('OUTLOOK')).toBeTruthy();
    expect(getByText('APPLE MAIL')).toBeTruthy();
  });

  it('copies signature HTML and shows success notice', async () => {
    const { getByText } = render(<InstallGuideScreen />);
    fireEvent.press(getByText('COPY HTML FIRST'));

    await waitFor(() => {
      expect(mockCopySignatureHTML).toHaveBeenCalledWith('sig-1');
    });
    expect(getByText('Signature HTML copied')).toBeTruthy();
  });

  it('renders store-level copy error', () => {
    mockInstallState.copyError = 'clipboard unavailable';
    const { getByText } = render(<InstallGuideScreen />);
    expect(getByText('HTML copy failed')).toBeTruthy();
    expect(getByText('clipboard unavailable')).toBeTruthy();
  });

  it('handles invalid route params', () => {
    mockSignatureId = undefined;
    const { getByText } = render(<InstallGuideScreen />);
    expect(getByText('Install route is incomplete')).toBeTruthy();
    fireEvent.press(getByText('BACK TO SIGNATURES'));
    expect(mockReplace).toHaveBeenCalledWith('/signatures');
  });
});
