import type {
  EnrichmentResult,
  SocialLink,
  CompanyEnrichment,
  IndividualEnrichment,
} from '../../lib/types/enrichment';

describe('enrichment types', () => {
  it('EnrichmentResult can be constructed with all fields', () => {
    const result: EnrichmentResult = {
      individual: {
        fullName: 'Spencer Steliga',
        headshotUrl: 'https://gravatar.com/avatar/abc?s=200',
        email: 'spencer@shuddl.com',
        confidence: { fullName: 0, headshotUrl: 70 },
      },
      company: {
        name: 'Shuddl',
        description: 'A tech company',
        logoUrl: 'https://shuddl.com/favicon.ico',
        website: 'https://shuddl.com',
        socialLinks: [{ platform: 'linkedin', url: 'https://linkedin.com/company/shuddl' }],
        brandColors: { primary: '#2563EB', secondary: null },
        phone: null,
        address: null,
        confidence: { name: 85, logoUrl: 70, socialLinks: 60 },
      },
      cachedAt: new Date().toISOString(),
    };
    expect(result.individual.email).toBe('spencer@shuddl.com');
    expect(result.company.name).toBe('Shuddl');
    expect(result.company.socialLinks).toHaveLength(1);
  });

  it('EnrichmentResult works with all nulls', () => {
    const result: EnrichmentResult = {
      individual: {
        fullName: null,
        headshotUrl: null,
        email: 'test@test.com',
        confidence: {},
      },
      company: {
        name: null,
        description: null,
        logoUrl: null,
        website: 'https://test.com',
        socialLinks: [],
        brandColors: { primary: null, secondary: null },
        phone: null,
        address: null,
        confidence: {},
      },
      cachedAt: new Date().toISOString(),
    };
    expect(result.individual.fullName).toBeNull();
    expect(result.company.socialLinks).toEqual([]);
  });
});
