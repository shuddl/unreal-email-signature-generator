import { renderIdentityBlock } from '../../../lib/html-generator/blocks/identity';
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
    id: 'identity-1',
    type: 'identity',
    enabled: true,
    order: 0,
    config,
  };
}

describe('renderIdentityBlock', () => {
  it('renders all fields: name, title, company, pronouns, credentials', () => {
    const block = makeBlock({
      fullName: 'Spencer Steliga',
      title: 'CEO',
      company: 'Shuddl',
      pronouns: 'he/him',
      credentials: 'CPA',
    });
    const html = renderIdentityBlock(block, defaultStyles);

    expect(html).toContain('Spencer Steliga');
    expect(html).toContain('CPA');
    expect(html).toContain('CEO');
    expect(html).toContain('Shuddl');
    expect(html).toContain('he/him');
  });

  it('renders with only the required fullName field', () => {
    const block = makeBlock({ fullName: 'Jane Doe' });
    const html = renderIdentityBlock(block, defaultStyles);

    expect(html).toContain('Jane Doe');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  it('renders name with credentials appended', () => {
    const block = makeBlock({
      fullName: 'Dr. Alex Chen',
      credentials: 'MD, PhD',
    });
    const html = renderIdentityBlock(block, defaultStyles);

    expect(html).toContain('Dr. Alex Chen');
    expect(html).toContain('MD, PhD');
  });

  it('renders title and company together', () => {
    const block = makeBlock({
      fullName: 'Jane Doe',
      title: 'VP of Engineering',
      company: 'Acme Corp',
    });
    const html = renderIdentityBlock(block, defaultStyles);

    expect(html).toContain('VP of Engineering');
    expect(html).toContain('Acme Corp');
  });

  it('renders title alone when company is omitted', () => {
    const block = makeBlock({
      fullName: 'Jane Doe',
      title: 'Freelance Designer',
    });
    const html = renderIdentityBlock(block, defaultStyles);

    expect(html).toContain('Freelance Designer');
    expect(html).not.toContain('undefined');
  });

  it('renders company alone when title is omitted', () => {
    const block = makeBlock({
      fullName: 'Jane Doe',
      company: 'Acme Corp',
    });
    const html = renderIdentityBlock(block, defaultStyles);

    expect(html).toContain('Acme Corp');
    expect(html).not.toContain('undefined');
  });

  it('escapes HTML in user text', () => {
    const block = makeBlock({
      fullName: '<script>alert("xss")</script>',
      title: 'CEO & Founder',
      company: 'A<B Corp',
      pronouns: 'they/them "quoted"',
      credentials: 'M&A',
    });
    const html = renderIdentityBlock(block, defaultStyles);

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('CEO &amp; Founder');
    expect(html).toContain('A&lt;B Corp');
    expect(html).toContain('they/them &quot;quoted&quot;');
    expect(html).toContain('M&amp;A');
  });

  it('contains no <div> elements', () => {
    const block = makeBlock({
      fullName: 'Spencer Steliga',
      title: 'CEO',
      company: 'Shuddl',
      pronouns: 'he/him',
      credentials: 'CPA',
    });
    const html = renderIdentityBlock(block, defaultStyles);

    expect(html).not.toMatch(/<div[\s>]/i);
    expect(html).not.toMatch(/<\/div>/i);
  });

  it('uses <table> with correct email-safe attributes', () => {
    const block = makeBlock({ fullName: 'Test User' });
    const html = renderIdentityBlock(block, defaultStyles);

    expect(html).toContain('<table');
    expect(html).toContain('cellpadding="0"');
    expect(html).toContain('cellspacing="0"');
    expect(html).toContain('border="0"');
    expect(html).toContain('role="presentation"');
  });

  it('uses inline styles on all styled elements', () => {
    const block = makeBlock({
      fullName: 'Spencer Steliga',
      title: 'CEO',
      company: 'Shuddl',
      pronouns: 'he/him',
      credentials: 'CPA',
    });
    const html = renderIdentityBlock(block, defaultStyles);

    // Every <td should have a style attribute
    const tdMatches = html.match(/<td[^>]*>/g) || [];
    expect(tdMatches.length).toBeGreaterThan(0);
    for (const td of tdMatches) {
      expect(td).toContain('style="');
    }
  });

  it('uses the fontFamily from GlobalStyles', () => {
    const block = makeBlock({ fullName: 'Test User' });
    const html = renderIdentityBlock(block, defaultStyles);

    expect(html).toContain('Arial, Helvetica, sans-serif');
  });

  it('uses custom nameColor when provided', () => {
    const block = makeBlock({
      fullName: 'Jane Doe',
      nameColor: '#FF0000',
    });
    const html = renderIdentityBlock(block, defaultStyles);

    expect(html).toContain('#FF0000');
  });

  it('renders name in bold with larger font', () => {
    const block = makeBlock({ fullName: 'Test User' });
    const html = renderIdentityBlock(block, defaultStyles);

    expect(html).toContain('font-weight: bold');
    // Name font should be larger than default (14px), expect 18px
    expect(html).toMatch(/font-size:\s*18px/);
  });

  it('renders pronouns in smaller italic text', () => {
    const block = makeBlock({
      fullName: 'Test User',
      pronouns: 'she/her',
    });
    const html = renderIdentityBlock(block, defaultStyles);

    expect(html).toContain('font-style: italic');
    expect(html).toMatch(/font-size:\s*12px/);
  });

  it('matches snapshot with full config', () => {
    const block = makeBlock({
      fullName: 'Spencer Steliga',
      title: 'CEO',
      company: 'Shuddl',
      pronouns: 'he/him',
      credentials: 'CPA',
    });
    const html = renderIdentityBlock(block, defaultStyles);
    expect(html).toMatchSnapshot();
  });
});
