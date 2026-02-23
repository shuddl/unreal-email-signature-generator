import { generateSignatureHTML } from '../../lib/html-generator';
import { SignatureConfig } from '../../lib/html-generator/types';

// ─── Test Config ──────────────────────────────────────────────────────────────

const fullConfig: SignatureConfig = {
  layout: 'vertical',
  blocks: [
    {
      id: '1',
      type: 'identity',
      enabled: true,
      order: 0,
      config: { fullName: 'Spencer Steliga', title: 'CEO', company: 'Shuddl' },
    },
    {
      id: '2',
      type: 'contact',
      enabled: true,
      order: 1,
      config: { phone: '+1 555-0123', email: 'spencer@shuddl.com', website: 'https://shuddl.com' },
    },
    {
      id: '3',
      type: 'social',
      enabled: true,
      order: 2,
      config: {
        links: [
          { platform: 'linkedin', url: 'https://linkedin.com/in/spencersteliga' },
          { platform: 'twitter', url: 'https://twitter.com/spencersteliga' },
        ],
        iconSize: 20,
      },
    },
    {
      id: '4',
      type: 'divider',
      enabled: true,
      order: 3,
      config: { style: 'line', color: '#e2e8f0' },
    },
    {
      id: '5',
      type: 'disclaimer',
      enabled: true,
      order: 4,
      config: { text: 'This email is confidential.' },
    },
  ],
  styles: {
    primaryColor: '#0A1628',
    secondaryColor: '#64748B',
    fontFamily: 'Arial, Helvetica, sans-serif',
    fontSize: 14,
    lineHeight: 1.4,
    linkColor: '#2563EB',
    maxWidth: 600,
  },
  tracking: {
    signatureId: 'sig-test-001',
    workerBaseUrl: 'https://track.emailsiggy.app',
    utmSource: 'email_siggy',
    utmMedium: 'email_signature',
    utmCampaign: 'default',
    enablePixel: true,
    enableLinkWrapping: true,
  },
};

