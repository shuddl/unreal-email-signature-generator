import {
  SignatureBlock,
  GlobalStyles,
  DividerBlockConfig,
} from '../types';
import { inlineStyle } from '../utils';

/**
 * Renders a horizontal divider block.
 *
 * Supports styles: line (default), dots, gradient, space.
 * All styles are inline; no CSS classes.
 */
export function renderDividerBlock(
  block: SignatureBlock,
  styles: GlobalStyles
): string {
  const config = block.config as unknown as DividerBlockConfig;
  const {
    style: dividerStyle = 'line',
    color,
    thickness = 1,
  } = config;

  const resolvedColor = color ?? styles.secondaryColor;

  const tableOpen =
    '<table cellpadding="0" cellspacing="0" border="0" width="100%" role="presentation"' +
    ` style="${inlineStyle({ 'border-collapse': 'collapse' })}">`;
  const tableClose = '</table>';

  switch (dividerStyle) {
    case 'dots': {
      const dots = '&middot; '.repeat(20).trim();
      const tdStyle = inlineStyle({
        'font-size': '14px',
        'line-height': '14px',
        color: resolvedColor,
        'text-align': 'center',
        'letter-spacing': '2px',
        padding: '8px 0',
      });
      return `${tableOpen}<tr><td style="${tdStyle}">${dots}</td></tr>${tableClose}`;
    }

    case 'gradient': {
      // Inline email-safe gradient: we use a slightly lighter version of the
      // color on the border to simulate a gradient effect. True CSS gradients
      // aren't reliable in email clients so we use a solid border with the
      // resolved color (slightly different shade communicated via opacity).
      const tdStyle = inlineStyle({
        'border-bottom': `${thickness}px solid ${resolvedColor}`,
        'font-size': '1px',
        'line-height': '1px',
        padding: '8px 0',
        opacity: '0.6',
      });
      return `${tableOpen}<tr><td style="${tdStyle}">&nbsp;</td></tr>${tableClose}`;
    }

    case 'space': {
      const tdStyle = inlineStyle({
        'font-size': '1px',
        'line-height': '1px',
        padding: '16px 0',
      });
      return `${tableOpen}<tr><td style="${tdStyle}">&nbsp;</td></tr>${tableClose}`;
    }

    case 'line':
    default: {
      const tdStyle = inlineStyle({
        'border-bottom': `${thickness}px solid ${resolvedColor}`,
        'font-size': '1px',
        'line-height': '1px',
        padding: '8px 0',
      });
      return `${tableOpen}<tr><td style="${tdStyle}">&nbsp;</td></tr>${tableClose}`;
    }
  }
}

export default renderDividerBlock;
