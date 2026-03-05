import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: 'sig-1' }),
  useRouter: () => ({ back: jest.fn() }),
}));

const mockCopySignatureHTML = jest.fn().mockResolvedValue(undefined);
const mockSendTestEmail = jest.fn().mockResolvedValue(undefined);

jest.mock('../../lib/stores/install', () => ({
  useInstallStore: Object.assign(
    jest.fn((selector: any) => {
      const state = {
        isCopying: false,
        isSendingTest: false,
        copyError: null,
        testEmailError: null,
        copySignatureHTML: mockCopySignatureHTML,
        sendTestEmail: mockSendTestEmail,
      };
      return selector(state);
    }),
    {
      getState: jest.fn().mockReturnValue({ copyError: null, testEmailError: null }),
    }
  ),
}));


import InstallGuideScreen from '../../app/signature/[id]/install';

describe('InstallGuideScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders install guide title', () => {
    const { getByText } = render(<InstallGuideScreen />);
    expect(getByText('Install Signature')).toBeTruthy();
  });

  it('renders copy button', () => {
    const { getByText } = render(<InstallGuideScreen />);
    expect(getByText('Copy Signature HTML')).toBeTruthy();
  });

  it('calls copy on button press', () => {
    const { getByText } = render(<InstallGuideScreen />);
    fireEvent.press(getByText('Copy Signature HTML'));
    expect(mockCopySignatureHTML).toHaveBeenCalledWith('sig-1');
  });

  it('renders email client guides', () => {
    const { getByText } = render(<InstallGuideScreen />);
    expect(getByText('Gmail')).toBeTruthy();
    expect(getByText('Outlook')).toBeTruthy();
    expect(getByText('Apple Mail')).toBeTruthy();
  });
});
