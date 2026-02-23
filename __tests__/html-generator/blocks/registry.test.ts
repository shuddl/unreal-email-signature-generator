import { renderBlock, registerBlock } from '../../../lib/html-generator/blocks/index';
import {
  GlobalStyles,
  SignatureBlock,
  BlockRenderer,
} from '../../../lib/html-generator/types';

const defaultStyles: GlobalStyles = {
  primaryColor: '#0A1628',
  secondaryColor: '#64748B',
  fontFamily: 'Arial, Helvetica, sans-serif',
  fontSize: 14,
  lineHeight: 1.4,
  linkColor: '#2563EB',
  maxWidth: 600,
};

function makeBlock(
  type: SignatureBlock['type'],
  config: Record<string, unknown>
): SignatureBlock {
  return {
    id: `${type}-1`,
    type,
    enabled: true,
    order: 0,
    config,
  };
}

describe('renderBlock (block registry)', () => {
  it('renders an identity block', () => {
    const block = makeBlock('identity', { fullName: 'Test User' });
    const html = renderBlock(block, defaultStyles);

    expect(html).toContain('Test User');
    expect(html).toContain('<table');
  });

  it('renders a divider block', () => {
    const block = makeBlock('divider', { style: 'line' });
    const html = renderBlock(block, defaultStyles);

    expect(html).toContain('border-bottom');
    expect(html).toContain('<table');
  });

  it('renders a disclaimer block', () => {
    const block = makeBlock('disclaimer', { text: 'Legal notice here.' });
    const html = renderBlock(block, defaultStyles);

    expect(html).toContain('Legal notice here.');
    expect(html).toContain('<table');
  });

  it('renders an announcement block', () => {
    const block = makeBlock('announcement', {
      text: 'Big news!',
      backgroundColor: '#EEF2FF',
    });
    const html = renderBlock(block, defaultStyles);

    expect(html).toContain('Big news!');
    expect(html).toContain('<table');
  });

  it('renders a contact block', () => {
    const block = makeBlock('contact', { phone: '555-1234' });
    const html = renderBlock(block, defaultStyles);

    expect(html).toContain('555-1234');
    expect(html).toContain('<table');
  });

  it('renders a social block', () => {
    const block = makeBlock('social', {
      links: [{ platform: 'linkedin', url: 'https://linkedin.com/in/test' }],
    });
    const html = renderBlock(block, defaultStyles);

    expect(html).toContain('linkedin');
    expect(html).toContain('<table');
  });

  it('renders a cta_button block', () => {
    const block = makeBlock('cta_button', {
      text: 'Book Now',
      url: 'https://example.com',
    });
    const html = renderBlock(block, defaultStyles);

    expect(html).toContain('Book Now');
  });

  it('renders a meeting_scheduler block', () => {
    const block = makeBlock('meeting_scheduler', {
      bookingUrl: 'https://calendly.com/test',
    });
    const html = renderBlock(block, defaultStyles);

    expect(html).toContain('https://calendly.com/test');
    expect(html).toContain('<table');
  });

  it('renders a testimonial block', () => {
    const block = makeBlock('testimonial', {
      quote: 'Great service!',
      author: 'Jane Doe',
    });
    const html = renderBlock(block, defaultStyles);

    expect(html).toContain('Great service!');
    expect(html).toContain('Jane Doe');
    expect(html).toContain('<table');
  });

  it('renders a countdown block', () => {
    const block = makeBlock('countdown', {
      imageUrl: 'https://worker.example.com/countdown.png',
      targetDate: '2026-12-31',
    });
    const html = renderBlock(block, defaultStyles);

    expect(html).toContain('src="https://worker.example.com/countdown.png"');
    expect(html).toContain('<table');
  });

  it('renders a green_dot block', () => {
    const block = makeBlock('green_dot', { color: 'green' });
    const html = renderBlock(block, defaultStyles);

    expect(html).toContain('#22c55e');
    expect(html).toContain('Available');
  });
});

describe('registerBlock', () => {
  it('registers a new block renderer', () => {
    const customRenderer: BlockRenderer = (block, styles) => {
      return `<table cellpadding="0" cellspacing="0" border="0" role="presentation"><tr><td style="font-family: ${styles.fontFamily};">Custom: ${String(block.config.text)}</td></tr></table>`;
    };

    registerBlock('contact', customRenderer);

    const block = makeBlock('contact', { text: 'hello' });
    const html = renderBlock(block, defaultStyles);

    expect(html).toContain('Custom: hello');
    expect(html).toContain('<table');
  });

  it('overrides an existing block renderer', () => {
    const originalBlock = makeBlock('identity', { fullName: 'Original' });
    const originalHtml = renderBlock(originalBlock, defaultStyles);
    expect(originalHtml).toContain('Original');

    const overrideRenderer: BlockRenderer = () => {
      return '<table cellpadding="0" cellspacing="0" border="0" role="presentation"><tr><td style="color: red;">Override</td></tr></table>';
    };

    registerBlock('identity', overrideRenderer);

    const overrideBlock = makeBlock('identity', { fullName: 'Original' });
    const overrideHtml = renderBlock(overrideBlock, defaultStyles);
    expect(overrideHtml).toContain('Override');
    expect(overrideHtml).not.toContain('Original');

    // Note: this test mutates the registry. In a real project we'd want to
    // restore the original renderer, but for these tests the behavior is
    // what matters.
  });
});
