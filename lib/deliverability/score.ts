import type {
  DeliverabilityReport,
  DeliverabilityScore,
  DeliverabilityGrade,
  Recommendation,
} from './types';

// Scoring weights. MX/SPF/DKIM/DMARC are the four pillars mailbox
// providers actually evaluate; BIMI is brand polish on top.
const WEIGHTS = {
  mx: 15,
  spf: 25,
  dkim: 25,
  dmarc: 30,
  bimi: 5,
} as const;

function gradeFor(score: number): DeliverabilityGrade {
  if (score >= 90) return 'A';
  if (score >= 75) return 'B';
  if (score >= 55) return 'C';
  if (score >= 35) return 'D';
  return 'F';
}

/**
 * Pure scoring over a DeliverabilityReport. Returns a 0–100 score, a
 * letter grade, and prioritized recommendations. Server returns facts;
 * this function owns the opinion — keeping it client-side means it is
 * unit-testable and tweakable without redeploying the edge function.
 */
export function computeDeliverabilityScore(report: DeliverabilityReport): DeliverabilityScore {
  let score = 0;
  const recs: Recommendation[] = [];

  // ── MX ──────────────────────────────────────────────────────────
  if (report.mx.found) {
    score += WEIGHTS.mx;
  } else {
    recs.push({
      severity: 'critical',
      title: 'No MX records found',
      detail:
        'Your domain cannot receive mail, and many providers treat MX-less senders as spam. Add MX records for your mail host.',
    });
  }

  // ── SPF ─────────────────────────────────────────────────────────
  if (!report.spf.found) {
    recs.push({
      severity: 'critical',
      title: 'No SPF record',
      detail:
        'Publish a TXT record starting with v=spf1 that lists your sending services. Without SPF, Gmail and Outlook will junk or reject your mail.',
    });
  } else {
    let spfPoints: number = WEIGHTS.spf;
    if (report.spf.multipleRecords) {
      spfPoints = Math.floor(spfPoints * 0.4);
      recs.push({
        severity: 'critical',
        title: 'Multiple SPF records',
        detail:
          'More than one v=spf1 TXT record is a permanent SPF error (RFC 7208). Merge them into a single record.',
      });
    }
    if (report.spf.allMechanism === 'pass-all') {
      spfPoints = Math.floor(spfPoints * 0.3);
      recs.push({
        severity: 'critical',
        title: 'SPF ends in +all',
        detail:
          'Your SPF authorizes the entire internet to send as your domain. Change +all to ~all (or -all once you have verified all senders).',
      });
    } else if (report.spf.allMechanism === 'missing' || report.spf.allMechanism === 'neutral') {
      spfPoints = Math.floor(spfPoints * 0.7);
      recs.push({
        severity: 'important',
        title: 'SPF has no enforcing all mechanism',
        detail: 'End your SPF record with ~all (softfail) or -all (hardfail) so it actually protects the domain.',
      });
    }
    if (report.spf.lookupCount > 10) {
      spfPoints = Math.floor(spfPoints * 0.5);
      recs.push({
        severity: 'important',
        title: 'SPF exceeds the 10-lookup limit',
        detail: `Your record triggers ~${report.spf.lookupCount} DNS lookups; SPF permits 10. Flatten includes or drop unused services, or SPF returns permerror.`,
      });
    }
    score += spfPoints;
  }

  // ── DKIM ────────────────────────────────────────────────────────
  if (report.dkim.found) {
    score += WEIGHTS.dkim;
  } else {
    recs.push({
      severity: 'critical',
      title: 'No DKIM key detected',
      detail: `Checked selectors: ${report.dkim.checked.join(', ')}. Enable DKIM signing in your mail provider and publish the selector key. If your provider uses a custom selector, re-run the check with it.`,
    });
  }

  // ── DMARC ───────────────────────────────────────────────────────
  if (!report.dmarc.found) {
    recs.push({
      severity: 'critical',
      title: 'No DMARC record',
      detail:
        'Publish _dmarc TXT starting with v=DMARC1. Since 2024 Gmail and Yahoo require DMARC for bulk senders; without it your mail is rejected outright at many hosts.',
    });
  } else {
    let dmarcPoints: number = WEIGHTS.dmarc;
    if (report.dmarc.policy === 'none' || report.dmarc.policy === null) {
      dmarcPoints = Math.floor(dmarcPoints * 0.6);
      recs.push({
        severity: 'important',
        title: 'DMARC policy is p=none',
        detail:
          'p=none only monitors. After 2–4 weeks of clean reports, move to p=quarantine, then p=reject for full spoofing protection.',
      });
    } else if (report.dmarc.policy === 'quarantine') {
      dmarcPoints = Math.floor(dmarcPoints * 0.85);
      recs.push({
        severity: 'nice-to-have',
        title: 'DMARC at p=quarantine',
        detail: 'Good. Move to p=reject once your reports show no legitimate mail failing alignment.',
      });
    }
    if (!report.dmarc.hasRua) {
      dmarcPoints = Math.max(0, dmarcPoints - 4);
      recs.push({
        severity: 'important',
        title: 'DMARC has no rua reporting address',
        detail: 'Add rua=mailto:… so you receive aggregate reports — without them you are flying blind on alignment failures.',
      });
    }
    if (report.dmarc.pct < 100) {
      recs.push({
        severity: 'nice-to-have',
        title: `DMARC applies to only ${report.dmarc.pct}% of mail`,
        detail: 'Raise pct to 100 once you are confident in your alignment.',
      });
    }
    score += dmarcPoints;
  }

  // ── BIMI ────────────────────────────────────────────────────────
  if (report.bimi.found) {
    score += WEIGHTS.bimi;
  } else if (report.dmarc.policy === 'quarantine' || report.dmarc.policy === 'reject') {
    recs.push({
      severity: 'nice-to-have',
      title: 'No BIMI record',
      detail:
        'Your DMARC policy qualifies you for BIMI — publish default._bimi TXT with your brand logo SVG to show your logo in Gmail and Apple Mail inboxes.',
    });
  }

  const bounded = Math.max(0, Math.min(100, score));
  const order = { critical: 0, important: 1, 'nice-to-have': 2 } as const;
  recs.sort((a, b) => order[a.severity] - order[b.severity]);

  return { score: bounded, grade: gradeFor(bounded), recommendations: recs };
}
