import { SignatureBlock, GlobalStyles, LogoBlockConfig } from '../types';
import { inlineStyle, escapeHtml } from '../utils';

/**
 * Renders a logo image block with optional link wrapper.
 *
 * - Width defaults to 120; height is omitted unless explicitly provided.
 * - If linkUrl is given, the image is wrapped in an <a> tag.
 * - All images use display: block and border: 0 for email client safety.
 */
export function renderLogoBlock(block: SignatureBlock, _styles: GlobalStyles): string {
  const config = block.config as unknown as LogoBlockConfig;
  const {
    imageUrl,
    animatedImageUrl,
    staticFallbackUrl,
    animationMode,
    linkUrl,
    width = 120,
    height,
    altText = 'Company logo',
  } = config;

  const escapedAlt = escapeHtml(altText);

  const imgStyle = inlineStyle({
    display: 'block',
    border: '0',
  });

  const heightAttr = height !== undefined ? ` height="${height}"` : '';

  const imgTag = (src: string) =>
    `<img src="${escapeHtml(src)}" alt="${escapedAlt}" width="${width}"${heightAttr}` +
    ` style="${imgStyle}" />`;

  // Animated logos serve a GIF to capable clients and a static image to Outlook
  // (the Word engine only shows the first frame and is unreliable, so we hand it
  // a dedicated still via MSO conditional comments). animationMode 'static'
  // forces the still everywhere.
  let imageContent: string;
  if (animatedImageUrl && animationMode !== 'static') {
    const staticSrc = staticFallbackUrl ?? imageUrl;
    imageContent =
      `<!--[if !mso]><!-->${imgTag(animatedImageUrl)}<!--<![endif]-->` +
      `<!--[if mso]>${imgTag(staticSrc)}<![endif]-->`;
  } else {
    imageContent = imgTag(imageUrl);
  }

  let content: string;
  if (linkUrl) {
    const escapedHref = escapeHtml(linkUrl);
    const linkStyle = inlineStyle({
      'text-decoration': 'none',
    });
    content = `<a href="${escapedHref}" style="${linkStyle}">${imageContent}</a>`;
  } else {
    content = imageContent;
  }

  const tableStyle = inlineStyle({ 'border-collapse': 'collapse' });

  return (
    `<table cellpadding="0" cellspacing="0" border="0"` +
    ` role="presentation" style="${tableStyle}">` +
    `<tr><td>${content}</td></tr></table>`
  );
}

export default renderLogoBlock;
