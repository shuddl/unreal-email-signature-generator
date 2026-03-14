import React from 'react';
import { ActivityIndicator } from 'react-native';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockLoadTemplates = jest.fn().mockResolvedValue(undefined);
const mockEmitRouteEvent = jest.fn();

let mockTemplateState: any = {};

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: mockPush, back: mockBack }),
}));

jest.mock('../../lib/stores/templates', () => ({
  useTemplateStore: (selector: (state: any) => unknown) => selector(mockTemplateState),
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

jest.mock('../../lib/analytics/route-events', () => ({
  emitRouteEvent: (...args: any[]) => mockEmitRouteEvent(...args),
}));

const TemplatesScreen = require('../../app/templates/index').default;

describe('TemplatesScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockTemplateState = {
      templates: [],
      isLoading: false,
      error: null,
      loadTemplates: (...args: any[]) => mockLoadTemplates(...args),
    };
  });

  it('renders initial loading state', () => {
    mockTemplateState.isLoading = true;
    const { UNSAFE_getByType } = render(<TemplatesScreen />);
    expect(UNSAFE_getByType(ActivityIndicator)).toBeTruthy();
    expect(mockEmitRouteEvent).toHaveBeenCalledWith({
      name: 'template_list_view',
      route: '/templates',
    });
  });

  it('renders error state and retries loading', async () => {
    mockTemplateState.error = 'failed to load templates';
    const { getByText } = render(<TemplatesScreen />);

    expect(getByText('FAILED TO LOAD TEMPLATES')).toBeTruthy();
    fireEvent.press(getByText('RETRY'));

    await waitFor(() => {
      expect(mockLoadTemplates).toHaveBeenCalledTimes(2);
    });
  });

  it('renders templates and navigates to detail', () => {
    mockTemplateState.templates = [
      {
        id: 'tpl-1',
        name: 'Clean Pro',
        category: 'professional',
        industry: 'sales',
        config: {
          layout: 'stacked',
          blocks: [{ id: 'b1', type: 'name', enabled: true }],
          globalStyles: {},
        },
        previewUrl: null,
        isPremium: true,
        sortOrder: 1,
      },
    ];

    const { getByText } = render(<TemplatesScreen />);

    expect(getByText('CLEAN PRO')).toBeTruthy();
    expect(getByText('PREMIUM')).toBeTruthy();

    fireEvent.press(getByText('CLEAN PRO'));
    expect(mockPush).toHaveBeenCalledWith('/template/tpl-1');
  });
});
