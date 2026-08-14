// Response shape of the check-deliverability edge function, mirrored
// client-side. Keep in sync with supabase/functions/check-deliverability.

export interface SpfCheck {
  found: boolean;
  record: string | null;
  allMechanism: 'hardfail' | 'softfail' | 'neutral' | 'pass-all' | 'missing' | null;
  lookupCount: number;
  multipleRecords: boolean;
}

export interface DmarcCheck {
  found: boolean;
  record: string | null;
  policy: 'none' | 'quarantine' | 'reject' | null;
  hasRua: boolean;
  pct: number;
}

export interface DkimCheck {
  found: boolean;
  selectors: string[];
  checked: string[];
}

export interface MxCheck {
  found: boolean;
  hosts: string[];
}

export interface BimiCheck {
  found: boolean;
}

export interface DeliverabilityReport {
  domain: string;
  checkedAt: string;
  mx: MxCheck;
  spf: SpfCheck;
  dkim: DkimCheck;
  dmarc: DmarcCheck;
  bimi: BimiCheck;
}

export type DeliverabilityGrade = 'A' | 'B' | 'C' | 'D' | 'F';

export interface Recommendation {
  severity: 'critical' | 'important' | 'nice-to-have';
  title: string;
  detail: string;
}

export interface DeliverabilityScore {
  score: number; // 0–100
  grade: DeliverabilityGrade;
  recommendations: Recommendation[];
}
