/**
 * resolve-ab-winner tenant isolation.
 *
 * The function authenticated the caller and then ran the service-role
 * RPC on whatever abTestId the body carried. The RPC deactivates the
 * losing banner and returns both CTRs, so any signed-in user who knew a
 * test id could end another tenant's experiment and read its numbers.
 *
 * The function must prove ownership through the caller's own client
 * before the service-role client is ever constructed.
 */

import * as fs from 'fs';
import * as path from 'path';

const SOURCE = fs.readFileSync(
  path.join(__dirname, '..', '..', 'supabase', 'functions', 'resolve-ab-winner', 'index.ts'),
  'utf8'
);

describe('resolve-ab-winner ownership check', () => {
  const ownershipIdx = SOURCE.indexOf(".eq('ab_test_id', abTestId)");
  const serviceClientIdx = SOURCE.indexOf('createClient(supabaseUrl, supabaseServiceKey)');
  const rpcIdx = SOURCE.indexOf(".rpc('resolve_ab_winner'");

  it('looks the test up before creating the service-role client or calling the RPC', () => {
    expect(ownershipIdx).toBeGreaterThan(-1);
    expect(serviceClientIdx).toBeGreaterThan(-1);
    expect(rpcIdx).toBeGreaterThan(-1);
    expect(ownershipIdx).toBeLessThan(serviceClientIdx);
    expect(ownershipIdx).toBeLessThan(rpcIdx);
  });

  it('performs the lookup with the caller client, pinned to the caller id', () => {
    const lookup = SOURCE.slice(SOURCE.lastIndexOf('await userClient', ownershipIdx), rpcIdx);
    expect(lookup).toMatch(/userClient\s*\.from\('banners'\)/);
    expect(lookup).toMatch(/\.eq\('user_id', user\.id\)/);
  });

  it('returns 404 for a test the caller does not own, before the RPC', () => {
    const notFoundIdx = SOURCE.indexOf("code: 'AB_TEST_NOT_FOUND'");
    expect(notFoundIdx).toBeGreaterThan(ownershipIdx);
    expect(notFoundIdx).toBeLessThan(rpcIdx);
    expect(SOURCE.slice(notFoundIdx - 120, notFoundIdx + 60)).toMatch(/404/);
  });

  it('the RPC is called exactly once', () => {
    expect(SOURCE.match(/\.rpc\('resolve_ab_winner'/g)).toHaveLength(1);
  });
});
