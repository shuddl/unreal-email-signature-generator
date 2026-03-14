import { parseUserAgent } from '../../workers/src/utils/parse-user-agent';

describe('parseUserAgent', () => {
  it('detects Gmail on mobile (GoogleImageProxy UA)', () => {
    const result = parseUserAgent(
      'Mozilla/5.0 (Windows NT 5.1; rv:11.0) Gecko GoogleImageProxy'
    );
    expect(result.emailClient).toBe('Gmail');
    expect(result.deviceType).toBe('desktop');
  });

  it('detects Outlook on desktop', () => {
    const result = parseUserAgent(
      'Microsoft Outlook 16.0'
    );
    expect(result.emailClient).toBe('Outlook');
    expect(result.deviceType).toBe('desktop');
  });

  it('detects Apple Mail on mobile (iPhone UA)', () => {
    const result = parseUserAgent(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15'
    );
    expect(result.emailClient).toBe('Apple Mail');
    expect(result.deviceType).toBe('mobile');
  });

  it('detects Yahoo Mail', () => {
    const result = parseUserAgent('YahooMailProxy; https://help.yahoo.com/kb/yahoo-mail');
    expect(result.emailClient).toBe('Yahoo Mail');
  });

  it('detects Thunderbird', () => {
    const result = parseUserAgent('Mozilla/5.0 (X11; Linux x86_64; rv:102.0) Gecko/20100101 Thunderbird/102.15.1');
    expect(result.emailClient).toBe('Thunderbird');
    expect(result.deviceType).toBe('desktop');
  });

  it('returns unknown for unrecognized UA', () => {
    const result = parseUserAgent('SomeRandomBot/1.0');
    expect(result.emailClient).toBe('Unknown');
    expect(result.deviceType).toBe('unknown');
  });

  it('handles empty string', () => {
    const result = parseUserAgent('');
    expect(result.emailClient).toBe('Unknown');
    expect(result.deviceType).toBe('unknown');
  });

  it('detects tablet devices (iPad)', () => {
    const result = parseUserAgent(
      'Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) AppleWebKit/605.1.15'
    );
    expect(result.emailClient).toBe('Apple Mail');
    expect(result.deviceType).toBe('tablet');
  });
});
