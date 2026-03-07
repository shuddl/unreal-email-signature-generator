// NOTE: jest.mock is hoisted — cannot reference out-of-scope imports in factory.
// We inline the mock here using the same pattern as createSupabaseMock, but inline.

const mockProfileRow = {
  id: 'profile-1',
  user_id: 'user-123',
  role_title: 'Founder GTM Ops',
  role_template: 'founder',
  tone: 'direct',
  authority_level: 'suggest',
  work_hours: { frequency: 'daily', timezone: 'UTC' },
  brand_voice: null,
  banned_phrases: [],
  icp_definitions: [],
  primary_offer: null,
  guardrails: {
    max_sends_per_day: 50,
    require_approval_for_signature: true,
    require_approval_for_campaign: true,
  },
  created_at: '2026-03-03T00:00:00Z',
  updated_at: '2026-03-03T00:00:00Z',
};

jest.mock('../../lib/supabase', () => ({
  supabase: {
    from: jest.fn(() => {
      const chain: any = {
        select: jest.fn().mockReturnThis(),
        insert: jest.fn().mockReturnThis(),
        update: jest.fn().mockReturnThis(),
        delete: jest.fn().mockReturnThis(),
        eq: jest.fn().mockReturnThis(),
        order: jest.fn().mockReturnThis(),
        maybeSingle: jest.fn().mockReturnThis(),
        single: jest.fn().mockReturnThis(),
      };
      chain.then = (resolve: any) => resolve({ data: mockProfileRow, error: null });
      return chain;
    }),
    auth: {
      getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'user-123' } }, error: null }),
    },
  },
}));

import { useAgentProfileStore } from '../../lib/stores/agent-profile';

beforeEach(() => {
  useAgentProfileStore.setState({ profile: null, isLoading: false, error: null });
});

describe('agent-profile store', () => {
  describe('initial state', () => {
    it('starts with null profile', () => {
      expect(useAgentProfileStore.getState().profile).toBeNull();
    });

    it('starts not loading', () => {
      expect(useAgentProfileStore.getState().isLoading).toBe(false);
    });

    it('starts with no error', () => {
      expect(useAgentProfileStore.getState().error).toBeNull();
    });
  });

  describe('loadProfile', () => {
    it('maps profile row to camelCase AgentProfile', async () => {
      await useAgentProfileStore.getState().loadProfile();

      const { profile } = useAgentProfileStore.getState();
      expect(profile).not.toBeNull();
      expect(profile!.id).toBe('profile-1');
      expect(profile!.userId).toBe('user-123');
      expect(profile!.roleTitle).toBe('Founder GTM Ops');
      expect(profile!.roleTemplate).toBe('founder');
      expect(profile!.tone).toBe('direct');
      expect(profile!.authorityLevel).toBe('suggest');
      expect(profile!.guardrails.maxSendsPerDay).toBe(50);
      expect(profile!.guardrails.requireApprovalForSignature).toBe(true);
      expect(profile!.guardrails.requireApprovalForCampaign).toBe(true);
    });

    it('sets isLoading false after load', async () => {
      await useAgentProfileStore.getState().loadProfile();
      expect(useAgentProfileStore.getState().isLoading).toBe(false);
    });
  });

  describe('saveProfile', () => {
    it('calls agent_profiles table on save', async () => {
      const { supabase } = require('../../lib/supabase');
      await useAgentProfileStore.getState().saveProfile({
        roleTemplate: 'founder',
        roleTitle: 'Founder GTM Ops',
        tone: 'direct',
      });
      expect(supabase.from).toHaveBeenCalledWith('agent_profiles');
    });
  });

  describe('createDefaultProfile', () => {
    it('calls agent_profiles table for the given role template', async () => {
      const { supabase } = require('../../lib/supabase');
      await useAgentProfileStore.getState().createDefaultProfile('coach');
      expect(supabase.from).toHaveBeenCalledWith('agent_profiles');
    });
  });
});
