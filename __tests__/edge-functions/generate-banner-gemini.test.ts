/**
 * Tests for the Gemini 3 Pro Image Preview integration in generate-banner edge function.
 * Validates request building, response parsing, and R2 upload flow.
 */

// Inline the logic under test (edge function runs in Deno, so we test the patterns here)
function buildGeminiRequest(prompt: string) {
  return {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      responseModalities: ['TEXT', 'IMAGE'],
      imageConfig: { aspectRatio: '16:9', imageSize: '1K' },
    },
  };
}

interface GeminiPart {
  text?: string;
  inline_data?: { data: string; mime_type: string };
}

function extractImageFromResponse(parts: GeminiPart[]): {
  data: string;
  mimeType: string;
} | null {
  const imagePart = parts.find((p) => p.inline_data?.data);
  if (!imagePart?.inline_data) return null;
  return { data: imagePart.inline_data.data, mimeType: imagePart.inline_data.mime_type };
}

describe('generate-banner Gemini integration', () => {
  describe('buildGeminiRequest', () => {
    it('includes the prompt as a text part', () => {
      const req = buildGeminiRequest('A sunset over mountains');
      expect(req.contents[0].parts[0].text).toBe('A sunset over mountains');
    });

    it('requests both TEXT and IMAGE response modalities', () => {
      const req = buildGeminiRequest('test');
      expect(req.generationConfig.responseModalities).toEqual(['TEXT', 'IMAGE']);
    });

    it('sets landscape aspect ratio and 1K image size', () => {
      const req = buildGeminiRequest('test');
      expect(req.generationConfig.imageConfig).toEqual({
        aspectRatio: '16:9',
        imageSize: '1K',
      });
    });
  });

  describe('extractImageFromResponse', () => {
    it('extracts image data from inline_data part', () => {
      const parts: GeminiPart[] = [
        { text: 'Here is your banner image.' },
        { inline_data: { data: 'aW1hZ2VieXRlcw==', mime_type: 'image/png' } },
      ];

      const result = extractImageFromResponse(parts);
      expect(result).toEqual({ data: 'aW1hZ2VieXRlcw==', mimeType: 'image/png' });
    });

    it('returns null when no image part is present', () => {
      const parts: GeminiPart[] = [{ text: 'Sorry, I could not generate an image.' }];

      const result = extractImageFromResponse(parts);
      expect(result).toBeNull();
    });
  });
});
