import { generateDailyBrief } from '../../lib/agent/daily-brief';

// --- Plan tests ---

test('generates win bullet when clicks up', () => {
  const brief = generateDailyBrief({
    clicksLast24h: 10,
    clicksPrev24h: 5,
    topVariantName: 'Outbound v2',
    openRate: null,
    pendingTasks: 0,
  });
  expect(brief.bullets[0].type).toBe('win');
  expect(brief.bullets[0].delta).toBe(5);
});

test('generates loss bullet when clicks down', () => {
  const brief = generateDailyBrief({
    clicksLast24h: 3,
    clicksPrev24h: 10,
    topVariantName: null,
    openRate: null,
    pendingTasks: 0,
  });
  expect(brief.bullets[0].type).toBe('loss');
});

test('max 5 bullets (plan test)', () => {
  const brief = generateDailyBrief({
    clicksLast24h: 10,
    clicksPrev24h: 5,
    topVariantName: 'v1',
    openRate: 0.3,
    pendingTasks: 3,
  });
  expect(brief.bullets.length).toBeLessThanOrEqual(5);
});

// --- Extended tests ---

test('zero clicks scenario pushes setup action bullet', () => {
  const brief = generateDailyBrief({
    clicksLast24h: 0,
    clicksPrev24h: 0,
    topVariantName: null,
    openRate: null,
    pendingTasks: 0,
  });
  const actionBullet = brief.bullets.find(
    (b) => b.text === 'Set up your first tracked signature CTA to start measuring clicks'
  );
  expect(actionBullet).toBeDefined();
  expect(actionBullet?.type).toBe('action');
});

test('high open rate pushes win bullet', () => {
  const brief = generateDailyBrief({
    clicksLast24h: 5,
    clicksPrev24h: 5,
    topVariantName: null,
    openRate: 0.45,
    pendingTasks: 0,
  });
  const winBullet = brief.bullets.find(
    (b) => b.text === 'Open rate above 30% — strong engagement'
  );
  expect(winBullet).toBeDefined();
  expect(winBullet?.type).toBe('win');
});

test('low open rate pushes loss bullet', () => {
  const brief = generateDailyBrief({
    clicksLast24h: 5,
    clicksPrev24h: 5,
    topVariantName: null,
    openRate: 0.05,
    pendingTasks: 0,
  });
  const lossBullet = brief.bullets.find(
    (b) => b.text === 'Open rate under 10% — consider updating subject lines'
  );
  expect(lossBullet).toBeDefined();
  expect(lossBullet?.type).toBe('loss');
});

test('all data provided never exceeds 5 bullets', () => {
  const brief = generateDailyBrief({
    clicksLast24h: 20,
    clicksPrev24h: 5,
    topVariantName: 'Outbound v3',
    openRate: 0.5,
    pendingTasks: 7,
  });
  expect(brief.bullets.length).toBeLessThanOrEqual(5);
});

test('generatedAt is a valid ISO string', () => {
  const brief = generateDailyBrief({
    clicksLast24h: 0,
    clicksPrev24h: 0,
    topVariantName: null,
    openRate: null,
    pendingTasks: 0,
  });
  expect(() => new Date(brief.generatedAt)).not.toThrow();
  expect(new Date(brief.generatedAt).toISOString()).toBe(brief.generatedAt);
});
