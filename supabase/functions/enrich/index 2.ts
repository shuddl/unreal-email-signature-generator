import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// --- CORS headers (included on all responses) ---

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

// --- SSRF protection: blocked domain patterns ---

const BLOCKED_DOMAIN_PATTERNS = [
  'localhost',
  '127.0.0.1',
  '0.0.0.0',
  '169.254.',
  '10.',
  '172.16.',
  '172.17.',
  '172.18.',
  '172.19.',
  '172.20.',
  '172.21.',
  '172.22.',
  '172.23.',
  '172.24.',
  '172.25.',
  '172.26.',
  '172.27.',
  '172.28.',
  '172.29.',
  '172.30.',
  '172.31.',
  '192.168.',
];

function isBlockedDomain(domain: string): boolean {
  return BLOCKED_DOMAIN_PATTERNS.some((p) => domain.includes(p));
}

// --- Inline parsing functions (Deno Edge Functions can't import from lib/) ---
// Mirror of lib/enrichment/parse-html.ts — keep in sync

function extractTitle(html: string): string | null {
  const match = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  return match ? match[1].trim() : null;
}

function extractMetaContent(html: string, nameOrProp: string): string | null {
  const escaped = nameOrProp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const re1 = new RegExp(
    `<meta\\s+(?:name|property)=["']${escaped}["']\\s+content=["']([^"']+)["']`,
    'i',
  );
  const m1 = html.match(re1);
  if (m1) return m1[1].trim();
  const re2 = new RegExp(
    `<meta\\s+content=["']([^"']+)["']\\s+(?:name|property)=["']${escaped}["']`,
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
      // Stop once we have both
      if (phone && address) break;
    } catch {
      // Skip malformed JSON-LD blocks
    }
  }
  return { phone, address };
}

// --- Pure JS MD5 (avoids crypto.subtle.digest('MD5') compatibility issues) ---

