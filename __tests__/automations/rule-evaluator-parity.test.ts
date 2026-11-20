/**
 * Automation rule ↔ evaluator parity.
 *
 * The catalogue offered seven rule types while the evaluate-automations
 * edge function evaluates five. A rule of an unevaluated type was stored,
 * shown as active, and never fired. Selectable rules are now limited to
 * EVALUATED_RULE_TYPES; this test keeps that list equal to the `case`
 * labels in the edge function, so neither side can drift silently.
 */

import * as fs from 'fs';
import * as path from 'path';
import {
  AUTOMATION_RULES,
  EVALUATED_RULE_TYPES,
  SELECTABLE_AUTOMATION_RULES,
} from '../../lib/types/automation';

const EVALUATOR = path.join(
  __dirname,
  '..',
  '..',
  'supabase',
  'functions',
  'evaluate-automations',
  'index.ts'
);

function evaluatorCases(): string[] {
  const source = fs.readFileSync(EVALUATOR, 'utf8');
  const start = source.indexOf('switch (rule.rule_type)');
  expect(start).toBeGreaterThan(-1);
  const body = source.slice(start, source.indexOf('default:', start));
  return Array.from(body.matchAll(/case\s+'([a-z_]+)'/g)).map((m) => m[1]);
}

describe('automation rule ↔ evaluator parity', () => {
  it('EVALUATED_RULE_TYPES equals the edge function switch cases', () => {
    expect([...EVALUATED_RULE_TYPES].sort()).toEqual(evaluatorCases().sort());
  });

  it('only evaluated rule types are selectable', () => {
    const selectable = SELECTABLE_AUTOMATION_RULES.map((r) => r.type).sort();
    expect(selectable).toEqual([...EVALUATED_RULE_TYPES].sort());
  });

  it('unevaluated catalogue entries are not offered to users', () => {
    const unevaluated = AUTOMATION_RULES.filter((r) => !EVALUATED_RULE_TYPES.includes(r.type)).map(
      (r) => r.type
    );
    expect(unevaluated.sort()).toEqual(['ab_auto_winner', 'weekly_team_report']);
    for (const type of unevaluated) {
      expect(SELECTABLE_AUTOMATION_RULES.some((r) => r.type === type)).toBe(false);
    }
  });

  it('the automations screen builds its add-rule list from the selectable set', () => {
    const screen = fs.readFileSync(
      path.join(__dirname, '..', '..', 'app', 'automations', 'index.tsx'),
      'utf8'
    );
    expect(screen).toMatch(/SELECTABLE_AUTOMATION_RULES\.filter/);
    expect(screen).not.toMatch(/[^_]AUTOMATION_RULES\.filter/);
  });
});
