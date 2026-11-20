let mockCampaigns: any[] = [];
let mockShouldError = false;
let mockLastInsert: any = null;
let mockUser: { id: string } | null = { id: 'user-owner-1' };

jest.mock('../../lib/supabase', () => ({
  supabase: {
    auth: {
      getSession: jest.fn().mockResolvedValue({
        data: { session: { access_token: 'test-token' } },
      }),
      getUser: jest.fn(() => Promise.resolve({ data: { user: mockUser } })),
    },
    from: jest.fn(() => ({
      select: jest.fn().mockReturnValue({
        order: jest.fn().mockImplementation(() => {
          if (mockShouldError)
            return Promise.resolve({ data: null, error: { message: 'DB error' } });
          return Promise.resolve({ data: [...mockCampaigns], error: null });
        }),
      }),
      insert: jest.fn().mockImplementation((row: any) => ((mockLastInsert = row), {
        select: jest.fn().mockReturnValue({
          single: jest.fn().mockImplementation(() => {
            if (mockShouldError)
              return Promise.resolve({ data: null, error: { message: 'Insert error' } });
            const record = {
              id: 'camp_new',
              ...row,
              created_at: '2026-03-03',
              updated_at: '2026-03-03',
            };
            return Promise.resolve({ data: record, error: null });
          }),
        }),
      })),
      update: jest.fn().mockImplementation(() => ({
        eq: jest.fn().mockImplementation(() => {
          if (mockShouldError) return Promise.resolve({ error: { message: 'Update error' } });
          return Promise.resolve({ error: null });
        }),
      })),
      delete: jest.fn().mockReturnValue({
        eq: jest.fn().mockImplementation((col: string, val: string) => {
          mockCampaigns = mockCampaigns.filter((c: any) => c[col] !== val);
          if (mockShouldError) return Promise.resolve({ error: { message: 'Delete error' } });
          return Promise.resolve({ error: null });
        }),
      }),
    })),
    functions: {
      invoke: jest.fn().mockResolvedValue({ data: null, error: null }),
    },
  },
}));

import { useCampaignStore } from '../../lib/stores/campaigns';

const mockCampaignRow = {
  id: 'camp_1',
  name: 'Holiday Sale',
  description: 'End of year promo',
  content_type: 'banner',
  content_config: { bannerId: 'b1' },
  default_content_config: null,
  schedule_type: 'one_time',
  schedule_rules: { type: 'one_time', startDate: '2026-12-15', endDate: '2026-12-31' },
  target_scope: 'self',
  target_ids: null,
  status: 'scheduled',
  timezone: 'America/New_York',
  created_at: '2026-03-03T00:00:00Z',
  updated_at: '2026-03-03T00:00:00Z',
};

beforeEach(() => {
  mockCampaigns = [];
  mockShouldError = false;
  mockLastInsert = null;
  mockUser = { id: 'user-owner-1' };
  useCampaignStore.setState({
    campaigns: [],
    isLoading: false,
    error: null,
  });
});

describe('campaign store', () => {
  describe('initial state', () => {
    it('starts with empty campaigns array', () => {
      expect(useCampaignStore.getState().campaigns).toEqual([]);
    });
  });

  describe('loadCampaigns', () => {
    it('loads campaigns from database', async () => {
      mockCampaigns = [mockCampaignRow];
      await useCampaignStore.getState().loadCampaigns();

      const state = useCampaignStore.getState();
      expect(state.campaigns).toHaveLength(1);
      expect(state.campaigns[0].name).toBe('Holiday Sale');
      expect(state.campaigns[0].scheduleType).toBe('one_time');
    });

    it('sets error on failure', async () => {
      mockShouldError = true;
      await useCampaignStore.getState().loadCampaigns();
      expect(useCampaignStore.getState().error).toBe('DB error');
    });
  });

  describe('createCampaign', () => {
    it('creates a campaign and adds to local array', async () => {
      const id = await useCampaignStore.getState().createCampaign({
        name: 'New Campaign',
        contentType: 'banner',
        contentConfig: { bannerId: 'b2' },
        scheduleType: 'one_time',
        scheduleRules: { type: 'one_time', startDate: '2026-04-01', endDate: '2026-04-30' },
      });

      expect(id).toBe('camp_new');
      expect(useCampaignStore.getState().campaigns).toHaveLength(1);
    });

    it('throws on creation failure', async () => {
      mockShouldError = true;
      await expect(
        useCampaignStore.getState().createCampaign({
          name: 'Fail',
          contentType: 'banner',
          contentConfig: {},
          scheduleType: 'one_time',
          scheduleRules: { type: 'one_time', startDate: '2026-04-01', endDate: '2026-04-30' },
        })
      ).rejects.toThrow('Insert error');
    });

    // Regression: campaigns.user_id has no default and RLS requires
    // user_id = auth.uid(); the insert used to omit it and was rejected.
    it('stamps the signed-in user as owner on the inserted row', async () => {
      await useCampaignStore.getState().createCampaign({
        name: 'Owned',
        contentType: 'banner',
        contentConfig: {},
        scheduleType: 'one_time',
        scheduleRules: { type: 'one_time', startDate: '2026-04-01', endDate: '2026-04-30' },
      });

      expect(mockLastInsert.user_id).toBe('user-owner-1');
    });

    it('refuses to insert when nobody is signed in', async () => {
      mockUser = null;
      await expect(
        useCampaignStore.getState().createCampaign({
          name: 'Anonymous',
          contentType: 'banner',
          contentConfig: {},
          scheduleType: 'one_time',
          scheduleRules: { type: 'one_time', startDate: '2026-04-01', endDate: '2026-04-30' },
        })
      ).rejects.toThrow('Not authenticated');

      expect(mockLastInsert).toBeNull();
      expect(useCampaignStore.getState().error).toBe('Not authenticated');
    });
  });

  describe('updateStatus', () => {
    it('updates campaign status', async () => {
      mockCampaigns = [mockCampaignRow];
      await useCampaignStore.getState().loadCampaigns();

      await useCampaignStore.getState().updateStatus('camp_1', 'active');
      const campaign = useCampaignStore.getState().campaigns.find((c) => c.id === 'camp_1');
      expect(campaign!.status).toBe('active');
    });
  });

  describe('deleteCampaign', () => {
    it('removes campaign from local array', async () => {
      mockCampaigns = [mockCampaignRow];
      await useCampaignStore.getState().loadCampaigns();
      expect(useCampaignStore.getState().campaigns).toHaveLength(1);

      await useCampaignStore.getState().deleteCampaign('camp_1');
      expect(useCampaignStore.getState().campaigns).toHaveLength(0);
    });
  });
});
