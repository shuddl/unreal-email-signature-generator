/**
 * Converts a style object to an inline CSS style string.
 *
 * Example: { 'font-size': '14px', color: '#333' } => 'font-size: 14px; color: #333;'
 *
 * Filters out undefined/null values. Returns empty string for empty objects
 * or objects where all values are undefined.
 */
export function inlineStyle(styles: Record<string, string | number | undefined>): string {
  const entries = Object.entries(styles).filter(([, v]) => v !== undefined && v !== null);
  if (entries.length === 0) {
    return '';
  }
  return entries.map(([k, v]) => `${k}: ${v}`).join('; ') + ';';
}

/**
 * Escapes HTML special characters to prevent XSS and rendering issues.
 * Handles: & < > " '
 */
export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Wraps content in an MSO (Microsoft Office / Outlook) conditional comment.
 * Content will only render in Outlook's Word-based rendering engine.
 */
export function msoConditional(content: string): string {
  return `<!--[if mso]>${content}<![endif]-->`;
}

/**
 * Wraps content to hide it from MSO clients.
 * Content will render everywhere except Outlook's Word-based rendering engine.
 */
export function msoHide(content: string): string {
  return `<!--[if !mso]><!-->${content}<!--<![endif]-->`;
}

/**
 * Wraps inner HTML in a table element with email-safe attributes.
 *
 * Always includes:
 * - cellpadding="0" cellspacing="0" border="0"
 * - border-collapse: collapse in style
 * - role="presentation" for accessibility
 *
 * Options:
 * - width: explicit width attribute (omitted if not specified)
 * - align: table alignment (defaults to "center")
 * - style: additional inline styles merged with border-collapse
 */
export function wrapTable(
  innerHtml: string,
  options: { width?: number; align?: string; style?: Record<string, string> } = {}
): string {
  const { width, align = 'center', style = {} } = options;
  const tableStyle = inlineStyle({
    'border-collapse': 'collapse',
    ...style,
  });
  const widthAttr = width !== undefined ? ` width="${width}"` : '';
  return (
    `<table cellpadding="0" cellspacing="0" border="0"${widthAttr}` +
    ` align="${align}" role="presentation" style="${tableStyle}">` +
    `${innerHtml}</table>`
  );
}
