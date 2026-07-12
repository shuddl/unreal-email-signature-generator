import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { type } from '../../lib/constants/design';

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

describe('ScreenHeader', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCanGoBack.mockReturnValue(false);
  });

  it('renders utility headers with a restrained single-line title treatment', () => {
    const { getByText } = render(<ScreenHeader title="SETTINGS" size="compact" />);

    const title = getByText('SETTINGS');
    expect(title).toHaveProp('numberOfLines', 1);
    expect(title).toHaveStyle(type.headline);
  });

  it('falls back to an explicit route when history is unavailable', () => {
    const { getByText } = render(<ScreenHeader title="SETTINGS" showBack fallbackHref="/config" />);

    fireEvent.press(getByText('< BACK'));

    expect(mockReplace).toHaveBeenCalledWith('/config');
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('uses history when the router can navigate back', () => {
    mockCanGoBack.mockReturnValue(true);
    const { getByText } = render(<ScreenHeader title="SETTINGS" showBack fallbackHref="/config" />);

    fireEvent.press(getByText('< BACK'));

    expect(mockBack).toHaveBeenCalledTimes(1);
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
