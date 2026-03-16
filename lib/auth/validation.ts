const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email.trim());
}

export function normalizeAuthError(message?: string): string {
  if (!message) return "We couldn't finish that request. Try again in a moment.";

  const lower = message.toLowerCase();

  if (lower.includes('invalid login credentials') || lower.includes('invalid email or password')) {
    return "That email and password don't match our records.";
  }

  if (lower.includes('email not confirmed')) {
    return 'Confirm your email first, then sign in again.';
  }

  if (lower.includes('too many requests') || lower.includes('rate limit')) {
    return 'Too many attempts. Wait a minute, then try again.';
  }

  if (lower.includes('network')) {
    return 'We lost the network connection. Check your signal, then try again.';
  }

  return "We couldn't finish that request. Try again in a moment.";
}

export function validateSignupInput(input: {
  fullName: string;
  email: string;
  password: string;
  confirmPassword: string;
}): string | null {
  const fullName = input.fullName.trim();
  const email = input.email.trim();

  if (!fullName) return 'Enter your full name so we can set up the account.';
  if (!isValidEmail(email)) return 'Enter a valid email address.';
  if (input.password.length < 8) return 'Password must be at least 8 characters.';
  if (input.password !== input.confirmPassword) return 'Passwords do not match.';

  return null;
}
