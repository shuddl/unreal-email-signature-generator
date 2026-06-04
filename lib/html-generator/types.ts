// ─── Block & Layout Type Unions ──────────────────────────────────────────────

export type BlockType =
  | 'identity'
  | 'contact'
  | 'social'
  | 'logo'
  | 'headshot'
  | 'cta_button'
  | 'banner'
  | 'announcement'
  | 'divider'
  | 'disclaimer'
  | 'meeting_scheduler'
  | 'qr_code'
  | 'video_thumbnail'
  | 'testimonial'
  | 'countdown'
  | 'app_download'
  | 'green_dot';

export type LayoutType = 'horizontal' | 'vertical' | 'hybrid' | 'two_column' | 'card';

// ─── Core Configuration Interfaces ──────────────────────────────────────────

export interface SignatureBlock {
  id: string;
  type: BlockType;
  enabled: boolean;
  order: number;
  config: Record<string, unknown>;
}

export interface GlobalStyles {
  primaryColor: string;
  secondaryColor: string;
  fontFamily: string;
  fontSize: number;
  lineHeight: number;
  linkColor: string;
  maxWidth: number;
}

export interface TrackingConfig {
  signatureId: string;
  workerBaseUrl: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  enablePixel: boolean;
  enableLinkWrapping: boolean;
}

export interface SignatureConfig {
  layout: LayoutType;
  blocks: SignatureBlock[];
  styles: GlobalStyles;
  tracking?: TrackingConfig;
  /**
   * When true, the user has explicitly opted out of tracking. ensureSignatureTracking
   * will strip any tracking config and never re-inject the default pixel/link wrapping.
   */
  trackingOptOut?: boolean;
}

// ─── Output Types ───────────────────────────────────────────────────────────

export interface TrackedLink {
  shortCode: string;
  destinationUrl: string;
  label?: string;
}

export interface TrackedHTML {
  html: string;
  trackedLinks: TrackedLink[];
}

// ─── Renderer & Composer Types ──────────────────────────────────────────────

export type BlockRenderer = (block: SignatureBlock, styles: GlobalStyles) => string;

export type LayoutComposer = (renderedBlocks: RenderedBlock[], styles: GlobalStyles) => string;

export interface RenderedBlock {
  id: string;
  type: BlockType;
  html: string;
}

// ─── Per-Block Config Interfaces ────────────────────────────────────────────

export interface IdentityBlockConfig {
  fullName: string;
  title?: string;
  company?: string;
  pronouns?: string;
  credentials?: string;
  nameColor?: string;
  titleColor?: string;
  companyColor?: string;
}

export interface ContactBlockConfig {
  phone?: string;
  email?: string;
  address?: string;
  fax?: string;
  website?: string;
  layout?: 'horizontal' | 'vertical';
  showIcons?: boolean;
  iconColor?: string;
  divider?: string;
}

export interface SocialBlockConfig {
  links: {
    platform: string;
    url: string;
  }[];
  iconStyle?: 'filled' | 'outline' | 'rounded' | 'brand-color' | 'monochrome';
  iconSize?: number;
  iconColor?: string;
  spacing?: number;
  layout?: 'row' | 'grid';
}

export interface LogoBlockConfig {
  /** The static logo image (also the MSO/Outlook fallback when animated). */
  imageUrl: string;
  /** Animated GIF URL. When set (and animationMode !== 'static'), capable
   *  clients get the GIF and Outlook gets the static fallback. */
  animatedImageUrl?: string;
  /** Explicit MSO/Outlook static image. Defaults to imageUrl. */
  staticFallbackUrl?: string;
  /** DB id of the AnimatedAsset this logo was generated from. */
  assetId?: string;
  /** 'animated' (default when animatedImageUrl set) or 'static' to force the
   *  static image even when an animated asset exists. */
  animationMode?: 'animated' | 'static';
  linkUrl?: string;
  width?: number;
  height?: number;
  altText?: string;
}

export interface HeadshotBlockConfig {
  imageUrl: string;
  shape?: 'circle' | 'rounded-square' | 'square';
  size?: number;
  borderColor?: string;
  borderWidth?: number;
  altText?: string;
}

export interface CtaButtonBlockConfig {
  text: string;
  url: string;
  backgroundColor?: string;
  textColor?: string;
  borderRadius?: number;
  paddingX?: number;
  paddingY?: number;
  iconUrl?: string;
}

export interface BannerBlockConfig {
  /** The image src used in installed HTML — the worker `/b/:id` serve URL. */
  imageUrl: string;
  /** The banner this block was assigned from (drives worker resolution). */
  bannerId?: string;
  /** The original static asset URL, retained for in-app preview only. */
  sourceImageUrl?: string;
  linkUrl?: string;
  altText?: string;
  width?: number;
  height?: number;
}

export interface AnnouncementBlockConfig {
  text: string;
  backgroundColor?: string;
  textColor?: string;
  linkUrl?: string;
  linkText?: string;
  icon?: string;
}

export interface DividerBlockConfig {
  style?: 'line' | 'dots' | 'gradient' | 'space';
  color?: string;
  thickness?: number;
  width?: string;
}

export interface DisclaimerBlockConfig {
  text: string;
  fontSize?: number;
  color?: string;
  maxWidth?: number;
}

export interface MeetingSchedulerBlockConfig {
  bookingUrl: string;
  buttonText?: string;
  backgroundColor?: string;
  textColor?: string;
  platform?: 'calendly' | 'cal' | 'google';
}

export interface QrCodeBlockConfig {
  dataUrl: string;
  size?: number;
  foregroundColor?: string;
  backgroundColor?: string;
  altText?: string;
}

export interface VideoThumbnailBlockConfig {
  videoUrl: string;
  thumbnailUrl: string;
  width?: number;
  height?: number;
  altText?: string;
}

export interface TestimonialBlockConfig {
  quote: string;
  author: string;
  company?: string;
  starRating?: number;
  quoteColor?: string;
  authorColor?: string;
}

export interface CountdownBlockConfig {
  imageUrl: string;
  targetDate: string;
  label?: string;
  altText?: string;
}

export interface AppDownloadBlockConfig {
  appStoreUrl?: string;
  playStoreUrl?: string;
  appStoreBadgeUrl?: string;
  playStoreBadgeUrl?: string;
  badgeHeight?: number;
}

export interface GreenDotBlockConfig {
  color?: 'green' | 'amber' | 'red';
  label?: string;
  linkUrl?: string;
}
