import { SignatureConfig, SignatureBlock, GlobalStyles } from '../../lib/html-generator/types';

// ─── Shared Styles ───────────────────────────────────────────────────────────

export const defaultStyles: GlobalStyles = {
  primaryColor: '#0A1628',
  secondaryColor: '#64748B',
  fontFamily: 'Arial, Helvetica, sans-serif',
  fontSize: 14,
  lineHeight: 1.4,
  linkColor: '#2563EB',
  maxWidth: 600,
};

// ─── Representative Blocks ───────────────────────────────────────────────────

export const representativeBlocks: SignatureBlock[] = [
  {
    id: '1',
    type: 'identity',
    enabled: true,
    order: 0,
    config: { fullName: 'Spencer Steliga', title: 'CEO', company: 'Shuddl' },
  },
  {
    id: '2',
    type: 'headshot',
    enabled: true,
    order: 1,
    config: { imageUrl: 'https://cdn.example.com/photo.jpg', shape: 'circle', size: 80 },
  },
  {
    id: '3',
    type: 'contact',
    enabled: true,
    order: 2,
    config: { phone: '+1 555-0123', email: 'spencer@shuddl.com' },
  },
  {
    id: '4',
    type: 'social',
    enabled: true,
    order: 3,
    config: {
      links: [{ platform: 'linkedin', url: 'https://linkedin.com/in/test' }],
      iconSize: 20,
    },
  },
  {
    id: '5',
    type: 'logo',
    enabled: true,
    order: 4,
    config: { imageUrl: 'https://cdn.example.com/logo.png', width: 120 },
  },
  {
    id: '6',
    type: 'cta_button',
    enabled: true,
    order: 5,
    config: { text: 'Book a Call', url: 'https://cal.com/test', backgroundColor: '#2563EB' },
  },
  { id: '7', type: 'divider', enabled: true, order: 6, config: { style: 'line' } },
  { id: '8', type: 'disclaimer', enabled: true, order: 7, config: { text: 'Confidential.' } },
];

// ─── Per-Layout Configs ──────────────────────────────────────────────────────

export const verticalConfig: SignatureConfig = {
  layout: 'vertical',
  blocks: representativeBlocks,
  styles: defaultStyles,
};
export const horizontalConfig: SignatureConfig = {
  layout: 'horizontal',
  blocks: representativeBlocks,
  styles: defaultStyles,
};
export const hybridConfig: SignatureConfig = {
  layout: 'hybrid',
  blocks: representativeBlocks,
  styles: defaultStyles,
};
export const twoColumnConfig: SignatureConfig = {
  layout: 'two_column',
  blocks: representativeBlocks,
  styles: defaultStyles,
};
export const cardConfig: SignatureConfig = {
  layout: 'card',
  blocks: representativeBlocks,
  styles: defaultStyles,
};