function md5Hex(input: string): string {
  const encoder = new TextEncoder();
  const bytes = encoder.encode(input);

  function safeAdd(x: number, y: number): number {
    const lsw = (x & 0xffff) + (y & 0xffff);
    const msw = (x >> 16) + (y >> 16) + (lsw >> 16);
    return (msw << 16) | (lsw & 0xffff);
  }

  function bitRotateLeft(num: number, cnt: number): number {
    return (num << cnt) | (num >>> (32 - cnt));
  }

  function md5cmn(q: number, a: number, b: number, x: number, s: number, t: number): number {
    return safeAdd(bitRotateLeft(safeAdd(safeAdd(a, q), safeAdd(x, t)), s), b);
  }

  function md5ff(a: number, b: number, c: number, d: number, x: number, s: number, t: number): number {
    return md5cmn((b & c) | (~b & d), a, b, x, s, t);
  }

  function md5gg(a: number, b: number, c: number, d: number, x: number, s: number, t: number): number {
    return md5cmn((b & d) | (c & ~d), a, b, x, s, t);
  }

  function md5hh(a: number, b: number, c: number, d: number, x: number, s: number, t: number): number {
    return md5cmn(b ^ c ^ d, a, b, x, s, t);
  }

  function md5ii(a: number, b: number, c: number, d: number, x: number, s: number, t: number): number {
    return md5cmn(c ^ (b | ~d), a, b, x, s, t);
  }

  function bytesToWords(bytes: Uint8Array): number[] {
    const words: number[] = [];
    for (let i = 0; i < bytes.length; i++) {
      words[i >> 2] |= bytes[i] << ((i % 4) * 8);
    }
    return words;
  }

  const n = bytes.length;
  // Pad message
  const tail = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
  const words = bytesToWords(bytes);
  // Append bit '1' to message
  words[n >> 2] |= 0x80 << ((n % 4) * 8);
  // Append original length in bits
  const nBitLength = n * 8;
  const totalBlocks = Math.ceil((n + 9) / 64);

  // Build padded message
  const paddedWords: number[] = new Array(totalBlocks * 16).fill(0);
  for (let i = 0; i < words.length; i++) {
    paddedWords[i] = words[i];
  }
  paddedWords[n >> 2] |= 0x80 << ((n % 4) * 8);
  paddedWords[totalBlocks * 16 - 2] = nBitLength & 0xffffffff;
  paddedWords[totalBlocks * 16 - 1] = 0;

  let a = 1732584193;
  let b = -271733879;
  let c = -1732584194;
  let d = 271733878;

  for (let i = 0; i < paddedWords.length; i += 16) {
    const olda = a;
    const oldb = b;
    const oldc = c;
    const oldd = d;

    a = md5ff(a, b, c, d, paddedWords[i], 7, -680876936);
    d = md5ff(d, a, b, c, paddedWords[i + 1], 12, -389564586);
    c = md5ff(c, d, a, b, paddedWords[i + 2], 17, 606105819);
    b = md5ff(b, c, d, a, paddedWords[i + 3], 22, -1044525330);
    a = md5ff(a, b, c, d, paddedWords[i + 4], 7, -176418897);
    d = md5ff(d, a, b, c, paddedWords[i + 5], 12, 1200080426);
    c = md5ff(c, d, a, b, paddedWords[i + 6], 17, -1473231341);
    b = md5ff(b, c, d, a, paddedWords[i + 7], 22, -45705983);
    a = md5ff(a, b, c, d, paddedWords[i + 8], 7, 1770035416);
    d = md5ff(d, a, b, c, paddedWords[i + 9], 12, -1958414417);
    c = md5ff(c, d, a, b, paddedWords[i + 10], 17, -42063);
    b = md5ff(b, c, d, a, paddedWords[i + 11], 22, -1990404162);
    a = md5ff(a, b, c, d, paddedWords[i + 12], 7, 1804603682);
    d = md5ff(d, a, b, c, paddedWords[i + 13], 12, -40341101);
    c = md5ff(c, d, a, b, paddedWords[i + 14], 17, -1502002290);
    b = md5ff(b, c, d, a, paddedWords[i + 15], 22, 1236535329);

    a = md5gg(a, b, c, d, paddedWords[i + 1], 5, -165796510);
    d = md5gg(d, a, b, c, paddedWords[i + 6], 9, -1069501632);
    c = md5gg(c, d, a, b, paddedWords[i + 11], 14, 643717713);
    b = md5gg(b, c, d, a, paddedWords[i], 20, -373897302);
    a = md5gg(a, b, c, d, paddedWords[i + 5], 5, -701558691);
    d = md5gg(d, a, b, c, paddedWords[i + 10], 9, 38016083);
    c = md5gg(c, d, a, b, paddedWords[i + 15], 14, -660478335);
    b = md5gg(b, c, d, a, paddedWords[i + 4], 20, -405537848);
    a = md5gg(a, b, c, d, paddedWords[i + 9], 5, 568446438);
    d = md5gg(d, a, b, c, paddedWords[i + 14], 9, -1019803690);
    c = md5gg(c, d, a, b, paddedWords[i + 3], 14, -187363961);
    b = md5gg(b, c, d, a, paddedWords[i + 8], 20, 1163531501);
    a = md5gg(a, b, c, d, paddedWords[i + 13], 5, -1444681467);
    d = md5gg(d, a, b, c, paddedWords[i + 2], 9, -51403784);
    c = md5gg(c, d, a, b, paddedWords[i + 7], 14, 1735328473);
    b = md5gg(b, c, d, a, paddedWords[i + 12], 20, -1926607734);

    a = md5hh(a, b, c, d, paddedWords[i + 5], 4, -378558);
    d = md5hh(d, a, b, c, paddedWords[i + 8], 11, -2022574463);
    c = md5hh(c, d, a, b, paddedWords[i + 11], 16, 1839030562);
    b = md5hh(b, c, d, a, paddedWords[i + 14], 23, -35309556);
    a = md5hh(a, b, c, d, paddedWords[i + 1], 4, -1530992060);
    d = md5hh(d, a, b, c, paddedWords[i + 4], 11, 1272893353);
    c = md5hh(c, d, a, b, paddedWords[i + 7], 16, -155497632);
    b = md5hh(b, c, d, a, paddedWords[i + 10], 23, -1094730640);
    a = md5hh(a, b, c, d, paddedWords[i + 13], 4, 681279174);
    d = md5hh(d, a, b, c, paddedWords[i], 11, -358537222);
    c = md5hh(c, d, a, b, paddedWords[i + 3], 16, -722521979);
    b = md5hh(b, c, d, a, paddedWords[i + 6], 23, 76029189);
    a = md5hh(a, b, c, d, paddedWords[i + 9], 4, -640364487);
    d = md5hh(d, a, b, c, paddedWords[i + 12], 11, -421815835);
    c = md5hh(c, d, a, b, paddedWords[i + 15], 16, 530742520);
    b = md5hh(b, c, d, a, paddedWords[i + 2], 23, -995338651);

    a = md5ii(a, b, c, d, paddedWords[i], 6, -198630844);
    d = md5ii(d, a, b, c, paddedWords[i + 7], 10, 1126891415);
    c = md5ii(c, d, a, b, paddedWords[i + 14], 15, -1416354905);
    b = md5ii(b, c, d, a, paddedWords[i + 5], 21, -57434055);
    a = md5ii(a, b, c, d, paddedWords[i + 12], 6, 1700485571);
    d = md5ii(d, a, b, c, paddedWords[i + 3], 10, -1894986606);
    c = md5ii(c, d, a, b, paddedWords[i + 10], 15, -1051523);
    b = md5ii(b, c, d, a, paddedWords[i + 1], 21, -2054922799);
    a = md5ii(a, b, c, d, paddedWords[i + 8], 6, 1873313359);
    d = md5ii(d, a, b, c, paddedWords[i + 15], 10, -30611744);
    c = md5ii(c, d, a, b, paddedWords[i + 6], 15, -1560198380);
    b = md5ii(b, c, d, a, paddedWords[i + 13], 21, 1309151649);
    a = md5ii(a, b, c, d, paddedWords[i + 4], 6, -145523070);
    d = md5ii(d, a, b, c, paddedWords[i + 11], 10, -1120210379);
    c = md5ii(c, d, a, b, paddedWords[i + 2], 15, 718787259);
    b = md5ii(b, c, d, a, paddedWords[i + 9], 21, -343485551);

    a = safeAdd(a, olda);
    b = safeAdd(b, oldb);
    c = safeAdd(c, oldc);
    d = safeAdd(d, oldd);
  }

  function wordToHex(word: number): string {
    let hex = '';
    for (let i = 0; i < 4; i++) {
      hex += ((word >> (i * 8)) & 0xff).toString(16).padStart(2, '0');
    }
    return hex;
  }

  return wordToHex(a) + wordToHex(b) + wordToHex(c) + wordToHex(d);
}

