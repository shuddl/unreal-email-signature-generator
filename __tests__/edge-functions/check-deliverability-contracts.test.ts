import {
  normalizeDomain,
  parseDeliverabilityRequest,
  normalizeTxt,
  parseSpf,
  parseDmarc,
  parseDkim,
  parseMx,
} from '../../supabase/functions/check-deliverability/contracts';

describe('normalizeDomain', () => {
  it.each([
    ['company.com', 'company.com'],
    ['  Company.COM  ', 'company.com'],
    ['https://company.com/path?q=1', 'company.com'],
    ['http://www.company.com', 'company.com'],
    ['someone@company.com', 'company.com'],
    ['company.com.', 'company.com'],
    ['sub.domain.co.uk', 'sub.domain.co.uk'],
    ['company.com:8080', 'company.com'],
  ])('normalizes %s to %s', (input, expected) => {
    expect(normalizeDomain(input)).toBe(expected);
  });

  it.each([
    [''],
    ['not a domain'],
    ['localhost'],
    ['justtld'],
    ['-bad.com'],
    ['spaces in.com'],
    [123 as unknown as string],
    [null as unknown as string],
  ])('rejects %s', (input) => {
    expect(normalizeDomain(input)).toBeNull();
  });
});

describe('parseDeliverabilityRequest', () => {
  it('accepts a valid domain and merges default DKIM selectors', () => {
    const result = parseDeliverabilityRequest({ domain: 'company.com' });
    expect(result).not.toHaveProperty('error');
    if (!('error' in result)) {
      expect(result.domain).toBe('company.com');
      expect(result.dkimSelectors).toContain('google');
      expect(result.dkimSelectors).toContain('selector1');
    }
  });

  it('prepends valid custom selectors and dedupes', () => {
    const result = parseDeliverabilityRequest({
      domain: 'company.com',
      dkimSelectors: ['mycustom', 'google', 'bad selector!'],
    });
    if (!('error' in result)) {
      expect(result.dkimSelectors[0]).toBe('mycustom');
      expect(result.dkimSelectors.filter((s) => s === 'google').length).toBe(1);
      expect(result.dkimSelectors).not.toContain('bad selector!');
    }
  });

  it('caps custom selectors at 5', () => {
    const result = parseDeliverabilityRequest({
      domain: 'company.com',
      dkimSelectors: ['a1', 'a2', 'a3', 'a4', 'a5', 'a6', 'a7'],
    });
    if (!('error' in result)) {
      expect(result.dkimSelectors).not.toContain('a6');
    }
  });

  it('rejects a missing/invalid body or domain', () => {
    expect(parseDeliverabilityRequest(null)).toHaveProperty('code', 'INVALID_BODY');
    expect(parseDeliverabilityRequest({})).toHaveProperty('code', 'INVALID_DOMAIN');
    expect(parseDeliverabilityRequest({ domain: 'nope' })).toHaveProperty('code', 'INVALID_DOMAIN');
  });
});

describe('normalizeTxt', () => {
  it('strips quotes', () => {
    expect(normalizeTxt('"v=spf1 ~all"')).toBe('v=spf1 ~all');
  });

  it('joins split TXT strings', () => {
    expect(normalizeTxt('"v=DKIM1; k=rsa; p=MIGf" "MA0GCSq"')).toBe('v=DKIM1; k=rsa; p=MIGfMA0GCSq');
  });
});

describe('parseSpf', () => {
  it('detects hardfail', () => {
    const r = parseSpf(['v=spf1 include:_spf.google.com -all']);
    expect(r.found).toBe(true);
    expect(r.allMechanism).toBe('hardfail');
  });

  it('detects softfail and counts lookups', () => {
    const r = parseSpf(['v=spf1 include:a.com include:b.com mx ~all']);
    expect(r.allMechanism).toBe('softfail');
    expect(r.lookupCount).toBe(3);
  });

  it('detects pass-all as the danger case', () => {
    expect(parseSpf(['v=spf1 +all']).allMechanism).toBe('pass-all');
  });

  it('flags multiple SPF records', () => {
    const r = parseSpf(['v=spf1 ~all', 'v=spf1 include:x.com -all']);
    expect(r.multipleRecords).toBe(true);
  });

  it('ignores non-SPF TXT records', () => {
    const r = parseSpf(['google-site-verification=abc', 'some-other-record']);
    expect(r.found).toBe(false);
  });
});

describe('parseDmarc', () => {
  it('parses policy, rua, and pct', () => {
    const r = parseDmarc(['v=DMARC1; p=quarantine; pct=50; rua=mailto:d@x.com']);
    expect(r.found).toBe(true);
    expect(r.policy).toBe('quarantine');
    expect(r.hasRua).toBe(true);
    expect(r.pct).toBe(50);
  });

  it('defaults pct to 100', () => {
    expect(parseDmarc(['v=DMARC1; p=reject']).pct).toBe(100);
  });

  it('returns not-found when absent', () => {
    expect(parseDmarc(['unrelated']).found).toBe(false);
  });
});

describe('parseDkim', () => {
  it('accepts v=DKIM1 records', () => {
    expect(parseDkim(['v=DKIM1; k=rsa; p=MIGfMA0'])).toBe(true);
  });

  it('accepts k=rsa records without explicit v tag', () => {
    expect(parseDkim(['k=rsa; p=MIGfMA0'])).toBe(true);
  });

  it('rejects unrelated records', () => {
    expect(parseDkim(['v=spf1 ~all'])).toBe(false);
    expect(parseDkim([])).toBe(false);
  });
});

describe('parseMx', () => {
  it('extracts hosts, strips priority and trailing dot', () => {
    const r = parseMx([
      { name: 'x.com', type: 15, data: '10 aspmx.l.google.com.' },
      { name: 'x.com', type: 15, data: '20 alt1.aspmx.l.google.com.' },
      { name: 'x.com', type: 16, data: 'not-an-mx' },
    ]);
    expect(r.found).toBe(true);
    expect(r.hosts).toEqual(['aspmx.l.google.com', 'alt1.aspmx.l.google.com']);
  });

  it('handles no MX records', () => {
    expect(parseMx([]).found).toBe(false);
  });
});
