import { renderAnnouncementBlock } from '../../../lib/html-generator/blocks/announcement';
import { GlobalStyles, SignatureBlock } from '../../../lib/html-generator/types';

const defaultStyles: GlobalStyles = {
  primaryColor: '#0A1628',
  secondaryColor: '#64748B',
  fontFamily: 'Arial, Helvetica, sans-serif',
  fontSize: 14,
  lineHeight: 1.4,
  linkColor: '#2563EB',
  maxWidth: 600,
};

function makeBlock(config: Record<string, unknown>): SignatureBlock {
  return {
    id: 'announcement-1',
    type: 'announcement',
    enabled: true,
    order: 3,
    config,
  };
}

describe('renderAnnouncementBlock', () => {
  it('renders announcement text with background color', () => {
    const block = makeBlock({
      text: 'We just launched our new product!',
      backgroundColor: '#EEF2FF',
      textColor: '#3730A3',
    });
    const html = renderAnnouncementBlock(block, defaultStyles);

    expect(html).toContain('We just launched our new product!');
    expect(html).toContain('#EEF2FF');
    expect(html).toContain('#3730A3');
  });

  it('renders with only the required text field', () => {
    const block = makeBlock({ text: 'Simple announcement' });
    const html = renderAnnouncementBlock(block, defaultStyles);

    expect(html).toContain('Simple announcement');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  it('renders with a link', () => {
    const block = makeBlock({
      text: 'Check out our new feature!',
      linkUrl: 'https://example.com/feature',
      linkText: 'Learn more',
    });
    const html = renderAnnouncementBlock(block, defaultStyles);

    expect(html).toContain('Check out our new feature!');
    expect(html).toContain('https://example.com/feature');
    expect(html).toContain('Learn more');
    expect(html).toContain('<a ');
    expect(html).toContain('href="https://example.com/feature"');
  });

  it('does not render link when linkUrl is missing', () => {
    const block = makeBlock({
      text: 'No link here',
      linkText: 'Click me',
    });
    const html = renderAnnouncementBlock(block, defaultStyles);

    expect(html).not.toContain('<a ');
    expect(html).not.toContain('Click me');
  });

  it('link has explicit color matching textColor', () => {
    const block = makeBlock({
      text: 'Announcement',
      textColor: '#FF5733',
      linkUrl: 'https://example.com',
      linkText: 'Read more',
    });
    const html = renderAnnouncementBlock(block, defaultStyles);

    // Find the <a> tag and verify it has a color style
    const linkMatch = html.match(/<a [^>]*style="[^"]*"/);
    expect(linkMatch).toBeTruthy();
    expect(linkMatch![0]).toContain('#FF5733');
  });

  it('escapes HTML in user text', () => {
    const block = makeBlock({
      text: '<script>alert("xss")</script> & breaking news',
      linkText: '<b>Click</b>',
      linkUrl: 'https://example.com',
    });
    const html = renderAnnouncementBlock(block, defaultStyles);

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&amp; breaking news');
    expect(html).toContain('&lt;b&gt;Click&lt;/b&gt;');
  });

  it('contains no <div> elements', () => {
    const block = makeBlock({
      text: 'Test announcement',
      backgroundColor: '#EEF2FF',
      textColor: '#3730A3',
      linkUrl: 'https://example.com',
      linkText: 'Learn more',
    });
    const html = renderAnnouncementBlock(block, defaultStyles);

    expect(html).not.toMatch(/<div[\s>]/i);
    expect(html).not.toMatch(/<\/div>/i);
  });

  it('uses <table> with correct email-safe attributes', () => {
    const block = makeBlock({ text: 'Test' });
    const html = renderAnnouncementBlock(block, defaultStyles);

    expect(html).toContain('<table');
    expect(html).toContain('cellpadding="0"');
    expect(html).toContain('cellspacing="0"');
    expect(html).toContain('border="0"');
    expect(html).toContain('role="presentation"');
  });

  it('uses inline styles on all styled elements', () => {
    const block = makeBlock({
      text: 'Styled announcement',
      backgroundColor: '#EEF2FF',
      textColor: '#3730A3',
    });
    const html = renderAnnouncementBlock(block, defaultStyles);

    // Every <td should have a style attribute
    const tdMatches = html.match(/<td[^>]*>/g) || [];
    expect(tdMatches.length).toBeGreaterThan(0);
    for (const td of tdMatches) {
      expect(td).toContain('style="');
    }
  });

  it('uses the fontFamily from GlobalStyles', () => {
    const block = makeBlock({ text: 'Font test' });
    const html = renderAnnouncementBlock(block, defaultStyles);

    expect(html).toContain('Arial, Helvetica, sans-serif');
  });

  it('applies background color to td element', () => {
    const block = makeBlock({
      text: 'Colored background',
      backgroundColor: '#FFEEDD',
    });
    const html = renderAnnouncementBlock(block, defaultStyles);

    expect(html).toContain('background-color');
    expect(html).toContain('#FFEEDD');
  });

  it('matches snapshot with full config', () => {
    const block = makeBlock({
      text: 'We just raised our Series A!',
      backgroundColor: '#EEF2FF',
      textColor: '#3730A3',
      linkUrl: 'https://example.com/blog',
      linkText: 'Read the announcement',
    });
    const html = renderAnnouncementBlock(block, defaultStyles);
    expect(html).toMatchSnapshot();
  });
});
