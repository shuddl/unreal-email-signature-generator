/**
 * Invite claim flow — regression tests.
 *
 * Live E2E verification (2026-08-14) against production found the org
 * feature broken in three ways, all fixed and locked in here:
 *   1. org_members.email/display_name/signature_id/is_active columns
 *      did not exist in prod (migration 20260814000002 adds them)
 *   2. No RLS path existed for an invitee to see/claim their invite
 *      (policies members_select_own_invite + members_claim_invite)
 *   3. The client had NO claim flow at all, and loadOrg() used
 *      .single() which errors for every user with zero orgs
 *
 * These tests cover the client half: claimPendingInvites issues the
 * exact update the RLS policy permits, loadOrg claims before querying
 * and uses maybeSingle so no-org is an empty state, not an error.
 */

import { useOrganizationStore } from '../../lib/stores/organization';
import { supabase } from '../../lib/supabase';

jest.mock('../../lib/supabase', () => ({
  supabase: {
    from: jest.fn(),
    auth: { getUser: jest.fn() },
  },
}));

const mockFrom = supabase.from as jest.Mock;
const mockGetUser = supabase.auth.getUser as jest.Mock;

function mockUpdateChain() {
  const ilike = jest.fn().mockResolvedValue({ data: null, error: null });
  const is = jest.fn().mockReturnValue({ ilike });
  const update = jest.fn().mockReturnValue({ is });
  return { update, is, ilike };
}

function mockSelectChain(row: unknown) {
  const maybeSingle = jest.fn().mockResolvedValue({ data: row, error: null });
  const limit = jest.fn().mockReturnValue({ maybeSingle });
  const select = jest.fn().mockReturnValue({ limit });
  return { select, limit, maybeSingle };
}

beforeEach(() => {
  jest.clearAllMocks();
  useOrganizationStore.setState({
    org: null,
    departments: [],
    members: [],
    compliance: null,
    isLoading: false,
    error: null,
  });
});

describe('claimPendingInvites', () => {
  it('updates pending invites matching the signed-in email to the own uid', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-b', email: 'invitee@company.com' } },
    });
    const chain = mockUpdateChain();
    mockFrom.mockReturnValue({ update: chain.update });

    await useOrganizationStore.getState().claimPendingInvites();

    expect(mockFrom).toHaveBeenCalledWith('org_members');
    expect(chain.update).toHaveBeenCalledWith(
      expect.objectContaining({ user_id: 'user-b' }),
    );
    expect(chain.is).toHaveBeenCalledWith('user_id', null);
    expect(chain.ilike).toHaveBeenCalledWith('email', 'invitee@company.com');
  });

  it('no-ops when there is no signed-in user', async () => {
    mockGetUser.mockResolvedValue({ data: { user: null } });
    await useOrganizationStore.getState().claimPendingInvites();
    expect(mockFrom).not.toHaveBeenCalled();
  });

  it('no-ops when the user has no email (e.g. phone auth)', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'u1', email: undefined } } });
    await useOrganizationStore.getState().claimPendingInvites();
    expect(mockFrom).not.toHaveBeenCalled();
  });
});

describe('loadOrg', () => {
  it('claims invites first, then loads the org with maybeSingle', async () => {
    mockGetUser.mockResolvedValue({
      data: { user: { id: 'user-b', email: 'invitee@company.com' } },
    });
    const updateChain = mockUpdateChain();
    const selectChain = mockSelectChain({
      id: 'org-1',
      name: 'Acme',
      slug: 'acme',
      logo_url: null,
      brand_kit: null,
      plan: 'business',
      created_at: '2026-08-14T00:00:00Z',
    });
    // First from() call = claim update, second = organizations select.
    mockFrom
      .mockReturnValueOnce({ update: updateChain.update })
      .mockReturnValueOnce({ select: selectChain.select });

    await useOrganizationStore.getState().loadOrg();

    expect(mockFrom).toHaveBeenNthCalledWith(1, 'org_members');
    expect(mockFrom).toHaveBeenNthCalledWith(2, 'organizations');
    expect(selectChain.maybeSingle).toHaveBeenCalled();
    expect(useOrganizationStore.getState().org?.id).toBe('org-1');
    expect(useOrganizationStore.getState().error).toBeNull();
  });

  it('a user with no organization gets a clean empty state, not an error', async () => {
    mockGetUser.mockResolvedValue({ data: { user: { id: 'u', email: 'x@y.com' } } });
    const updateChain = mockUpdateChain();
    const selectChain = mockSelectChain(null);
    mockFrom
      .mockReturnValueOnce({ update: updateChain.update })
      .mockReturnValueOnce({ select: selectChain.select });

    await useOrganizationStore.getState().loadOrg();

    expect(useOrganizationStore.getState().org).toBeNull();
    expect(useOrganizationStore.getState().error).toBeNull();
    expect(useOrganizationStore.getState().isLoading).toBe(false);
  });
});
