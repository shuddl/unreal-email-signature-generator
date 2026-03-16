import React from 'react';
import { render } from '@testing-library/react-native';
import { ScreenHeader } from '../../components/ui/ScreenHeader';
import { type } from '../../lib/constants/design';

jest.mock('expo-router', () => ({
  useRouter: () => ({ back: jest.fn() }),
}));

describe('ScreenHeader', () => {
  it('renders utility headers with a restrained single-line title treatment', () => {
    const { getByText } = render(<ScreenHeader title="SETTINGS" size="compact" />);

    const title = getByText('SETTINGS');
    expect(title).toHaveProp('numberOfLines', 1);
    expect(title).toHaveStyle(type.headline);
  });
});
