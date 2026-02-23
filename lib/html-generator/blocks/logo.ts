import {
  SignatureBlock,
  GlobalStyles,
  LogoBlockConfig,
} from '../types';
import { inlineStyle, escapeHtml } from '../utils';

/**
 * Renders a logo image block with optional link wrapper.
 *
 * - Width defaults to 120; height is omitted unless explicitly provided.
 * - If linkUrl is given, the image is wrapped in an <a> tag.
 * - All images use display: block and border: 0 for email client safety.
 */
export function renderLogoBlock(
  block: SignatureBlock,
  _styles: GlobalStyles
): string {
  const config = block.config as unknown as LogoBlockConfig;
  const {
    imageUrl,
    linkUrl,
    width = 120,
    height,
    altText = 'Company logo',
  } = config;

  const escapedAlt = escapeHtml(altText);
  const escapedSrc = escapeHtml(imageUrl);

  const imgStyle = inlineStyle({
    display: 'block',
    border: '0',
  });

  const heightAttr = height !== undefined ? ` height="${height}"` : '';

  const imgTag =
    `<img src="${escapedSrc}" alt="${escapedAlt}" width="${width}"${heightAttr}` +
    ` style="${imgStyle}" />`;

  let content: string;
  if (linkUrl) {
    const escapedHref = escapeHtml(linkUrl);
    const linkStyle = inlineStyle({
      'text-decoration': 'none',
    });
    content = `<a href="${escapedHref}" style="${linkStyle}">${imgTag}</a>`;
  } else {
    content = imgTag;
  }

  const tableStyle = inlineStyle({ 'border-collapse': 'collapse' });

  return (
    `<table cellpadding="0" cellspacing="0" border="0"` +
    ` role="presentation" style="${tableStyle}">` +
    `<tr><td>${content}</td></tr></table>`
  );
}

export default renderLogoBlock;
