/**
 * Builds the canonical Cloudflare worker serve URL for a banner: `/b/:id`.
 *
 * Installed signatures must point their banner <img> at this URL (not the static
 * R2 asset) so every render hits the worker — logging impressions and resolving
 * A/B variants and scheduled campaign overrides without a signature reinstall.
 *
 * Pure function — the caller passes the worker base URL (from
 * `Config.cloudflare.workerUrl`).
 */
export function getBannerServeUrl(workerBaseUrl: string, bannerId: string): string {
  const base = workerBaseUrl.replace(/\/+$/, '');
  return `${base}/b/${encodeURIComponent(bannerId)}`;
}
