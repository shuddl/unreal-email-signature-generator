import React from 'react';
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { colors as designColors } from '../../lib/constants/design';

// ─── Mocks ────────────────────────────────────────────────────────────────────

const mockCreateCampaign = jest.fn().mockResolvedValue('c-1');
const mockAddVariant = jest.fn().mockResolvedValue('v-1');
const mockBack = jest.fn();
const mockReplace = jest.fn();
const mockCanGoBack = jest.fn();

jest.mock('../../lib/stores/agent-campaigns', () => ({
  useAgentCampaignsStore: () => ({
    createCampaign: mockCreateCampaign,
    addVariant: mockAddVariant,
  }),
}));

jest.mock('expo-router', () => ({
  router: { back: jest.fn() },
  useRouter: () => ({
    back: mockBack,
    replace: mockReplace,
    canGoBack: mockCanGoBack,
  }),
}));

jest.mock('react-native-safe-area-context', () => {
  const insets = { top: 0, bottom: 0, left: 0, right: 0 };
  return {
    SafeAreaProvider: ({ children }: any) => children,
    SafeAreaView: ({ children }: any) => children,
    useSafeAreaInsets: () => insets,
    useSafeAreaFrame: () => ({ x: 0, y: 0, width: 390, height: 844 }),
  };
});

const AgentCampaignCreateScreen = require('../../app/agent/campaign-create').default;

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('AgentCampaignCreateScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCanGoBack.mockReturnValue(false);
  });

  it('renders without crashing', () => {
    const { toJSON } = render(<AgentCampaignCreateScreen />);
    expect(toJSON()).toBeTruthy();
  });

  it('shows step 1 of 6 on mount', () => {
    const { getByText } = render(<AgentCampaignCreateScreen />);
    expect(getByText('1 / 6')).toBeTruthy();
    expect(getByText('NAME & CHANNEL')).toBeTruthy();
  });

  it('shows channel options', () => {
    const { getByText } = render(<AgentCampaignCreateScreen />);
    expect(getByText('Email')).toBeTruthy();
    expect(getByText('X / Twitter')).toBeTruthy();
    expect(getByText('LinkedIn')).toBeTruthy();
  });

  it('NEXT button does not advance when name is empty', () => {
    const { getByText } = render(<AgentCampaignCreateScreen />);
    fireEvent.press(getByText('NEXT →'));
    expect(getByText('1 / 6')).toBeTruthy();
  });

  it('shows disabled-state guidance and canonical CTA styling on the first step', () => {
    const screen = render(<AgentCampaignCreateScreen />);

    const cta = screen.getByTestId('agent-campaign-create-cta');
    const ctaStyle = StyleSheet.flatten(cta.props.style);

    expect(cta.props.accessibilityState?.disabled).toBe(true);
    expect(screen.getByText('Enter a campaign name to continue.')).toBeTruthy();
    expect(ctaStyle.backgroundColor).toBe(designColors.fg);
    expect(ctaStyle.borderRadius).toBe(0);
    expect(ctaStyle.minHeight).toBe(44);
  });

  it('advances to step 2 after entering a name', async () => {
    const { getByText, getByPlaceholderText } = render(<AgentCampaignCreateScreen />);
    fireEvent.changeText(getByPlaceholderText('e.g. Q2 Outbound Push'), 'My Campaign');
    fireEvent.press(getByText('NEXT →'));
    await waitFor(() => expect(getByText('2 / 6')).toBeTruthy());
    expect(getByText('VARIANT A')).toBeTruthy();
  });

  it('shows CANCEL on step 1', () => {
    const { getByText } = render(<AgentCampaignCreateScreen />);
    expect(getByText('✕ CANCEL')).toBeTruthy();
  });

  it('falls back to the campaign console when cancel is pressed with no history', () => {
    const { getByText } = render(<AgentCampaignCreateScreen />);

    fireEvent.press(getByText('✕ CANCEL'));

    expect(mockReplace).toHaveBeenCalledWith('/agent/campaign-console');
    expect(mockBack).not.toHaveBeenCalled();
  });

  it('shows BACK button after advancing from step 1', async () => {
    const { getByText, getByPlaceholderText } = render(<AgentCampaignCreateScreen />);
    fireEvent.changeText(getByPlaceholderText('e.g. Q2 Outbound Push'), 'My Campaign');
    fireEvent.press(getByText('NEXT →'));
    await waitFor(() => expect(getByText('← BACK')).toBeTruthy());
  });

  it('calls createCampaign and addVariant on launch', async () => {
    const { getByText, getByPlaceholderText } = render(<AgentCampaignCreateScreen />);

    // Step 1
    fireEvent.changeText(getByPlaceholderText('e.g. Q2 Outbound Push'), 'Launch Test');
    fireEvent.press(getByText('NEXT →'));
    await waitFor(() => expect(getByText('2 / 6')).toBeTruthy());

    // Step 2
    fireEvent.changeText(getByPlaceholderText('Write your message...'), 'Body copy here');
    fireEvent.press(getByText('NEXT →'));
    await waitFor(() => expect(getByText('3 / 6')).toBeTruthy());

    // Step 3 → 4 → 5 → 6
    fireEvent.press(getByText('NEXT →'));
    await waitFor(() => expect(getByText('4 / 6')).toBeTruthy());
    fireEvent.press(getByText('NEXT →'));
    await waitFor(() => expect(getByText('5 / 6')).toBeTruthy());
    fireEvent.press(getByText('NEXT →'));
    await waitFor(() => expect(getByText('6 / 6')).toBeTruthy());

    fireEvent.press(getByText('LAUNCH CAMPAIGN'));

    await waitFor(() => {
      expect(mockCreateCampaign).toHaveBeenCalledWith(
        expect.objectContaining({ name: 'Launch Test', channel: 'email' })
      );
      expect(mockAddVariant).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Variant A',
          bodyCopy: 'Body copy here',
          isControl: true,
        })
      );
    });

    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/agent/campaign-console'));
  });

  it('shows an inline launch error and keeps the user on the final step when creation fails', async () => {
    mockCreateCampaign.mockRejectedValueOnce(new Error('Create failed'));

    const { getByText, getByPlaceholderText } = render(<AgentCampaignCreateScreen />);

    fireEvent.changeText(getByPlaceholderText('e.g. Q2 Outbound Push'), 'Launch Test');
    fireEvent.press(getByText('NEXT →'));
    await waitFor(() => expect(getByText('2 / 6')).toBeTruthy());

    fireEvent.changeText(getByPlaceholderText('Write your message...'), 'Body copy here');
    fireEvent.press(getByText('NEXT →'));
    await waitFor(() => expect(getByText('3 / 6')).toBeTruthy());

    fireEvent.press(getByText('NEXT →'));
    await waitFor(() => expect(getByText('4 / 6')).toBeTruthy());
    fireEvent.press(getByText('NEXT →'));
    await waitFor(() => expect(getByText('5 / 6')).toBeTruthy());
    fireEvent.press(getByText('NEXT →'));
    await waitFor(() => expect(getByText('6 / 6')).toBeTruthy());

    fireEvent.press(getByText('LAUNCH CAMPAIGN'));

    await waitFor(() => expect(getByText('Campaign launch failed')).toBeTruthy());
    expect(getByText('Create failed')).toBeTruthy();
    expect(getByText('6 / 6')).toBeTruthy();
    expect(mockBack).not.toHaveBeenCalled();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});
