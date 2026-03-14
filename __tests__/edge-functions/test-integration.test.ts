import {
  buildIntegrationStatusPatch,
  classifyProviderError,
  isAbortError,
  normalizeProvider,
  parseIntegrationId,
  unsupportedProviderResult,
} from '../../supabase/functions/test-integration/contracts';

describe('test-integration contracts', () => {
  describe('parseIntegrationId', () => {
    it('returns INVALID_INTEGRATION_ID for invalid payloads', () => {
      expect(parseIntegrationId(null)).toEqual({
        error: 'Missing or invalid integrationId',
        code: 'INVALID_INTEGRATION_ID',
        status: 400,
      });

      expect(parseIntegrationId({ integrationId: '' })).toEqual({
        error: 'Missing or invalid integrationId',
        code: 'INVALID_INTEGRATION_ID',
        status: 400,
      });
    });

    it('returns a trimmed integrationId when valid', () => {
      expect(parseIntegrationId({ integrationId: '  abc-123  ' })).toEqual({
        integrationId: 'abc-123',
      });
    });
  });

  describe('normalizeProvider', () => {
    it('preserves known providers', () => {
      expect(normalizeProvider('slack')).toBe('slack');
      expect(normalizeProvider('google_calendar')).toBe('google_calendar');
    });

    it('returns unknown for unsupported values', () => {
      expect(normalizeProvider('custom_provider')).toBe('unknown');
      expect(normalizeProvider(undefined)).toBe('unknown');
    });
  });

  describe('isAbortError', () => {
    it('detects DOM AbortError objects', () => {
      expect(isAbortError(new DOMException('aborted', 'AbortError'))).toBe(true);
    });

    it('returns false for non-abort errors', () => {
      expect(isAbortError(new Error('boom'))).toBe(false);
      expect(isAbortError(null)).toBe(false);
    });
  });

  describe('classifyProviderError', () => {
    it('returns timeout message for AbortError', () => {
      const message = classifyProviderError(
        new DOMException('aborted', 'AbortError'),
        'Slack webhook timed out after 10 seconds',
        'Slack error'
      );
      expect(message).toBe('Slack webhook timed out after 10 seconds');
    });

    it('prefixes non-timeout errors', () => {
      const message = classifyProviderError(
        new Error('connection refused'),
        'Slack webhook timed out after 10 seconds',
        'Slack error'
      );
      expect(message).toBe('Slack error: connection refused');
    });
  });

  describe('buildIntegrationStatusPatch', () => {
    it('builds active patch for successful tests', () => {
      expect(
        buildIntegrationStatusPatch(
          { success: true, message: 'ok' },
          '2026-03-12T12:00:00.000Z'
        )
      ).toEqual({
        status: 'active',
        error_message: null,
        last_sync_at: '2026-03-12T12:00:00.000Z',
      });
    });

    it('builds error patch for failed tests', () => {
      expect(
        buildIntegrationStatusPatch({ success: false, message: 'bad key' })
      ).toEqual({
        status: 'error',
        error_message: 'bad key',
      });
    });
  });

  describe('unsupportedProviderResult', () => {
    it('returns expected unsupported message', () => {
      expect(unsupportedProviderResult('hubspot')).toEqual({
        success: false,
        message: 'Provider "hubspot" not yet supported for testing',
      });
    });
  });
});
