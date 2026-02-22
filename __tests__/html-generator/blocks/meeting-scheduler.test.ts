import { renderMeetingSchedulerBlock } from '../../../lib/html-generator/blocks/meeting-scheduler';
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
    id: 'meeting-1',
    type: 'meeting_scheduler',
    enabled: true,
    order: 5,
    config,
  };
}

describe('renderMeetingSchedulerBlock', () => {
  it('renders booking link with text and URL', () => {
    const block = makeBlock({
      bookingUrl: 'https://calendly.com/test',
      buttonText: 'Schedule a Meeting',
    });
    const html = renderMeetingSchedulerBlock(block, defaultStyles);

    expect(html).toContain('Schedule a Meeting');
    expect(html).toContain('https://calendly.com/test');
  });

  it('renders with only bookingUrl (required field)', () => {
    const block = makeBlock({
      bookingUrl: 'https://calendly.com/test',
    });
    const html = renderMeetingSchedulerBlock(block, defaultStyles);

    expect(html).toContain('https://calendly.com/test');
    expect(html).not.toContain('undefined');
    expect(html).not.toContain('null');
  });

  // Platform-specific default text
  it('uses "Schedule a Meeting" for calendly platform', () => {
    const block = makeBlock({
      bookingUrl: 'https://calendly.com/test',
      platform: 'calendly',
    });
    const html = renderMeetingSchedulerBlock(block, defaultStyles);

    expect(html).toContain('Schedule a Meeting');
  });

  it('uses "Book a Time" for cal platform', () => {
    const block = makeBlock({
      bookingUrl: 'https://cal.com/test',
      platform: 'cal',
    });
    const html = renderMeetingSchedulerBlock(block, defaultStyles);

    expect(html).toContain('Book a Time');
  });

  it('uses "Book with Google Calendar" for google platform', () => {
    const block = makeBlock({
      bookingUrl: 'https://calendar.google.com/test',
      platform: 'google',
    });
    const html = renderMeetingSchedulerBlock(block, defaultStyles);

    expect(html).toContain('Book with Google Calendar');
  });

  it('uses "Schedule a Meeting" when no platform specified', () => {
    const block = makeBlock({
      bookingUrl: 'https://example.com/book',
    });
    const html = renderMeetingSchedulerBlock(block, defaultStyles);

    expect(html).toContain('Schedule a Meeting');
  });

  it('custom buttonText overrides platform default', () => {
    const block = makeBlock({
      bookingUrl: 'https://calendly.com/test',
      platform: 'calendly',
      buttonText: 'Let\'s Chat',
    });
    const html = renderMeetingSchedulerBlock(block, defaultStyles);

    expect(html).toContain('Let&#39;s Chat');
    expect(html).not.toContain('Schedule a Meeting');
  });

  // Styling tests
  it('renders as a styled link with background color', () => {
    const block = makeBlock({
      bookingUrl: 'https://calendly.com/test',
      backgroundColor: '#10B981',
    });
    const html = renderMeetingSchedulerBlock(block, defaultStyles);

    expect(html).toContain('#10B981');
    expect(html).toContain('<a ');
  });

  it('uses linkColor as default backgroundColor', () => {
    const block = makeBlock({
      bookingUrl: 'https://calendly.com/test',
    });
    const html = renderMeetingSchedulerBlock(block, defaultStyles);

    expect(html).toContain(defaultStyles.linkColor);
  });

  it('applies custom textColor', () => {
    const block = makeBlock({
      bookingUrl: 'https://calendly.com/test',
      textColor: '#1A1A1A',
    });
    const html = renderMeetingSchedulerBlock(block, defaultStyles);

    expect(html).toContain('#1A1A1A');
  });

  it('has inline-block display on the link', () => {
    const block = makeBlock({
      bookingUrl: 'https://calendly.com/test',
    });
    const html = renderMeetingSchedulerBlock(block, defaultStyles);

    expect(html).toContain('display: inline-block');
  });

  it('has padding and border-radius', () => {
    const block = makeBlock({
      bookingUrl: 'https://calendly.com/test',
    });
    const html = renderMeetingSchedulerBlock(block, defaultStyles);

    expect(html).toContain('padding');
    expect(html).toContain('border-radius');
  });

  // All <a> tags have inline color
  it('all <a> tags have explicit inline color style', () => {
    const block = makeBlock({
      bookingUrl: 'https://calendly.com/test',
    });
    const html = renderMeetingSchedulerBlock(block, defaultStyles);

    const linkMatches = html.match(/<a [^>]*>/g) || [];
    expect(linkMatches.length).toBeGreaterThan(0);
    for (const link of linkMatches) {
      expect(link).toContain('style="');
      expect(link).toMatch(/color:\s*#/);
    }
  });

  it('all <a> tags have text-decoration: none', () => {
    const block = makeBlock({
      bookingUrl: 'https://calendly.com/test',
    });
    const html = renderMeetingSchedulerBlock(block, defaultStyles);

    const linkMatches = html.match(/<a [^>]*>/g) || [];
    expect(linkMatches.length).toBeGreaterThan(0);
    for (const link of linkMatches) {
      expect(link).toContain('text-decoration: none');
    }
  });

  it('contains no <div> elements', () => {
    const block = makeBlock({
      bookingUrl: 'https://calendly.com/test',
      buttonText: 'Schedule Now',
      backgroundColor: '#2563EB',
    });
    const html = renderMeetingSchedulerBlock(block, defaultStyles);

    expect(html).not.toMatch(/<div[\s>]/i);
    expect(html).not.toMatch(/<\/div>/i);
  });

  it('uses <table> with correct email-safe attributes', () => {
    const block = makeBlock({
      bookingUrl: 'https://calendly.com/test',
    });
    const html = renderMeetingSchedulerBlock(block, defaultStyles);

    expect(html).toContain('<table');
    expect(html).toContain('cellpadding="0"');
    expect(html).toContain('cellspacing="0"');
    expect(html).toContain('border="0"');
    expect(html).toContain('role="presentation"');
  });

  it('escapes HTML in button text', () => {
    const block = makeBlock({
      bookingUrl: 'https://calendly.com/test',
      buttonText: '<script>alert("xss")</script> & Book',
    });
    const html = renderMeetingSchedulerBlock(block, defaultStyles);

    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&amp; Book');
  });

  it('matches snapshot with full config', () => {
    const block = makeBlock({
      bookingUrl: 'https://calendly.com/test',
      buttonText: 'Schedule a Meeting',
      backgroundColor: '#2563EB',
      textColor: '#ffffff',
      platform: 'calendly',
    });
    const html = renderMeetingSchedulerBlock(block, defaultStyles);
    expect(html).toMatchSnapshot();
  });
});
