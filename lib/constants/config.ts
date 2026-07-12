export const Config = {
  supabase: {
    url: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
    anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  },
  revenueCat: {
    apiKey: process.env.EXPO_PUBLIC_REVENUECAT_API_KEY ?? '',
  },
  cloudflare: {
    workerUrl: process.env.EXPO_PUBLIC_CLOUDFLARE_WORKER_URL ?? '',
  },
  cdn: {
    iconsBase: process.env.EXPO_PUBLIC_CDN_ICONS_BASE ?? 'https://cdn.emailsiggy.app/icons',
  },
  oauth: {
    // Client IDs are PUBLIC by design in the OAuth spec — they identify the
    // app to the provider. Secrets live only in Supabase edge function env.
    hubspotClientId: process.env.EXPO_PUBLIC_HUBSPOT_CLIENT_ID ?? '',
    salesforceClientId: process.env.EXPO_PUBLIC_SALESFORCE_CLIENT_ID ?? '',
    googleClientId: process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID ?? '',
    // Deep-link return target — must match the URI registered with each vendor
    // and the `scheme` declared in app.json.
    redirectUri: 'emailsiggy://oauth-callback',
  },
} as const;

/**
 * Returns a human-readable error message describing required environment
 * variables that are missing or still set to `.env.example` placeholder
 * values, or `null` if the required runtime configuration looks usable.
 *
 * Only the Supabase pair is treated as hard-required — without it the app
 * cannot authenticate or load any data, so we surface a friendly screen
 * instead of letting requests fail with cryptic network errors.
 */
export function getConfigError(): string | null {
  const url = Config.supabase.url.trim();
  const key = Config.supabase.anonKey.trim();

  const missing: string[] = [];
  if (!url) missing.push('EXPO_PUBLIC_SUPABASE_URL');
  if (!key) missing.push('EXPO_PUBLIC_SUPABASE_ANON_KEY');

  // Catch the common case where someone copied .env.example verbatim.
  const placeholderUrl =
    /your[-_]?project/i.test(url) || url === 'https://your-project-id.supabase.co';
  const placeholderKey = key === 'your-anon-key';

  if (placeholderUrl && !missing.includes('EXPO_PUBLIC_SUPABASE_URL')) {
    missing.push('EXPO_PUBLIC_SUPABASE_URL (still set to placeholder)');
  }
  if (placeholderKey && !missing.includes('EXPO_PUBLIC_SUPABASE_ANON_KEY')) {
    missing.push('EXPO_PUBLIC_SUPABASE_ANON_KEY (still set to placeholder)');
  }

  if (missing.length === 0) return null;

  return (
    'Missing required environment variables:\n  • ' +
    missing.join('\n  • ') +
    '\n\nCopy .env.example to .env and fill in real values from ' +
    'your Supabase project (Dashboard → Project Settings → API), ' +
    'then restart the dev server with `npx expo start -c`.'
  );
}
