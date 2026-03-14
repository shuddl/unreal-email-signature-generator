export interface SignatureBlock {
  id: string;
  type: string;
  enabled: boolean;
  order: number;
  config: Record<string, unknown>;
}

export interface GlobalStyles {
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  linkColor: string;
  maxWidth: number;
}

export interface SignatureConfig {
  layout: 'horizontal' | 'vertical' | 'hybrid' | 'two_column' | 'card';
  blocks: SignatureBlock[];
  styles: GlobalStyles;
}

export interface AgentProfileFields {
  roleTitle?: string;
  tone?: string;
  primaryOffer?: string;
  brandVoice?: string;
}

export interface ParseBodyError {
  error: string;
  code: string;
  status: number;
}

export interface ParsedGeneratePayload {
  brief: string;
  agentProfile?: AgentProfileFields;
}

export function parseGeneratePayload(body: unknown): ParsedGeneratePayload | ParseBodyError {
  if (typeof body !== 'object' || body === null) {
    return {
      error: 'brief must be at least 10 characters',
      code: 'INVALID_BRIEF',
      status: 400,
    };
  }

  const briefValue = (body as Record<string, unknown>).brief;
  if (typeof briefValue !== 'string' || briefValue.trim().length < 10) {
    return {
      error: 'brief must be at least 10 characters',
      code: 'INVALID_BRIEF',
      status: 400,
    };
  }

  const agentProfileValue = (body as Record<string, unknown>).agentProfile;
  const agentProfile =
    typeof agentProfileValue === 'object' && agentProfileValue !== null
      ? (agentProfileValue as AgentProfileFields)
      : undefined;

  return {
    brief: briefValue.trim(),
    agentProfile,
  };
}

export function normalizeClaudeJsonText(text: string): string {
  let normalized = text.trim();
  if (normalized.startsWith('```')) {
    normalized = normalized
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/, '')
      .trim();
  }
  return normalized;
}

export function parseGeneratedConfig(rawText: string): SignatureConfig | null {
  try {
    return JSON.parse(normalizeClaudeJsonText(rawText)) as SignatureConfig;
  } catch {
    return null;
  }
}

export function hasRequiredConfigShape(value: unknown): value is SignatureConfig {
  if (typeof value !== 'object' || value === null) {
    return false;
  }

  const config = value as Record<string, unknown>;
  if (typeof config.layout !== 'string') {
    return false;
  }
  if (!Array.isArray(config.blocks) || config.blocks.length === 0) {
    return false;
  }
  if (typeof config.styles !== 'object' || config.styles === null) {
    return false;
  }

  return true;
}

export function ensureLineHeight(config: SignatureConfig): SignatureConfig {
  const lineHeight =
    typeof config.styles.lineHeight === 'number' && config.styles.lineHeight > 0
      ? config.styles.lineHeight
      : 1.4;

  return {
    ...config,
    styles: {
      ...config.styles,
      lineHeight,
    },
  };
}
