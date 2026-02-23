import { LayoutType, LayoutComposer, RenderedBlock, GlobalStyles } from '../types';

import { composeVerticalLayout } from './vertical';
import { composeHorizontalLayout } from './horizontal';
import { composeHybridLayout } from './hybrid';
import { composeTwoColumnLayout } from './two-column';
import { composeCardLayout } from './card';

const layoutComposers: Record<LayoutType, LayoutComposer> = {
  vertical: composeVerticalLayout,
  horizontal: composeHorizontalLayout,
  hybrid: composeHybridLayout,
  two_column: composeTwoColumnLayout,
  card: composeCardLayout,
};

/**
 * Composes a signature layout by delegating to the registered layout composer.
 */
export function composeLayout(
  layout: LayoutType,
  blocks: RenderedBlock[],
  styles: GlobalStyles
): string {
  return layoutComposers[layout](blocks, styles);
}

export { composeVerticalLayout } from './vertical';
export { composeHorizontalLayout } from './horizontal';
export { composeHybridLayout } from './hybrid';
export { composeTwoColumnLayout } from './two-column';
export { composeCardLayout } from './card';
