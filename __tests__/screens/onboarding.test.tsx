import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import OnboardingScreen from '../../app/onboarding/index';

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

beforeEach(() => jest.clearAllMocks());

describe('OnboardingScreen', () => {
  it('renders the first step title', () => {
    const { getByText } = render(<OnboardingScreen />);
    expect(getByText('Create Your Signature')).toBeTruthy();
  });

  it('shows Skip button on non-last steps', () => {
    const { getByText } = render(<OnboardingScreen />);
    expect(getByText('Skip')).toBeTruthy();
  });

  it('advances to next step on Next press', () => {
    const { getByText } = render(<OnboardingScreen />);
    fireEvent.press(getByText('Next'));
    expect(getByText('Add Smart Banners')).toBeTruthy();
  });

  it('shows Get Started on the last step', () => {
    const { getByText } = render(<OnboardingScreen />);
    fireEvent.press(getByText('Next'));
    fireEvent.press(getByText('Next'));
    fireEvent.press(getByText('Next'));
    expect(getByText('Get Started')).toBeTruthy();
    expect(getByText('Install Everywhere')).toBeTruthy();
  });

  it('navigates to tabs on Skip', () => {
    const { getByText } = render(<OnboardingScreen />);
    fireEvent.press(getByText('Skip'));
    expect(mockReplace).toHaveBeenCalledWith('/(tabs)');
  });

  it('navigates to tabs on Get Started', () => {
    const { getByText } = render(<OnboardingScreen />);
    fireEvent.press(getByText('Next'));
    fireEvent.press(getByText('Next'));
    fireEvent.press(getByText('Next'));
    fireEvent.press(getByText('Get Started'));
    expect(mockReplace).toHaveBeenCalledWith('/(tabs)');
  });
});
