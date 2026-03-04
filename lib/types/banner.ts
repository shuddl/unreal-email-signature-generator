export type BannerStatus = 'active' | 'scheduled' | 'expired' | 'draft' | 'pending_approval';

export interface BannerCopyVariant {
  headline: string;
  subtext: string;
  cta: string;
}

export type BannerCopyStyle = 'urgency' | 'benefit' | 'social_proof' | 'curiosity';

export const COPY_STYLES: { value: BannerCopyStyle; label: string; description: string }[] = [
  { value: 'urgency', label: 'Urgency', description: 'Time-sensitive, fear of missing out' },
  { value: 'benefit', label: 'Benefit', description: 'Emphasize value and outcomes' },
  { value: 'social_proof', label: 'Social Proof', description: 'Trusted by many, proven results' },
  { value: 'curiosity', label: 'Curiosity', description: 'Spark intrigue and mystery' },
];

export type StylePreset = 'professional' | 'creative' | 'minimal' | 'bold' | 'playful';

export type BannerDimension = '600x200' | '600x100' | '600x300';

export type ABVariant = 'A' | 'B';

export interface BannerRecord {
  id: string;
  prompt: string;
  stylePreset: StylePreset;
  imageUrl: string;
  thumbnailUrl: string | null;
  dimensions: BannerDimension;
  linkUrl: string | null;
  altText: string | null;
  isActive: boolean;
  abVariant: ABVariant | null;
  abTestId: string | null;
  impressions: number;
  clicks: number;
  status: BannerStatus;
  signatureId: string | null;
  createdAt: string;
  // AI-generated copy fields (added in migration 20260304000004_banner_copy)
  copyHeadline: string | null;
  copySubtext: string | null;
  copyCta: string | null;
  copyVariants: BannerCopyVariant[] | null;
}

export interface GenerateOptions {
  stylePreset: StylePreset;
  dimensions: BannerDimension;
  signatureId?: string;
  linkUrl?: string;
}

export const STYLE_PRESETS: { value: StylePreset; label: string; description: string }[] = [
  { value: 'professional', label: 'Professional', description: 'Clean corporate design' },
  { value: 'creative', label: 'Creative', description: 'Vibrant colors and dynamic shapes' },
  { value: 'minimal', label: 'Minimal', description: 'Simple and understated' },
  { value: 'bold', label: 'Bold', description: 'High contrast and strong typography' },
  { value: 'playful', label: 'Playful', description: 'Fun and energetic' },
];

export const BANNER_DIMENSIONS: { value: BannerDimension; label: string }[] = [
  { value: '600x200', label: 'Standard (600x200)' },
  { value: '600x100', label: 'Compact (600x100)' },
  { value: '600x300', label: 'Tall (600x300)' },
];
