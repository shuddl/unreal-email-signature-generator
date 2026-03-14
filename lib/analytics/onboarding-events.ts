export type OnboardingEventName =
  | 'auth_login_view'
  | 'auth_login_submit'
  | 'auth_login_success'
  | 'auth_login_failure'
  | 'auth_signup_view'
  | 'auth_signup_submit'
  | 'auth_signup_success'
  | 'auth_signup_failure'
  | 'auth_forgot_password_view'
  | 'auth_forgot_password_submit'
  | 'auth_forgot_password_success'
  | 'auth_forgot_password_failure'
  | 'setup_start_view'
  | 'setup_start_submit'
  | 'setup_start_success'
  | 'setup_start_failure'
  | 'setup_start_skip'
  | 'setup_review_view'
  | 'setup_review_submit'
  | 'setup_review_success'
  | 'setup_review_failure'
  | 'setup_review_skip';

export type OnboardingEventMethod = 'password' | 'apple' | 'enrichment' | 'manual';

export interface OnboardingEvent {
  name: OnboardingEventName;
  timestamp: string;
  method?: OnboardingEventMethod;
  errorCode?: string;
}

type OnboardingEventSink = (event: OnboardingEvent) => void;

const defaultSink: OnboardingEventSink = (event) => {
  // Non-PII local telemetry surface; backend routing can be added without changing screen callsites.
  console.info('[onboarding-event]', event.name, event);
};

let sink: OnboardingEventSink = defaultSink;

export function emitOnboardingEvent(event: Omit<OnboardingEvent, 'timestamp'>): void {
  sink({
    ...event,
    timestamp: new Date().toISOString(),
  });
}

export function setOnboardingEventSinkForTests(nextSink: OnboardingEventSink): () => void {
  sink = nextSink;
  return () => {
    sink = defaultSink;
  };
}

export function classifyAuthError(message?: string): string {
  if (!message) return 'unknown';
  const lower = message.toLowerCase();

  if (lower.includes('invalid login credentials') || lower.includes('invalid email or password')) {
    return 'invalid_credentials';
  }
  if (lower.includes('email not confirmed')) {
    return 'email_not_confirmed';
  }
  if (lower.includes('too many requests') || lower.includes('rate limit')) {
    return 'rate_limited';
  }
  if (lower.includes('network')) {
    return 'network';
  }

  return 'unknown';
}
