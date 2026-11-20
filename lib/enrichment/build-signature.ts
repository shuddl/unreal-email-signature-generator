import type { SignatureConfig, SignatureBlock } from '../html-generator/types';
import type { EnrichmentResult } from '../types/enrichment';
import { createDefaultBlock } from '../editor/block-defaults';

export function buildSignatureFromEnrichment(
  result: EnrichmentResult,
  authFullName?: string
): SignatureConfig {
  const blocks: SignatureBlock[] = [];
  let order = 0;

  // Identity block (always present)
  const identity = createDefaultBlock('identity');
  identity.order = order++;
  identity.config = {
    ...identity.config,
    fullName: result.individual.fullName ?? authFullName ?? '',
    company: result.company.name ?? '',
  };
  blocks.push(identity);

  // Contact block (always present)
  const contact = createDefaultBlock('contact');
  contact.order = order++;
  contact.config = {
    ...contact.config,
    email: result.individual.email,
    phone: result.company.phone ?? '',
    website: result.company.website ?? '',
  };
  blocks.push(contact);

  // Divider
  const divider = createDefaultBlock('divider');
  divider.order = order++;
  blocks.push(divider);

  // Social block (only if links exist)
  if (result.company.socialLinks.length > 0) {
    const social = createDefaultBlock('social');
    social.order = order++;
    social.config = {
      ...social.config,
      links: result.company.socialLinks.map((l) => ({ platform: l.platform, url: l.url })),
      iconStyle: 'filled',
      iconSize: 24,
    };
    blocks.push(social);
  }

  // Logo block (only if logo URL exists)
  if (result.company.logoUrl) {
    const logo = createDefaultBlock('logo');
    logo.order = order++;
    logo.config = {
      ...logo.config,
      imageUrl: result.company.logoUrl,
      width: 120,
    };
    blocks.push(logo);
  }

  // Headshot block (only if Gravatar exists)
  if (result.individual.headshotUrl) {
    const headshot = createDefaultBlock('headshot');
    headshot.order = order++;
    headshot.config = {
      ...headshot.config,
      imageUrl: result.individual.headshotUrl,
      shape: 'circle',
      size: 80,
    };
    blocks.push(headshot);
  }

  // Styles — use brand colors if available
  const primaryColor = result.company.brandColors.primary ?? '#0A1628';

  return {
    layout: 'vertical',
    blocks,
    styles: {
      primaryColor,
      secondaryColor: '#64748B',
      fontFamily: 'Arial, Helvetica, sans-serif',
      fontSize: 14,
      lineHeight: 1.4,
      linkColor: '#2563EB',
      maxWidth: 600,
    },
  };
}
