import { applyTracking } from '../../lib/html-generator/tracking';
import { TrackingConfig } from '../../lib/html-generator/types';

const baseConfig: TrackingConfig = {
  signatureId: 'sig-abc-123',
  workerBaseUrl: 'https://t.emailsiggy.com',
  utmSource: 'email_signature',
  utmMedium: 'email',
  utmCampaign: 'winter_2026',
  enablePixel: true,
  enableLinkWrapping: true,
};

describe('applyTracking', () => {
  // ─── Link Wrapping ──────────────────────────────────────────────────────────

  describe('link wrapping', () => {
    it('replaces href with redirect URL through worker', () => {
      const html = '<a href="https://example.com">Visit</a>';
      const result = applyTracking(html, baseConfig);

      expect(result.html).toContain('https://t.emailsiggy.com/c/');
      expect(result.html).not.toContain('href="https://example.com"');
    });

    it('appends UTM params to destination URL', () => {
      const html = '<a href="https://example.com">Visit</a>';
      const result = applyTracking(html, baseConfig);

      expect(result.trackedLinks.length).toBe(1);
      const dest = result.trackedLinks[0].destinationUrl;
      expect(dest).toContain('utm_source=email_signature');
      expect(dest).toContain('utm_medium=email');
      expect(dest).toContain('utm_campaign=winter_2026');
    });

    it('preserves mailto: links (does not wrap them)', () => {
      const html = '<a href="mailto:hello@example.com">Email Us</a>';
      const result = applyTracking(html, baseConfig);

      expect(result.html).toContain('href="mailto:hello@example.com"');
      expect(result.trackedLinks.length).toBe(0);
    });

    it('preserves tel: links (does not wrap them)', () => {
      const html = '<a href="tel:+15551234567">Call Us</a>';
      const result = applyTracking(html, baseConfig);

      expect(result.html).toContain('href="tel:+15551234567"');
      expect(result.trackedLinks.length).toBe(0);
    });

    it('does not wrap javascript: URLs (C2 allowlist)', () => {
      const html = '<a href="javascript:alert(1)">Click</a>';
      const result = applyTracking(html, baseConfig);

      expect(result.html).toContain('href="javascript:alert(1)"');
      expect(result.trackedLinks.length).toBe(0);
    });

    it('does not wrap data: URLs (C2 allowlist)', () => {
      const html = '<a href="data:text/html,<h1>XSS</h1>">Click</a>';
      const result = applyTracking(html, baseConfig);

      expect(result.html).toContain('href="data:text/html,');
      expect(result.trackedLinks.length).toBe(0);
    });

    it('does not wrap when enableLinkWrapping is false', () => {
      const html = '<a href="https://example.com">Visit</a>';
      const config: TrackingConfig = { ...baseConfig, enableLinkWrapping: false };
      const result = applyTracking(html, config);

      expect(result.html).toContain('href="https://example.com"');
      expect(result.trackedLinks.length).toBe(0);
    });

    it('wraps multiple links in one HTML string', () => {
      const html =
        '<a href="https://example.com">Site</a>' +
        '<a href="https://twitter.com/user">Twitter</a>' +
        '<a href="https://linkedin.com/in/user">LinkedIn</a>';
      const result = applyTracking(html, baseConfig);

      expect(result.trackedLinks.length).toBe(3);
      // All three links should be wrapped
      const matches = result.html.match(/https:\/\/t\.emailsiggy\.com\/c\//g);
      expect(matches).toHaveLength(3);
    });

    it('appends UTM params with & when URL already has query params', () => {
      const html = '<a href="https://example.com/page?ref=home">Visit</a>';
      const result = applyTracking(html, baseConfig);

      const dest = result.trackedLinks[0].destinationUrl;
      expect(dest).toContain('https://example.com/page?ref=home&utm_source=');
      // Should not have double ? marks
      const questionMarks = (dest.match(/\?/g) || []).length;
      expect(questionMarks).toBe(1);
    });

    it('handles links with no existing query params', () => {
      const html = '<a href="https://example.com/page">Visit</a>';
      const result = applyTracking(html, baseConfig);

      const dest = result.trackedLinks[0].destinationUrl;
      expect(dest).toContain('https://example.com/page?utm_source=');
    });

    it('omits UTM params that are not provided', () => {
      const html = '<a href="https://example.com">Visit</a>';
      const config: TrackingConfig = {
        ...baseConfig,
        utmSource: 'sig',
        utmMedium: undefined,
        utmCampaign: undefined,
      };
      const result = applyTracking(html, config);

      const dest = result.trackedLinks[0].destinationUrl;
      expect(dest).toContain('utm_source=sig');
      expect(dest).not.toContain('utm_medium');
      expect(dest).not.toContain('utm_campaign');
    });
  });

  // ─── Tracked Links Array ──────────────────────────────────────────────────

  describe('trackedLinks array', () => {
    it('contains correct shortCode, destinationUrl, and label', () => {
      const html = '<a href="https://example.com">Visit Our Site</a>';
      const result = applyTracking(html, baseConfig);

      expect(result.trackedLinks.length).toBe(1);
      const link = result.trackedLinks[0];
      expect(link.shortCode).toBeDefined();
      expect(link.shortCode.length).toBe(8);
      expect(link.destinationUrl).toContain('https://example.com');
      expect(link.label).toBe('Visit Our Site');
    });

    it('extracts label from anchor text', () => {
      const html = '<a href="https://example.com">Click Here!</a>';
      const result = applyTracking(html, baseConfig);

      expect(result.trackedLinks[0].label).toBe('Click Here!');
    });

    it('extracts label from anchor with nested HTML elements', () => {
      const html = '<a href="https://example.com"><span>Bold Link</span></a>';
      const result = applyTracking(html, baseConfig);

      expect(result.trackedLinks[0].label).toBe('Bold Link');
    });

    it('returns empty trackedLinks when no links and link wrapping disabled', () => {
      const html = '<p>No links here</p>';
      const config: TrackingConfig = { ...baseConfig, enableLinkWrapping: false };
      const result = applyTracking(html, config);

      expect(result.trackedLinks).toEqual([]);
    });

    it('short code is in redirect URL', () => {
      const html = '<a href="https://example.com">Visit</a>';
      const result = applyTracking(html, baseConfig);

      const shortCode = result.trackedLinks[0].shortCode;
      expect(result.html).toContain(`/c/${shortCode}`);
    });
  });

  // ─── Tracking Pixel ─────────────────────────────────────────────────────────

  describe('tracking pixel', () => {
    it('appends a 1x1 tracking pixel when enablePixel is true', () => {
      const html = '<table><tr><td>Signature</td></tr></table>';
      const result = applyTracking(html, baseConfig);

      expect(result.html).toContain('<img src="https://t.emailsiggy.com/o/sig-abc-123"');
      expect(result.html).toContain('width="1"');
      expect(result.html).toContain('height="1"');
      expect(result.html).toContain('style="display:block;"');
      expect(result.html).toContain('alt=""');
    });

    it('pixel is appended at the end of the HTML', () => {
      const html = '<table><tr><td>Signature</td></tr></table>';
      const result = applyTracking(html, baseConfig);

      expect(result.html).toMatch(/<\/table>.*<img src="https:\/\/t\.emailsiggy\.com\/o\//s);
    });

    it('does not add pixel when enablePixel is false', () => {
      const html = '<table><tr><td>Signature</td></tr></table>';
      const config: TrackingConfig = { ...baseConfig, enablePixel: false };
      const result = applyTracking(html, config);

      expect(result.html).not.toContain('<img src="https://t.emailsiggy.com/o/');
    });
  });

  // ─── Idempotency ────────────────────────────────────────────────────────────

  describe('idempotency', () => {
    it('does not double-wrap already-wrapped links', () => {
      const html = '<a href="https://example.com">Visit</a>';
      const first = applyTracking(html, baseConfig);
      const second = applyTracking(first.html, baseConfig);

      // Count redirect URLs — should be the same after second pass
      const firstRedirects = (first.html.match(/https:\/\/t\.emailsiggy\.com\/c\//g) || []).length;
      const secondRedirects = (second.html.match(/https:\/\/t\.emailsiggy\.com\/c\//g) || [])
        .length;
      expect(secondRedirects).toBe(firstRedirects);
    });

    it('does not add duplicate tracking pixels on second application (I3)', () => {
      const html = '<table><tr><td>Sig</td></tr></table>';
      const first = applyTracking(html, baseConfig);
      const second = applyTracking(first.html, baseConfig);

      const firstPixels = (first.html.match(/<img src="https:\/\/t\.emailsiggy\.com\/o\//g) || [])
        .length;
      const secondPixels = (second.html.match(/<img src="https:\/\/t\.emailsiggy\.com\/o\//g) || [])
        .length;
      // Pixel count must stay at 1 after double application
      expect(firstPixels).toBe(1);
      expect(secondPixels).toBe(1);
    });

    it('skips links that already contain the workerBaseUrl', () => {
      const html = '<a href="https://t.emailsiggy.com/c/abc12345">Visit</a>';
      const result = applyTracking(html, baseConfig);

      // Should not re-wrap this link
      expect(result.html).toContain('href="https://t.emailsiggy.com/c/abc12345"');
      expect(result.trackedLinks.length).toBe(0);
    });
  });

  // ─── Deterministic Short Codes ──────────────────────────────────────────────

  describe('deterministic short codes', () => {
    it('same signatureId + same URL produces same short code', () => {
      const html = '<a href="https://example.com">Visit</a>';
      const result1 = applyTracking(html, baseConfig);
      const result2 = applyTracking(html, baseConfig);

      expect(result1.trackedLinks[0].shortCode).toBe(result2.trackedLinks[0].shortCode);
    });

    it('different signatureId produces different short code', () => {
      const html = '<a href="https://example.com">Visit</a>';
      const config1: TrackingConfig = { ...baseConfig, signatureId: 'sig-aaa' };
      const config2: TrackingConfig = { ...baseConfig, signatureId: 'sig-bbb' };
      const result1 = applyTracking(html, config1);
      const result2 = applyTracking(html, config2);

      expect(result1.trackedLinks[0].shortCode).not.toBe(result2.trackedLinks[0].shortCode);
    });

    it('different URL produces different short code', () => {
      const html1 = '<a href="https://example.com">Visit</a>';
      const html2 = '<a href="https://other.com">Visit</a>';
      const result1 = applyTracking(html1, baseConfig);
      const result2 = applyTracking(html2, baseConfig);

      expect(result1.trackedLinks[0].shortCode).not.toBe(result2.trackedLinks[0].shortCode);
    });

    it('short codes are exactly 8 characters', () => {
      const html = '<a href="https://example.com">Visit</a>';
      const result = applyTracking(html, baseConfig);

      expect(result.trackedLinks[0].shortCode).toHaveLength(8);
    });

    it('short codes contain only base62 characters', () => {
      const html =
        '<a href="https://example.com">A</a>' +
        '<a href="https://other.com">B</a>' +
        '<a href="https://third.com">C</a>';
      const result = applyTracking(html, baseConfig);

      for (const link of result.trackedLinks) {
        expect(link.shortCode).toMatch(/^[a-zA-Z0-9]{8}$/);
      }
    });
  });

  // ─── XSS / Security ────────────────────────────────────────────────────────

  describe('XSS prevention (C1)', () => {
    it('escapes signatureId containing HTML special characters in pixel', () => {
      const html = '<p>Sig</p>';
      const config: TrackingConfig = {
        ...baseConfig,
        signatureId: '"><script>alert(1)</script>',
        enableLinkWrapping: false,
      };
      const result = applyTracking(html, config);

      // The raw script tag must NOT appear unescaped
      expect(result.html).not.toContain('<script>');
      expect(result.html).toContain('&quot;&gt;&lt;script&gt;');
    });

    it('escapes workerBaseUrl containing HTML special characters in pixel', () => {
      const html = '<p>Sig</p>';
      const config: TrackingConfig = {
        ...baseConfig,
        workerBaseUrl: 'https://evil.com"><img src=x onerror=alert(1)',
        enableLinkWrapping: false,
      };
      const result = applyTracking(html, config);

      // The " and < > in the URL must be escaped so the injected tag cannot
      // break out of the src attribute and create a new HTML element
      expect(result.html).toContain('&quot;&gt;&lt;img');
      // The raw double-quote should NOT appear unescaped in the src value
      // (the only unescaped " should be the ones delimiting the attribute)
      expect(result.html).not.toContain('"><img src=x');
    });

    it('escapes workerBaseUrl containing HTML special characters in redirect links', () => {
      const html = '<a href="https://example.com">Visit</a>';
      const config: TrackingConfig = {
        ...baseConfig,
        workerBaseUrl: 'https://evil.com"><img src=x onerror=alert(1)',
        enablePixel: false,
      };
      const result = applyTracking(html, config);

      // The " and < > must be escaped in the href attribute
      expect(result.html).toContain('&quot;&gt;&lt;img');
      // The raw injection payload should NOT appear unescaped
      expect(result.html).not.toContain('"><img src=x');
    });
  });

  // ─── Edge Cases ─────────────────────────────────────────────────────────────

  describe('edge cases', () => {
    it('handles HTML with no links', () => {
      const html = '<p>No links here</p>';
      const result = applyTracking(html, baseConfig);

      expect(result.trackedLinks.length).toBe(0);
      expect(result.html).toContain('No links here');
    });

    it('handles empty HTML string', () => {
      const result = applyTracking('', baseConfig);

      expect(result.trackedLinks).toEqual([]);
    });

    it('both pixel and link wrapping disabled returns original HTML', () => {
      const html = '<a href="https://example.com">Visit</a>';
      const config: TrackingConfig = {
        ...baseConfig,
        enablePixel: false,
        enableLinkWrapping: false,
      };
      const result = applyTracking(html, config);

      expect(result.html).toBe(html);
      expect(result.trackedLinks).toEqual([]);
    });

    it('preserves non-link HTML content', () => {
      const html = '<table><tr><td><a href="https://example.com">Link</a></td></tr></table>';
      const result = applyTracking(html, baseConfig);

      expect(result.html).toContain('<table>');
      expect(result.html).toContain('</table>');
      expect(result.html).toContain('<tr><td>');
    });

    it('appends UTM params before URL fragment (I1)', () => {
      const html = '<a href="https://example.com/page#section">Visit</a>';
      const result = applyTracking(html, baseConfig);

      const dest = result.trackedLinks[0].destinationUrl;
      // UTM params should appear before the fragment
      expect(dest).toMatch(/\?utm_source=.*#section$/);
      // Fragment should be at the very end
      expect(dest).not.toMatch(/#section\?/);
      expect(dest).not.toMatch(/#section&/);
    });

    it('appends UTM params before fragment when URL has existing query params (I1)', () => {
      const html = '<a href="https://example.com/page?ref=home#section">Visit</a>';
      const result = applyTracking(html, baseConfig);

      const dest = result.trackedLinks[0].destinationUrl;
      // UTM should be appended with & before the fragment
      expect(dest).toMatch(/\?ref=home&utm_source=.*#section$/);
    });

    it('trailing slash on workerBaseUrl does not produce double-slash (I2)', () => {
      const html = '<a href="https://example.com">Visit</a>';
      const config: TrackingConfig = {
        ...baseConfig,
        workerBaseUrl: 'https://t.emailsiggy.com/',
      };
      const result = applyTracking(html, config);

      // Should NOT have double slash before /c/
      expect(result.html).not.toContain('com//c/');
      expect(result.html).toContain('https://t.emailsiggy.com/c/');
    });

    it('trailing slash on workerBaseUrl does not produce double-slash in pixel (I2)', () => {
      const html = '<p>Sig</p>';
      const config: TrackingConfig = {
        ...baseConfig,
        workerBaseUrl: 'https://t.emailsiggy.com/',
        enableLinkWrapping: false,
      };
      const result = applyTracking(html, config);

      expect(result.html).not.toContain('com//o/');
      expect(result.html).toContain('https://t.emailsiggy.com/o/sig-abc-123');
    });

    it('handles links with single quotes in attributes', () => {
      const html = '<a href="https://example.com" title="it\'s a link">Visit</a>';
      const result = applyTracking(html, baseConfig);

      expect(result.trackedLinks.length).toBe(1);
      expect(result.html).toContain('https://t.emailsiggy.com/c/');
    });

    it('returns TrackedHTML shape with html string and trackedLinks array', () => {
      const html = '<a href="https://example.com">Visit</a>';
      const result = applyTracking(html, baseConfig);

      expect(typeof result.html).toBe('string');
      expect(Array.isArray(result.trackedLinks)).toBe(true);
    });

    it('pixel only mode (no link wrapping) appends pixel but does not wrap links', () => {
      const html = '<a href="https://example.com">Visit</a>';
      const config: TrackingConfig = {
        ...baseConfig,
        enablePixel: true,
        enableLinkWrapping: false,
      };
      const result = applyTracking(html, config);

      expect(result.html).toContain('href="https://example.com"');
      expect(result.html).toContain('<img src="https://t.emailsiggy.com/o/sig-abc-123"');
      expect(result.trackedLinks).toEqual([]);
    });

    it('link wrapping only mode (no pixel) wraps links but no pixel', () => {
      const html = '<a href="https://example.com">Visit</a>';
      const config: TrackingConfig = {
        ...baseConfig,
        enablePixel: false,
        enableLinkWrapping: true,
      };
      const result = applyTracking(html, config);

      expect(result.html).toContain('https://t.emailsiggy.com/c/');
      expect(result.html).not.toContain('<img src="https://t.emailsiggy.com/o/');
      expect(result.trackedLinks.length).toBe(1);
    });
  });
});
