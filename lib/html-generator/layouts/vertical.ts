import { RenderedBlock, GlobalStyles, LayoutComposer } from '../types';

/**
 * Vertical layout composer — stacks all blocks vertically, one per row.
 *
 * Each block gets its own `<tr><td>` wrapper. The first block has no top
 * padding; subsequent blocks get 4px top padding for spacing.
 *
 * Includes MSO conditional wrapper for Outlook 600px enforcement and
 * `data-ogsb` for Apple Mail dark mode.
 */
export const composeVerticalLayout: LayoutComposer = (
  blocks: RenderedBlock[],
  _styles: GlobalStyles
): string => {
  const rows = blocks
    .map((block, i) => {
      const padding = i === 0 ? 'padding: 0;' : 'padding: 4px 0 0 0;';
      return `<tr><td style="${padding}">${block.html}</td></tr>`;
    })
    .join('');

  const msoOpen =
    '<!--[if mso]>' +
    '<table cellpadding="0" cellspacing="0" border="0" width="600" align="center"' +
    ' role="presentation" style="border-collapse: collapse; width: 600px;"><tr><td>' +
    '<![endif]-->';

  const msoClose =
    '<!--[if mso]>' +
    '</td></tr></table>' +
    '<![endif]-->';

  const inner =
    '<table cellpadding="0" cellspacing="0" border="0" width="600" align="center"' +
    ' role="presentation"' +
    ' style="border-collapse: collapse; max-width: 600px; width: 100%;"' +
    ' data-ogsb="rgb(255, 255, 255)">' +
    rows +
    '</table>';

  return msoOpen + inner + msoClose;
};
