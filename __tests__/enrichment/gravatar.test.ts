import { getGravatarUrl, md5Hash } from '../../lib/enrichment/gravatar';

describe('md5Hash', () => {
  it('hashes a known string correctly', () => {
    expect(md5Hash('test@example.com')).toBe('55502f40dc8b7c769880b10874abc9d0');
  });
});

describe('getGravatarUrl', () => {
  it('generates a gravatar URL from email', () => {
    const url = getGravatarUrl('Test@Example.com');
    expect(url).toContain('gravatar.com/avatar/55502f40dc8b7c769880b10874abc9d0');
    expect(url).toContain('s=200');
    expect(url).toContain('d=404');
  });

  it('trims and lowercases email', () => {
    const url1 = getGravatarUrl('  Test@Example.com  ');
    const url2 = getGravatarUrl('test@example.com');
    expect(url1).toBe(url2);
  });
});
