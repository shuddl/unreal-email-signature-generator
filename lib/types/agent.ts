// ─── Agent Profile ────────────────────────────────────────────────────────────

export interface AgentProfile {
  id: string;
  userId: string;
  roleTitle: string;
  roleTemplate: 'founder' | 'coach' | 'agency' | 'recruiter';
  tone: 'direct' | 'warm' | 'minimal' | 'playful' | 'premium';
  authorityLevel: 'suggest' | 'semi-auto' | 'auto';
  workHours: { frequency: string; timezone: string };
  brandVoice: string | null;
  bannedPhrases: string[];
  icpDefinitions: Array<{ name: string; description: string }>;
  primaryOffer: string | null;
  guardrails: {
    maxSendsPerDay: number;
    requireApprovalForSignature: boolean;
    requireApprovalForCampaign: boolean;
  };
}

// ─── Agent Tasks ────────────────────────────────────────────────────────────

export type AgentTaskType =
  | 'signature_update'
  | 'campaign_draft'
  | 'variant_rollout'
  | 'brief'
  | 'experiment'
  | 'recommendation';

export type AgentTaskStatus = 'pending' | 'approved' | 'rejected' | 'completed' | 'in_progress';

export interface AgentTask {
  id: string;
  userId: string;
  type: AgentTaskType;
  title: string;
  description: string | null;
  status: AgentTaskStatus;
  priority: number;
  payload: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

// ─── Agent Campaigns ────────────────────────────────────────────────────────

export type AgentCampaignChannel = 'email' | 'social_x' | 'social_linkedin';

export type AgentCampaignStatus =
  | 'draft'
  | 'scheduled'
  | 'active'
  | 'paused'
  | 'completed'
  | 'cancelled';

export interface AgentCampaignGoals {
  target_ctr: number;
  target_replies: number;
}

export interface AgentCampaign {
  id: string;
  userId: string;
  agentTaskId: string | null;
  name: string;
  channel: AgentCampaignChannel;
  status: AgentCampaignStatus;
  goals: AgentCampaignGoals;
  audience: Record<string, unknown>;
  schedule: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignVariant {
  id: string;
  campaignId: string;
  userId: string;
  name: string;
  subjectLine: string | null;
  bodyCopy: string;
  hook: string | null;
  ctaSignatureVariantId: string | null;
  isControl: boolean;
  weight: number;
  createdAt: string;
}

export interface CreateAgentCampaignInput {
  agentTaskId?: string;
  name: string;
  channel: AgentCampaignChannel;
  goals?: Partial<AgentCampaignGoals>;
  audience?: Record<string, unknown>;
  schedule?: Record<string, unknown>;
}

export interface CreateCampaignVariantInput {
  campaignId: string;
  name: string;
  subjectLine?: string;
  bodyCopy: string;
  hook?: string;
  ctaSignatureVariantId?: string;
  isControl?: boolean;
  weight?: number;
}

// ─── Agent Runs ─────────────────────────────────────────────────────────────

export type AgentRunStatus = 'running' | 'completed' | 'failed';

export interface AgentRun {
  id: string;
  userId: string;
  startTime: string;
  endTime: string | null;
  status: AgentRunStatus;
  input: Record<string, unknown> | null;
  output: Record<string, unknown> | null;
  error: string | null;
}

// ─── Agent Run Type ──────────────────────────────────────────────────────────

export type AgentRunType =
  | 'daily_brief'
  | 'anomaly_check'
  | 'experiment_eval'
  | 'weekly_strategy'
  | 'on_demand';

// ─── Analytics ──────────────────────────────────────────────────────────────

export interface SignatureClick {
  id: string;
  userId: string;
  signatureId: string;
  variantId: string | null;
  timestamp: string;
  targetUrl: string;
  ipAddress: string | null;
  userAgent: string | null;
}

export interface SignatureClickAggregate {
  variantId: string;
  variantName: string;
  totalClicks: number;
  uniqueClicks: number;
  clicksByDay: Array<{ day: string; clicks: number }>;
  topCountries: Array<{ country: string; count: number }>;
  deviceSplit: { mobile: number; desktop: number };
}

// ─── Agent Memory ────────────────────────────────────────────────────────────

export type MemoryType =
  | 'insight'
  | 'preference'
  | 'experiment_result'
  | 'audience_signal'
  | 'brand_rule'
  | 'performance_baseline'
  | 'seasonal_pattern';

export interface AgentMemory {
  id: string;
  userId: string;
  memoryType: MemoryType;
  key: string;
  value: unknown;
  confidence: number;
  source: string | null;
  expiresAt: string | null;
  createdAt: string;
  updatedAt: string;
}

// ─── Daily Brief ─────────────────────────────────────────────────────────────

export interface BriefBullet {
  type: 'win' | 'loss' | 'change' | 'action' | 'experiment';
  text: string;
  metric?: string;
  delta?: number;
}

export interface DailyBrief {
  generatedAt: string;
  bullets: BriefBullet[];
  topSignatureVariant: string | null;
  recommendedAction: string | null;
  keyMetrics: {
    opens24h: number;
    opensDelta: number;
    clicks24h: number;
    clicksDelta: number;
    ctr24h: number;
    ctrDelta: number;
  };
}
