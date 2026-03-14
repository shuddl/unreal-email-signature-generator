// ─── Org Role Types ─────────────────────────────────────────────────────────

export type OrgRole = 'owner' | 'org_admin' | 'dept_admin' | 'member';

export const ORG_ROLE_LABELS: Record<OrgRole, string> = {
  owner: 'Owner',
  org_admin: 'Org Admin',
  dept_admin: 'Dept Admin',
  member: 'Member',
};

// ─── Organization ───────────────────────────────────────────────────────────

export interface OrganizationRecord {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  brandKit: BrandKit | null;
  plan: 'business' | 'enterprise' | null;
  createdAt: string;
}

// ─── Department ─────────────────────────────────────────────────────────────

export interface DepartmentRecord {
  id: string;
  orgId: string;
  name: string;
  createdAt: string;
}

// ─── Member ─────────────────────────────────────────────────────────────────

export interface OrgMemberRecord {
  id: string;
  orgId: string;
  userId: string;
  departmentId: string | null;
  role: OrgRole;
  email: string;
  displayName: string | null;
  signatureId: string | null;
  isActive: boolean;
  joinedAt: string;
}

// ─── Brand Kit ──────────────────────────────────────────────────────────────

export interface BrandKit {
  lockedFields?: {
    logo?: { url: string; locked: boolean };
    disclaimer?: { text: string; locked: boolean };
    companyName?: { value: string; locked: boolean };
  };
  allowedColors?: {
    primary?: string[];
    secondary?: string[];
    accent?: string[];
  };
  allowedFonts?: string[];
  requiredBlocks?: string[];
  prohibitedBlocks?: string[];
  requiredSocial?: string[];
  bannerApprovalRequired?: boolean;
  customCtaAllowed?: boolean;
  approvedCtaOptions?: { text: string; url: string }[];
}

// ─── Invite ─────────────────────────────────────────────────────────────────

export interface CreateInviteInput {
  email: string;
  role: OrgRole;
  departmentId?: string;
}

// ─── Compliance Stats ───────────────────────────────────────────────────────

export interface ComplianceStats {
  totalMembers: number;
  activeMembers: number;
  adoptionRate: number;
  staleSignatures: number;
  missingSignatures: number;
}
