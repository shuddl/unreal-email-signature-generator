export type DynamicBlockType =
  | 'countdown'
  | 'testimonial_rotator'
  | 'meeting_scheduler'
  | 'qr_code'
  | 'video_thumb';
export type QrType = 'url' | 'vcard' | 'text';
export type QrErrorCorrection = 'L' | 'M' | 'Q' | 'H';

export interface QrCodeConfig {
  data: string;
  qrType: QrType;
  size: number;
  foregroundColor: string;
  backgroundColor: string;
  errorCorrection: QrErrorCorrection;
  logoUrl?: string | null;
}

export interface CountdownConfig {
  targetDate: string;
  label: string;
  expiredText: string;
  backgroundColor: string;
  textColor: string;
  accentColor: string;
  width: number;
  height: number;
}

export interface DynamicBlockRecord {
  id: string;
  userId: string;
  signatureId: string | null;
  blockType: DynamicBlockType;
  config: QrCodeConfig | CountdownConfig | Record<string, unknown>;
  cacheTtl: number;
  createdAt: string;
  updatedAt: string;
}

export const DYNAMIC_BLOCK_TYPES: {
  value: DynamicBlockType;
  label: string;
  description: string;
}[] = [
  {
    value: 'qr_code',
    label: 'QR Code',
    description: 'Generate QR codes for URLs, vCards, or text',
  },
  { value: 'countdown', label: 'Countdown Timer', description: 'Live countdown to a target date' },
];

export const QR_TYPES: { value: QrType; label: string }[] = [
  { value: 'url', label: 'URL' },
  { value: 'vcard', label: 'vCard (Contact)' },
  { value: 'text', label: 'Plain Text' },
];

export const QR_ERROR_CORRECTIONS: {
  value: QrErrorCorrection;
  label: string;
  description: string;
}[] = [
  { value: 'L', label: 'Low (7%)', description: 'Smallest QR, least error recovery' },
  { value: 'M', label: 'Medium (15%)', description: 'Balanced size and recovery' },
  { value: 'Q', label: 'Quartile (25%)', description: 'Good recovery, larger QR' },
  { value: 'H', label: 'High (30%)', description: 'Best recovery, largest QR' },
];
