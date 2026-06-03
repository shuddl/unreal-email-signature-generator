import { SignatureConfig } from './types';

/**
 * Ensures a signature config carries tracking by default.
 *
 * Tracking (open pixel + link wrapping) is ON by default for every signature.
 * This helper is the single injection point used by every save/install path so
 * that no installable signature ships untracked unless the user explicitly
 * opts out via `trackingOptOut`.
 *
 * Pure function — `workerBaseUrl` is passed in (the caller reads it from
 * `Config.cloudflare.workerUrl`) so the html-generator stays free of app config.
 *
 * Behaviour:
 * - `trackingOptOut === true` → strips any tracking and never re-injects it.
 * - empty `workerBaseUrl` → leaves the config unchanged (no valid worker to
 *   route through); the install boundary blocks install separately.
 * - otherwise → sets `signatureId` + `workerBaseUrl`, defaulting `enablePixel`
 *   and `enableLinkWrapping` to true while preserving any existing flags / UTM.
 */
export function ensureSignatureTracking(
  config: SignatureConfig,
  signatureId: string,
  workerBaseUrl: string
): SignatureConfig {
  if (config.trackingOptOut) {
    if (!config.tracking) {
      return config;
    }
    const rest = { ...config };
    delete rest.tracking;
    return rest;
  }

  if (!workerBaseUrl) {
    return config;
  }

  return {
    ...config,
    tracking: {
      ...config.tracking,
      signatureId,
      workerBaseUrl,
      enablePixel: config.tracking?.enablePixel ?? true,
      enableLinkWrapping: config.tracking?.enableLinkWrapping ?? true,
    },
  };
}
