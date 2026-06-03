import { ensureSignatureTracking } from '../../lib/html-generator/ensure-tracking';
import { generateSignatureHTML } from '../../lib/html-generator';
import { SignatureConfig } from '../../lib/html-generator/types';

const WORKER = 'https://t.emailsiggy.com';

function baseConfig(): SignatureConfig {
  return {
    layout: 'vertical',
    blocks: [],
    styles: {
      primaryColor: '#000000',
      secondaryColor: '#333333',
      fontFamily: 'Arial, Helvetica, sans-serif',
      fontSize: 14,
      lineHeight: 1.4,
      linkColor: '#2563EB',
      maxWidth: 600,
    },
  };
}

describe('ensureSignatureTracking', () => {
  it('injects pixel + link wrapping tracking by default when none is present', () => {
    const result = ensureSignatureTracking(baseConfig(), 'sig-123', WORKER);

    expect(result.tracking).toEqual({
      signatureId: 'sig-123',
      workerBaseUrl: WORKER,
      enablePixel: true,
      enableLinkWrapping: true,
    });
  });

  it('does not inject tracking when the worker URL is missing', () => {
    const result = ensureSignatureTracking(baseConfig(), 'sig-123', '');

    expect(result.tracking).toBeUndefined();
  });

  it('respects an explicit opt-out and strips any existing tracking', () => {
    const optedOut: SignatureConfig = {
      ...baseConfig(),
      trackingOptOut: true,
      tracking: {
        signatureId: 'x',
        workerBaseUrl: WORKER,
        enablePixel: true,
        enableLinkWrapping: true,
      },
    };

    const result = ensureSignatureTracking(optedOut, 'sig-123', WORKER);

    expect(result.tracking).toBeUndefined();
  });

  it('preserves existing UTM params and disabled flags while updating id + url', () => {
    const withPartial: SignatureConfig = {
      ...baseConfig(),
      tracking: {
        signatureId: 'old',
        workerBaseUrl: 'https://old.example',
        enablePixel: false,
        enableLinkWrapping: true,
        utmSource: 'newsletter',
      },
    };

    const result = ensureSignatureTracking(withPartial, 'sig-456', WORKER);

    expect(result.tracking).toEqual({
      signatureId: 'sig-456',
      workerBaseUrl: WORKER,
      enablePixel: false,
      enableLinkWrapping: true,
      utmSource: 'newsletter',
    });
  });

  it('produces an open pixel in generated HTML for an otherwise-default signature', () => {
    const tracked = ensureSignatureTracking(baseConfig(), 'sig-789', WORKER);

    const { html } = generateSignatureHTML(tracked);

    expect(html).toContain(`<img src="${WORKER}/o/sig-789"`);
  });

  it('is idempotent — re-ensuring an already-tracked config yields the same tracking', () => {
    const once = ensureSignatureTracking(baseConfig(), 'sig-1', WORKER);
    const twice = ensureSignatureTracking(once, 'sig-1', WORKER);

    expect(twice.tracking).toEqual(once.tracking);
  });
});
