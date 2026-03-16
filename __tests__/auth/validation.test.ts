import { normalizeAuthError, validateSignupInput } from '../../lib/auth/validation';

describe('auth validation copy', () => {
  it('maps invalid credentials to a calm actionable message', () => {
    expect(normalizeAuthError('Invalid login credentials')).toBe(
      "That email and password don't match our records."
    );
  });

  it('maps unknown auth failures to a clearer fallback message', () => {
    expect(normalizeAuthError('unexpected upstream failure')).toBe(
      "We couldn't finish that request. Try again in a moment."
    );
  });

  it('keeps signup validation direct and specific', () => {
    expect(
      validateSignupInput({
        fullName: '',
        email: 'hello@example.com',
        password: 'password123',
        confirmPassword: 'password123',
      })
    ).toBe('Enter your full name so we can set up the account.');
  });
});
