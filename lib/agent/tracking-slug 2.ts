/**
 * Generates a short, random, URL-friendly hash.
 * @param length - The desired length of the hash. Defaults to 6.
 * @returns A random alphanumeric string.
 */
function generateRandomHash(length = 6): string {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

/**
 * Generates a URL-friendly tracking slug from a given text string.
 *
 * The process involves:
 * 1. Converting the text to lowercase.
 * 2. Replacing non-alphanumeric characters (except hyphens) with hyphens.
 * 3. Removing duplicate or trailing hyphens.
 * 4. Truncating the result to a maximum length.
 * 5. Appending a short random hash to ensure uniqueness.
 *
 * @param text - The input text, e.g., a campaign name or title.
 * @param maxLength - The maximum length of the base slug (before the hash). Defaults to 50.
 * @returns A unique, URL-friendly tracking slug.
 */
export function generateTrackingSlug(text: string, maxLength = 50): string {
  if (!text) {
    return generateRandomHash(12);
  }

  const baseSlug = text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9 -]/g, '') // Remove invalid chars
    .replace(/\s+/g, '-') // Collapse whitespace to a single hyphen
    .replace(/-+/g, '-') // Collapse dashes
    .substring(0, maxLength)
    .replace(/-$/, ''); // Remove trailing hyphen

  const hash = generateRandomHash();

  if (!baseSlug) {
    return hash;
  }

  return `${baseSlug}-${hash}`;
}
