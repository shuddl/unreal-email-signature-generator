import type { EnrichmentResult } from '../types/enrichment';
import {
  extractTitle,
  extractMetaDescription,
  extractOgData,
  extractFavicon,
  extractSocialLinks,
  extractJsonLd,
  extractBrandColor,
} from './parse-html';
import { getGravatarUrl } from './gravatar';

interface EnrichInput {
  email: string;
  domain: string;
  html: string;
  gravatarExists: boolean;
}

export function buildEnrichmentResult(input: EnrichInput): EnrichmentResult {
  const { email, domain, html, gravatarExists } = input;
  const baseUrl = `https://${domain}`;

  const title = extractTitle(html);
  const description = extractMetaDescription(html);
  const og = extractOgData(html);
  const favicon = extractFavicon(html, baseUrl);
  const socialLinks = extractSocialLinks(html);
  const jsonLd = extractJsonLd(html);
  const brandColor = extractBrandColor(html);

  // Company name: prefer og:site_name > og:title > <title>
  const companyName = og.siteName ?? og.title ?? title ?? null;

  // Company description: prefer meta description > og:description
  const companyDescription = description ?? og.description ?? null;

  // Logo: prefer og:image > favicon
  const logoUrl = og.image ?? favicon ?? null;

  // Confidence scoring
  const companyConfidence: Record<string, number> = {};
  if (companyName) {
    companyConfidence.name = og.siteName ? 85 : og.title ? 75 : 55;
  }
  if (companyDescription) {
    companyConfidence.description = description ? 80 : 70;
  }
  if (logoUrl) {
    companyConfidence.logoUrl = og.image ? 80 : 60;
  }
  if (socialLinks.length > 0) {
    companyConfidence.socialLinks = 65;
  }
  if (jsonLd.phone) {
    companyConfidence.phone = 90;
  }
  if (jsonLd.address) {
    companyConfidence.address = 90;
  }
  if (brandColor) {
    companyConfidence.brandColors = 85;
  }

  const individualConfidence: Record<string, number> = {};
  if (gravatarExists) {
    individualConfidence.headshotUrl = 75;
  }

  return {
    individual: {
      fullName: null,
      headshotUrl: gravatarExists ? getGravatarUrl(email) : null,
      email,
      confidence: individualConfidence,
    },
    company: {
      name: companyName,
      description: companyDescription,
      logoUrl,
      website: baseUrl,
      socialLinks,
      brandColors: { primary: brandColor, secondary: null },
      phone: jsonLd.phone,
      address: jsonLd.address,
      confidence: companyConfidence,
    },
    cachedAt: new Date().toISOString(),
  };
}
