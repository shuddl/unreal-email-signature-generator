import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// --- Inline parsing functions (Deno Edge Functions can't import from lib/) ---

function extractTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  return match ? match[1].trim() : null;
}

function extractMetaContent(html: string, nameOrProp: string): string | null {
  const re1 = new RegExp(
    `<meta\\s+(?:name|property)=["']${nameOrProp}["']\\s+content=["']([^"']+)["']`,
    'i',
  );
  const m1 = html.match(re1);
  if (m1) return m1[1].trim();
  const re2 = new RegExp(
    `<meta\\s+content=["']([^"']+)["']\\s+(?:name|property)=["']${nameOrProp}["']`,
    'i',
  );
  const m2 = html.match(re2);
  return m2 ? m2[1].trim() : null;
}

function extractFavicon(html: string, baseUrl: string): string | null {
  const patterns = [
    /<link\s[^>]*rel=["'](?:shortcut )?icon["'][^>]*href=["']([^"']+)["']/i,
    /<link\s[^>]*href=["']([^"']+)["'][^>]*rel=["'](?:shortcut )?icon["']/i,
    /<link\s[^>]*rel=["']apple-touch-icon["'][^>]*href=["']([^"']+)["']/i,
  ];
  for (const re of patterns) {
    const m = html.match(re);
    if (m) {
      const href = m[1];
      if (href.startsWith('http')) return href;
      return `${baseUrl.replace(/\/+$/, '')}${href.startsWith('/') ? '' : '/'}${href}`;
    }
  }
  return null;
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

function extractSocialLinks(html: string): { platform: string; url: string }[] {
  const re = /href=["'](https?:\/\/[^"']+)["']/gi;
  const seen = new Set<string>();
  const links: { platform: string; url: string }[] = [];
  let m;
  while ((m = re.exec(html)) !== null) {
    const url = m[1];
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

function extractJsonLd(html: string): { phone: string | null; address: string | null } {
  const match = html.match(
    /<script\s+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/i,
  );
  if (!match) return { phone: null, address: null };
  try {
    const data = JSON.parse(match[1]);
    const phone = data.telephone ?? null;
    let address: string | null = null;
    if (data.address) {
      const a = data.address;
      const parts = [a.streetAddress, a.addressLocality, a.addressRegion, a.postalCode].filter(
        Boolean,
      );
      address = parts.length > 0 ? parts.join(', ') : null;
    }
    return { phone, address };
  } catch {
    return { phone: null, address: null };
  }
}

// --- MD5 for Gravatar (using Web Crypto API in Deno) ---

async function md5Hex(input: string): Promise<string> {
  const encoder = new TextEncoder();
  const data = encoder.encode(input);
  const hashBuffer = await crypto.subtle.digest('MD5', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

// --- Main handler ---

Deno.serve(async (req: Request) => {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, {
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'POST',
        'Access-Control-Allow-Headers': 'authorization, content-type',
      },
    });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), { status: 405 });
  }

  try {
    const { email } = await req.json();

    // Validate email
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return new Response(JSON.stringify({ error: 'Invalid email' }), { status: 400 });
    }

    const domain = email.split('@')[1].toLowerCase();
    const baseUrl = `https://${domain}`;

    // Initialize Supabase client with service role
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const db = createClient(supabaseUrl, supabaseKey);

    // Check cache
    const { data: cached } = await db
      .from('enrichment_cache')
      .select('result, expires_at')
      .eq('domain', domain)
      .single();

    if (cached && new Date(cached.expires_at) > new Date()) {
      return new Response(JSON.stringify(cached.result), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Fetch domain HTML with 5-second timeout
    let html = '';
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(baseUrl, {
        signal: controller.signal,
        headers: { 'User-Agent': 'EmailSiggy/1.0 (enrichment bot)' },
      });
      clearTimeout(timeout);
      if (res.ok) {
        html = await res.text();
      }
    } catch {
      // Fetch failed — continue with empty HTML
    }

    // Parse HTML
    const title = extractTitle(html);
    const ogSiteName = extractMetaContent(html, 'og:site_name');
    const ogTitle = extractMetaContent(html, 'og:title');
    const ogDesc = extractMetaContent(html, 'og:description');
    const ogImage = extractMetaContent(html, 'og:image');
    const metaDesc = extractMetaContent(html, 'description');
    const themeColor = extractMetaContent(html, 'theme-color');
    const favicon = extractFavicon(html, baseUrl);
    const socialLinks = extractSocialLinks(html);
    const jsonLd = extractJsonLd(html);

    // Apply priority logic
    const companyName = ogSiteName ?? ogTitle ?? title ?? null;
    const companyDescription = metaDesc ?? ogDesc ?? null;
    const logoUrl = ogImage ?? favicon ?? null;

    // Gravatar lookup
    const emailHash = await md5Hex(email.trim().toLowerCase());
    const gravatarUrl = `https://gravatar.com/avatar/${emailHash}?s=200&d=404`;
    let gravatarExists = false;
    try {
      const gRes = await fetch(gravatarUrl, { method: 'HEAD' });
      gravatarExists = gRes.ok;
    } catch {
      // Gravatar check failed
    }

    // Confidence scoring
    const companyConf: Record<string, number> = {};
    if (companyName) companyConf.name = ogSiteName ? 85 : ogTitle ? 75 : 55;
    if (companyDescription) companyConf.description = metaDesc ? 80 : 70;
    if (logoUrl) companyConf.logoUrl = ogImage ? 80 : 60;
    if (socialLinks.length > 0) companyConf.socialLinks = 65;
    if (jsonLd.phone) companyConf.phone = 90;
    if (jsonLd.address) companyConf.address = 90;
    if (themeColor) companyConf.brandColors = 85;

    const result = {
      individual: {
        fullName: null,
        headshotUrl: gravatarExists ? gravatarUrl : null,
        email,
        confidence: gravatarExists ? { headshotUrl: 75 } : {},
      },
      company: {
        name: companyName,
        description: companyDescription,
        logoUrl,
        website: baseUrl,
        socialLinks,
        brandColors: { primary: themeColor, secondary: null },
        phone: jsonLd.phone,
        address: jsonLd.address,
        confidence: companyConf,
      },
      cachedAt: new Date().toISOString(),
    };

    // Upsert cache (30-day expiry)
    await db.from('enrichment_cache').upsert(
      {
        domain,
        result,
        expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
      },
      { onConflict: 'domain' },
    );

    return new Response(JSON.stringify(result), {
      headers: { 'Content-Type': 'application/json' },
    });
  } catch {
    return new Response(JSON.stringify({ error: 'Internal error' }), { status: 500 });
  }
});
