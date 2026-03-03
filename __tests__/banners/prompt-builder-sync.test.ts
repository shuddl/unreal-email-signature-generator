/**
 * Cross-validation test ensuring the prompt builder in lib/ stays in sync
 * with the duplicated copy in the generate-banner edge function.
 *
 * Both copies must produce identical output for all input combinations.
 */
import { buildBannerPrompt } from '../../lib/banners/prompt-builder';

// Inlined copy of the edge function's STYLE_MODIFIERS + buildPrompt
// (from supabase/functions/generate-banner/index.ts:12-31)
const EDGE_STYLE_MODIFIERS: Record<string, string> = {
  professional:
    'clean corporate design, muted colors, modern typography, polished business aesthetic',
  creative: 'vibrant colors, dynamic shapes, artistic flair, eye-catching visual composition',
  minimal: 'simple and understated, plenty of whitespace, subtle elegance, refined design',
  bold: 'high contrast, strong typography, impactful visuals, striking color palette',
  playful: 'fun and energetic, bright colors, playful elements, friendly and approachable',
};

function edgeBuildPrompt(userPrompt: string, stylePreset: string, dimensions: string): string {
  const [width, height] = dimensions.split('x');
  const style = EDGE_STYLE_MODIFIERS[stylePreset] ?? EDGE_STYLE_MODIFIERS.professional;
  return [
    `Create an email signature banner image (${width}x${height} pixels).`,
    `Theme: ${userPrompt.trim()}.`,
    `Style: ${style}.`,
    'The image should be suitable for an email signature banner.',
    'No text in the image unless specifically requested.',
    'High quality, flat design, web-optimized.',
  ].join(' ');
}

describe('prompt builder sync (lib vs edge function)', () => {
  const testCases: [string, string, string][] = [
    ['A sunset over mountains', 'professional', '600x200'],
    ['Modern tech startup', 'creative', '600x100'],
    ['Elegant law firm', 'minimal', '600x300'],
    ['Sports team banner', 'bold', '600x200'],
    ['Kids birthday party', 'playful', '600x100'],
    ['Unknown style test', 'nonexistent', '600x200'],
  ];

  test.each(testCases)(
    'lib and edge produce identical output for "%s" / %s / %s',
    (prompt, style, dim) => {
      const libOutput = buildBannerPrompt(prompt, style, dim);
      const edgeOutput = edgeBuildPrompt(prompt, style, dim);
      expect(libOutput).toBe(edgeOutput);
    }
  );
});
