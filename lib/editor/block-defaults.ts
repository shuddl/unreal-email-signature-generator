import type { BlockType, SignatureBlock } from '../html-generator/types';

// ─── Block Metadata Types ────────────────────────────────────────────────────

export interface BlockMeta {
  label: string;
  icon: string;
  category: 'essential' | 'actions' | 'content' | 'utility';
}

// ─── ID Generation ───────────────────────────────────────────────────────────

let counter = 0;

function generateId(): string {
  counter += 1;
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8);
  return `block_${timestamp}_${random}_${counter}`;
}

// ─── Default Config Factories ────────────────────────────────────────────────

const DEFAULT_CONFIGS: Record<BlockType, () => Record<string, unknown>> = {
  identity: () => ({
    fullName: '',
    title: '',
    company: '',
  }),

  contact: () => ({
    email: '',
    phone: '',
    layout: 'horizontal',
    showIcons: true,
  }),

  social: () => ({
    links: [],
    iconStyle: 'filled',
    iconSize: 24,
    spacing: 8,
  }),

  logo: () => ({
    imageUrl: '',
    width: 120,
  }),

  headshot: () => ({
    imageUrl: '',
    shape: 'circle',
    size: 80,
  }),

  cta_button: () => ({
    text: 'Book a Call',
    url: '',
    backgroundColor: '#2563EB',
    textColor: '#FFFFFF',
    borderRadius: 4,
    paddingX: 24,
    paddingY: 10,
  }),

  banner: () => ({
    imageUrl: '',
    width: 600,
  }),

  announcement: () => ({
    text: '',
    backgroundColor: '#F0F9FF',
    textColor: '#1E40AF',
  }),

  divider: () => ({
    style: 'line',
    color: '#E2E8F0',
    thickness: 1,
    width: '100%',
  }),

  disclaimer: () => ({
    text: '',
    fontSize: 11,
    color: '#94A3B8',
  }),

  meeting_scheduler: () => ({
    bookingUrl: '',
    buttonText: 'Schedule a Meeting',
    backgroundColor: '#2563EB',
    textColor: '#FFFFFF',
  }),

  qr_code: () => ({
    dataUrl: '',
    size: 100,
    foregroundColor: '#000000',
    backgroundColor: '#FFFFFF',
  }),

  video_thumbnail: () => ({
    videoUrl: '',
    thumbnailUrl: '',
    width: 320,
  }),

  testimonial: () => ({
    quote: '',
    author: '',
  }),

  countdown: () => ({
    imageUrl: '',
    targetDate: '',
  }),

  app_download: () => ({
    appStoreUrl: '',
    playStoreUrl: '',
    badgeHeight: 40,
  }),

  green_dot: () => ({
    color: 'green',
    label: 'Available',
  }),
};

// ─── createDefaultBlock ──────────────────────────────────────────────────────

export function createDefaultBlock(type: BlockType): SignatureBlock {
  const configFactory = DEFAULT_CONFIGS[type];
  return {
    id: generateId(),
    type,
    enabled: true,
    order: 0,
    config: configFactory(),
  };
}

// ─── Block Metadata Registry ─────────────────────────────────────────────────

export const BLOCK_METADATA: Record<BlockType, BlockMeta> = {
  identity: {
    label: 'Identity',
    icon: 'account',
    category: 'essential',
  },
  contact: {
    label: 'Contact Info',
    icon: 'card-account-phone',
    category: 'essential',
  },
  social: {
    label: 'Social Links',
    icon: 'share-variant',
    category: 'essential',
  },
  logo: {
    label: 'Logo',
    icon: 'image',
    category: 'essential',
  },
  headshot: {
    label: 'Headshot',
    icon: 'account-circle',
    category: 'essential',
  },
  cta_button: {
    label: 'Call to Action',
    icon: 'cursor-default-click',
    category: 'actions',
  },
  meeting_scheduler: {
    label: 'Meeting Scheduler',
    icon: 'calendar-clock',
    category: 'actions',
  },
  app_download: {
    label: 'App Download',
    icon: 'cellphone-arrow-down',
    category: 'actions',
  },
  banner: {
    label: 'Banner',
    icon: 'image-area',
    category: 'content',
  },
  announcement: {
    label: 'Announcement',
    icon: 'bullhorn',
    category: 'content',
  },
  testimonial: {
    label: 'Testimonial',
    icon: 'format-quote-close',
    category: 'content',
  },
  video_thumbnail: {
    label: 'Video',
    icon: 'video',
    category: 'content',
  },
  divider: {
    label: 'Divider',
    icon: 'minus',
    category: 'utility',
  },
  disclaimer: {
    label: 'Disclaimer',
    icon: 'shield-alert-outline',
    category: 'utility',
  },
  green_dot: {
    label: 'Availability Status',
    icon: 'circle',
    category: 'utility',
  },
  qr_code: {
    label: 'QR Code',
    icon: 'qrcode',
    category: 'utility',
  },
  countdown: {
    label: 'Countdown',
    icon: 'timer-sand',
    category: 'utility',
  },
};
