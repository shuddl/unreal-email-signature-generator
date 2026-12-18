/**
 * Feature flags for the v1 launch.
 *
 * Defaults are conservative: only the signature-generator spine plus
 * dynamic blocks, banners, and RevenueCat are enabled. Anything that
 * requires vendor OAuth apps, multi-tenant setup, or LLM orchestration
 * is off until it's verified end-to-end with real credentials.
 *
 * Override at build time via EXPO_PUBLIC_FEATURE_* env vars (any truthy
 * string enables — use "true"). Never read process.env outside this file.
 */

// Each env var is referenced LITERALLY here so the Expo babel plugin can
// inline it at build time. Do NOT replace these with a dynamic helper —
// expo/no-dynamic-env-var enforces this rule because dynamic process.env
// access does not survive the Metro bundle.
function bool(raw: string | undefined, fallback: boolean): boolean {
  if (raw == null || raw === '') return fallback;
  return raw.toLowerCase() === 'true' || raw === '1';
}

export const Features = {
  // Shipped in v1 ────────────────────────────────────────────────────────────
  signatureEditor: true,
  signatureTemplates: true,
  signatureAiGeneration: bool(process.env.EXPO_PUBLIC_FEATURE_AI_SIGNATURE, true),
  banners: bool(process.env.EXPO_PUBLIC_FEATURE_BANNERS, true),
  dynamicBlocks: bool(process.env.EXPO_PUBLIC_FEATURE_DYNAMIC_BLOCKS, true),
  install: true,
  testEmail: bool(process.env.EXPO_PUBLIC_FEATURE_TEST_EMAIL, true),
  analytics: true,
  versions: true,
  paywall: bool(process.env.EXPO_PUBLIC_FEATURE_PAYWALL, true),
  // Deliverability checker needs no vendor accounts — DNS-over-HTTPS only.
  deliverability: bool(process.env.EXPO_PUBLIC_FEATURE_DELIVERABILITY, true),

  // Graduated 2026-08-14 after live production E2E verification:
  // org lifecycle (create → trigger-bootstrapped owner membership →
  // brand kit → invite → claim → member privilege limits → stranger
  // isolation) and agent data layer (profile/task CRUD + per-user
  // isolation across all five agent tables) verified against prod RLS.
  // Agent LLM calls degrade loudly (MISSING_ENV banner) until
  // ANTHROPIC_API_KEY is set — screens have error states for this.
  organizations: bool(process.env.EXPO_PUBLIC_FEATURE_ORG, true),
  agent: bool(process.env.EXPO_PUBLIC_FEATURE_AGENT, true),

  // Flagged off for v1 — require vendor setup, not yet E2E-verified ─────────
  crmIntegrations: bool(process.env.EXPO_PUBLIC_FEATURE_CRM, false),
  calendarIntegration: bool(process.env.EXPO_PUBLIC_FEATURE_CALENDAR, false),
  campaigns: bool(process.env.EXPO_PUBLIC_FEATURE_CAMPAIGNS, false),
  automations: bool(process.env.EXPO_PUBLIC_FEATURE_AUTOMATIONS, false),
  aBTesting: bool(process.env.EXPO_PUBLIC_FEATURE_AB_TESTING, false),
} as const;

export type FeatureFlag = keyof typeof Features;

export function isEnabled(flag: FeatureFlag): boolean {
  return Features[flag];
}
