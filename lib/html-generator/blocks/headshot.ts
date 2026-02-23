import {
  SignatureBlock,
  GlobalStyles,
  HeadshotBlockConfig,
} from '../types';
import { inlineStyle, escapeHtml, msoConditional, msoHide } from '../utils';

/**
 * Renders a headshot/profile photo block with shape options.
 *
 * - Circle and rounded-square shapes use VML fallback for Outlook.
 * - Square shape renders a plain <img> (no VML needed).
 * - Size defaults to 80; shape defaults to 'circle'.
 * - Border is applied when borderWidth > 0 and borderColor is specified.
 */
export function renderHeadshotBlock(
  block: SignatureBlock,
  _styles: GlobalStyles
): string {
  const config = block.config as unknown as HeadshotBlockConfig;
  const {
    imageUrl,
    shape = 'circle',
    size = 80,
    borderColor,
    borderWidth = 0,
    altText = 'Profile photo',
  } = config;

  const escapedAlt = escapeHtml(altText);
  const escapedSrc = escapeHtml(imageUrl);

  const hasBorder = borderWidth > 0 && borderColor;

  const tableStyle = inlineStyle({ 'border-collapse': 'collapse' });
  const tableOpen =
    `<table cellpadding="0" cellspacing="0" border="0"` +
    ` role="presentation" style="${tableStyle}">` +
    `<tr><td>`;
  const tableClose = `</td></tr></table>`;

  if (shape === 'square') {
    // No VML needed for square
    const imgStyles: Record<string, string | number | undefined> = {
      display: 'block',
      border: '0',
      'object-fit': 'cover',
    };
    if (hasBorder) {
      imgStyles.border = `${borderWidth}px solid ${borderColor}`;
    }
    const imgStyle = inlineStyle(imgStyles);

    const imgTag =
      `<img src="${escapedSrc}" alt="${escapedAlt}"` +
      ` width="${size}" height="${size}"` +
      ` style="${imgStyle}" />`;

    return tableOpen + imgTag + tableClose;
  }

  // Circle or rounded-square: needs VML for Outlook
  const borderRadius = shape === 'circle' ? '50%' : '12px';

  // Build non-MSO img styles
  const imgStyles: Record<string, string | number | undefined> = {
    display: 'block',
    border: '0',
    'border-radius': borderRadius,
    'object-fit': 'cover',
  };
  if (hasBorder) {
    imgStyles.border = `${borderWidth}px solid ${borderColor}`;
  }
  const imgStyle = inlineStyle(imgStyles);

  const imgTag =
    `<img src="${escapedSrc}" alt="${escapedAlt}"` +
    ` width="${size}" height="${size}"` +
    ` style="${imgStyle}" />`;

  // Build VML content for Outlook
  let vmlContent: string;
  const strokedAttr = hasBorder ? 'true' : 'false';
  const strokeColorAttr = hasBorder ? ` strokecolor="${borderColor}"` : '';
  const strokeWeightAttr = hasBorder ? ` strokeweight="${borderWidth}px"` : '';

  if (shape === 'circle') {
    vmlContent =
      `<v:oval xmlns:v="urn:schemas-microsoft-com:vml"` +
      ` style="width:${size}px;height:${size}px;"` +
      ` stroked="${strokedAttr}"${strokeColorAttr}${strokeWeightAttr}>` +
      `<v:fill type="frame" src="${escapedSrc}" />` +
      `</v:oval>`;
  } else {
    // rounded-square
    vmlContent =
      `<v:roundrect xmlns:v="urn:schemas-microsoft-com:vml"` +
      ` style="width:${size}px;height:${size}px;"` +
      ` arcsize="15%"` +
      ` stroked="${strokedAttr}"${strokeColorAttr}${strokeWeightAttr}>` +
      `<v:fill type="frame" src="${escapedSrc}" />` +
      `</v:roundrect>`;
  }

  return tableOpen + msoConditional(vmlContent) + msoHide(imgTag) + tableClose;
}

export default renderHeadshotBlock;
