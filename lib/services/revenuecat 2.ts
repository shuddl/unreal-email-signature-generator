import Purchases, { type CustomerInfo, type PurchasesOfferings } from 'react-native-purchases';
import Constants from 'expo-constants';
import type { UserPlan } from '../types/template';

/** Whether RevenueCat has been configured this session. */
let configured = false;

/**
 * Initialise the RevenueCat SDK. Safe to call multiple times; only the first
 * call with a valid key takes effect.
 */
export async function initRevenueCat(): Promise<boolean> {
  if (configured) return true;

  const apiKey =
    Constants.expoConfig?.extra?.revenueCatApiKey ||
    process.env.EXPO_PUBLIC_REVENUECAT_API_KEY ||
    '';

  if (!apiKey) {
    console.warn('[RevenueCat] API key not configured — purchases disabled');
    return false;
  }

  try {
    await Purchases.configure({ apiKey });
    configured = true;
    return true;
  } catch (e) {
    console.error('[RevenueCat] configure failed:', e);
    return false;
  }
}

/** Returns true when the SDK has been configured this session. */
export function isRevenueCatConfigured(): boolean {
  return configured;
}

/**
 * Fetch the current offerings from RevenueCat.
 * Returns `null` when the SDK is not configured or the call fails.
 */
export async function getOfferings(): Promise<PurchasesOfferings | null> {
  if (!configured) return null;
  try {
    return await Purchases.getOfferings();
  } catch (e) {
    console.error('[RevenueCat] getOfferings failed:', e);
    return null;
  }
}

/**
 * Restore previous purchases and return the customer info.
 * Returns `null` when the SDK is not configured or the call fails.
 */
export async function restorePurchases(): Promise<CustomerInfo | null> {
  if (!configured) return null;
  try {
    const info = await Purchases.restorePurchases();
    return info;
  } catch (e) {
    console.error('[RevenueCat] restorePurchases failed:', e);
    return null;
  }
}

/**
 * Derive the local plan tier from a RevenueCat CustomerInfo object by
 * inspecting active entitlements. Highest tier wins.
 */
export function planFromEntitlements(info: CustomerInfo): UserPlan {
  const entitlements = info.entitlements.active;
  if ('enterprise' in entitlements) return 'enterprise';
  if ('business' in entitlements) return 'business';
  if ('pro' in entitlements) return 'pro';
  return 'free';
}

/** Reset the configured flag (useful for tests). */
export function __resetForTesting(): void {
  configured = false;
}
