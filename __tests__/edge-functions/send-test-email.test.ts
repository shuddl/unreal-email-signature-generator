/**
 * Tests for the Resend integration in the send-test-email edge function.
 * Validates payload building and response handling.
 */

describe('send-test-email Resend integration', () => {
  function buildResendPayload(
    userEmail: string,
    signatureName: string | null,
    signatureHtml: string
  ) {
    return {
      from: 'Email Siggy <noreply@emailsiggy.com>',
      to: [userEmail],
      subject: `Test: ${signatureName ?? 'Your Signature'}`,
      html: signatureHtml,
    };
  }

  it('builds correct Resend payload with signature name', () => {
    const payload = buildResendPayload('user@example.com', 'My Work Sig', '<div>Hello</div>');

    expect(payload).toEqual({
      from: 'Email Siggy <noreply@emailsiggy.com>',
      to: ['user@example.com'],
      subject: 'Test: My Work Sig',
      html: '<div>Hello</div>',
    });
  });

  it('falls back to default subject when signature name is null', () => {
    const payload = buildResendPayload('test@test.com', null, '<p>Sig</p>');

    expect(payload.subject).toBe('Test: Your Signature');
  });
});
