import {
  SignatureBlock,
  GlobalStyles,
  DisclaimerBlockConfig,
} from '../types';
import { inlineStyle, escapeHtml } from '../utils';

/**
 * Renders a disclaimer block with small legal text.
 *
 * Default font size 11px, default color #94a3b8.
 * All user text is HTML-escaped.
 */
export function renderDisclaimerBlock(
  block: SignatureBlock,
  styles: GlobalStyles
): string {
  const config = block.config as unknown as DisclaimerBlockConfig;
  const {
    text,
    fontSize = 11,
    color = '#94a3b8',
    maxWidth,
  } = config;

  const tdStyle = inlineStyle({
    'font-family': styles.fontFamily,
    'font-size': `${fontSize}px`,
    color,
    'line-height': String(styles.lineHeight),
    'max-width': maxWidth ? `${maxWidth}px` : undefined,
  });

  const tableStyle = inlineStyle({ 'border-collapse': 'collapse' });

  const widthAttr = maxWidth ? ` width="${maxWidth}"` : '';

  return (
    `<table cellpadding="0" cellspacing="0" border="0"${widthAttr}` +
    ` role="presentation" style="${tableStyle}">` +
    `<tr><td style="${tdStyle}">${escapeHtml(text)}</td></tr></table>`
  );
}

export default renderDisclaimerBlock;