// --- Main handler ---

Deno.serve(async (req: Request) => {
  // CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      status: 405,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }

  try {
    // Verify authentication
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const db = createClient(supabaseUrl, supabaseKey);

    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const { data: { user }, error: authError } = await db.auth.getUser(
      authHeader.replace('Bearer ', ''),
    );
    if (authError || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const { email } = await req.json();

    // Validate email
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return new Response(JSON.stringify({ error: 'Invalid email' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const domain = email.split('@')[1].toLowerCase();

    // SSRF protection: block private/reserved domains
    if (isBlockedDomain(domain)) {
      return new Response(JSON.stringify({ error: 'Invalid domain' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      });
    }

    const baseUrl = `https://${domain}`;

    // Check cache — use maybeSingle() so "no rows" returns null instead of an error
    const { data: cached } = await db
      .from('enrichment_cache')
      .select('result, expires_at')
      .eq('domain', domain)
      .maybeSingle();

    if (cached && new Date(cached.expires_at) > new Date()) {
      return new Response(JSON.stringify(cached.result), {
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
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

    // Gravatar lookup (isolated try-catch so failure doesn't block enrichment)
    const emailHash = md5Hex(email.trim().toLowerCase());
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
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  } catch (err) {
    // Expose the real error message so clients can diagnose failures
    const message = err instanceof Error ? err.message : String(err);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders },
    });
  }
});
