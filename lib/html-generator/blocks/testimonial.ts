import {
  SignatureBlock,
  GlobalStyles,
  TestimonialBlockConfig,
} from '../types';
import { inlineStyle, escapeHtml } from '../utils';

/**
 * Renders a testimonial / quote block with optional star rating.
 *
 * - Smart quotes (&ldquo; / &rdquo;) wrap the quote text.
 * - Star rating rendered as filled (★) and empty (☆) characters.
 * - Left border for visual emphasis on the quote cell.
 * - All user text is HTML-escaped.
 */
export function renderTestimonialBlock(
  block: SignatureBlock,
  styles: GlobalStyles
): string {
  const config = block.config as unknown as TestimonialBlockConfig;
  const {
    quote,
    author,
    company,
    starRating,
  } = config;

  const resolvedQuoteColor = config.quoteColor ?? styles.secondaryColor;
  const resolvedAuthorColor = config.authorColor ?? styles.secondaryColor;

  const quoteTdStyle = inlineStyle({
    'font-family': styles.fontFamily,
    'font-size': '13px',
    'font-style': 'italic',
    color: resolvedQuoteColor,
    'line-height': '1.5',
    padding: '8px 12px',
    'border-left': `3px solid ${styles.primaryColor}`,
  });

  const authorTdStyle = inlineStyle({
    'font-family': styles.fontFamily,
    'font-size': '12px',
    color: resolvedAuthorColor,
    padding: '4px 12px',
  });

  // Build star string
  let starStr = '';
  if (starRating !== undefined && starRating !== null) {
    const filled = Math.min(Math.max(Math.round(starRating), 0), 5);
    const empty = 5 - filled;
    starStr = '\u2605'.repeat(filled) + '\u2606'.repeat(empty) + ' \u2014 ';
  }

  // Build attribution line
  const escapedAuthor = escapeHtml(author);
  const authorLine = company
    ? `${starStr}${escapedAuthor}, ${escapeHtml(company)}`
    : `${starStr}${escapedAuthor}`;

  const tableStyle = inlineStyle({ 'border-collapse': 'collapse' });

  return (
    `<table cellpadding="0" cellspacing="0" border="0"` +
    ` role="presentation" style="${tableStyle}">` +
    `<tr><td style="${quoteTdStyle}">&ldquo;${escapeHtml(quote)}&rdquo;</td></tr>` +
    `<tr><td style="${authorTdStyle}">${authorLine}</td></tr>` +
    `</table>`
  );
}

export default renderTestimonialBlock;
