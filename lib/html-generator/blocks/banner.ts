import {
  SignatureBlock,
  GlobalStyles,
  BannerBlockConfig,
} from '../types';
import { inlineStyle, escapeHtml } from '../utils';

/**
 * Renders a banner image block with optional link wrapper.
 *
 * - Width defaults to maxWidth (600); height is omitted unless provided.
 * - Full width by default for email signatures.
 * - If linkUrl is given, the image is wrapped in an <a> tag.
 */
export function renderBannerBlock(
  block: SignatureBlock,
  styles: GlobalStyles
): string {
  const config = block.config as unknown as BannerBlockConfig;
  const {
    imageUrl,
    linkUrl,
    altText = 'Banner',
    height,
  } = config;
  const width = config.width ?? styles.maxWidth;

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

export default renderBannerBlock;
