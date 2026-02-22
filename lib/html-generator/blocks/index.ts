import { BlockType, BlockRenderer, SignatureBlock, GlobalStyles } from '../types';

import { renderIdentityBlock } from './identity';
import { renderDividerBlock } from './divider';
import { renderDisclaimerBlock } from './disclaimer';
import { renderAnnouncementBlock } from './announcement';

const blockRenderers: Partial<Record<BlockType, BlockRenderer>> = {
  identity: renderIdentityBlock,
  divider: renderDividerBlock,
  disclaimer: renderDisclaimerBlock,
  announcement: renderAnnouncementBlock,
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
