import {
  SignatureBlock,
  GlobalStyles,
  ContactBlockConfig,
} from '../types';
import { inlineStyle, escapeHtml } from '../utils';

/**
 * Strips the protocol (http:// or https://) from a URL for display.
 */
function stripProtocol(url: string): string {
  return url.replace(/^https?:\/\//, '');
}

interface ContactItem {
  label: string;
  icon: string;
  html: string;
}

/**
 * Renders the contact block: phone, email, address, fax, website.
 *
 * - Phone and email are clickable links (tel:, mailto:)
 * - Website is a clickable link (display text strips protocol)
 * - Address is plain text
 * - Fax is plain text prefixed with "Fax:"
 * - All <a> tags have explicit inline color and text-decoration: none
 * - All user text is HTML-escaped
 */
export function renderContactBlock(
  block: SignatureBlock,
  styles: GlobalStyles
): string {
  const config = block.config as unknown as ContactBlockConfig;
  const {
    phone,
    email,
    address,
    fax,
    website,
    layout = 'horizontal',
    showIcons = false,
    divider = '|',
  } = config;

  const linkColor = styles.linkColor;
  const textColor = styles.secondaryColor;

  const linkStyle = inlineStyle({
    color: linkColor,
    'text-decoration': 'none',
    'font-family': styles.fontFamily,
    'font-size': `${styles.fontSize}px`,
    'line-height': String(styles.lineHeight),
  });

  const textStyle = inlineStyle({
    color: textColor,
    'font-family': styles.fontFamily,
    'font-size': `${styles.fontSize}px`,
    'line-height': String(styles.lineHeight),
  });

  const items: ContactItem[] = [];

  if (phone) {
    const iconPrefix = showIcons ? 'P: ' : '';
    items.push({
      label: 'phone',
      icon: iconPrefix,
      html: `${escapeHtml(iconPrefix)}<a href="tel:${escapeHtml(phone)}" style="${linkStyle}">${escapeHtml(phone)}</a>`,
    });
  }

  if (email) {
    const iconPrefix = showIcons ? 'E: ' : '';
    items.push({
      label: 'email',
      icon: iconPrefix,
      html: `${escapeHtml(iconPrefix)}<a href="mailto:${escapeHtml(email)}" style="${linkStyle}">${escapeHtml(email)}</a>`,
    });
  }

  if (website) {
    const iconPrefix = showIcons ? 'W: ' : '';
    const displayText = stripProtocol(website);
    items.push({
      label: 'website',
      icon: iconPrefix,
      html: `${escapeHtml(iconPrefix)}<a href="${escapeHtml(website)}" style="${linkStyle}">${escapeHtml(displayText)}</a>`,
    });
  }

  if (address) {
    const iconPrefix = showIcons ? 'A: ' : '';
    items.push({
      label: 'address',
      icon: iconPrefix,
      html: `<span style="${textStyle}">${escapeHtml(iconPrefix)}${escapeHtml(address)}</span>`,
    });
  }

  if (fax) {
    const iconPrefix = showIcons ? 'F: ' : 'Fax: ';
    items.push({
      label: 'fax',
      icon: iconPrefix,
      html: `<span style="${textStyle}">${escapeHtml(iconPrefix)}${escapeHtml(fax)}</span>`,
    });
  }

  if (items.length === 0) {
    return '';
  }

  const tableStyle = inlineStyle({ 'border-collapse': 'collapse' });

  const dividerStyle = inlineStyle({
    color: textColor,
    'font-family': styles.fontFamily,
    'font-size': `${styles.fontSize}px`,
    padding: '0 6px',
  });

  if (layout === 'vertical') {
    const rows = items.map(
      (item) =>
        `<tr><td style="${inlineStyle({
          'font-family': styles.fontFamily,
          'font-size': `${styles.fontSize}px`,
          'line-height': String(styles.lineHeight),
          'padding-bottom': '2px',
        })}">${item.html}</td></tr>`
    );
    return (
      `<table cellpadding="0" cellspacing="0" border="0"` +
      ` role="presentation" style="${tableStyle}">` +
      `${rows.join('')}</table>`
    );
  }

  // Horizontal layout: single row with dividers
  const cells: string[] = [];
  items.forEach((item, index) => {
    if (index > 0) {
      cells.push(
        `<td style="${dividerStyle}">${escapeHtml(divider)}</td>`
      );
    }
    cells.push(
      `<td style="${inlineStyle({
        'font-family': styles.fontFamily,
        'font-size': `${styles.fontSize}px`,
        'line-height': String(styles.lineHeight),
        'white-space': 'nowrap',
      })}">${item.html}</td>`
    );
  });

  return (
    `<table cellpadding="0" cellspacing="0" border="0"` +
    ` role="presentation" style="${tableStyle}">` +
    `<tr>${cells.join('')}</tr></table>`
  );
}

export default renderContactBlock;
