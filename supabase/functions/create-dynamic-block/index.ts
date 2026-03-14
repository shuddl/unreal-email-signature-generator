import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { getRequiredEnv, isMissingEnvError } from '../_shared/env.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST',
  'Access-Control-Allow-Headers': 'authorization, content-type',
};

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const VALID_BLOCK_TYPES = ['qr_code', 'countdown'] as const;
type BlockType = (typeof VALID_BLOCK_TYPES)[number];

const VALID_QR_TYPES = ['url', 'vcard', 'text'] as const;
const VALID_ERROR_CORRECTIONS = ['L', 'M', 'Q', 'H'] as const;

// --- Validation helpers ---

function validateQrCodeConfig(config: Record<string, unknown>): string | null {
  // Required: data (string, max 2000 chars)
  if (!config.data || typeof config.data !== 'string' || config.data.trim().length === 0) {
    return 'config.data is required and must be a non-empty string';
  }
  if (config.data.length > 2000) {
    return 'config.data must be 2000 characters or less';
  }

  // Required: qrType (url | vcard | text)
  if (!config.qrType || typeof config.qrType !== 'string') {
    return 'config.qrType is required';
  }
  if (!(VALID_QR_TYPES as readonly string[]).includes(config.qrType)) {
    return `config.qrType must be one of: ${VALID_QR_TYPES.join(', ')}`;
  }

  // If qrType is url, validate protocol
  if (config.qrType === 'url') {
    try {
      const parsed = new URL(config.data);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        return 'config.data must use http or https protocol when qrType is url';
      }
    } catch {
      return 'config.data must be a valid URL when qrType is url';
    }
  }

  // Optional: size (50-1000)
  if (config.size != null) {
    if (typeof config.size !== 'number' || config.size < 50 || config.size > 1000) {
      return 'config.size must be a number between 50 and 1000';
    }
  }

  // Optional: foregroundColor, backgroundColor (strings)
  if (config.foregroundColor != null && typeof config.foregroundColor !== 'string') {
    return 'config.foregroundColor must be a string';
  }
  if (config.backgroundColor != null && typeof config.backgroundColor !== 'string') {
    return 'config.backgroundColor must be a string';
  }

  // Optional: errorCorrection (L/M/Q/H)
  if (config.errorCorrection != null) {
    if (
      typeof config.errorCorrection !== 'string' ||
      !(VALID_ERROR_CORRECTIONS as readonly string[]).includes(config.errorCorrection)
    ) {
      return `config.errorCorrection must be one of: ${VALID_ERROR_CORRECTIONS.join(', ')}`;
    }
  }

  return null;
}

function validateCountdownConfig(config: Record<string, unknown>): string | null {
  // Required: targetDate (valid ISO date)
  if (!config.targetDate || typeof config.targetDate !== 'string') {
    return 'config.targetDate is required and must be a string';
  }
  const parsed = new Date(config.targetDate);
  if (isNaN(parsed.getTime())) {
    return 'config.targetDate must be a valid ISO date';
  }

  // Optional: label, expiredText (strings)
  if (config.label != null && typeof config.label !== 'string') {
    return 'config.label must be a string';
  }
  if (config.expiredText != null && typeof config.expiredText !== 'string') {
    return 'config.expiredText must be a string';
  }

  // Optional: backgroundColor, textColor, accentColor (strings)
  if (config.backgroundColor != null && typeof config.backgroundColor !== 'string') {
    return 'config.backgroundColor must be a string';
  }
  if (config.textColor != null && typeof config.textColor !== 'string') {
    return 'config.textColor must be a string';
  }
  if (config.accentColor != null && typeof config.accentColor !== 'string') {
    return 'config.accentColor must be a string';
  }

  // Optional: width (200-800)
  if (config.width != null) {
    if (typeof config.width !== 'number' || config.width < 200 || config.width > 800) {
      return 'config.width must be a number between 200 and 800';
    }
  }

  // Optional: height (40-200)
  if (config.height != null) {
    if (typeof config.height !== 'number' || config.height < 40 || config.height > 200) {
      return 'config.height must be a number between 40 and 200';
    }
  }

  return null;
}

