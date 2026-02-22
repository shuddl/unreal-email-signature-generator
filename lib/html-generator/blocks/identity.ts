import {
  SignatureBlock,
  GlobalStyles,
  IdentityBlockConfig,
} from '../types';
import { inlineStyle, escapeHtml } from '../utils';

/**
 * Renders the identity block: name, credentials, title, company, pronouns.
 *
 * Uses a table with inline styles only. All user text is HTML-escaped.
 */
export function renderIdentityBlock(
  block: SignatureBlock,
  styles: GlobalStyles
): string {
  const config = block.config as unknown as IdentityBlockConfig;
  const {
    fullName,
    title,
    company,
    pronouns,
    credentials,
    nameColor,
    titleColor,
    companyColor,
  } = config;

  const nameSize = 18;
  const titleSize = styles.fontSize;
  const pronounsSize = 12;
  const credentialsSize = 12;

  const resolvedNameColor = nameColor ?? styles.primaryColor;
  const resolvedTitleColor = titleColor ?? styles.secondaryColor;
  const resolvedCompanyColor = companyColor ?? styles.secondaryColor;

  const rows: string[] = [];

  // Row 1: Name (+ credentials if present)
  const nameStyle = inlineStyle({
    'font-family': styles.fontFamily,
    'font-size': `${nameSize}px`,
    'font-weight': 'bold',
    color: resolvedNameColor,
    'line-height': String(styles.lineHeight),
  });

  let nameHtml = escapeHtml(fullName);
  if (credentials) {
    const credStyle = inlineStyle({
      'font-weight': 'normal',
      'font-size': `${credentialsSize}px`,
    });
    nameHtml += `<span style="${credStyle}">, ${escapeHtml(credentials)}</span>`;
  }
  rows.push(`<tr><td style="${nameStyle}">${nameHtml}</td></tr>`);

  // Row 2: Title and/or company
  if (title || company) {
    let titleLine = '';
    if (title && company) {
      titleLine = `${escapeHtml(title)} at ${escapeHtml(company)}`;
    } else if (title) {
      titleLine = escapeHtml(title);
    } else if (company) {
      titleLine = escapeHtml(company);
    }

    // Use titleColor for the title portion, companyColor for company
    // Since they are inline, we use a single td with the title color.
    // If only company is present, use company color.
    const lineColor = title ? resolvedTitleColor : resolvedCompanyColor;

    const titleStyle = inlineStyle({
      'font-family': styles.fontFamily,
      'font-size': `${titleSize}px`,
      color: lineColor,
      'line-height': String(styles.lineHeight),
      'padding-top': '2px',
    });
    rows.push(`<tr><td style="${titleStyle}">${titleLine}</td></tr>`);
  }

  // Row 3: Pronouns
  if (pronouns) {
    const pronounsStyle = inlineStyle({
      'font-family': styles.fontFamily,
      'font-size': `${pronounsSize}px`,
      'font-style': 'italic',
      color: styles.secondaryColor,
      'line-height': String(styles.lineHeight),
      'padding-top': '2px',
    });
    rows.push(
      `<tr><td style="${pronounsStyle}">${escapeHtml(pronouns)}</td></tr>`
    );
  }

  return (
    '<table cellpadding="0" cellspacing="0" border="0" role="presentation"' +
    ` style="${inlineStyle({ 'border-collapse': 'collapse' })}">${rows.join('')}</table>`
  );
}

export default renderIdentityBlock;
