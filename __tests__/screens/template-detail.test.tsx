import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

const mockReplace = jest.fn();
const mockBack = jest.fn();
const mockApplyTemplate = jest.fn();
const mockEmitRouteEvent = jest.fn();

let mockTemplateState: any = {};
let mockPlanState: any = {};
let mockTemplateId = 'tpl-1';

jest.mock('expo-router', () => ({
  useLocalSearchParams: () => ({ id: mockTemplateId }),
  useRouter: () => ({ replace: mockReplace, back: mockBack, push: jest.fn() }),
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

jest.mock('../../lib/stores/templates', () => ({
  useTemplateStore: (selector: (state: any) => unknown) => selector(mockTemplateState),
}));

jest.mock('../../lib/stores/plan', () => ({
  usePlanStore: (selector: (state: any) => unknown) => selector(mockPlanState),
}));

jest.mock('../../lib/html-generator', () => ({
  generateSignatureHTML: () => ({ html: '<table>preview</table>' }),
}));

jest.mock('../../lib/analytics/route-events', () => ({
  emitRouteEvent: (...args: any[]) => mockEmitRouteEvent(...args),
  classifyRouteError: () => 'unknown',
}));

jest.mock('../../lib/components/UpgradePrompt', () => ({
  UpgradePrompt: () => null,
}));

const TemplatePreviewScreen = require('../../app/template/[id]').default;

describe('TemplatePreviewScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockTemplateId = 'tpl-1';
    mockTemplateState = {
      templates: [
        {
          id: 'tpl-1',
          name: 'Minimal Pro',
          category: 'minimal',
          industry: 'sales',
          config: {
            layout: 'stacked',
            blocks: [{ id: 'b1', type: 'name', enabled: true }],
            globalStyles: {},
          },
          previewUrl: null,
          isPremium: false,
          sortOrder: 1,
        },
      ],
      loadTemplates: jest.fn().mockResolvedValue(undefined),
      isLoading: false,
      applyTemplate: (...args: any[]) => mockApplyTemplate(...args),
    };
    mockPlanState = {
      loadPlan: jest.fn().mockResolvedValue(undefined),
      isLoading: false,
      canAccessPremium: () => true,
    };
    mockApplyTemplate.mockResolvedValue('sig-123');
  });

  it('emits detail view event on render', () => {
    render(<TemplatePreviewScreen />);
    expect(mockEmitRouteEvent).toHaveBeenCalledWith({
      name: 'template_detail_view',
      route: '/template/[id]',
      entityId: 'tpl-1',
    });
  });

  it('emits submit/success events and navigates on apply', async () => {
    const { getByText } = render(<TemplatePreviewScreen />);
    fireEvent.press(getByText('USE TEMPLATE'));

    await waitFor(() => {
      expect(mockApplyTemplate).toHaveBeenCalledWith('tpl-1');
    });

    expect(mockEmitRouteEvent).toHaveBeenCalledWith({
      name: 'template_use_submit',
      route: '/template/[id]',
      entityId: 'tpl-1',
    });
    expect(mockEmitRouteEvent).toHaveBeenCalledWith({
      name: 'template_use_success',
      route: '/template/[id]',
      entityId: 'tpl-1',
    });
    expect(mockReplace).toHaveBeenCalledWith('/editor/sig-123');
  });

  it('emits failure event when apply fails', async () => {
    mockApplyTemplate.mockRejectedValueOnce(new Error('service down'));
    const { getByText } = render(<TemplatePreviewScreen />);
    fireEvent.press(getByText('USE TEMPLATE'));

    await waitFor(() => {
      expect(getByText('Template apply failed')).toBeTruthy();
    });

    expect(getByText('service down')).toBeTruthy();

    expect(mockEmitRouteEvent).toHaveBeenCalledWith({
      name: 'template_use_failure',
      route: '/template/[id]',
      entityId: 'tpl-1',
      errorCode: 'unknown',
    });
  });

  it('shows a recoverable not-found state when the template is missing', () => {
    mockTemplateState = {
      templates: [],
      loadTemplates: jest.fn().mockResolvedValue(undefined),
      isLoading: false,
      applyTemplate: (...args: any[]) => mockApplyTemplate(...args),
    };

    const { getByText } = render(<TemplatePreviewScreen />);
    expect(getByText('This template could not be found')).toBeTruthy();
    expect(getByText('BACK TO GALLERY')).toBeTruthy();
  });
});
