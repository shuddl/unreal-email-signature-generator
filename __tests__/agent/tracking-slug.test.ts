import { generateTrackingSlug } from '../../lib/agent/tracking-slug';

describe('generateTrackingSlug', () => {
  it('should create a simple, clean slug', () => {
    const input = 'My Awesome Campaign';
    const slug = generateTrackingSlug(input);
    expect(slug).toMatch(/^my-awesome-campaign-[a-z0-9]{6}$/);
  });

  it('should handle extra spaces and special characters', () => {
    const input = '  My campaign!@#$ with %^&* fun chars  ';
    const slug = generateTrackingSlug(input);
    expect(slug).toMatch(/^my-campaign-with-fun-chars-[a-z0-9]{6}$/);
  });

  it('should collapse multiple hyphens', () => {
    const input = 'a---b c--d';
    const slug = generateTrackingSlug(input);
    expect(slug).toMatch(/^a-b-c-d-[a-z0-9]{6}$/);
  });

  it('should truncate long strings', () => {
    const longString = 'a'.repeat(100);
    const slug = generateTrackingSlug(longString, 50);
    // 50 char base + 1 hyphen + 6 char hash
    expect(slug.length).toBe(57);
    expect(slug.startsWith('a'.repeat(50))).toBe(true);
  });

  it('should remove trailing hyphens after truncation', () => {
    const input = 'this-is-exactly-fifty-characters-long-and-then-some';
    const slug = generateTrackingSlug(input, 50);
    expect(slug.startsWith('this-is-exactly-fifty-characters-long-and-then')).toBe(true);
    expect(slug.charAt(49)).not.toBe('-');
  });

  it('should generate two different slugs for the same input', () => {
    const input = 'Unique Test';
    const slug1 = generateTrackingSlug(input);
    const slug2 = generateTrackingSlug(input);
    expect(slug1).not.toBe(slug2);
  });

  it('should handle empty or whitespace-only strings', () => {
    const slug1 = generateTrackingSlug('');
    const slug2 = generateTrackingSlug('   ');
    expect(slug1).toMatch(/^[a-z0-9]{12}$/);
    expect(slug2).toMatch(/^[a-z0-9]{6}$/); // baseSlug is empty, returns just a hash
  });

  it('should handle strings with only special characters', () => {
    const input = '!@#$%^&*()';
    const slug = generateTrackingSlug(input);
    expect(slug).toMatch(/^[a-z0-9]{6}$/); // baseSlug is empty, returns just a hash
  });

  it('should produce a URL-safe slug', () => {
    const input = 'Complex!! String with spaces & symbols?';
    const slug = generateTrackingSlug(input);
    const validSlugRegex = /^[a-z0-9-]+$/;
    // The slug itself should match, ignoring the hash part for simplicity of the regex
    const baseSlug = slug.substring(0, slug.lastIndexOf('-'));
    expect(validSlugRegex.test(baseSlug)).toBe(true);
  });
});
