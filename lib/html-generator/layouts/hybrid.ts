import { RenderedBlock, GlobalStyles, BlockType, LayoutComposer } from '../types';

const LEFT_TOP_TYPES: BlockType[] = ['headshot', 'logo'];
const RIGHT_TOP_TYPES: BlockType[] = ['identity', 'contact'];

/**
 * Hybrid layout composer — top horizontal row, rest stacked vertically.
 *
 * Top row: headshot/logo in left column (90px) + identity/contact in right column.
 * Below: all remaining blocks stacked full-width.
 *
 * If no blocks belong to the top row, everything goes below.
 */
export const composeHybridLayout: LayoutComposer = (
  blocks: RenderedBlock[],
  _styles: GlobalStyles
): string => {
  const leftTop: RenderedBlock[] = [];
  const rightTop: RenderedBlock[] = [];
  const below: RenderedBlock[] = [];

  for (const block of blocks) {
    if (LEFT_TOP_TYPES.includes(block.type)) {
      leftTop.push(block);
    } else if (RIGHT_TOP_TYPES.includes(block.type)) {
      rightTop.push(block);
    } else {
      below.push(block);
    }
  }

  const hasTopRow = leftTop.length > 0 || rightTop.length > 0;

  const stackBlocks = (zone: RenderedBlock[]): string =>
    zone.map((b) => b.html).join('');

  let topRow = '';
  if (hasTopRow) {
    let cells = '';

    if (leftTop.length > 0) {
      const rightPad = rightTop.length > 0 ? ' padding-right: 12px;' : '';
      cells +=
        `<td width="90" valign="top" style="${rightPad}">` +
        stackBlocks(leftTop) +
        '</td>';
    }

    if (rightTop.length > 0) {
      cells +=
        '<td valign="top">' + stackBlocks(rightTop) + '</td>';
    }

    topRow = `<tr>${cells}</tr>`;
  }

  const colspanCount =
    (leftTop.length > 0 ? 1 : 0) + (rightTop.length > 0 ? 1 : 0) || 1;

  const belowRows = below
    .map(
      (block) =>
        `<tr><td colspan="${colspanCount}" style="padding: 4px 0 0 0;">${block.html}</td></tr>`
    )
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
    topRow +
    belowRows +
    '</table>';

  return msoOpen + inner + msoClose;
};
