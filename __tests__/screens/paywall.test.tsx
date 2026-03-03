import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import PaywallScreen from '../../app/paywall/index';

jest.mock('expo-router', () => ({ useRouter: () => ({ back: jest.fn() }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../lib/stores/plan', () => ({
  usePlanStore: () => ({ plan: 'free' }),
}));

describe('PaywallScreen', () => {
  it('renders the header', () => {
    const { getByText } = render(<PaywallScreen />);
    expect(getByText('Choose Your Plan')).toBeTruthy();
  });

  it('renders all four plan tiers', () => {
    const { getByText } = render(<PaywallScreen />);
    expect(getByText('Free')).toBeTruthy();
    expect(getByText('Pro')).toBeTruthy();
    expect(getByText('Business')).toBeTruthy();
    expect(getByText('Enterprise')).toBeTruthy();
  });

  it('shows prices for each tier', () => {
    const { getByText } = render(<PaywallScreen />);
    expect(getByText('$0')).toBeTruthy();
    expect(getByText('$9.99')).toBeTruthy();
    expect(getByText('$24.99')).toBeTruthy();
    expect(getByText('Custom')).toBeTruthy();
  });

  it('shows Current chip for the active plan', () => {
    const { getByText } = render(<PaywallScreen />);
    expect(getByText('Current')).toBeTruthy();
  });

  it('shows Most Popular chip on Pro tier', () => {
    const { getByText } = render(<PaywallScreen />);
    expect(getByText('Most Popular')).toBeTruthy();
  });

  it('shows Upgrade buttons for paid tiers', () => {
    const { getAllByText } = render(<PaywallScreen />);
    expect(getAllByText('Upgrade')).toHaveLength(2);
  });

  it('shows Contact Sales for Enterprise', () => {
    const { getByText } = render(<PaywallScreen />);
    expect(getByText('Contact Sales')).toBeTruthy();
  });

  it('renders disclaimer text', () => {
    const { getByText } = render(<PaywallScreen />);
    expect(getByText('Annual billing saves 20%. Cancel anytime. Prices in USD.')).toBeTruthy();
  });
});
