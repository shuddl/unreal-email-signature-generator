import { BlockType, BlockRenderer, SignatureBlock, GlobalStyles } from '../types';

import { renderIdentityBlock } from './identity';
import { renderDividerBlock } from './divider';
import { renderDisclaimerBlock } from './disclaimer';
import { renderAnnouncementBlock } from './announcement';
import { renderContactBlock } from './contact';
import { renderSocialBlock } from './social';
import { renderCtaButtonBlock } from './cta-button';
import { renderMeetingSchedulerBlock } from './meeting-scheduler';
import { renderLogoBlock } from './logo';
import { renderHeadshotBlock } from './headshot';
import { renderBannerBlock } from './banner';
import { renderQrCodeBlock } from './qr-code';
import { renderVideoThumbnailBlock } from './video-thumbnail';
import { renderAppDownloadBlock } from './app-download';
import { renderTestimonialBlock } from './testimonial';
import { renderCountdownBlock } from './countdown';
import { renderGreenDotBlock } from './green-dot';

const blockRenderers: Partial<Record<BlockType, BlockRenderer>> = {
  identity: renderIdentityBlock,
  divider: renderDividerBlock,
  disclaimer: renderDisclaimerBlock,
  announcement: renderAnnouncementBlock,
  contact: renderContactBlock,
  social: renderSocialBlock,
  cta_button: renderCtaButtonBlock,
  meeting_scheduler: renderMeetingSchedulerBlock,
  logo: renderLogoBlock,
  headshot: renderHeadshotBlock,
  banner: renderBannerBlock,
  qr_code: renderQrCodeBlock,
  video_thumbnail: renderVideoThumbnailBlock,
  app_download: renderAppDownloadBlock,
  testimonial: renderTestimonialBlock,
  countdown: renderCountdownBlock,
  green_dot: renderGreenDotBlock,
};

/**
 * Renders a signature block by delegating to the registered renderer for its type.
 * Returns an HTML comment if no renderer is registered for the block type.
 */
export function renderBlock(
  block: SignatureBlock,
  styles: GlobalStyles
): string {
  const renderer = blockRenderers[block.type];
  if (!renderer) {
    return `<!-- Unknown block type: ${block.type} -->`;
  }
  return renderer(block, styles);
}

/**
 * Registers (or overrides) a block renderer for a given block type.
 */
export function registerBlock(
  type: BlockType,
  renderer: BlockRenderer
): void {
  blockRenderers[type] = renderer;
}

export { renderIdentityBlock } from './identity';
export { renderDividerBlock } from './divider';
export { renderDisclaimerBlock } from './disclaimer';
export { renderAnnouncementBlock } from './announcement';
export { renderContactBlock } from './contact';
export { renderSocialBlock } from './social';
export { renderCtaButtonBlock } from './cta-button';
export { renderMeetingSchedulerBlock } from './meeting-scheduler';
export { renderLogoBlock } from './logo';
export { renderHeadshotBlock } from './headshot';
export { renderBannerBlock } from './banner';
export { renderQrCodeBlock } from './qr-code';
export { renderVideoThumbnailBlock } from './video-thumbnail';
export { renderAppDownloadBlock } from './app-download';
export { renderTestimonialBlock } from './testimonial';
export { renderCountdownBlock } from './countdown';
export { renderGreenDotBlock } from './green-dot';
