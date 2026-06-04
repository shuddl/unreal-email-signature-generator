import {
  generateSignatureHTML,
  ensureSignatureTracking,
  SignatureConfig,
} from '../../lib/html-generator';

const WORKER = 'https://t.emailsiggy.com';

function signatureWithAnimatedLogo(): SignatureConfig {
  return ensureSignatureTracking(
    {
      layout: 'vertical',
      blocks: [
        {
          id: 'logo-1',
          type: 'logo',
          enabled: true,
          order: 0,
          config: {
            imageUrl: 'https://cdn.example.com/logo.png',
            animatedImageUrl: 'https://cdn.example.com/logo.gif',
            staticFallbackUrl: 'https://cdn.example.com/logo-frame1.png',
            linkUrl: 'https://acme.example.com',
            altText: 'Acme',
            width: 140,
          },
        },
      ],
      styles: {
        primaryColor: '#000000',
        secondaryColor: '#333333',
        fontFamily: 'Arial, Helvetica, sans-serif',
        fontSize: 14,
        lineHeight: 1.4,
        linkColor: '#2563EB',
        maxWidth: 600,
      },
    },
    'sig-logo',
    WORKER
  );
}

describe('animated logo + tracking integration', () => {
  it('emits an animated GIF with an MSO static fallback in the generated signature', () => {
    const { html } = generateSignatureHTML(signatureWithAnimatedLogo());

    expect(html).toContain('logo.gif');
    expect(html).toMatch(/<!--\[if !mso\]><!-->[\s\S]*logo\.gif[\s\S]*<!--<!\[endif\]-->/);
    expect(html).toMatch(/<!--\[if mso\]>[\s\S]*logo-frame1\.png[\s\S]*<!\[endif\]-->/);
  });

  it('wraps the logo click link through signature tracking while preserving the MSO conditionals', () => {
    const { html, trackedLinks } = generateSignatureHTML(signatureWithAnimatedLogo());

    // Link is wrapped through the worker click route
    expect(html).toContain(`${WORKER}/c/`);
    const logoLink = trackedLinks.find((l) => l.destinationUrl.includes('acme.example.com'));
    expect(logoLink).toBeDefined();

    // The conditional comments and both image variants survive link wrapping
    expect(html).toContain('<!--[if !mso]><!-->');
    expect(html).toContain('<!--[if mso]>');
    expect(html).toContain('logo.gif');
    expect(html).toContain('logo-frame1.png');
  });
});
