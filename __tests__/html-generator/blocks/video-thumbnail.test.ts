import { renderVideoThumbnailBlock } from '../../../lib/html-generator/blocks/video-thumbnail';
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
    id: 'video-1',
    type: 'video_thumbnail',
    enabled: true,
    order: 6,
    config,
  };
}

describe('renderVideoThumbnailBlock', () => {
  it('renders video thumbnail with all fields', () => {
    const block = makeBlock({
      videoUrl: 'https://youtube.com/watch?v=abc123',
      thumbnailUrl: 'https://cdn.example.com/thumb.jpg',
      width: 400,
      height: 225,
      altText: 'Watch our demo',
    });
    const html = renderVideoThumbnailBlock(block, defaultStyles);

    expect(html).toContain('href="https://youtube.com/watch?v=abc123"');
    expect(html).toContain('src="https://cdn.example.com/thumb.jpg"');
    expect(html).toContain('width="400"');
    expect(html).toContain('height="225"');
    expect(html).toContain('alt="Watch our demo"');
  });

  it('renders with only required fields (videoUrl, thumbnailUrl)', () => {
    const block = makeBlock({
      videoUrl: 'https://youtube.com/watch?v=abc123',
      thumbnailUrl: 'https://cdn.example.com/thumb.jpg',
    });
    const html = renderVideoThumbnailBlock(block, defaultStyles);

    expect(html).toContain('https://youtube.com/watch?v=abc123');
    expect(html).toContain('https://cdn.example.com/thumb.jpg');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  it('defaults width to 300', () => {
    const block = makeBlock({
      videoUrl: 'https://youtube.com/watch?v=abc123',
      thumbnailUrl: 'https://cdn.example.com/thumb.jpg',
    });
    const html = renderVideoThumbnailBlock(block, defaultStyles);

    expect(html).toContain('width="300"');
  });

  it('defaults altText to "Watch video"', () => {
    const block = makeBlock({
      videoUrl: 'https://youtube.com/watch?v=abc123',
      thumbnailUrl: 'https://cdn.example.com/thumb.jpg',
    });
    const html = renderVideoThumbnailBlock(block, defaultStyles);

    expect(html).toContain('alt="Watch video"');
  });

  it('omits height attribute when not provided', () => {
    const block = makeBlock({
      videoUrl: 'https://youtube.com/watch?v=abc123',
      thumbnailUrl: 'https://cdn.example.com/thumb.jpg',
    });
    const html = renderVideoThumbnailBlock(block, defaultStyles);

    const imgMatch = html.match(/<img [^>]*>/);
    expect(imgMatch).toBeTruthy();
    expect(imgMatch![0]).not.toMatch(/height="/);
  });

  it('includes height attribute when provided', () => {
    const block = makeBlock({
      videoUrl: 'https://youtube.com/watch?v=abc123',
      thumbnailUrl: 'https://cdn.example.com/thumb.jpg',
      height: 200,
    });
    const html = renderVideoThumbnailBlock(block, defaultStyles);

    expect(html).toContain('height="200"');
  });

  it('wraps thumbnail in link to videoUrl', () => {
    const block = makeBlock({
      videoUrl: 'https://youtube.com/watch?v=abc123',
      thumbnailUrl: 'https://cdn.example.com/thumb.jpg',
    });
    const html = renderVideoThumbnailBlock(block, defaultStyles);

    expect(html).toContain('<a ');
    expect(html).toContain('href="https://youtube.com/watch?v=abc123"');
    expect(html).toContain('</a>');
  });

  it('every <img> has alt attribute', () => {
    const block = makeBlock({
      videoUrl: 'https://youtube.com/watch?v=abc123',
      thumbnailUrl: 'https://cdn.example.com/thumb.jpg',
    });
    const html = renderVideoThumbnailBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBeGreaterThan(0);
    for (const img of imgMatches) {
      expect(img).toMatch(/alt="/);
    }
  });

  it('every <img> has explicit width', () => {
    const block = makeBlock({
      videoUrl: 'https://youtube.com/watch?v=abc123',
      thumbnailUrl: 'https://cdn.example.com/thumb.jpg',
    });
    const html = renderVideoThumbnailBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBeGreaterThan(0);
    for (const img of imgMatches) {
      expect(img).toMatch(/width="/);
    }
  });

  it('every <img> has display:block and border:0', () => {
    const block = makeBlock({
      videoUrl: 'https://youtube.com/watch?v=abc123',
      thumbnailUrl: 'https://cdn.example.com/thumb.jpg',
    });
    const html = renderVideoThumbnailBlock(block, defaultStyles);

    const imgMatches = html.match(/<img [^>]*>/g) || [];
    expect(imgMatches.length).toBeGreaterThan(0);
    for (const img of imgMatches) {
      expect(img).toMatch(/display:\s*block/);
      expect(img).toMatch(/border:\s*0/);
    }
  });

  it('contains no <div> elements', () => {
    const block = makeBlock({
      videoUrl: 'https://youtube.com/watch?v=abc123',
      thumbnailUrl: 'https://cdn.example.com/thumb.jpg',
    });
    const html = renderVideoThumbnailBlock(block, defaultStyles);

    expect(html).not.toMatch(/<div[\s>]/i);
    expect(html).not.toMatch(/<\/div>/i);
  });

  it('uses <table> with correct email-safe attributes', () => {
    const block = makeBlock({
      videoUrl: 'https://youtube.com/watch?v=abc123',
      thumbnailUrl: 'https://cdn.example.com/thumb.jpg',
    });
    const html = renderVideoThumbnailBlock(block, defaultStyles);

    expect(html).toContain('<table');
    expect(html).toContain('cellpadding="0"');
    expect(html).toContain('cellspacing="0"');
    expect(html).toContain('border="0"');
    expect(html).toContain('role="presentation"');
  });

  it('escapes HTML in altText', () => {
    const block = makeBlock({
      videoUrl: 'https://youtube.com/watch?v=abc123',
      thumbnailUrl: 'https://cdn.example.com/thumb.jpg',
      altText: 'Watch "this" & learn',
    });
    const html = renderVideoThumbnailBlock(block, defaultStyles);

    expect(html).toContain('&quot;this&quot;');
    expect(html).toContain('&amp; learn');
  });

  it('escapes HTML in videoUrl', () => {
    const block = makeBlock({
      videoUrl: 'https://youtube.com/watch?v=abc&t=123',
      thumbnailUrl: 'https://cdn.example.com/thumb.jpg',
    });
    const html = renderVideoThumbnailBlock(block, defaultStyles);

    expect(html).toContain('href="https://youtube.com/watch?v=abc&amp;t=123"');
  });

  it('matches snapshot with full config', () => {
    const block = makeBlock({
      videoUrl: 'https://youtube.com/watch?v=abc123',
      thumbnailUrl: 'https://cdn.example.com/thumb.jpg',
      width: 400,
      height: 225,
      altText: 'Watch our demo',
    });
    const html = renderVideoThumbnailBlock(block, defaultStyles);
    expect(html).toMatchSnapshot();
  });
});
