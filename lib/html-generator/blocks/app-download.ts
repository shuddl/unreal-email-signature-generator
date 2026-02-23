import { SignatureBlock, GlobalStyles, AppDownloadBlockConfig } from '../types';
import { inlineStyle, escapeHtml } from '../utils';

const DEFAULT_APP_STORE_BADGE = 'https://cdn.emailsiggy.app/badges/app-store.png';
const DEFAULT_PLAY_STORE_BADGE = 'https://cdn.emailsiggy.app/badges/google-play.png';

/**
 * Renders app download badges (App Store and/or Google Play).
 *
 * - Only renders badges where the corresponding store URL is provided.
 * - Badges are placed side by side in a single table row.
 * - Badge height defaults to 40; badge URLs default to CDN-hosted images.
 */
export function renderAppDownloadBlock(block: SignatureBlock, _styles: GlobalStyles): string {
  const config = block.config as unknown as AppDownloadBlockConfig;
  const {
    appStoreUrl,
    playStoreUrl,
    appStoreBadgeUrl = DEFAULT_APP_STORE_BADGE,
    playStoreBadgeUrl = DEFAULT_PLAY_STORE_BADGE,
    badgeHeight = 40,
  } = config;

  const imgStyle = inlineStyle({
    display: 'block',
    border: '0',
  });

  const linkStyle = inlineStyle({
    'text-decoration': 'none',
  });

  const cells: string[] = [];

  if (appStoreUrl) {
    const escapedHref = escapeHtml(appStoreUrl);
    const escapedSrc = escapeHtml(appStoreBadgeUrl);
    const hasBoth = !!playStoreUrl;
    const tdStyle = hasBoth ? ` style="${inlineStyle({ 'padding-right': '8px' })}"` : '';

    cells.push(
      `<td${tdStyle}>` +
        `<a href="${escapedHref}" style="${linkStyle}">` +
        `<img src="${escapedSrc}" alt="Download on the App Store"` +
        ` height="${badgeHeight}" style="${imgStyle}" />` +
        `</a></td>`
    );
  }

  if (playStoreUrl) {
    const escapedHref = escapeHtml(playStoreUrl);
    const escapedSrc = escapeHtml(playStoreBadgeUrl);

    cells.push(
      `<td>` +
        `<a href="${escapedHref}" style="${linkStyle}">` +
        `<img src="${escapedSrc}" alt="Get it on Google Play"` +
        ` height="${badgeHeight}" style="${imgStyle}" />` +
        `</a></td>`
    );
  }

  const tableStyle = inlineStyle({ 'border-collapse': 'collapse' });

  return (
    `<table cellpadding="0" cellspacing="0" border="0"` +
    ` role="presentation" style="${tableStyle}">` +
    `<tr>${cells.join('')}</tr></table>`
  );
}

export default renderAppDownloadBlock;
