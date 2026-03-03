export interface SocialLink {
  platform: string;
  url: string;
}

export interface IndividualEnrichment {
  fullName: string | null;
  headshotUrl: string | null;
  email: string;
  confidence: Record<string, number>;
}

export interface CompanyEnrichment {
  name: string | null;
  description: string | null;
  logoUrl: string | null;
  website: string;
  socialLinks: SocialLink[];
  brandColors: {
    primary: string | null;
    secondary: string | null;
  };
  phone: string | null;
  address: string | null;
  confidence: Record<string, number>;
}

export interface EnrichmentResult {
  individual: IndividualEnrichment;
  company: CompanyEnrichment;
  cachedAt: string;
}
