import {
  SignatureBlock,
  GlobalStyles,
  AnnouncementBlockConfig,
} from '../types';
import { inlineStyle, escapeHtml } from '../utils';

/**
 * Renders a colored announcement strip.
 *
 * Supports optional link with explicit color matching textColor.
 * All user text is HTML-escaped. All styles are inline.
 */
export function renderAnnouncementBlock(
  block: SignatureBlock,
  styles: GlobalStyles
): string {
  const config = block.config as unknown as AnnouncementBlockConfig;
  const {
    text,
    backgroundColor,
    textColor,
    linkUrl,
    linkText,
  } = config;

  const resolvedTextColor = textColor ?? styles.primaryColor;
  const resolvedBgColor = backgroundColor ?? 'transparent';

  const tdStyle = inlineStyle({
    'font-family': styles.fontFamily,
    'font-size': `${styles.fontSize}px`,
    color: resolvedTextColor,
    'line-height': String(styles.lineHeight),
    'background-color': resolvedBgColor,
    padding: '10px 16px',
  });

  let content = escapeHtml(text);

  // Append link if both linkUrl and linkText are provided
  if (linkUrl && linkText) {
    const linkStyle = inlineStyle({
      color: resolvedTextColor,
      'text-decoration': 'underline',
      'font-weight': 'bold',
    });
    content += ` <a href="${escapeHtml(linkUrl)}" style="${linkStyle}">${escapeHtml(linkText)}</a>`;
  }

  const tableStyle = inlineStyle({ 'border-collapse': 'collapse' });

  return (
    `<table cellpadding="0" cellspacing="0" border="0" width="100%"` +
    ` role="presentation" style="${tableStyle}">` +
    `<tr><td style="${tdStyle}">${content}</td></tr></table>`
  );
}

export default renderAnnouncementBlock;
