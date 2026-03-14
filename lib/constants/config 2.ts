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
} as const;
