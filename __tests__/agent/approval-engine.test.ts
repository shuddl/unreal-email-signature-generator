import { shouldAutoApprove, executeApprovedTask } from '../../lib/agent/approval-engine';
import type { AgentTask, AgentProfile } from '../../lib/types/agent';

// ─── Mocks ────────────────────────────────────────────────────────────────────

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'u-1' } } }),
    },
    from: jest.fn(() => ({
      update: jest.fn().mockReturnThis(),
      eq: jest.fn().mockReturnThis(),
      in: jest.fn().mockResolvedValue({ error: null }),
    })),
  },
}));

const mockCreateVariant = jest.fn().mockResolvedValue('v-new');
const mockToggleVariant = jest.fn().mockResolvedValue(undefined);

jest.mock('../../lib/stores/signature-variants', () => ({
  useSignatureVariantsStore: {
    getState: jest.fn(() => ({
      variants: [
        {
          id: 'v-1',
          signatureId: 'sig-1',
          userId: 'u-1',
          name: 'Control',
          variantType: 'outbound',
          html: '<p>A</p>',
          isActive: true,
          isControl: true,
          weight: 50,
          ctaType: null,
          ctaLabel: null,
          ctaDestinationUrl: null,
          trackingSlug: null,
          createdAt: new Date().toISOString(),
        },
        {
          id: 'v-2',
          signatureId: 'sig-1',
          userId: 'u-1',
          name: 'Sibling',
          variantType: 'outbound',
          html: '<p>B</p>',
          isActive: true,
          isControl: false,
          weight: 50,
          ctaType: null,
          ctaLabel: null,
          ctaDestinationUrl: null,
          trackingSlug: null,
          createdAt: new Date().toISOString(),
        },
      ],
      createVariant: mockCreateVariant,
      toggleVariant: mockToggleVariant,
    })),
  },
}));

const mockCreateCampaign = jest.fn().mockResolvedValue('c-1');

jest.mock('../../lib/stores/agent-campaigns', () => ({
  useAgentCampaignsStore: {
    getState: jest.fn(() => ({
      createCampaign: mockCreateCampaign,
    })),
  },
}));

// ─── Fixtures ─────────────────────────────────────────────────────────────────

function makeTask(overrides: Partial<AgentTask> = {}): AgentTask {
  return {
    id: 'task-1',
    userId: 'u-1',
    type: 'signature_update',
    title: 'Update CTA',
    description: null,
    status: 'approved',
    priority: 5,
    payload: { signatureId: 'sig-1', html: '<p>Test</p>' },
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeProfile(overrides: Partial<AgentProfile> = {}): AgentProfile {
  return {
    id: 'p-1',
    userId: 'u-1',
    roleTitle: 'Founder',
    roleTemplate: 'founder',
    tone: 'direct',
    authorityLevel: 'suggest',
    workHours: { frequency: 'daily', timezone: 'UTC' },
    brandVoice: null,
    bannedPhrases: [],
    icpDefinitions: [],
    primaryOffer: 'Free trial',
    guardrails: {
      maxSendsPerDay: 100,
      requireApprovalForSignature: true,
      requireApprovalForCampaign: true,
    },
    ...overrides,
  };
}

// ─── shouldAutoApprove ────────────────────────────────────────────────────────

describe('shouldAutoApprove', () => {
  it('returns false when profile is null', () => {
    expect(shouldAutoApprove(makeTask(), null)).toBe(false);
  });

  it('returns true for any task when authorityLevel is auto', () => {
    const profile = makeProfile({ authorityLevel: 'auto' });
    const highPriority = makeTask({ priority: 10 });
    expect(shouldAutoApprove(highPriority, profile)).toBe(true);
  });

  it('returns false for suggest authority regardless of priority', () => {
    const profile = makeProfile({ authorityLevel: 'suggest' });
    expect(shouldAutoApprove(makeTask({ priority: 1 }), profile)).toBe(false);
    expect(shouldAutoApprove(makeTask({ priority: 5 }), profile)).toBe(false);
  });

  it('returns true for semi-auto when priority <= 3', () => {
    const profile = makeProfile({ authorityLevel: 'semi-auto' });
    expect(shouldAutoApprove(makeTask({ priority: 1 }), profile)).toBe(true);
    expect(shouldAutoApprove(makeTask({ priority: 3 }), profile)).toBe(true);
  });

  it('returns false for semi-auto when priority > 3', () => {
    const profile = makeProfile({ authorityLevel: 'semi-auto' });
    expect(shouldAutoApprove(makeTask({ priority: 4 }), profile)).toBe(false);
    expect(shouldAutoApprove(makeTask({ priority: 10 }), profile)).toBe(false);
  });
});

// ─── executeApprovedTask ──────────────────────────────────────────────────────

describe('executeApprovedTask', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns error when signature_update has no signatureId', async () => {
    const task = makeTask({ type: 'signature_update', payload: {} });
    const result = await executeApprovedTask(task, null);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain('signatureId');
    }
  });

  it('creates a signature variant for signature_update task', async () => {
    const task = makeTask({
      type: 'signature_update',
      payload: {
        signatureId: 'sig-1',
        html: '<p>New CTA</p>',
        name: 'Agent Variant',
      },
    });
    const result = await executeApprovedTask(task, null);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.action).toBe('signature_variant_created');
    }
    expect(mockCreateVariant).toHaveBeenCalledWith(
      expect.objectContaining({ signatureId: 'sig-1', html: '<p>New CTA</p>' }),
    );
  });

  it('returns error when campaign_draft has no name', async () => {
    const task = makeTask({
      type: 'campaign_draft',
      payload: { channel: 'email' },
    });
    const result = await executeApprovedTask(task, null);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain('name');
    }
  });

  it('creates a campaign for campaign_draft task', async () => {
    const task = makeTask({
      type: 'campaign_draft',
      payload: { name: 'Q2 Push', channel: 'email' },
    });
    const result = await executeApprovedTask(task, null);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.action).toBe('campaign_created');
    }
    expect(mockCreateCampaign).toHaveBeenCalledWith(
      expect.objectContaining({ name: 'Q2 Push', channel: 'email' }),
    );
  });

  it('returns error when variant_rollout has no variantId', async () => {
    const task = makeTask({ type: 'variant_rollout', payload: {} });
    const result = await executeApprovedTask(task, null);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toContain('variantId');
    }
  });

  it('rolls out a variant and deactivates siblings', async () => {
    const task = makeTask({
      type: 'variant_rollout',
      payload: { variantId: 'v-1' },
    });
    const result = await executeApprovedTask(task, null);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.action).toBe('variant_rolled_out');
    }
    // Sibling v-2 should be toggled off
    expect(mockToggleVariant).toHaveBeenCalledWith('v-2', false);
  });

  it('acknowledges unknown task types without error', async () => {
    const task = makeTask({ type: 'brief' });
    const result = await executeApprovedTask(task, null);
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.action).toBe('task_acknowledged');
    }
  });

  it('returns error result when store throws', async () => {
    mockCreateVariant.mockRejectedValueOnce(new Error('Supabase down'));
    const task = makeTask({
      type: 'signature_update',
      payload: { signatureId: 'sig-1', html: '<p>Test</p>' },
    });
    const result = await executeApprovedTask(task, null);
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error).toBe('Supabase down');
    }
  });
});
