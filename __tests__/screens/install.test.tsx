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

jest.mock('react-native-paper', () => {
  const { View, Text, TouchableOpacity } = require('react-native');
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
      Header: ({ children }: any) => <View>{children}</View>,
      BackAction: ({ onPress }: any) => (
        <TouchableOpacity onPress={onPress} testID="back-button">
          <Text>Back</Text>
        </TouchableOpacity>
      ),
      Content: ({ title }: any) => <Text>{title}</Text>,
    },
    Text: ({ children, ...props }: any) => <Text {...props}>{children}</Text>,
    Button: ({ children, onPress, ...props }: any) => (
      <TouchableOpacity onPress={onPress} {...props}>
        <Text>{children}</Text>
      </TouchableOpacity>
    ),
    List: {
      Accordion: ({ children, title }: any) => (
        <View>
          <Text>{title}</Text>
          {children}
        </View>
      ),
      Item: ({ title, description }: any) => (
        <View>
          <Text>{title}</Text>
          {description && <Text>{description}</Text>}
        </View>
      ),
    },
    Divider: () => <View />,
    Snackbar: () => null,
    useTheme: () => ({
      colors: {
        background: '#FFF',
        surface: '#FFF',
        primary: '#2563EB',
        onSurface: '#000',
        onSurfaceVariant: '#666',
        tertiary: '#F59E0B',
        error: '#EF4444',
      },
    }),
  };
});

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
