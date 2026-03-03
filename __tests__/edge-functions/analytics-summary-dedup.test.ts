/**
 * Tests for analytics-summary unique-count deduplication logic.
 *
 * The edge function must count unique opens/clicks by distinct recipient_hash,
 * not simply copy the raw totals.
 */

interface EventRow {
  event_type: string;
  recipient_hash: string | null;
  device_type: string | null;
  email_client: string | null;
  created_at: string;
}

/** Mirrors the deduplication logic in analytics-summary/index.ts */
function computeTotals(events: EventRow[]) {
  const totals = { opens: 0, uniqueOpens: 0, clicks: 0, uniqueClicks: 0 };
  const uniqueOpenHashes = new Set<string>();
  const uniqueClickHashes = new Set<string>();

  for (const event of events) {
    if (event.event_type === 'open') {
      totals.opens++;
      if (event.recipient_hash) uniqueOpenHashes.add(event.recipient_hash);
    }
    if (event.event_type === 'click') {
      totals.clicks++;
      if (event.recipient_hash) uniqueClickHashes.add(event.recipient_hash);
    }
  }

  totals.uniqueOpens = uniqueOpenHashes.size;
  totals.uniqueClicks = uniqueClickHashes.size;
  return totals;
}

describe('analytics-summary deduplication', () => {
  it('deduplicates opens by recipient_hash', () => {
    const events: EventRow[] = [
      {
        event_type: 'open',
        recipient_hash: 'aaa',
        device_type: 'desktop',
        email_client: 'Gmail',
        created_at: '2026-01-01T00:00:00Z',
      },
      {
        event_type: 'open',
        recipient_hash: 'aaa',
        device_type: 'mobile',
        email_client: 'Gmail',
        created_at: '2026-01-01T01:00:00Z',
      },
      {
        event_type: 'open',
        recipient_hash: 'bbb',
        device_type: 'desktop',
        email_client: 'Outlook',
        created_at: '2026-01-01T02:00:00Z',
      },
    ];

    const totals = computeTotals(events);
    expect(totals.opens).toBe(3);
    expect(totals.uniqueOpens).toBe(2); // aaa + bbb
  });

  it('deduplicates clicks by recipient_hash', () => {
    const events: EventRow[] = [
      {
        event_type: 'click',
        recipient_hash: 'ccc',
        device_type: 'desktop',
        email_client: 'Gmail',
        created_at: '2026-01-01T00:00:00Z',
      },
      {
        event_type: 'click',
        recipient_hash: 'ccc',
        device_type: 'desktop',
        email_client: 'Gmail',
        created_at: '2026-01-01T00:01:00Z',
      },
      {
        event_type: 'click',
        recipient_hash: 'ddd',
        device_type: 'mobile',
        email_client: 'Apple Mail',
        created_at: '2026-01-01T00:02:00Z',
      },
      {
        event_type: 'click',
        recipient_hash: 'ddd',
        device_type: 'mobile',
        email_client: 'Apple Mail',
        created_at: '2026-01-01T00:03:00Z',
      },
    ];

    const totals = computeTotals(events);
    expect(totals.clicks).toBe(4);
    expect(totals.uniqueClicks).toBe(2); // ccc + ddd
  });

  it('handles null recipient_hash (no dedup contribution)', () => {
    const events: EventRow[] = [
      {
        event_type: 'open',
        recipient_hash: null,
        device_type: 'desktop',
        email_client: 'Gmail',
        created_at: '2026-01-01T00:00:00Z',
      },
      {
        event_type: 'open',
        recipient_hash: null,
        device_type: 'desktop',
        email_client: 'Gmail',
        created_at: '2026-01-01T01:00:00Z',
      },
      {
        event_type: 'open',
        recipient_hash: 'eee',
        device_type: 'desktop',
        email_client: 'Gmail',
        created_at: '2026-01-01T02:00:00Z',
      },
    ];

    const totals = computeTotals(events);
    expect(totals.opens).toBe(3);
    expect(totals.uniqueOpens).toBe(1); // only eee (nulls don't count)
  });

  it('returns zero unique counts for empty events', () => {
    const totals = computeTotals([]);
    expect(totals).toEqual({ opens: 0, uniqueOpens: 0, clicks: 0, uniqueClicks: 0 });
  });
});
