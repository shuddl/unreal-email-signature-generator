import {
  SignatureBlock,
  GlobalStyles,
  CountdownBlockConfig,
} from '../types';
import { inlineStyle, escapeHtml } from '../utils';

/**
 * Renders a server-rendered countdown image block with optional label.
 *
 * The countdown image is generated server-side by a Cloudflare Worker.
 * targetDate is stored in config but not used in the HTML — it's for
 * the server-side image generator.
 */
export function renderCountdownBlock(
  block: SignatureBlock,
  styles: GlobalStyles
): string {
  const config = block.config as unknown as CountdownBlockConfig;
  const {
    imageUrl,
    label,
  } = config;

  const altText = config.altText ?? 'Countdown timer';

  const escapedSrc = escapeHtml(imageUrl);
  const escapedAlt = escapeHtml(altText);

  const imgStyle = inlineStyle({
    display: 'block',
    border: '0',
  });

  const imgRow =
    `<tr><td align="center">` +
    `<img src="${escapedSrc}" alt="${escapedAlt}" width="200"` +
    ` style="${imgStyle}" />` +
    `</td></tr>`;

  let labelRow = '';
  if (label) {
    const labelTdStyle = inlineStyle({
      'font-family': styles.fontFamily,
      'font-size': '12px',
      color: styles.secondaryColor,
      'padding-top': '4px',
    });
    labelRow =
      `<tr><td align="center" style="${labelTdStyle}">` +
      `${escapeHtml(label)}</td></tr>`;
  }

  const tableStyle = inlineStyle({ 'border-collapse': 'collapse' });

  return (
    `<table cellpadding="0" cellspacing="0" border="0"` +
    ` role="presentation" style="${tableStyle}">` +
    `${imgRow}${labelRow}</table>`
  );
}

export default renderCountdownBlock;
