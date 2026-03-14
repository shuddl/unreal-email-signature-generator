export type CopyStyle = 'urgency' | 'benefit' | 'social_proof' | 'curiosity';

export interface CopyVariant {
  headline: string;
  subtext: string;
  cta: string;
}

export const STYLE_DESCRIPTIONS: Record<CopyStyle, string> = {
  urgency: 'create urgency and scarcity — time-sensitive, fear of missing out, limited time',
  benefit:
    'emphasize key benefits and value — what the reader gains, outcome-focused, positive transformation',
  social_proof:
    'leverage social proof — trusted by many, proven results, community validation, credibility',
  curiosity: 'spark curiosity — intriguing question, mystery, surprising stat, tease the answer',
};

export const VALID_COPY_STYLES: CopyStyle[] = [
  'urgency',
  'benefit',
  'social_proof',
  'curiosity',
];

export function isValidCopyStyle(value: unknown): value is CopyStyle {
  return typeof value === 'string' && VALID_COPY_STYLES.includes(value as CopyStyle);
}

export function isValidBannerId(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return uuidRe.test(value);
}

export function buildCopyPrompt(goal: string, audience: string, style: CopyStyle): string {
  const styleDesc = STYLE_DESCRIPTIONS[style];
  return [
    'Generate email banner ad copy for a professional email signature banner.',
    `Goal: ${goal}`,
    `Target audience: ${audience}`,
    `Copy style: ${styleDesc}`,
    '',
    'Return ONLY valid JSON with exactly this shape:',
    '{ "variants": [{ "headline": string, "subtext": string, "cta": string }, ...] }',
    '',
    'Rules:',
    '- Generate exactly 3 variants.',
    '- Each variant must have a distinct approach or angle.',
    '- headline: max 8 words, punchy and direct.',
    '- subtext: max 15 words, supports the headline with detail or proof.',
    '- cta: max 4 words, action verb first (e.g. "Get Started Free").',
    '- No emojis, no placeholder text, no markdown — return raw JSON only.',
  ].join('\n');
}

export function parseAndNormalizeVariants(raw: string): CopyVariant[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw.trim());
  } catch {
    throw new Error('invalid_json');
  }

  if (!parsed || typeof parsed !== 'object' || !('variants' in parsed)) {
    throw new Error('invalid_variants_structure');
  }

  const variantsRaw = (parsed as { variants?: unknown }).variants;
  if (!Array.isArray(variantsRaw) || variantsRaw.length === 0) {
    throw new Error('invalid_variants_structure');
  }

  return variantsRaw.slice(0, 3).map((variant) => {
    if (!variant || typeof variant !== 'object') {
      return { headline: '', subtext: '', cta: '' };
    }

    const record = variant as Partial<CopyVariant>;
    return {
      headline: String(record.headline ?? '').trim().slice(0, 80),
      subtext: String(record.subtext ?? '').trim().slice(0, 150),
      cta: String(record.cta ?? '').trim().slice(0, 40),
    };
  });
}
