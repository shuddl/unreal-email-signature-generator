import {
  SignatureBlock,
  GlobalStyles,
  SocialBlockConfig,
} from '../types';
import { inlineStyle, escapeHtml } from '../utils';

const CDN_BASE = 'https://cdn.emailsiggy.app/icons';

/**
 * Renders the social media icons block.
 *
 * Each social link is an <a> wrapping an <img> of the platform icon.
 * Icons are arranged in table cells with configurable spacing.
 * All <a> tags have explicit inline color and text-decoration.
 * All <img> tags have alt text, explicit width/height, and display:block.
 */
export function renderSocialBlock(
  block: SignatureBlock,
  styles: GlobalStyles
): string {
  const config = block.config as unknown as SocialBlockConfig;
  const {
    links,
    iconStyle = 'filled',
    iconSize = 24,
    spacing = 8,
    layout = 'row',
  } = config;

  if (!links || links.length === 0) {
    return '';
  }

  const linkStyle = inlineStyle({
    color: styles.linkColor,
    'text-decoration': 'none',
  });

  const imgStyle = inlineStyle({
    display: 'block',
    border: '0',
  });

  const tableStyle = inlineStyle({ 'border-collapse': 'collapse' });

  /**
   * Build a single icon cell (<td> containing <a><img></a>).
   */
  function buildIconCell(
    link: { platform: string; url: string },
    isFirst: boolean
  ): string {
    const iconUrl = `${CDN_BASE}/${iconStyle}/${link.platform}.png`;
    const paddingLeft = isFirst ? 0 : spacing;

    const tdStyle = inlineStyle({
      'padding-left': `${paddingLeft}px`,
    });

    return (
      `<td style="${tdStyle}">` +
      `<a href="${escapeHtml(link.url)}" style="${linkStyle}">` +
      `<img src="${escapeHtml(iconUrl)}" alt="${escapeHtml(link.platform)}"` +
      ` width="${iconSize}" height="${iconSize}"` +
      ` style="${imgStyle}" />` +
      `</a></td>`
    );
  }

  if (layout === 'grid') {
    // Grid layout: wrap after 5 icons
    const rowSize = 5;
    const rows: string[] = [];
    for (let i = 0; i < links.length; i += rowSize) {
      const chunk = links.slice(i, i + rowSize);
      const cells = chunk.map((link, idx) => buildIconCell(link, idx === 0));
      rows.push(`<tr>${cells.join('')}</tr>`);
    }

    return (
      `<table cellpadding="0" cellspacing="0" border="0"` +
      ` role="presentation" style="${tableStyle}">` +
      `${rows.join('')}</table>`
    );
  }

  // Row layout (default): single row
  const cells = links.map((link, idx) => buildIconCell(link, idx === 0));

  return (
    `<table cellpadding="0" cellspacing="0" border="0"` +
    ` role="presentation" style="${tableStyle}">` +
    `<tr>${cells.join('')}</tr></table>`
  );
}

export default renderSocialBlock;
