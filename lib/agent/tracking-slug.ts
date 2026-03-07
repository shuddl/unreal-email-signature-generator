/**
 * Generates a URL-safe tracking slug for a signature variant CTA.
 * Format: {variantType_abbrev}-{short_hash}-{random_suffix}
 * Example: ob-a4f2-x9k
 */
export function generateTrackingSlug(
  variantType: string,
  signatureId: string,
  variantName: string,
): string {
  const typeAbbrevs: Record<string, string> = {
    outbound: 'ob',
    support: 'sp',
    investor: 'iv',
    recruiting: 'rc',
    event: 'ev',
    custom: 'cu',
  };
  const prefix = typeAbbrevs[variantType] ?? 'cu';

  // Hash from signature + variant for determinism
  let hash = 5381;
  const input = signatureId + '|' + variantName;
  for (let i = 0; i < input.length; i++) {
    hash = ((hash << 5) + hash + input.charCodeAt(i)) >>> 0;
  }
  const hashStr = hash.toString(36).slice(0, 4);

  // Random suffix for uniqueness
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let suffix = '';
  for (let i = 0; i < 3; i++) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }

  return `${prefix}-${hashStr}-${suffix}`;
}
