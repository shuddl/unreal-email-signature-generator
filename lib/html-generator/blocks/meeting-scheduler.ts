import {
  SignatureBlock,
  GlobalStyles,
  MeetingSchedulerBlockConfig,
} from '../types';
import { inlineStyle, escapeHtml } from '../utils';

/**
 * Returns the default button text based on the platform.
 */
function getDefaultButtonText(platform?: string): string {
  switch (platform) {
    case 'calendly':
      return 'Schedule a Meeting';
    case 'cal':
      return 'Book a Time';
    case 'google':
      return 'Book with Google Calendar';
    default:
      return 'Schedule a Meeting';
  }
}

/**
 * Renders a meeting scheduler button (styled booking link).
 *
 * Simpler than CTA button — no VML needed, just a styled inline-block link
 * inside a table for email compatibility.
 * All <a> tags have explicit inline color and text-decoration: none.
 * Button text is HTML-escaped.
 */
export function renderMeetingSchedulerBlock(
  block: SignatureBlock,
  styles: GlobalStyles
): string {
  const config = block.config as unknown as MeetingSchedulerBlockConfig;
  const {
    bookingUrl,
    buttonText,
    backgroundColor,
    textColor,
    platform,
  } = config;

  const resolvedBgColor = backgroundColor ?? styles.linkColor;
  const resolvedTextColor = textColor ?? '#ffffff';
  const resolvedButtonText = buttonText ?? getDefaultButtonText(platform);

  const linkStyle = inlineStyle({
    color: resolvedTextColor,
    'font-family': styles.fontFamily,
    'font-size': `${styles.fontSize}px`,
    'font-weight': 'bold',
    'text-decoration': 'none',
    display: 'inline-block',
    'background-color': resolvedBgColor,
    padding: '10px 24px',
    'border-radius': '4px',
  });

  const tableStyle = inlineStyle({ 'border-collapse': 'collapse' });

  return (
    `<table cellpadding="0" cellspacing="0" border="0"` +
    ` role="presentation" style="${tableStyle}">` +
    `<tr><td>` +
    `<a href="${escapeHtml(bookingUrl)}" style="${linkStyle}">` +
    `${escapeHtml(resolvedButtonText)}` +
    `</a>` +
    `</td></tr></table>`
  );
}

export default renderMeetingSchedulerBlock;
