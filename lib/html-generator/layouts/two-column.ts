import { RenderedBlock, GlobalStyles, BlockType, LayoutComposer } from '../types';

const LEFT_COLUMN_TYPES: BlockType[] = [
  'identity',
  'contact',
  'disclaimer',
  'announcement',
];
const RIGHT_COLUMN_TYPES: BlockType[] = [
  'logo',
  'social',
  'cta_button',
  'meeting_scheduler',
  'green_dot',
];

/**
 * Two-column layout composer — two equal-ish columns side by side.
 *
 * Left column (55%): identity, contact, disclaimer, announcement
 * Right column (45%): logo, social, cta_button, meeting_scheduler, green_dot
 * Below: everything else, stacked full-width
 */
export const composeTwoColumnLayout: LayoutComposer = (
  blocks: RenderedBlock[],
  _styles: GlobalStyles
): string => {
  const leftCol: RenderedBlock[] = [];
  const rightCol: RenderedBlock[] = [];
  const below: RenderedBlock[] = [];

  for (const block of blocks) {
    if (LEFT_COLUMN_TYPES.includes(block.type)) {
      leftCol.push(block);
    } else if (RIGHT_COLUMN_TYPES.includes(block.type)) {
      rightCol.push(block);
    } else {
      below.push(block);
    }
  }

  const hasColumns = leftCol.length > 0 || rightCol.length > 0;

  const stackBlocks = (zone: RenderedBlock[]): string =>
    zone.map((b) => b.html).join('');

  let columnsRow = '';
  if (hasColumns) {
    let cells = '';

    if (leftCol.length > 0) {
      const rightPad = rightCol.length > 0 ? ' padding-right: 15px;' : '';
      cells +=
        `<td width="55%" valign="top" style="${rightPad}">` +
        stackBlocks(leftCol) +
        '</td>';
    }

    if (rightCol.length > 0) {
      cells +=
        '<td width="45%" valign="top">' +
        stackBlocks(rightCol) +
        '</td>';
    }

    columnsRow = `<tr>${cells}</tr>`;
  }

  const columnCount =
    (leftCol.length > 0 ? 1 : 0) + (rightCol.length > 0 ? 1 : 0) || 1;

  const belowRows = below
    .map(
      (block) =>
        `<tr><td colspan="${columnCount}" style="padding: 4px 0 0 0;">${block.html}</td></tr>`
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
    columnsRow +
    belowRows +
    '</table>';

  return msoOpen + inner + msoClose;
};
