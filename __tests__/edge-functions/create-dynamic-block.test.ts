/**
 * Tests for create-dynamic-block edge function payload normalization.
 *
 * The edge function must accept both camelCase (from the client store)
 * and snake_case payloads, normalizing before validation.
 */

// Inline the normalization logic from the edge function so we can test it
// without a Deno runtime. This mirrors the exact logic at the top of the handler.
const VALID_BLOCK_TYPES = ['qr_code', 'countdown'] as const;

function normalizePayload(body: Record<string, unknown>) {
  return {
    block_type: (body.block_type ?? body.blockType) as string | undefined,
    config: body.config as Record<string, unknown> | undefined,
    signature_id: (body.signature_id ?? body.signatureId) as string | undefined,
    cache_ttl: (body.cache_ttl ?? body.cacheTtl) as number | undefined,
  };
}

function validateBlockType(blockType: string | undefined): string | null {
  if (!blockType || !(VALID_BLOCK_TYPES as readonly string[]).includes(blockType)) {
    return `block_type must be one of: ${VALID_BLOCK_TYPES.join(', ')}`;
  }
  return null;
}

describe('create-dynamic-block payload normalization', () => {
  it('accepts camelCase payload (blockType, signatureId)', () => {
    const payload = normalizePayload({
      blockType: 'qr_code',
      config: { data: 'https://example.com', qrType: 'url' },
      signatureId: '11111111-1111-1111-1111-111111111111',
    });

    expect(payload.block_type).toBe('qr_code');
    expect(payload.signature_id).toBe('11111111-1111-1111-1111-111111111111');
    expect(validateBlockType(payload.block_type)).toBeNull();
  });

  it('accepts snake_case payload (block_type, signature_id)', () => {
    const payload = normalizePayload({
      block_type: 'countdown',
      config: { targetDate: '2026-12-31T00:00:00Z' },
      signature_id: '22222222-2222-2222-2222-222222222222',
    });

    expect(payload.block_type).toBe('countdown');
    expect(payload.signature_id).toBe('22222222-2222-2222-2222-222222222222');
    expect(validateBlockType(payload.block_type)).toBeNull();
  });

  it('rejects invalid block type', () => {
    const payload = normalizePayload({
      blockType: 'invalid_type',
      config: {},
    });

    expect(validateBlockType(payload.block_type)).toBe(
      'block_type must be one of: qr_code, countdown'
    );
  });

  it('rejects missing block type', () => {
    const payload = normalizePayload({ config: {} });
    expect(validateBlockType(payload.block_type)).not.toBeNull();
  });

  it('prefers snake_case when both are present', () => {
    const payload = normalizePayload({
      block_type: 'countdown',
      blockType: 'qr_code',
      config: {},
    });
    // snake_case takes precedence (checked first via ??)
    expect(payload.block_type).toBe('countdown');
  });
});
