import { RenderedBlock, GlobalStyles, LayoutComposer } from '../types';

/**
 * Card layout composer — vertical layout wrapped in a bordered container.
 *
 * Same as vertical layout but the content is wrapped in a bordered card
 * with rounded corners (border-radius is not supported in Outlook, which
 * will render a square border instead).
 */
export const composeCardLayout: LayoutComposer = (
  blocks: RenderedBlock[],
  _styles: GlobalStyles
): string => {
  const innerRows = blocks
    .map((block, i) => {
      const padding = i === 0 ? 'padding: 0;' : 'padding: 4px 0 0 0;';
      return `<tr><td style="${padding}">${block.html}</td></tr>`;
    })
    .join('');

  const innerTable =
    '<table cellpadding="0" cellspacing="0" border="0" width="100%"' +
    ' role="presentation" style="border-collapse: collapse;">' +
    innerRows +
    '</table>';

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
    '<tr><td style="border: 1px solid #e2e8f0; border-radius: 8px; padding: 20px;">' +
    innerTable +
    '</td></tr>' +
    '</table>';

  return msoOpen + inner + msoClose;
};
