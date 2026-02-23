import { TrackingConfig, TrackedHTML, TrackedLink } from './types';
import { escapeHtml } from './utils';

// ─── Base62 Encoding ──────────────────────────────────────────────────────────

const BASE62_CHARS = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';

/**
 * Simple djb2 hash function. Returns a 32-bit unsigned integer.
 * Deterministic: same input always produces the same output.
 */
function djb2Hash(input: string): number {
  let hash = 5381;
  for (let i = 0; i < input.length; i++) {
    // hash * 33 + charCode, keep within 32-bit unsigned range
    hash = ((hash << 5) + hash + input.charCodeAt(i)) >>> 0;
  }
  return hash;
}

/**
 * Generates a second independent hash (sdbm) to extend entropy.
 * Used to produce enough bits for 8 base62 characters.
 */
function sdbmHash(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) {
    hash = input.charCodeAt(i) + (hash << 6) + (hash << 16) - hash;
    hash = hash >>> 0;
  }
  return hash;
}

/**
 * Encodes a non-negative integer to a base62 string.
 */
function toBase62(num: number): string {
  if (num === 0) return BASE62_CHARS[0];
  let result = '';
  let n = num;
  while (n > 0) {
    result = BASE62_CHARS[n % 62] + result;
    n = Math.floor(n / 62);
  }
  return result;
}

/**
 * Generates a deterministic 8-character base62 short code from
 * signatureId + originalUrl. Uses two hash functions to get
 * enough entropy, then concatenates and pads/trims to 8 chars.
 */
function generateShortCode(signatureId: string, url: string): string {
  const input = signatureId + '|' + url;
  const hash1 = djb2Hash(input);
  const hash2 = sdbmHash(input);
  const combined = toBase62(hash1) + toBase62(hash2);
  // Pad with 'a' if too short (very unlikely), take first 8 chars
  return combined.padEnd(8, 'a').slice(0, 8);
}

// ─── UTM Helpers ──────────────────────────────────────────────────────────────

/**
 * Appends UTM parameters to a destination URL.
 * Respects existing query params by using & when ? is already present.
 * Omits UTM params that are undefined.
 */
function appendUtmParams(
  url: string,
  config: TrackingConfig
): string {
  const params: string[] = [];
  if (config.utmSource) {
    params.push(`utm_source=${encodeURIComponent(config.utmSource)}`);
  }
  if (config.utmMedium) {
    params.push(`utm_medium=${encodeURIComponent(config.utmMedium)}`);
  }
  if (config.utmCampaign) {
    params.push(`utm_campaign=${encodeURIComponent(config.utmCampaign)}`);
  }
  if (params.length === 0) {
    return url;
  }

  // Split off fragment (#...) so UTM params go before it
  const fragmentIndex = url.indexOf('#');
  let base: string;
  let fragment: string;
  if (fragmentIndex !== -1) {
    base = url.slice(0, fragmentIndex);
    fragment = url.slice(fragmentIndex);
  } else {
    base = url;
    fragment = '';
  }

  const separator = base.includes('?') ? '&' : '?';
  return base + separator + params.join('&') + fragment;
}

// ─── Label Extraction ─────────────────────────────────────────────────────────

/**
 * Extracts visible text from anchor inner HTML by stripping tags.
 */
function extractLabel(innerHtml: string): string {
  return innerHtml.replace(/<[^>]*>/g, '').trim();
}

// ─── Main Function ────────────────────────────────────────────────────────────

/**
 * Applies tracking to signature HTML.
 *
 * - Link wrapping: Rewrites <a href="..."> tags to route through the tracking
 *   worker, appending UTM parameters to the destination URL.
 * - Tracking pixel: Appends a 1x1 transparent image at the end of the HTML.
 *
 * Pure function with no side effects. Idempotent for link wrapping — already-
 * wrapped links (containing workerBaseUrl) are not double-wrapped.
 */
export function applyTracking(html: string, config: TrackingConfig): TrackedHTML {
  const trackedLinks: TrackedLink[] = [];
  let result = html;

  // ── Normalize workerBaseUrl: strip trailing slashes (I2) ──────────────────
  const workerBaseUrl = config.workerBaseUrl.replace(/\/+$/, '');

  // ── Link wrapping ──────────────────────────────────────────────────────────

  if (config.enableLinkWrapping) {
    // Match <a ...href="..."...>...</a> — captures the full tag, href value,
    // and inner content. Uses non-greedy matching.
    const linkRegex = /<a\s([^>]*?)href="([^"]*)"([^>]*?)>([\s\S]*?)<\/a>/gi;

    result = result.replace(linkRegex, (match, before, href, after, inner) => {
      const url: string = href;

      // Only wrap http:// and https:// links (C2 — allowlist approach)
      if (!url.startsWith('http://') && !url.startsWith('https://')) {
        return match;
      }

      // Skip already-wrapped links (idempotency)
      if (url.includes(workerBaseUrl)) {
        return match;
      }

      // Build destination URL with UTM params
      const destinationUrl = appendUtmParams(url, config);

      // Generate deterministic short code from signatureId + original URL
      const shortCode = generateShortCode(config.signatureId, url);

      // Build redirect URL — escape workerBaseUrl for HTML attribute context (C1)
      const redirectUrl = `${escapeHtml(workerBaseUrl)}/c/${shortCode}`;

      // Extract label from anchor inner content
      const label = extractLabel(inner);

      trackedLinks.push({
        shortCode,
        destinationUrl,
        label: label || undefined,
      });

      return `<a ${before}href="${redirectUrl}"${after}>${inner}</a>`;
    });
  }

  // ── Tracking pixel ─────────────────────────────────────────────────────────

  if (config.enablePixel) {
    // Check if pixel already exists (I3 — idempotency)
    const pixelUrlPattern = `${workerBaseUrl}/o/${config.signatureId}`;
    if (!result.includes(pixelUrlPattern)) {
      // Escape workerBaseUrl and signatureId for HTML attribute context (C1)
      const pixel =
        `<img src="${escapeHtml(workerBaseUrl)}/o/${escapeHtml(config.signatureId)}"` +
        ' width="1" height="1" style="display:block;" alt="" />';
      result = result + pixel;
    }
  }

  return {
    html: result,
    trackedLinks,
  };
}
