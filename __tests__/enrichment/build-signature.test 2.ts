import { buildSignatureFromEnrichment } from '../../lib/enrichment/build-signature';
import type { EnrichmentResult } from '../../lib/types/enrichment';

const fullResult: EnrichmentResult = {
  individual: {
    fullName: null,
    headshotUrl: 'https://gravatar.com/avatar/abc?s=200',
    email: 'john@acme.com',
    confidence: { headshotUrl: 75 },
  },
  company: {
    name: 'Acme Corp',
    description: 'We make things',
    logoUrl: 'https://acme.com/logo.png',
    website: 'https://acme.com',
    socialLinks: [
      { platform: 'linkedin', url: 'https://linkedin.com/company/acme' },
      { platform: 'twitter', url: 'https://twitter.com/acme' },
    ],
    brandColors: { primary: '#FF6600', secondary: null },
    phone: '+1-555-0123',
    address: '123 Main St, SF, CA',
    confidence: {},
  },
  cachedAt: new Date().toISOString(),
};

describe('buildSignatureFromEnrichment', () => {
  it('creates a config with expected blocks', () => {
    const config = buildSignatureFromEnrichment(fullResult);
    expect(config.layout).toBe('vertical');
    expect(config.blocks.length).toBeGreaterThanOrEqual(4);

    const types = config.blocks.map((b) => b.type);
    expect(types).toContain('identity');
    expect(types).toContain('contact');
    expect(types).toContain('social');
    expect(types).toContain('logo');
    expect(types).toContain('headshot');
  });

  it('populates identity block with company name', () => {
    const config = buildSignatureFromEnrichment(fullResult);
    const identity = config.blocks.find((b) => b.type === 'identity');
    expect(identity?.config).toHaveProperty('company', 'Acme Corp');
  });

  it('populates contact block with email and phone', () => {
    const config = buildSignatureFromEnrichment(fullResult);
    const contact = config.blocks.find((b) => b.type === 'contact');
    expect(contact?.config).toHaveProperty('email', 'john@acme.com');
    expect(contact?.config).toHaveProperty('phone', '+1-555-0123');
  });

  it('populates social block with links', () => {
    const config = buildSignatureFromEnrichment(fullResult);
    const social = config.blocks.find((b) => b.type === 'social');
    const links = social?.config.links as any[];
    expect(links).toHaveLength(2);
    expect(links[0].platform).toBe('linkedin');
  });

  it('uses brand color as primary style', () => {
    const config = buildSignatureFromEnrichment(fullResult);
    expect(config.styles.primaryColor).toBe('#FF6600');
  });

  it('skips headshot block when no gravatar', () => {
    const noHeadshot: EnrichmentResult = {
      ...fullResult,
      individual: { ...fullResult.individual, headshotUrl: null },
    };
    const config = buildSignatureFromEnrichment(noHeadshot);
    expect(config.blocks.find((b) => b.type === 'headshot')).toBeUndefined();
  });

  it('skips logo block when no logo URL', () => {
    const noLogo: EnrichmentResult = {
      ...fullResult,
      company: { ...fullResult.company, logoUrl: null },
    };
    const config = buildSignatureFromEnrichment(noLogo);
    expect(config.blocks.find((b) => b.type === 'logo')).toBeUndefined();
  });

  it('skips social block when no social links', () => {
    const noSocial: EnrichmentResult = {
      ...fullResult,
      company: { ...fullResult.company, socialLinks: [] },
    };
    const config = buildSignatureFromEnrichment(noSocial);
    expect(config.blocks.find((b) => b.type === 'social')).toBeUndefined();
  });
});
