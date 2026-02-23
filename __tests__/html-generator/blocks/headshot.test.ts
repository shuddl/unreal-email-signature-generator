import { renderHeadshotBlock } from '../../../lib/html-generator/blocks/headshot';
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
    id: 'headshot-1',
    type: 'headshot',
    enabled: true,
    order: 2,
    config,
  };
}

describe('renderHeadshotBlock', () => {
  it('renders headshot with all fields', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
      shape: 'circle',
      size: 100,
      borderColor: '#333333',
      borderWidth: 2,
      altText: 'John Doe',
    });
    const html = renderHeadshotBlock(block, defaultStyles);

    expect(html).toContain('https://cdn.example.com/photo.jpg');
    expect(html).toContain('alt="John Doe"');
    expect(html).toContain('width="100"');
    expect(html).toContain('height="100"');
  });

  it('renders with only required fields (imageUrl)', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
    });
    const html = renderHeadshotBlock(block, defaultStyles);

    expect(html).toContain('https://cdn.example.com/photo.jpg');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  it('defaults shape to circle', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
    });
    const html = renderHeadshotBlock(block, defaultStyles);

    expect(html).toContain('border-radius: 50%');
  });

  it('defaults size to 80', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
    });
    const html = renderHeadshotBlock(block, defaultStyles);

    expect(html).toContain('width="80"');
    expect(html).toContain('height="80"');
  });

  it('defaults altText to "Profile photo"', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
    });
    const html = renderHeadshotBlock(block, defaultStyles);

    expect(html).toContain('alt="Profile photo"');
  });

  // VML tests for circle shape
  it('includes VML conditional for circle shape', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
      shape: 'circle',
    });
    const html = renderHeadshotBlock(block, defaultStyles);

    expect(html).toContain('<!--[if mso]>');
    expect(html).toContain('<v:oval');
    expect(html).toContain('<![endif]-->');
  });

  it('VML oval includes image src for circle shape', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
      shape: 'circle',
    });
    const html = renderHeadshotBlock(block, defaultStyles);

    const msoSection = html.match(
      /<!--\[if mso\]>([\s\S]*?)<!\[endif\]-->/
    );
    expect(msoSection).toBeTruthy();
    expect(msoSection![1]).toContain('v:oval');
    expect(msoSection![1]).toContain('https://cdn.example.com/photo.jpg');
  });

  it('includes msoHide wrapper for non-Outlook section (circle)', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
      shape: 'circle',
    });
    const html = renderHeadshotBlock(block, defaultStyles);

    expect(html).toContain('<!--[if !mso]><!-->');
    expect(html).toContain('<!--<![endif]-->');
  });

  it('non-MSO section has border-radius: 50% for circle', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
      shape: 'circle',
    });
    const html = renderHeadshotBlock(block, defaultStyles);

    const nonMsoMatch = html.match(
      /<!--\[if !mso\]><!-->([\s\S]*?)<!--<!\[endif\]-->/
    );
    expect(nonMsoMatch).toBeTruthy();
    expect(nonMsoMatch![1]).toContain('border-radius: 50%');
  });

  // VML tests for rounded-square shape
  it('includes VML conditional for rounded-square shape', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
      shape: 'rounded-square',
    });
    const html = renderHeadshotBlock(block, defaultStyles);

    expect(html).toContain('<!--[if mso]>');
    expect(html).toContain('<v:roundrect');
    expect(html).toContain('arcsize="15%"');
    expect(html).toContain('<![endif]-->');
  });

  it('non-MSO section has border-radius for rounded-square', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
      shape: 'rounded-square',
    });
    const html = renderHeadshotBlock(block, defaultStyles);

    const nonMsoMatch = html.match(
      /<!--\[if !mso\]><!-->([\s\S]*?)<!--<!\[endif\]-->/
    );
    expect(nonMsoMatch).toBeTruthy();
    expect(nonMsoMatch![1]).toMatch(/border-radius:\s*\d+px/);
  });

  // Square shape: no VML needed
  it('does NOT include VML for square shape', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
      shape: 'square',
    });
    const html = renderHeadshotBlock(block, defaultStyles);

    expect(html).not.toContain('<!--[if mso]>');
    expect(html).not.toContain('<v:oval');
    expect(html).not.toContain('<v:roundrect');
  });

  it('square shape renders plain img', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
      shape: 'square',
    });
    const html = renderHeadshotBlock(block, defaultStyles);

    expect(html).toContain('<img ');
    expect(html).not.toContain('border-radius');
  });

  // Border styles
  it('applies border when borderColor and borderWidth are specified', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
      borderColor: '#FF0000',
      borderWidth: 3,
    });
    const html = renderHeadshotBlock(block, defaultStyles);

    expect(html).toContain('#FF0000');
    expect(html).toMatch(/border.*3px/);
  });

  it('defaults borderWidth to 0', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
    });
    const html = renderHeadshotBlock(block, defaultStyles);

    // No border style should appear when borderWidth is 0
    expect(html).not.toMatch(/border:\s*\d+px\s+solid/);
  });

  // Common image block tests
  it('every <img> has alt attribute', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
    });
    const html = renderHeadshotBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBeGreaterThan(0);
    for (const img of imgMatches) {
      expect(img).toMatch(/alt="/);
    }
  });

  it('every <img> has explicit width and height', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
    });
    const html = renderHeadshotBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBeGreaterThan(0);
    for (const img of imgMatches) {
      expect(img).toMatch(/width="/);
      expect(img).toMatch(/height="/);
    }
  });

  it('every <img> has display:block and border:0', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
    });
    const html = renderHeadshotBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBeGreaterThan(0);
    for (const img of imgMatches) {
      expect(img).toMatch(/display:\s*block/);
      expect(img).toMatch(/border:\s*0/);
    }
  });

  it('contains no <div> elements', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
    });
    const html = renderHeadshotBlock(block, defaultStyles);

    expect(html).not.toMatch(/<div[\s>]/i);
    expect(html).not.toMatch(/<\/div>/i);
  });

  it('uses <table> with correct email-safe attributes', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
    });
    const html = renderHeadshotBlock(block, defaultStyles);

    expect(html).toContain('<table');
    expect(html).toContain('cellpadding="0"');
    expect(html).toContain('cellspacing="0"');
    expect(html).toContain('border="0"');
    expect(html).toContain('role="presentation"');
  });

  it('escapes HTML in altText', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
      altText: 'Jane "The Boss" & Co',
    });
    const html = renderHeadshotBlock(block, defaultStyles);

    expect(html).toContain('&quot;The Boss&quot;');
    expect(html).toContain('&amp; Co');
  });

  it('matches snapshot with full config (circle)', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
      shape: 'circle',
      size: 100,
      borderColor: '#333333',
      borderWidth: 2,
      altText: 'John Doe',
    });
    const html = renderHeadshotBlock(block, defaultStyles);
    expect(html).toMatchSnapshot();
  });

  it('matches snapshot with square shape', () => {
    const block = makeBlock({
      imageUrl: 'https://cdn.example.com/photo.jpg',
      shape: 'square',
      size: 90,
    });
    const html = renderHeadshotBlock(block, defaultStyles);
    expect(html).toMatchSnapshot();
  });
});
