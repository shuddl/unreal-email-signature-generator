import {
  generateSignatureHTML,
  ensureSignatureTracking,
  SignatureConfig,
} from '../../lib/html-generator';

const WORKER = 'https://t.emailsiggy.com';

function signatureWithBanner(): SignatureConfig {
  return ensureSignatureTracking(
    {
      layout: 'vertical',
      blocks: [
        {
          id: 'banner-b1',
          type: 'banner',
          enabled: true,
          order: 0,
          config: {
            bannerId: 'b1',
            imageUrl: `${WORKER}/b/b1`,
            sourceImageUrl: 'https://assets.example.com/banners/b1.png',
            linkUrl: 'https://promo.example.com/sale',
            altText: 'Summer Sale',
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
    'sig-banner',
    WORKER
  );
}

describe('banner worker routing + tracking integration', () => {
  it('serves the banner image through the worker /b/:id route, not the static asset', () => {
    const { html } = generateSignatureHTML(signatureWithBanner());

    expect(html).toContain(`src="${WORKER}/b/b1"`);
    expect(html).not.toContain('assets.example.com/banners/b1.png');
  });

  it('wraps the banner click link through signature tracking /c/:code', () => {
    const { html, trackedLinks } = generateSignatureHTML(signatureWithBanner());

    expect(html).toContain(`${WORKER}/c/`);
    const bannerLink = trackedLinks.find((l) =>
      l.destinationUrl.includes('promo.example.com/sale')
    );
    expect(bannerLink).toBeDefined();
  });

  it('never wraps the worker banner image URL as a click link', () => {
    const { html } = generateSignatureHTML(signatureWithBanner());

    // The /b/ URL must stay the <img src>; only the <a href> is turned into /c/.
    expect(html).toContain(`src="${WORKER}/b/b1"`);
    expect(html).not.toContain(`href="${WORKER}/c/`.replace('/c/', '/b/'));
  });
});
