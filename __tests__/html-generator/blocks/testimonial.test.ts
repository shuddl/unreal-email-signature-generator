import { renderTestimonialBlock } from '../../../lib/html-generator/blocks/testimonial';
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
    id: 'testimonial-1',
    type: 'testimonial',
    enabled: true,
    order: 10,
    config,
  };
}

describe('renderTestimonialBlock', () => {
  it('renders testimonial with all fields', () => {
    const block = makeBlock({
      quote: 'Best service ever!',
      author: 'Jane Doe',
      company: 'Acme Inc',
      starRating: 5,
      quoteColor: '#111111',
      authorColor: '#222222',
    });
    const html = renderTestimonialBlock(block, defaultStyles);

    expect(html).toContain('Best service ever!');
    expect(html).toContain('Jane Doe');
    expect(html).toContain('Acme Inc');
    expect(html).toContain('#111111');
    expect(html).toContain('#222222');
  });

  it('renders with only required fields (quote + author)', () => {
    const block = makeBlock({
      quote: 'Great product!',
      author: 'John Smith',
    });
    const html = renderTestimonialBlock(block, defaultStyles);

    expect(html).toContain('Great product!');
    expect(html).toContain('John Smith');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  it('uses smart quotes around the quote text', () => {
    const block = makeBlock({
      quote: 'Amazing work',
      author: 'Test Author',
    });
    const html = renderTestimonialBlock(block, defaultStyles);

    expect(html).toContain('&ldquo;');
    expect(html).toContain('&rdquo;');
  });

  it('renders 5 filled stars when starRating is 5', () => {
    const block = makeBlock({
      quote: 'Perfect!',
      author: 'Reviewer',
      starRating: 5,
    });
    const html = renderTestimonialBlock(block, defaultStyles);

    // 5 filled stars, 0 empty
    const filledCount = (html.match(/\u2605/g) || []).length;
    const emptyCount = (html.match(/\u2606/g) || []).length;
    expect(filledCount).toBe(5);
    expect(emptyCount).toBe(0);
  });

  it('renders 3 filled and 2 empty stars when starRating is 3', () => {
    const block = makeBlock({
      quote: 'Pretty good',
      author: 'Reviewer',
      starRating: 3,
    });
    const html = renderTestimonialBlock(block, defaultStyles);

    const filledCount = (html.match(/\u2605/g) || []).length;
    const emptyCount = (html.match(/\u2606/g) || []).length;
    expect(filledCount).toBe(3);
    expect(emptyCount).toBe(2);
  });

  it('does not show stars when starRating is not provided', () => {
    const block = makeBlock({
      quote: 'Nice',
      author: 'Reviewer',
    });
    const html = renderTestimonialBlock(block, defaultStyles);

    expect(html).not.toContain('\u2605');
    expect(html).not.toContain('\u2606');
  });

  it('omits company when not provided', () => {
    const block = makeBlock({
      quote: 'Good service',
      author: 'Solo Author',
    });
    const html = renderTestimonialBlock(block, defaultStyles);

    expect(html).toContain('Solo Author');
    // Should not have a dangling comma or 'undefined'
    expect(html).not.toContain(', undefined');
    expect(html).not.toContain(', null');
  });

  it('shows company with author when provided', () => {
    const block = makeBlock({
      quote: 'Good service',
      author: 'Jane',
      company: 'BigCorp',
    });
    const html = renderTestimonialBlock(block, defaultStyles);

    expect(html).toContain('Jane');
    expect(html).toContain('BigCorp');
  });

  it('defaults quoteColor to secondaryColor', () => {
    const block = makeBlock({
      quote: 'Defaults test',
      author: 'Author',
    });
    const html = renderTestimonialBlock(block, defaultStyles);

    expect(html).toContain(defaultStyles.secondaryColor);
  });

  it('defaults authorColor to secondaryColor', () => {
    const block = makeBlock({
      quote: 'Defaults test',
      author: 'Author',
    });
    const html = renderTestimonialBlock(block, defaultStyles);

    // secondaryColor should be used for the author row
    expect(html).toContain(defaultStyles.secondaryColor);
  });

  it('renders border-left on the quote cell', () => {
    const block = makeBlock({
      quote: 'Bordered quote',
      author: 'Author',
    });
    const html = renderTestimonialBlock(block, defaultStyles);

    expect(html).toMatch(/border-left:\s*3px solid/);
  });

  it('contains no <div> elements', () => {
    const block = makeBlock({
      quote: 'Test',
      author: 'Author',
      company: 'Company',
      starRating: 4,
    });
    const html = renderTestimonialBlock(block, defaultStyles);

    expect(html).not.toMatch(/<div[\s>]/i);
    expect(html).not.toMatch(/<\/div>/i);
  });

  it('uses <table> with correct email-safe attributes', () => {
    const block = makeBlock({
      quote: 'Test',
      author: 'Author',
    });
    const html = renderTestimonialBlock(block, defaultStyles);

    expect(html).toContain('<table');
    expect(html).toContain('cellpadding="0"');
    expect(html).toContain('cellspacing="0"');
    expect(html).toContain('border="0"');
    expect(html).toContain('role="presentation"');
  });

  it('escapes HTML in quote, author, and company', () => {
    const block = makeBlock({
      quote: '<script>alert("xss")</script>',
      author: 'O\'Brien & Co',
      company: '<b>Evil</b>',
    });
    const html = renderTestimonialBlock(block, defaultStyles);

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&#39;Brien');
    expect(html).toContain('&amp; Co');
    expect(html).not.toContain('<b>Evil</b>');
    expect(html).toContain('&lt;b&gt;Evil&lt;/b&gt;');
  });

  it('matches snapshot with full config', () => {
    const block = makeBlock({
      quote: 'Best service ever!',
      author: 'Jane Doe',
      company: 'Acme Inc',
      starRating: 4,
      quoteColor: '#111111',
      authorColor: '#222222',
    });
    const html = renderTestimonialBlock(block, defaultStyles);
    expect(html).toMatchSnapshot();
  });
});