function validateConfig(blockType: BlockType, config: Record<string, unknown>): string | null {
  if (blockType === 'qr_code') return validateQrCodeConfig(config);
  if (blockType === 'countdown') return validateCountdownConfig(config);
  return `Unsupported block_type: ${blockType}`;
}

// --- Default cache TTLs per block type ---

const DEFAULT_CACHE_TTL: Record<BlockType, number> = {
  qr_code: 86400, // QR codes are static — 24 hours
  countdown: 60, // Countdowns change frequently — 1 minute
};

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

// --- Main handler ---

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return json({ error: 'Method not allowed', code: 'METHOD_NOT_ALLOWED' }, 405);
  }

  try {
    const { SUPABASE_URL: supabaseUrl, SUPABASE_ANON_KEY: supabaseAnonKey } = getRequiredEnv([
      'SUPABASE_URL',
      'SUPABASE_ANON_KEY',
    ] as const);

    const authHeader = req.headers.get('authorization');
    if (!authHeader) {
      return json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
    }

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const {
      data: { user },
      error: authError,
    } = await userClient.auth.getUser();
    if (authError || !user) {
      return json({ error: 'Unauthorized', code: 'UNAUTHORIZED' }, 401);
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return json({ error: 'Invalid request body', code: 'INVALID_BODY' }, 400);
    }

    // Normalize: accept both camelCase and snake_case payloads
    const block_type = body.block_type ?? body.blockType;
    const config = body.config;
    const signature_id = body.signature_id ?? body.signatureId;
    const cache_ttl = body.cache_ttl ?? body.cacheTtl;

    // Validate block_type
    if (!block_type || !(VALID_BLOCK_TYPES as readonly string[]).includes(block_type)) {
      return json(
        {
          error: `block_type must be one of: ${VALID_BLOCK_TYPES.join(', ')}`,
          code: 'INVALID_BLOCK_TYPE',
        },
        400
      );
    }

    // Validate config object
    if (!config || typeof config !== 'object' || Array.isArray(config)) {
      return json({ error: 'config must be a JSON object', code: 'INVALID_CONFIG' }, 400);
    }

    const configError = validateConfig(block_type as BlockType, config);
    if (configError) {
      return json({ error: configError, code: 'INVALID_CONFIG' }, 400);
    }

    // Validate optional signature_id (UUID format)
    if (signature_id != null && typeof signature_id === 'string') {
      if (!UUID_RE.test(signature_id)) {
        return json({ error: 'Invalid signature_id', code: 'INVALID_SIGNATURE_ID' }, 400);
      }
    }

    // Validate optional cache_ttl (positive integer)
    let resolvedTtl = DEFAULT_CACHE_TTL[block_type as BlockType];
    if (cache_ttl != null) {
      if (typeof cache_ttl !== 'number' || !Number.isInteger(cache_ttl) || cache_ttl < 0) {
        return json(
          { error: 'cache_ttl must be a non-negative integer', code: 'INVALID_CACHE_TTL' },
          400
        );
      }
      resolvedTtl = cache_ttl;
    }

    // Insert into dynamic_blocks
    const { data: block, error: insertError } = await userClient
      .from('dynamic_blocks')
      .insert({
        user_id: user.id,
        signature_id: signature_id ?? null,
        block_type,
        config,
        cache_ttl: resolvedTtl,
      })
      .select()
      .single();

    if (insertError || !block) {
      return json(
        { error: 'Failed to create dynamic block', code: 'DYNAMIC_BLOCK_CREATE_FAILED' },
        500
      );
    }

    return json(block as Record<string, unknown>, 201);
  } catch (err) {
    if (isMissingEnvError(err)) {
      return json(
        {
          error: 'Server configuration error',
          code: 'MISSING_ENV',
          missing: err.keys,
        },
        500
      );
    }
    console.error('create-dynamic-block error:', err);
    return json({ error: 'Internal error', code: 'INTERNAL_ERROR' }, 500);
  }
});
