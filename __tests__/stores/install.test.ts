import { useInstallStore } from '../../lib/stores/install';
import { useSignatureStore } from '../../lib/stores/signatures';
import { supabase } from '../../lib/supabase';
import * as Clipboard from 'expo-clipboard';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn(),
    },
    functions: {
      invoke: jest.fn(),
    },
  },
}));

jest.mock('../../lib/stores/signatures', () => ({
  useSignatureStore: {
    getState: jest.fn(),
  },
}));

jest.mock('expo-clipboard', () => ({
  setStringAsync: jest.fn().mockResolvedValue(true),
}));

describe('Install store', () => {
  beforeEach(() => {
    useInstallStore.setState({
      isCopying: false,
      isSendingTest: false,
      copyError: null,
      testEmailError: null,
    });
    jest.clearAllMocks();
  });

  it('should initialize with clean state', () => {
    const state = useInstallStore.getState();
    expect(state.isCopying).toBe(false);
    expect(state.isSendingTest).toBe(false);
    expect(state.copyError).toBeNull();
    expect(state.testEmailError).toBeNull();
  });

  describe('copySignatureHTML', () => {
    it('should copy HTML to clipboard', async () => {
      (useSignatureStore.getState as jest.Mock).mockReturnValue({
        signatures: [{ id: 'sig-1', html: '<div>test sig</div>' }],
      });

      await useInstallStore.getState().copySignatureHTML('sig-1');

      expect(Clipboard.setStringAsync).toHaveBeenCalledWith('<div>test sig</div>');
      expect(useInstallStore.getState().isCopying).toBe(false);
      expect(useInstallStore.getState().copyError).toBeNull();
    });

    it('blocks install when a non-opted-out signature has no tracking configured', async () => {
      (useSignatureStore.getState as jest.Mock).mockReturnValue({
        signatures: [
          {
            id: 'sig-1',
            html: '<div>untracked</div>',
            config: { layout: 'vertical', blocks: [], styles: {} },
          },
        ],
      });

      await useInstallStore.getState().copySignatureHTML('sig-1');

      expect(Clipboard.setStringAsync).not.toHaveBeenCalled();
      expect(useInstallStore.getState().copyError).toMatch(/tracking/i);
      expect(useInstallStore.getState().isCopying).toBe(false);
    });

    it('allows install when the signature carries tracking config', async () => {
      (useSignatureStore.getState as jest.Mock).mockReturnValue({
        signatures: [
          {
            id: 'sig-1',
            html: '<div>tracked</div>',
            config: {
              layout: 'vertical',
              blocks: [],
              styles: {},
              tracking: {
                signatureId: 'sig-1',
                workerBaseUrl: 'https://t.emailsiggy.com',
                enablePixel: true,
                enableLinkWrapping: true,
              },
            },
          },
        ],
      });

      await useInstallStore.getState().copySignatureHTML('sig-1');

      expect(Clipboard.setStringAsync).toHaveBeenCalledWith('<div>tracked</div>');
      expect(useInstallStore.getState().copyError).toBeNull();
    });

    it('allows install when tracking is explicitly opted out', async () => {
      (useSignatureStore.getState as jest.Mock).mockReturnValue({
        signatures: [
          {
            id: 'sig-1',
            html: '<div>opted out</div>',
            config: { layout: 'vertical', blocks: [], styles: {}, trackingOptOut: true },
          },
        ],
      });

      await useInstallStore.getState().copySignatureHTML('sig-1');

      expect(Clipboard.setStringAsync).toHaveBeenCalledWith('<div>opted out</div>');
      expect(useInstallStore.getState().copyError).toBeNull();
    });

    it('blocks install when the HTML contains email-unsafe markup', async () => {
      (useSignatureStore.getState as jest.Mock).mockReturnValue({
        signatures: [
          {
            id: 'sig-1',
            html: '<table></table><script>steal()</script>',
            config: {
              layout: 'vertical',
              blocks: [],
              styles: {},
              tracking: {
                signatureId: 'sig-1',
                workerBaseUrl: 'https://t.emailsiggy.com',
                enablePixel: true,
                enableLinkWrapping: true,
              },
            },
          },
        ],
      });

      await useInstallStore.getState().copySignatureHTML('sig-1');

      expect(Clipboard.setStringAsync).not.toHaveBeenCalled();
      expect(useInstallStore.getState().copyError).toMatch(/email-unsafe|script/i);
    });

    it('should set error when signature not found', async () => {
      (useSignatureStore.getState as jest.Mock).mockReturnValue({
        signatures: [],
      });

      await useInstallStore.getState().copySignatureHTML('nonexistent');

      expect(useInstallStore.getState().copyError).toBe('Signature not found');
    });

    it('should set error when HTML is empty', async () => {
      (useSignatureStore.getState as jest.Mock).mockReturnValue({
        signatures: [{ id: 'sig-1', html: null }],
      });

      await useInstallStore.getState().copySignatureHTML('sig-1');

      expect(useInstallStore.getState().copyError).toBe('Signature has no HTML to copy');
    });
  });

  describe('sendTestEmail', () => {
    it('should invoke edge function', async () => {
      (supabase.auth.getSession as jest.Mock).mockResolvedValue({
        data: { session: { access_token: 'token-123' } },
      });
      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: { success: true },
        error: null,
      });

      await useInstallStore.getState().sendTestEmail('sig-1');

      expect(supabase.functions.invoke).toHaveBeenCalledWith('send-test-email', {
        body: { signatureId: 'sig-1' },
      });
      expect(useInstallStore.getState().isSendingTest).toBe(false);
      expect(useInstallStore.getState().testEmailError).toBeNull();
    });

    it('should set error when not authenticated', async () => {
      (supabase.auth.getSession as jest.Mock).mockResolvedValue({
        data: { session: null },
      });

      await useInstallStore.getState().sendTestEmail('sig-1');

      expect(useInstallStore.getState().testEmailError).toBe('Not authenticated');
    });

    it('should set error on function failure', async () => {
      (supabase.auth.getSession as jest.Mock).mockResolvedValue({
        data: { session: { access_token: 'token-123' } },
      });
      (supabase.functions.invoke as jest.Mock).mockResolvedValue({
        data: null,
        error: { message: 'Rate limited' },
      });

      await useInstallStore.getState().sendTestEmail('sig-1');

      expect(useInstallStore.getState().testEmailError).toBe('Rate limited');
    });
  });
});
