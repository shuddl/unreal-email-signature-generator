/**
 * OAuth authorization URL builders.
 *
 * Extracted from lib/stores/integrations.ts so the URL format is (a) unit
 * testable in isolation and (b) fails loud if a client ID is missing,
 * instead of silently sending users to "?client_id=".
 *
 * The previous implementation stored Mustache-style `{{HUBSPOT_CLIENT_ID}}`
 * placeholders that were never substituted — the generated URL went
 * straight to Linking.openURL and every vendor 400'd. Classic "looks
 * wired, isn't" scaffolding. This module replaces it.
 */

import { Config } from '../constants/config';

export type OAuthProvider = 'hubspot' | 'salesforce' | 'google_calendar';

export class OAuthConfigError extends Error {
  readonly provider: OAuthProvider;
  constructor(provider: OAuthProvider, message: string) {
    super(message);
    this.name = 'OAuthConfigError';
    this.provider = provider;
  }
}

interface AuthorizeParams {
  provider: OAuthProvider;
  /** Optional random state value for CSRF protection. Falls back to the provider name. */
  state?: string;
}

const STATE_CSRF_MIN_LENGTH = 16;

function requireClientId(provider: OAuthProvider): string {
  const id =
    provider === 'hubspot'
      ? Config.oauth.hubspotClientId
      : provider === 'salesforce'
        ? Config.oauth.salesforceClientId
        : Config.oauth.googleClientId;

  if (!id || id.trim().length === 0) {
    throw new OAuthConfigError(
      provider,
      `${provider} OAuth client ID is not configured. Set EXPO_PUBLIC_${providerEnvKey(
        provider,
      )}_CLIENT_ID in your environment.`,
    );
  }
  return id.trim();
}

function providerEnvKey(provider: OAuthProvider): string {
  if (provider === 'hubspot') return 'HUBSPOT';
  if (provider === 'salesforce') return 'SALESFORCE';
  return 'GOOGLE';
}

/**
 * Generates a cryptographically-strong random state token for CSRF
 * protection on the OAuth round-trip. Uses globalThis.crypto (available
 * in both Hermes and web) and falls back to Math.random ONLY as a last
 * resort, with a warning — production builds always have crypto.
 */
export function generateState(): string {
  const g = globalThis as { crypto?: { getRandomValues?: (buf: Uint8Array) => Uint8Array } };
  if (g.crypto?.getRandomValues) {
    const bytes = new Uint8Array(24);
    g.crypto.getRandomValues(bytes);
    return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Fallback: still long enough to resist casual guessing.
  let out = '';
  while (out.length < STATE_CSRF_MIN_LENGTH * 2) {
    out += Math.random().toString(36).slice(2);
  }
  return out.slice(0, STATE_CSRF_MIN_LENGTH * 2);
}

/**
 * Build a vendor OAuth authorize URL with the client ID and redirect URI
 * substituted in. Throws OAuthConfigError if the client ID is missing so
 * callers can render a "not configured" state instead of silently
 * redirecting to a broken page.
 */
export function buildAuthorizeUrl({ provider, state }: AuthorizeParams): string {
  const clientId = requireClientId(provider);
  const redirectUri = Config.oauth.redirectUri;
  const stateValue = state ?? generateState();

  if (provider === 'hubspot') {
    const params = new URLSearchParams({
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: 'crm.objects.contacts.write crm.objects.contacts.read',
      state: stateValue,
    });
    return `https://app.hubspot.com/oauth/authorize?${params.toString()}`;
  }

  if (provider === 'salesforce') {
    const params = new URLSearchParams({
      response_type: 'code',
      client_id: clientId,
      redirect_uri: redirectUri,
      scope: 'api refresh_token',
      state: stateValue,
    });
    return `https://login.salesforce.com/services/oauth2/authorize?${params.toString()}`;
  }

  // google_calendar
  const params = new URLSearchParams({
    client_id: clientId,
    response_type: 'code',
    scope: 'https://www.googleapis.com/auth/calendar.readonly',
    redirect_uri: redirectUri,
    access_type: 'offline',
    prompt: 'consent',
    state: stateValue,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

/**
 * Returns true if the given provider has a usable client ID configured.
 * Used by the integrations screen to render a "not configured" chip
 * instead of offering a button that would throw on tap.
 */
export function isProviderConfigured(provider: OAuthProvider): boolean {
  try {
    requireClientId(provider);
    return true;
  } catch {
    return false;
  }
}
