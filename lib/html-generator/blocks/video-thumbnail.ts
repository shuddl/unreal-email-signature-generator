import {
  SignatureBlock,
  GlobalStyles,
  VideoThumbnailBlockConfig,
} from '../types';
import { inlineStyle, escapeHtml } from '../utils';

/**
 * Renders a video thumbnail image block linked to a video URL.
 *
 * - The thumbnail is a pre-composited image (play button overlay baked in).
 * - Width defaults to 300; height is omitted unless provided.
 * - The thumbnail image is always wrapped in an <a> linking to the video URL.
 */
export function renderVideoThumbnailBlock(
  block: SignatureBlock,
  _styles: GlobalStyles
): string {
  const config = block.config as unknown as VideoThumbnailBlockConfig;
  const {
    videoUrl,
    thumbnailUrl,
    width = 300,
    height,
    altText = 'Watch video',
  } = config;

  const escapedAlt = escapeHtml(altText);
  const escapedSrc = escapeHtml(thumbnailUrl);
  const escapedHref = escapeHtml(videoUrl);

  const imgStyle = inlineStyle({
    display: 'block',
    border: '0',
  });

  const heightAttr = height !== undefined ? ` height="${height}"` : '';

  const imgTag =
    `<img src="${escapedSrc}" alt="${escapedAlt}" width="${width}"${heightAttr}` +
    ` style="${imgStyle}" />`;

  const linkStyle = inlineStyle({
    'text-decoration': 'none',
  });

  const content = `<a href="${escapedHref}" style="${linkStyle}">${imgTag}</a>`;

  const tableStyle = inlineStyle({ 'border-collapse': 'collapse' });

  return (
    `<table cellpadding="0" cellspacing="0" border="0"` +
    ` role="presentation" style="${tableStyle}">` +
    `<tr><td>${content}</td></tr></table>`
  );
}

export default renderVideoThumbnailBlock;
