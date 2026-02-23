import { RenderedBlock, GlobalStyles, BlockType, LayoutComposer } from '../types';

const LEFT_TYPES: BlockType[] = ['headshot', 'logo'];
const CENTER_TYPES: BlockType[] = [
  'identity',
  'contact',
  'disclaimer',
  'announcement',
  'green_dot',
];
const RIGHT_TYPES: BlockType[] = ['social', 'cta_button', 'meeting_scheduler'];

/**
 * Horizontal layout composer — multi-column layout.
 *
 * Categorizes blocks into four zones:
 * - Left (headshot, logo): fixed-width left column (90px)
 * - Center (identity, contact, disclaimer, announcement, green_dot): main content
 * - Right (social, cta_button, meeting_scheduler): fixed-width right column (130px)
 * - Below: everything else, stacked full-width
 *
 * Empty zones are collapsed (their `<td>` is not rendered).
 */
export const composeHorizontalLayout: LayoutComposer = (
  blocks: RenderedBlock[],
  _styles: GlobalStyles
): string => {
  const left: RenderedBlock[] = [];
  const center: RenderedBlock[] = [];
  const right: RenderedBlock[] = [];
  const below: RenderedBlock[] = [];

  for (const block of blocks) {
    if (LEFT_TYPES.includes(block.type)) {
      left.push(block);
    } else if (CENTER_TYPES.includes(block.type)) {
      center.push(block);
    } else if (RIGHT_TYPES.includes(block.type)) {
      right.push(block);
    } else {
      below.push(block);
    }
  }

  const hasColumns = left.length > 0 || center.length > 0 || right.length > 0;
  const columnCount =
    (left.length > 0 ? 1 : 0) +
    (center.length > 0 ? 1 : 0) +
    (right.length > 0 ? 1 : 0);

  const stackBlocks = (zone: RenderedBlock[]): string =>
    zone.map((b) => b.html).join('');

  let columnsRow = '';
  if (hasColumns) {
    let cells = '';

    if (left.length > 0) {
      const rightPad =
        center.length > 0 || right.length > 0 ? ' padding-right: 12px;' : '';
      cells +=
        `<td width="90" valign="top" style="${rightPad}">` +
        stackBlocks(left) +
        '</td>';
    }

    if (center.length > 0) {
      const rightPad = right.length > 0 ? ' padding-right: 12px;' : '';
      cells +=
        `<td valign="top" style="${rightPad}">` +
        stackBlocks(center) +
        '</td>';
    }

    if (right.length > 0) {
      cells +=
        '<td width="130" valign="top">' + stackBlocks(right) + '</td>';
    }

    columnsRow = `<tr>${cells}</tr>`;
  }

  const belowRows = below
    .map(
      (block) =>
        `<tr><td colspan="${columnCount || 1}" style="padding: 4px 0 0 0;">${block.html}</td></tr>`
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
