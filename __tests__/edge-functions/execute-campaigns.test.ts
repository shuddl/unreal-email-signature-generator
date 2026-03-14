import {
  checkRotationInterval,
  getDayOfWeekInTimezone,
  summarizeExecutionResults,
} from '../../supabase/functions/execute-campaigns/contracts';

describe('execute-campaigns contracts', () => {
  describe('summarizeExecutionResults', () => {
    it('counts executed/skipped/errors correctly', () => {
      const summary = summarizeExecutionResults([
        { action: 'executed' },
        { action: 'executed' },
        { action: 'skipped' },
        { action: 'error' },
      ]);

      expect(summary).toEqual({
        executed: 2,
        skipped: 1,
        errors: 1,
      });
    });
  });

  describe('getDayOfWeekInTimezone', () => {
    it('returns expected weekday for valid timezone', () => {
      const date = new Date('2026-03-12T12:00:00.000Z'); // Thursday in most zones
      const day = getDayOfWeekInTimezone(date, 'America/Los_Angeles');
      expect(day).toBe(4); // Thu
    });

    it('falls back to UTC weekday when timezone is invalid', () => {
      const date = new Date('2026-03-16T00:00:00.000Z'); // Monday UTC
      const day = getDayOfWeekInTimezone(date, 'Invalid/Timezone');
      expect(day).toBe(date.getUTCDay());
    });
  });

  describe('checkRotationInterval', () => {
    it('rotates daily at UTC hour 0 only', () => {
      expect(
        checkRotationInterval({ interval: 'daily' }, new Date('2026-03-12T00:00:00.000Z'))
      ).toBe(true);
      expect(
        checkRotationInterval({ interval: 'daily' }, new Date('2026-03-12T01:00:00.000Z'))
      ).toBe(false);
    });

    it('rotates weekly on Monday at UTC hour 0 only', () => {
      expect(
        checkRotationInterval({ interval: 'weekly' }, new Date('2026-03-16T00:00:00.000Z'))
      ).toBe(true); // Monday
      expect(
        checkRotationInterval({ interval: 'weekly' }, new Date('2026-03-17T00:00:00.000Z'))
      ).toBe(false); // Tuesday
    });

    it('rotates monthly on day 1 at UTC hour 0 only', () => {
      expect(
        checkRotationInterval({ interval: 'monthly' }, new Date('2026-04-01T00:00:00.000Z'))
      ).toBe(true);
      expect(
        checkRotationInterval({ interval: 'monthly' }, new Date('2026-04-02T00:00:00.000Z'))
      ).toBe(false);
    });
  });
});
