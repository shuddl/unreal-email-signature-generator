import type { SocialLink } from '../types/enrichment';

export function extractTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  return match ? match[1].trim() : null;
}

export function extractMetaDescription(html: string): string | null {
  const match = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i);
  if (match) return match[1].trim();
  const match2 = html.match(/<meta\s+content=["']([^"']+)["']\s+name=["']description["']/i);
  return match2 ? match2[1].trim() : null;
}

export function extractOgData(html: string): {
  title: string | null;
  description: string | null;
  image: string | null;
  siteName: string | null;
} {
  const get = (prop: string): string | null => {
    const re = new RegExp(
      `<meta\\s+(?:property|name)=["']og:${prop}["']\\s+content=["']([^"']+)["']`,
      'i'
    );
    const m = html.match(re);
    if (m) return m[1].trim();
    const re2 = new RegExp(
      `<meta\\s+content=["']([^"']+)["']\\s+(?:property|name)=["']og:${prop}["']`,
      'i'
    );
    const m2 = html.match(re2);
    return m2 ? m2[1].trim() : null;
  };
  return {
    title: get('title'),
    description: get('description'),
    image: get('image'),
    siteName: get('site_name'),
  };
}

export function extractFavicon(html: string, baseUrl: string): string | null {
  const iconMatch = html.match(
    /<link\s[^>]*rel=["'](?:shortcut )?icon["'][^>]*href=["']([^"']+)["']/i
  );
  if (!iconMatch) {
    const iconMatch2 = html.match(
      /<link\s[^>]*href=["']([^"']+)["'][^>]*rel=["'](?:shortcut )?icon["']/i
    );
    if (!iconMatch2) {
      const appleMatch = html.match(
        /<link\s[^>]*rel=["']apple-touch-icon["'][^>]*href=["']([^"']+)["']/i
      );
      if (!appleMatch) {
        const appleMatch2 = html.match(
          /<link\s[^>]*href=["']([^"']+)["'][^>]*rel=["']apple-touch-icon["']/i
        );
        if (!appleMatch2) return null;
        return resolveUrl(appleMatch2[1], baseUrl);
      }
      return resolveUrl(appleMatch[1], baseUrl);
    }
    return resolveUrl(iconMatch2[1], baseUrl);
  }
  return resolveUrl(iconMatch[1], baseUrl);
}

function resolveUrl(href: string, baseUrl: string): string {
  if (href.startsWith('http://') || href.startsWith('https://')) return href;
  const base = baseUrl.replace(/\/+$/, '');
  const path = href.startsWith('/') ? href : `/${href}`;
  return `${base}${path}`;
}

const SOCIAL_DOMAINS: Record<string, string> = {
  'linkedin.com': 'linkedin',
  'twitter.com': 'twitter',
  'x.com': 'twitter',
  'facebook.com': 'facebook',
  'instagram.com': 'instagram',
  'youtube.com': 'youtube',
  'github.com': 'github',
  'tiktok.com': 'tiktok',
};

export function extractSocialLinks(html: string): SocialLink[] {
  const hrefRegex = /href=["'](https?:\/\/[^"']+)["']/gi;
  const seen = new Set<string>();
  const links: SocialLink[] = [];

  let match;
  while ((match = hrefRegex.exec(html)) !== null) {
    const url = match[1];
    for (const [domain, platform] of Object.entries(SOCIAL_DOMAINS)) {
      if (url.includes(domain) && !seen.has(url)) {
        seen.add(url);
        links.push({ platform, url });
        break;
      }
    }
  }
  return links;
}

export function extractJsonLd(html: string): { phone: string | null; address: string | null } {
  // Parse ALL JSON-LD blocks, not just the first one
  const regex = /<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let phone: string | null = null;
  let address: string | null = null;

  let match;
  while ((match = regex.exec(html)) !== null) {
    try {
      const data = JSON.parse(match[1]);
      if (!phone && data.telephone) {
        phone = data.telephone;
      }
      if (!address && data.address) {
        const a = data.address;
        const parts = [a.streetAddress, a.addressLocality, a.addressRegion, a.postalCode].filter(
          Boolean,
        );
        if (parts.length > 0) {
          address = parts.join(', ');
        }
      }
      if (phone && address) break;
    } catch {
      // Skip malformed JSON-LD blocks
    }
  }
  return { phone, address };
}

export function extractBrandColor(html: string): string | null {
  const match = html.match(/<meta\s+name=["']theme-color["']\s+content=["']([^"']+)["']/i);
  if (match) return match[1].trim();
  const match2 = html.match(/<meta\s+content=["']([^"']+)["']\s+name=["']theme-color["']/i);
  return match2 ? match2[1].trim() : null;
}
