import { preflightEmailSafety } from '../../lib/html-generator/preflight';

describe('preflightEmailSafety', () => {
  it('passes clean table-based signature HTML', () => {
    const html =
      '<table cellpadding="0" cellspacing="0"><tr><td>' +
      '<a href="https://example.com" style="color:#2563EB">Visit</a>' +
      '<img src="https://t.emailsiggy.com/o/sig-1" alt="" width="1" height="1" />' +
      '</td></tr></table>';

    expect(preflightEmailSafety(html)).toEqual({ ok: true, violations: [] });
  });

  it('allows the animated-logo MSO conditional comments', () => {
    const html =
      '<!--[if !mso]><!--><img src="https://x/a.gif" alt="" /><!--<![endif]-->' +
      '<!--[if mso]><img src="https://x/a.png" alt="" /><![endif]-->';

    expect(preflightEmailSafety(html).ok).toBe(true);
  });

  it('flags <script> tags', () => {
    expect(preflightEmailSafety('<table></table><script>x()</script>').ok).toBe(false);
  });

  it('flags <style> blocks and external stylesheets', () => {
    expect(preflightEmailSafety('<style>.a{}</style>').ok).toBe(false);
    expect(preflightEmailSafety('<link rel="stylesheet" href="x.css" />').ok).toBe(false);
  });

  it('flags iframe / object / embed / form', () => {
    expect(preflightEmailSafety('<iframe src="x"></iframe>').ok).toBe(false);
    expect(preflightEmailSafety('<object data="x"></object>').ok).toBe(false);
    expect(preflightEmailSafety('<embed src="x" />').ok).toBe(false);
    expect(preflightEmailSafety('<form action="x"></form>').ok).toBe(false);
  });

  it('flags inline JavaScript event handlers', () => {
    expect(preflightEmailSafety('<img src="x" onerror="evil()" />').ok).toBe(false);
    expect(preflightEmailSafety('<a href="https://x" onclick="evil()">x</a>').ok).toBe(false);
  });

  it('flags javascript: URLs in href and src', () => {
    expect(preflightEmailSafety('<a href="javascript:alert(1)">x</a>').ok).toBe(false);
    expect(preflightEmailSafety('<img src="javascript:alert(1)" />').ok).toBe(false);
  });

  it('flags data: URLs in links but allows data: image src (e.g. QR codes)', () => {
    expect(preflightEmailSafety('<a href="data:text/html,<h1>x</h1>">x</a>').ok).toBe(false);
    expect(preflightEmailSafety('<img src="data:image/png;base64,iVBOR" alt="QR" />').ok).toBe(
      true
    );
  });

  it('collects every violation in the result', () => {
    const result = preflightEmailSafety('<script></script><iframe></iframe><form></form>');
    expect(result.ok).toBe(false);
    expect(result.violations.length).toBeGreaterThanOrEqual(3);
  });
});
