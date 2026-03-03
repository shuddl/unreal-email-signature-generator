export interface BrandPalette {
  name: string;
  primary: string;
  secondary: string;
  link: string;
}

export const BRAND_PALETTES: BrandPalette[] = [
  { name: 'Ocean', primary: '#0EA5E9', secondary: '#64748B', link: '#0284C7' },
  { name: 'Forest', primary: '#059669', secondary: '#6B7280', link: '#047857' },
  { name: 'Sunset', primary: '#F97316', secondary: '#78716C', link: '#EA580C' },
  { name: 'Berry', primary: '#A855F7', secondary: '#6B7280', link: '#9333EA' },
  { name: 'Coral', primary: '#F43F5E', secondary: '#71717A', link: '#E11D48' },
  { name: 'Midnight', primary: '#1E293B', secondary: '#64748B', link: '#3B82F6' },
  { name: 'Gold', primary: '#D97706', secondary: '#78716C', link: '#B45309' },
  { name: 'Slate', primary: '#475569', secondary: '#94A3B8', link: '#334155' },
];

export interface EmailFont {
  label: string;
  value: string;
}

export const EMAIL_SAFE_FONTS: EmailFont[] = [
  { label: 'Arial', value: 'Arial, Helvetica, sans-serif' },
  { label: 'Georgia', value: "Georgia, 'Times New Roman', serif" },
  { label: 'Trebuchet', value: "'Trebuchet MS', Helvetica, sans-serif" },
  { label: 'Verdana', value: 'Verdana, Geneva, sans-serif' },
  { label: 'Courier', value: "'Courier New', Courier, monospace" },
  { label: 'Tahoma', value: 'Tahoma, Geneva, sans-serif' },
];
