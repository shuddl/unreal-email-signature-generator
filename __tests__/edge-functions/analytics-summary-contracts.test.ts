import { parseAnalyticsSummaryRequest } from '../../supabase/functions/analytics-summary/contracts';

describe('analytics-summary contracts', () => {
  it('applies defaults when optional fields are missing', () => {
    const parsed = parseAnalyticsSummaryRequest({});
    expect(parsed).toEqual({
      signatureId: null,
      days: 30,
    });
  });

  it('accepts a valid signature ID and day range', () => {
    const parsed = parseAnalyticsSummaryRequest({
      signatureId: '123e4567-e89b-12d3-a456-426614174000',
      days: 90,
    });
    expect(parsed).toEqual({
      signatureId: '123e4567-e89b-12d3-a456-426614174000',
      days: 90,
    });
  });

  it('rejects invalid bodies', () => {
    const parsed = parseAnalyticsSummaryRequest(null);
    expect(parsed).toEqual({
      error: 'Invalid request body',
      code: 'INVALID_BODY',
      status: 400,
    });
  });

  it('rejects invalid signature IDs', () => {
    const parsed = parseAnalyticsSummaryRequest({
      signatureId: 'abc',
    });
    expect(parsed).toEqual({
      error: 'Invalid signatureId',
      code: 'INVALID_SIGNATURE_ID',
      status: 400,
    });
  });

  it('rejects invalid day ranges', () => {
    const parsed = parseAnalyticsSummaryRequest({
      days: 0,
    });
    expect(parsed).toEqual({
      error: 'days must be an integer between 1 and 365',
      code: 'INVALID_DAYS_RANGE',
      status: 400,
    });
  });
});
