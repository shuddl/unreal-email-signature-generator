import { handleUpload } from '../../workers/src/routes/upload';

const mockR2Put = jest.fn().mockResolvedValue({});
const mockEnv = {
  ASSETS: { put: mockR2Put } as any,
  UPLOAD_SECRET: 'test-upload-secret',
  SUPABASE_URL: 'https://test.supabase.co',
  SUPABASE_SERVICE_KEY: 'test-key',
  ENVIRONMENT: 'test',
  BLOCK_CONFIGS: {} as any,
};

describe('handleUpload', () => {
  beforeEach(() => mockR2Put.mockClear());

  it('rejects requests without valid auth header', async () => {
    const req = new Request('https://worker.dev/upload', {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: new Uint8Array([1, 2, 3]),
    });
    const res = await handleUpload(req, mockEnv as any);
    expect(res.status).toBe(401);
  });

  it('rejects non-POST requests', async () => {
    const req = new Request('https://worker.dev/upload', {
      method: 'GET',
      headers: { Authorization: 'Bearer test-upload-secret' },
    });
    const res = await handleUpload(req, mockEnv as any);
    expect(res.status).toBe(405);
  });

  it('rejects request without x-filename header', async () => {
    const req = new Request('https://worker.dev/upload', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer test-upload-secret',
        'Content-Type': 'image/png',
      },
      body: new Uint8Array([137, 80, 78, 71]),
    });
    const res = await handleUpload(req, mockEnv as any);
    expect(res.status).toBe(400);
  });

  it('uploads image to R2 and returns key', async () => {
    const req = new Request('https://worker.dev/upload', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer test-upload-secret',
        'Content-Type': 'image/png',
        'x-filename': 'banners/abc-123.png',
      },
      body: new Uint8Array([137, 80, 78, 71]),
    });
    const res = await handleUpload(req, mockEnv as any);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.key).toBe('banners/abc-123.png');
    expect(mockR2Put).toHaveBeenCalledTimes(1);
    expect(mockR2Put).toHaveBeenCalledWith(
      'banners/abc-123.png',
      expect.anything(),
      expect.objectContaining({ httpMetadata: { contentType: 'image/png' } })
    );
  });
});
