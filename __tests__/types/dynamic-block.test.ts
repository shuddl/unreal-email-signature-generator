import type {
  DynamicBlockRecord,
  DynamicBlockType,
  QrCodeConfig,
  CountdownConfig,
  QrType,
} from '../../lib/types/dynamic-block';
import { DYNAMIC_BLOCK_TYPES, QR_TYPES, QR_ERROR_CORRECTIONS } from '../../lib/types/dynamic-block';

describe('DynamicBlock types', () => {
  it('exports DYNAMIC_BLOCK_TYPES with correct values', () => {
    expect(DYNAMIC_BLOCK_TYPES).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ value: 'qr_code' }),
        expect.objectContaining({ value: 'countdown' }),
      ])
    );
  });

  it('exports QR_TYPES with url, vcard, text', () => {
    const values = QR_TYPES.map((t) => t.value);
    expect(values).toEqual(['url', 'vcard', 'text']);
  });

  it('exports QR_ERROR_CORRECTIONS', () => {
    const values = QR_ERROR_CORRECTIONS.map((e) => e.value);
    expect(values).toEqual(['L', 'M', 'Q', 'H']);
  });

  it('DynamicBlockRecord fields are correctly typed', () => {
    const record: DynamicBlockRecord = {
      id: 'abc-123',
      userId: 'user-1',
      signatureId: null,
      blockType: 'qr_code',
      config: {
        data: 'https://example.com',
        qrType: 'url',
        size: 200,
        foregroundColor: '#000000',
        backgroundColor: '#FFFFFF',
        errorCorrection: 'M',
      },
      cacheTtl: 300,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    };
    expect(record.blockType).toBe('qr_code');
  });
});
