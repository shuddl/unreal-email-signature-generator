import { getBannerServeUrl } from '../../lib/html-generator/banner-url';

describe('getBannerServeUrl', () => {
  it('builds the worker /b/:id serve URL', () => {
    expect(getBannerServeUrl('https://t.emailsiggy.com', 'banner_1')).toBe(
      'https://t.emailsiggy.com/b/banner_1'
    );
  });

  it('normalizes a trailing slash on the worker base URL', () => {
    expect(getBannerServeUrl('https://t.emailsiggy.com/', 'banner_1')).toBe(
      'https://t.emailsiggy.com/b/banner_1'
    );
  });

  it('URL-encodes the banner id path segment', () => {
    expect(getBannerServeUrl('https://t.x', 'a/b?c')).toBe('https://t.x/b/a%2Fb%3Fc');
  });
});
