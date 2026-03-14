import { parseSignatureRequest } from '../../supabase/functions/send-test-email/contracts';

describe('send-test-email contracts', () => {
  it('parses a valid signature request body', () => {
    const parsed = parseSignatureRequest({
      signatureId: '123e4567-e89b-12d3-a456-426614174000',
    });

    expect(parsed).toEqual({
      signatureId: '123e4567-e89b-12d3-a456-426614174000',
    });
  });

  it('rejects non-object bodies', () => {
    const parsed = parseSignatureRequest(null);
    expect(parsed).toEqual({
      error: 'Invalid request body',
      code: 'INVALID_BODY',
      status: 400,
    });
  });

  it('rejects invalid signature IDs', () => {
    const parsed = parseSignatureRequest({ signatureId: 'bad-id' });
    expect(parsed).toEqual({
      error: 'Invalid signatureId',
      code: 'INVALID_SIGNATURE_ID',
      status: 400,
    });
  });
});
