const STYLE_MODIFIERS: Record<string, string> = {
  professional:
    'clean corporate design, muted colors, modern typography, polished business aesthetic',
  creative: 'vibrant colors, dynamic shapes, artistic flair, eye-catching visual composition',
  minimal: 'simple and understated, plenty of whitespace, subtle elegance, refined design',
  bold: 'high contrast, strong typography, impactful visuals, striking color palette',
  playful: 'fun and energetic, bright colors, playful elements, friendly and approachable',
};

/**
 * Builds an optimized DALL-E prompt from user input, style preset, and dimensions.
 * The prompt is designed to produce email-appropriate banner images.
 */
export function buildBannerPrompt(
  userPrompt: string,
  stylePreset: string,
  dimensions: string
): string {
  const trimmed = userPrompt.trim();
  const [width, height] = dimensions.split('x');
  const style = STYLE_MODIFIERS[stylePreset] ?? STYLE_MODIFIERS.professional;

  return [
    `Create an email signature banner image (${width}x${height} pixels).`,
    `Theme: ${trimmed}.`,
    `Style: ${style}.`,
    'The image should be suitable for an email signature banner.',
    'No text in the image unless specifically requested.',
    'High quality, flat design, web-optimized.',
  ].join(' ');
}
