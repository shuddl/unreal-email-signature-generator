import React from 'react';
import { render, fireEvent } from '@testing-library/react-native';
import OnboardingScreen from '../../app/onboarding/index';

const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ useRouter: () => ({ replace: mockReplace }) }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
  SafeAreaView: ({ children }: any) => children,
}));

beforeEach(() => jest.clearAllMocks());

describe('OnboardingScreen', () => {
  it('renders the first step title', () => {
    const { getByText } = render(<OnboardingScreen />);
    expect(getByText('CREATE YOUR SIGNATURE')).toBeTruthy();
  });

  it('shows Skip button on non-last steps', () => {
    const { getByText } = render(<OnboardingScreen />);
    expect(getByText('SKIP')).toBeTruthy();
  });

  it('advances to next step on Continue press', () => {
    const { getByText } = render(<OnboardingScreen />);
    fireEvent.press(getByText('CONTINUE'));
    expect(getByText('ADD SMART BANNERS')).toBeTruthy();
  });

  it('shows Get Started on the last step', () => {
    const { getByText } = render(<OnboardingScreen />);
    fireEvent.press(getByText('CONTINUE'));
    fireEvent.press(getByText('CONTINUE'));
    fireEvent.press(getByText('CONTINUE'));
    expect(getByText('GET STARTED')).toBeTruthy();
    expect(getByText('INSTALL EVERYWHERE')).toBeTruthy();
  });

  it('navigates to tabs on Skip', () => {
    const { getByText } = render(<OnboardingScreen />);
    fireEvent.press(getByText('SKIP'));
    expect(mockReplace).toHaveBeenCalledWith('/');
  });

  it('navigates to tabs on Get Started', () => {
    const { getByText } = render(<OnboardingScreen />);
    fireEvent.press(getByText('CONTINUE'));
    fireEvent.press(getByText('CONTINUE'));
    fireEvent.press(getByText('CONTINUE'));
    fireEvent.press(getByText('GET STARTED'));
    expect(mockReplace).toHaveBeenCalledWith('/');
  });
});
