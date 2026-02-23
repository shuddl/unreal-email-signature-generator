import { buildEnrichmentResult } from '../../lib/enrichment/enrich';

const SAMPLE_HTML = `
<!DOCTYPE html>
<html>
<head>
  <title>Acme Corp</title>
  <meta name="description" content="Leading provider of everything.">
  <meta property="og:site_name" content="Acme Corporation">
  <meta property="og:image" content="https://acme.com/og.png">
  <meta name="theme-color" content="#FF6600">
  <link rel="icon" href="/favicon.ico">
  <script type="application/ld+json">{"@type":"Organization","telephone":"+1-800-ACME"}</script>
</head>
<body>
  <a href="https://linkedin.com/company/acme">LinkedIn</a>
  <a href="https://twitter.com/acme">Twitter</a>
</body>
</html>`;

describe('buildEnrichmentResult', () => {
  it('builds a complete result from HTML and email', () => {
    const result = buildEnrichmentResult({
      email: 'john@acme.com',
      domain: 'acme.com',
      html: SAMPLE_HTML,
      gravatarExists: true,
    });

    // Company
    expect(result.company.name).toBe('Acme Corporation'); // og:site_name preferred
    expect(result.company.description).toBe('Leading provider of everything.');
    expect(result.company.logoUrl).toBe('https://acme.com/og.png'); // og:image preferred over favicon
    expect(result.company.website).toBe('https://acme.com');
    expect(result.company.phone).toBe('+1-800-ACME');
    expect(result.company.brandColors.primary).toBe('#FF6600');
    expect(result.company.socialLinks).toHaveLength(2);
    expect(result.company.socialLinks).toContainEqual({
      platform: 'linkedin',
      url: 'https://linkedin.com/company/acme',
    });

    // Individual
    expect(result.individual.email).toBe('john@acme.com');
    expect(result.individual.headshotUrl).toContain('gravatar.com/avatar');
    expect(result.individual.fullName).toBeNull();

    // Confidence
    expect(result.company.confidence.name).toBeGreaterThanOrEqual(70);
    expect(result.company.confidence.logoUrl).toBeGreaterThanOrEqual(50);
    expect(result.cachedAt).toBeDefined();
  });

  it('handles empty HTML gracefully', () => {
    const result = buildEnrichmentResult({
      email: 'user@blank.com',
      domain: 'blank.com',
      html: '<html><head></head><body></body></html>',
      gravatarExists: false,
    });

    expect(result.company.name).toBeNull();
    expect(result.company.logoUrl).toBeNull();
    expect(result.company.socialLinks).toEqual([]);
    expect(result.individual.headshotUrl).toBeNull();
  });

  it('prefers og:site_name over <title> for company name', () => {
    const html =
      '<html><head><title>Page Title</title><meta property="og:site_name" content="Brand Name"></head></html>';
    const result = buildEnrichmentResult({
      email: 'a@b.com',
      domain: 'b.com',
      html,
      gravatarExists: false,
    });
    expect(result.company.name).toBe('Brand Name');
  });
});
