import {
  SignatureBlock,
  GlobalStyles,
  QrCodeBlockConfig,
} from '../types';
import { inlineStyle, escapeHtml } from '../utils';

/**
 * Renders a QR code image block.
 *
 * - The QR code is a pre-rendered image hosted on a CDN.
 * - Size defaults to 120 (used for both width and height).
 * - Centered within the table cell.
 */
export function renderQrCodeBlock(
  block: SignatureBlock,
  _styles: GlobalStyles
): string {
  const config = block.config as unknown as QrCodeBlockConfig;
  const {
    dataUrl,
    size = 120,
    altText = 'QR Code',
  } = config;

  const escapedAlt = escapeHtml(altText);
  const escapedSrc = escapeHtml(dataUrl);

  const imgStyle = inlineStyle({
    display: 'block',
    border: '0',
  });

  const imgTag =
    `<img src="${escapedSrc}" alt="${escapedAlt}"` +
    ` width="${size}" height="${size}"` +
    ` style="${imgStyle}" />`;

  const tableStyle = inlineStyle({ 'border-collapse': 'collapse' });

  return (
    `<table cellpadding="0" cellspacing="0" border="0"` +
    ` role="presentation" style="${tableStyle}">` +
    `<tr><td align="center">${imgTag}</td></tr></table>`
  );
}

export default renderQrCodeBlock;
