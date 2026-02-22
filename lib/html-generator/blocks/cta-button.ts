import {
  SignatureBlock,
  GlobalStyles,
  CtaButtonBlockConfig,
} from '../types';
import { inlineStyle, escapeHtml, msoConditional, msoHide } from '../utils';

/**
 * Renders a call-to-action button with VML fallback for Outlook.
 *
 * The MSO section uses VML <v:roundrect> for rounded corners in Outlook.
 * The non-MSO section uses a standard table-based button.
 * All <a> tags have explicit inline color and text-decoration: none.
 * Button text is HTML-escaped.
 */
export function renderCtaButtonBlock(
  block: SignatureBlock,
  styles: GlobalStyles
): string {
  const config = block.config as unknown as CtaButtonBlockConfig;
  const {
    text,
    url,
    backgroundColor,
    textColor,
    borderRadius = 4,
    paddingX = 24,
    paddingY = 10,
  } = config;

  const resolvedBgColor = backgroundColor ?? styles.linkColor;
  const resolvedTextColor = textColor ?? '#ffffff';
  const escapedText = escapeHtml(text);
  const escapedUrl = escapeHtml(url);

  // Calculate VML dimensions
  const vmlHeight = paddingY * 2 + styles.fontSize + 4; // approximate
  const vmlWidth = 200; // fixed width for VML
  const arcSize = Math.round((borderRadius / vmlHeight) * 100);

  // VML section for Outlook
  const vmlContent =
    `<v:roundrect xmlns:v="urn:schemas-microsoft-com:vml"` +
    ` xmlns:w="urn:schemas-microsoft-com:office:word"` +
    ` href="${escapedUrl}"` +
    ` style="height:${vmlHeight}px;v-text-anchor:middle;width:${vmlWidth}px;"` +
    ` arcsize="${arcSize}%"` +
    ` strokecolor="${resolvedBgColor}"` +
    ` fillcolor="${resolvedBgColor}">` +
    `<w:anchorlock/>` +
    `<center style="color:${resolvedTextColor};font-family:${styles.fontFamily};font-size:${styles.fontSize}px;font-weight:bold;">` +
    `${escapedText}` +
    `</center>` +
    `</v:roundrect>`;

  // Standard HTML section for non-Outlook
  const tdStyle = inlineStyle({
    'background-color': resolvedBgColor,
    'border-radius': `${borderRadius}px`,
    padding: `${paddingY}px ${paddingX}px`,
  });

  const linkStyle = inlineStyle({
    color: resolvedTextColor,
    'font-family': styles.fontFamily,
    'font-size': `${styles.fontSize}px`,
    'font-weight': 'bold',
    'text-decoration': 'none',
    display: 'inline-block',
  });

  const tableStyle = inlineStyle({ 'border-collapse': 'collapse' });

  const htmlContent =
    `<table cellpadding="0" cellspacing="0" border="0"` +
    ` role="presentation" style="${tableStyle}">` +
    `<tr><td align="center" style="${tdStyle}">` +
    `<a href="${escapedUrl}" style="${linkStyle}">${escapedText}</a>` +
    `</td></tr></table>`;

  return msoConditional(vmlContent) + msoHide(htmlContent);
}

export default renderCtaButtonBlock;