describe('generateSignatureHTML — integration', () => {
  // ─── Full Pipeline ──────────────────────────────────────────────────────────

  describe('full pipeline', () => {
    it('produces HTML with all enabled blocks rendered', () => {
      const result = generateSignatureHTML(fullConfig);

      // Identity block content
      expect(result.html).toContain('Spencer Steliga');
      expect(result.html).toContain('CEO');
      expect(result.html).toContain('Shuddl');

      // Contact block content
      expect(result.html).toContain('+1 555-0123');
      expect(result.html).toContain('spencer@shuddl.com');
      expect(result.html).toContain('shuddl.com');

      // Social block content
      expect(result.html).toContain('linkedin');
      expect(result.html).toContain('twitter');

      // Disclaimer block content
      expect(result.html).toContain('This email is confidential.');
    });
  });

  // ─── Email-Safe HTML Rules ──────────────────────────────────────────────────

  describe('email-safe HTML rules', () => {
    it('contains no <div> elements', () => {
      const result = generateSignatureHTML(fullConfig);

      expect(result.html).not.toMatch(/<div[\s>]/i);
      expect(result.html).not.toMatch(/<\/div>/i);
    });

    it('contains no CSS class attributes', () => {
      const result = generateSignatureHTML(fullConfig);

      expect(result.html).not.toMatch(/\sclass="/i);
      expect(result.html).not.toMatch(/\sclass='/i);
    });

    it('all <img> tags have alt attributes', () => {
      const result = generateSignatureHTML(fullConfig);

      // Find all <img> tags and ensure each has an alt attribute
      const imgTags = result.html.match(/<img\s[^>]*>/gi) || [];
      expect(imgTags.length).toBeGreaterThan(0);
      for (const img of imgTags) {
        expect(img).toMatch(/alt="/i);
      }
    });

    it('max-width is 600px (via width="600")', () => {
      const result = generateSignatureHTML(fullConfig);

      expect(result.html).toContain('width="600"');
      expect(result.html).toContain('max-width: 600px');
    });

    it('contains MSO conditionals', () => {
      const result = generateSignatureHTML(fullConfig);

      expect(result.html).toContain('<!--[if mso]>');
      expect(result.html).toContain('<![endif]-->');
    });
  });

  // ─── Tracking ───────────────────────────────────────────────────────────────

  describe('tracking', () => {
    it('contains tracking pixel when tracking configured', () => {
      const result = generateSignatureHTML(fullConfig);

      expect(result.html).toContain('<img src="https://track.emailsiggy.app/o/sig-test-001"');
      expect(result.html).toContain('width="1"');
      expect(result.html).toContain('height="1"');
    });

    it('wraps links in redirect URLs when tracking configured', () => {
      const result = generateSignatureHTML(fullConfig);

      expect(result.html).toContain('https://track.emailsiggy.app/c/');
      expect(result.trackedLinks.length).toBeGreaterThan(0);

      // Each tracked link should have a shortCode and destinationUrl
      for (const link of result.trackedLinks) {
        expect(link.shortCode).toHaveLength(8);
        expect(link.destinationUrl).toContain('utm_source=email_siggy');
        expect(link.destinationUrl).toContain('utm_medium=email_signature');
        expect(link.destinationUrl).toContain('utm_campaign=default');
      }
    });

    it('does not wrap mailto: and tel: links', () => {
      const result = generateSignatureHTML(fullConfig);

      // mailto: and tel: links from the contact block should stay intact
      expect(result.html).toContain('href="mailto:spencer@shuddl.com"');
      expect(result.html).toContain('href="tel:+1 555-0123"');
    });
  });

  // ─── Block Filtering & Ordering ────────────────────────────────────────────

  describe('block filtering and ordering', () => {
    it('skips disabled blocks (enabled: false)', () => {
      const configWithDisabled: SignatureConfig = {
        ...fullConfig,
        tracking: undefined,
        blocks: [
          {
            id: '1',
            type: 'identity',
            enabled: true,
            order: 0,
            config: { fullName: 'Spencer Steliga', title: 'CEO', company: 'Shuddl' },
          },
          {
            id: '2',
            type: 'disclaimer',
            enabled: false,
            order: 1,
            config: { text: 'SHOULD NOT APPEAR' },
          },
        ],
      };

      const result = generateSignatureHTML(configWithDisabled);

      expect(result.html).toContain('Spencer Steliga');
      expect(result.html).not.toContain('SHOULD NOT APPEAR');
    });

    it('orders blocks by the order field', () => {
      const configReordered: SignatureConfig = {
        ...fullConfig,
        tracking: undefined,
        blocks: [
          {
            id: '1',
            type: 'disclaimer',
            enabled: true,
            order: 2,
            config: { text: 'DISCLAIMER_TEXT' },
          },
          {
            id: '2',
            type: 'identity',
            enabled: true,
            order: 0,
            config: { fullName: 'IDENTITY_NAME' },
          },
          {
            id: '3',
            type: 'divider',
            enabled: true,
            order: 1,
            config: { style: 'line' },
          },
        ],
      };

      const result = generateSignatureHTML(configReordered);

      // Identity (order 0) should appear before divider (order 1)
      // and divider before disclaimer (order 2)
      const idxIdentity = result.html.indexOf('IDENTITY_NAME');
      const idxDisclaimer = result.html.indexOf('DISCLAIMER_TEXT');

      expect(idxIdentity).toBeGreaterThan(-1);
      expect(idxDisclaimer).toBeGreaterThan(-1);
      expect(idxIdentity).toBeLessThan(idxDisclaimer);
    });
  });

  // ─── No Tracking Config ─────────────────────────────────────────────────────

  describe('without tracking config', () => {
    it('works without tracking config (tracking: undefined)', () => {
      const configNoTracking: SignatureConfig = {
        ...fullConfig,
        tracking: undefined,
      };

      const result = generateSignatureHTML(configNoTracking);

      expect(result.html).toContain('Spencer Steliga');
      expect(result.html).not.toContain('track.emailsiggy.app');
      expect(result.trackedLinks).toEqual([]);
    });
  });

  // ─── Golden Snapshot ────────────────────────────────────────────────────────

  describe('golden snapshot', () => {
    it('matches snapshot for vertical layout with full config', () => {
      const result = generateSignatureHTML(fullConfig);

      expect(result.html).toMatchSnapshot();
    });
  });
});
