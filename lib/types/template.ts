import type { SignatureConfig } from '../html-generator/types';

export type TemplateCategory = 'professional' | 'creative' | 'minimal' | 'bold';

export interface Template {
  id: string;
  name: string;
  category: TemplateCategory;
  industry: string | null;
  config: SignatureConfig;
  previewUrl: string | null;
  isPremium: boolean;
  sortOrder: number;
}

export type UserPlan = 'free' | 'pro' | 'business' | 'enterprise';

export interface VersionRecord {
  id: string;
  signatureId: string;
  version: number;
  config: SignatureConfig;
  html: string | null;
  changeSummary: string | null;
  createdAt: string;
}
