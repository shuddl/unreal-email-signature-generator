import { SignatureConfig, TrackedHTML, RenderedBlock } from './types';
import { renderBlock } from './blocks';
import { composeLayout } from './layouts';
import { applyTracking } from './tracking';

/**
 * Generates a complete email signature HTML string from a SignatureConfig.
 *
 * Pipeline:
 *   SignatureConfig -> Block Renderers -> Layout Composer -> Tracking Post-Processor -> TrackedHTML
 *
 * 1. Filters enabled blocks and sorts by order
 * 2. Renders each block to HTML
 * 3. Composes blocks into the selected layout
 * 4. Applies tracking (pixel + link wrapping) if configured
 */
export function generateSignatureHTML(config: SignatureConfig): TrackedHTML {
  // 1. Filter enabled blocks and sort by order
  const enabledBlocks = config.blocks
    .filter((b) => b.enabled)
    .sort((a, b) => a.order - b.order);

  // 2. Render each block
  const renderedBlocks: RenderedBlock[] = enabledBlocks.map((block) => ({
    id: block.id,
    type: block.type,
    html: renderBlock(block, config.styles),
  }));

  // 3. Compose layout
  const layoutHtml = composeLayout(config.layout, renderedBlocks, config.styles);

  // 4. Apply tracking (if configured)
  if (config.tracking) {
    return applyTracking(layoutHtml, config.tracking);
  }

  return { html: layoutHtml, trackedLinks: [] };
}
