import type { VersionRecord } from '../../lib/types/template';

describe('VersionRecord type', () => {
  it('should accept a valid version record', () => {
    const record: VersionRecord = {
      id: 'ver-1',
      signatureId: 'sig-1',
      version: 1,
      config: {
        layout: 'vertical',
        blocks: [],
        styles: {
          primaryColor: '#000',
          secondaryColor: '#666',
          fontFamily: 'Arial',
          fontSize: 14,
          lineHeight: 1.4,
          linkColor: '#00F',
          maxWidth: 600,
        },
      },
      html: '<div>test</div>',
      changeSummary: 'Initial version',
      createdAt: '2026-01-01T00:00:00Z',
    };
    expect(record.id).toBe('ver-1');
    expect(record.version).toBe(1);
  });

  it('should allow null html and changeSummary', () => {
    const record: VersionRecord = {
      id: 'ver-2',
      signatureId: 'sig-1',
      version: 2,
      config: {
        layout: 'horizontal',
        blocks: [],
        styles: {
          primaryColor: '#000',
          secondaryColor: '#666',
          fontFamily: 'Arial',
          fontSize: 14,
          lineHeight: 1.4,
          linkColor: '#00F',
          maxWidth: 600,
        },
      },
      html: null,
      changeSummary: null,
      createdAt: '2026-01-01T00:00:00Z',
    };
    expect(record.html).toBeNull();
    expect(record.changeSummary).toBeNull();
  });
});
