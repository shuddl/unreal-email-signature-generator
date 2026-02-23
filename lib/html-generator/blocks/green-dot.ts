import {
  SignatureBlock,
  GlobalStyles,
  GreenDotBlockConfig,
} from '../types';
import { inlineStyle, escapeHtml, msoConditional, msoHide } from '../utils';

const COLOR_MAP: Record<string, string> = {
  green: '#22c55e',
  amber: '#f59e0b',
  red: '#ef4444',
};

const DEFAULT_LABELS: Record<string, string> = {
  green: 'Available',
  amber: 'Busy',
  red: 'Unavailable',
};

/**
 * Renders a status-dot indicator block with VML for Outlook
 * and CSS border-radius for modern clients.
 *
 * - Uses conditional comments for MSO vs non-MSO rendering.
 * - Default color is green (#22c55e).
 * - Default label depends on color: Available / Busy / Unavailable.
 * - If linkUrl is provided, wraps the entire output in an <a> tag.
 */
export function renderGreenDotBlock(
  block: SignatureBlock,
  styles: GlobalStyles
): string {
  const config = block.config as unknown as GreenDotBlockConfig;
  const color = config.color ?? 'green';
  const hexColor = COLOR_MAP[color] ?? COLOR_MAP.green;
  const label = config.label ?? DEFAULT_LABELS[color] ?? DEFAULT_LABELS.green;
  const { linkUrl } = config;

  const escapedLabel = escapeHtml(label);

  const labelTdStyle = inlineStyle({
    'font-family': styles.fontFamily,
    'font-size': '12px',
    color: styles.secondaryColor,
  });

  const tableStyle = inlineStyle({ 'border-collapse': 'collapse' });

  const tableAttrs =
    `cellpadding="0" cellspacing="0" border="0"` +
    ` role="presentation" style="${tableStyle}"`;

  // MSO (Outlook) version with VML oval
  const msoContent =
    `<table ${tableAttrs}>` +
    `<tr>` +
    `<td valign="middle" style="padding-right: 6px;">` +
    `<v:oval xmlns:v="urn:schemas-microsoft-com:vml" style="width:10px;height:10px;" fillcolor="${hexColor}" stroked="false">` +
    `<v:fill /></v:oval>` +
    `</td>` +
    `<td valign="middle" style="${labelTdStyle}">` +
    `${escapedLabel}` +
    `</td>` +
    `</tr>` +
    `</table>`;

  // Non-MSO version with CSS border-radius
  const dotStyle = inlineStyle({
    display: 'inline-block',
    width: '10px',
    height: '10px',
    'border-radius': '50%',
    'background-color': hexColor,
  });

  const nonMsoContent =
    `<table ${tableAttrs}>` +
    `<tr>` +
    `<td valign="middle" style="padding-right: 6px;">` +
    `<span style="${dotStyle}"></span>` +
    `</td>` +
    `<td valign="middle" style="${labelTdStyle}">` +
    `${escapedLabel}` +
    `</td>` +
    `</tr>` +
    `</table>`;

  let output = msoConditional(msoContent) + msoHide(nonMsoContent);

  if (linkUrl) {
    const escapedHref = escapeHtml(linkUrl);
    const linkStyle = inlineStyle({
      color: styles.secondaryColor,
      'text-decoration': 'none',
    });
    output = `<a href="${escapedHref}" style="${linkStyle}">${output}</a>`;
  }

  return output;
}

export default renderGreenDotBlock;
