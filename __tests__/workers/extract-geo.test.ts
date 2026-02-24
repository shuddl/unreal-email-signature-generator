import { extractGeo } from '../../workers/src/utils/extract-geo';

describe('extractGeo', () => {
  it('extracts country and city from CF headers', () => {
    const headers = new Headers({
      'CF-IPCountry': 'US',
      'CF-IPCity': 'San Francisco',
    });
    const result = extractGeo(headers);
    expect(result.country).toBe('US');
    expect(result.city).toBe('San Francisco');
  });

  it('returns null for missing headers', () => {
    const headers = new Headers();
    const result = extractGeo(headers);
    expect(result.country).toBeNull();
    expect(result.city).toBeNull();
  });

  it('handles country only (no city)', () => {
    const headers = new Headers({
      'CF-IPCountry': 'GB',
    });
    const result = extractGeo(headers);
    expect(result.country).toBe('GB');
    expect(result.city).toBeNull();
  });
});
