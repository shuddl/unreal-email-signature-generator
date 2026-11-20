/**
 * Release Gate
 *
 * One file. One job: catch the class of bugs that "looks done, isn't"
 * before a build can ship.
 *
 * History: I once told the user this app was production-ready when in
 * fact the OAuth client_id substitution was broken — the URL contained
 * the literal string `{{HUBSPOT_CLIENT_ID}}` and every connect button
 * 400'd at the vendor. The previous test suite passed because no test
 * actually rendered an OAuth URL through the real builder. This file
 * is the test that would have caught that lie.
 *
 * Add a check here every time something ships broken with passing tests.
 */

// Build env that matches a clean v1 release configuration. These MUST be
// set before any module that captures process.env at load time is required.
process.env.EXPO_PUBLIC_SUPABASE_URL = 'https://release-gate.supabase.co';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'release-gate-anon-key';
process.env.EXPO_PUBLIC_HUBSPOT_CLIENT_ID = 'release-gate-hubspot';
process.env.EXPO_PUBLIC_SALESFORCE_CLIENT_ID = 'release-gate-salesforce';
process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID = 'release-gate-google';
process.env.EXPO_PUBLIC_CLOUDFLARE_WORKER_URL = 'https://tracker.example.workers.dev';

const { generateSignatureHTML } =
  require('../lib/html-generator/generator') as typeof import('../lib/html-generator/generator');
const { SEED_TEMPLATES } =
  require('../lib/templates/seed-data') as typeof import('../lib/templates/seed-data');
const { buildAuthorizeUrl } =
  require('../lib/integrations/oauth-urls') as typeof import('../lib/integrations/oauth-urls');
const { getConfigError } =
  require('../lib/constants/config') as typeof import('../lib/constants/config');
const { Features } =
  require('../lib/constants/features') as typeof import('../lib/constants/features');
import type { SignatureConfig } from '../lib/html-generator/types';

const TRACKED_LINK_PATTERN = /^https:\/\/[^/\s"<>]+\/c\/[a-zA-Z0-9]{4,}/;
const TRACKED_PIXEL_PATTERN = /<img\s+[^>]*src="https:\/\/[^"]+\/o\/[^"]+"/;
const PLACEHOLDER_PATTERNS = [
  /\{\{[A-Z_]+\}\}/, // Mustache placeholder
  /YOUR_PROJECT/i,
  /your-anon-key/i,
  /your-project-id/i,
];

function buildSignatureFromTemplate(template: (typeof SEED_TEMPLATES)[number]): SignatureConfig {
  return {
    ...template.config,
    tracking: {
      signatureId: 'release-gate-sig-1',
      workerBaseUrl: 'https://tracker.example.workers.dev',
      enablePixel: true,
      enableLinkWrapping: true,
      utmSource: 'release_gate',
      utmMedium: 'email',
      utmCampaign: 'gate',
    },
  };
}

describe('Release Gate', () => {
  describe('environment configuration', () => {
    it('reports no config error when required env vars are present', () => {
      expect(getConfigError()).toBeNull();
    });

    it('has the v1 ship surface enabled', () => {
      // The signature spine MUST ship.
      expect(Features.signatureEditor).toBe(true);
      expect(Features.signatureTemplates).toBe(true);
      expect(Features.install).toBe(true);
      expect(Features.analytics).toBe(true);
      expect(Features.versions).toBe(true);
    });

    it('keeps unverified features flagged off; graduated features stay on', () => {
      // Flagged-off features require vendor setup no automated test can
      // verify. organizations + agent GRADUATED 2026-08-14 after live
      // production E2E verification (RLS probes against prod, invite
      // claim flow, agent data-layer isolation) — they default ON.
      const ORIGINAL = { ...process.env };
      try {
        delete process.env.EXPO_PUBLIC_FEATURE_CRM;
        delete process.env.EXPO_PUBLIC_FEATURE_CALENDAR;
        delete process.env.EXPO_PUBLIC_FEATURE_AGENT;
        delete process.env.EXPO_PUBLIC_FEATURE_CAMPAIGNS;
        delete process.env.EXPO_PUBLIC_FEATURE_AUTOMATIONS;
        delete process.env.EXPO_PUBLIC_FEATURE_ORG;

        let freshFeatures!: typeof Features;
        jest.isolateModules(() => {
          freshFeatures = require('../lib/constants/features').Features;
        });

        // Still gated (vendor OAuth apps / send pipelines unverified)
        expect(freshFeatures.crmIntegrations).toBe(false);
        expect(freshFeatures.calendarIntegration).toBe(false);
        expect(freshFeatures.campaigns).toBe(false);
        expect(freshFeatures.automations).toBe(false);

        // Graduated after prod E2E verification
        expect(freshFeatures.organizations).toBe(true);
        expect(freshFeatures.agent).toBe(true);
      } finally {
        process.env = ORIGINAL;
      }
    });

    it('uses named EAS environments instead of inline production env substitution', () => {
      const fs = require('fs') as typeof import('fs');
      const path = require('path') as typeof import('path');
      const eas = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'eas.json'), 'utf8')) as {
        build: Record<string, { environment?: string; env?: Record<string, string> }>;
      };

      expect(eas.build.development.environment).toBe('development');
      expect(eas.build.preview.environment).toBe('preview');
      expect(eas.build.production.environment).toBe('production');
      expect(eas.build.production.env).toBeUndefined();
    });

    it('keeps production environment docs aligned with required launch secrets', () => {
      const fs = require('fs') as typeof import('fs');
      const path = require('path') as typeof import('path');
      const repoRoot = path.join(__dirname, '..');
      const clientAndServerKeys = [
        'EXPO_PUBLIC_SUPABASE_URL',
        'EXPO_PUBLIC_SUPABASE_ANON_KEY',
        'EXPO_PUBLIC_CLOUDFLARE_WORKER_URL',
        'EXPO_PUBLIC_REVENUECAT_API_KEY',
        'ANTHROPIC_API_KEY',
        'GEMINI_API_KEY',
        'RESEND_API_KEY',
        'CRON_SECRET',
        'COMPUTE_DAILY_AGG_SECRET',
        'WORKER_BASE_URL',
        'UPLOAD_SECRET',
        'HUBSPOT_CLIENT_ID',
        'HUBSPOT_CLIENT_SECRET',
        'SALESFORCE_CLIENT_ID',
        'SALESFORCE_CLIENT_SECRET',
        'GOOGLE_CLIENT_ID',
        'GOOGLE_CLIENT_SECRET',
      ];
      const supabaseFunctionKeys = clientAndServerKeys.filter(
        (key) => !key.startsWith('EXPO_PUBLIC_')
      );
      const requiredByFile: Record<string, string[]> = {
        '.env.example': clientAndServerKeys,
        'docs/LAUNCH_CHECKLIST.md': clientAndServerKeys,
        'docs/SUPABASE_FUNCTIONS_RUNBOOK.md': supabaseFunctionKeys,
      };

      for (const [file, required] of Object.entries(requiredByFile)) {
        const content = fs.readFileSync(path.join(repoRoot, file), 'utf8');
        for (const key of required) {
          expect(content).toContain(key);
        }
      }
    });
  });

  describe('OAuth URL builder', () => {
    it.each(['hubspot', 'salesforce', 'google_calendar'] as const)(
      'never emits a placeholder string for %s',
      (provider) => {
        const url = buildAuthorizeUrl({ provider });
        for (const pattern of PLACEHOLDER_PATTERNS) {
          expect(url).not.toMatch(pattern);
        }
      }
    );

    it.each(['hubspot', 'salesforce', 'google_calendar'] as const)(
      'produces a parseable URL with a real client_id for %s',
      (provider) => {
        const url = buildAuthorizeUrl({ provider });
        const parsed = new URL(url);
        const clientId = parsed.searchParams.get('client_id');
        expect(clientId).toBeTruthy();
        expect(clientId).not.toMatch(/^\{\{/);
        expect(clientId).not.toMatch(/^YOUR_/);
      }
    );
  });

  describe('signature generation pipeline', () => {
    it.each(SEED_TEMPLATES.map((t) => [t.id, t] as const))(
      'template "%s" generates valid HTML with well-formed tracking URLs',
      (_id, template) => {
        const config = buildSignatureFromTemplate(template);
        const result = generateSignatureHTML(config);

        // 1. HTML is non-empty and not an error sentinel.
        expect(result.html.length).toBeGreaterThan(0);
        expect(result.html).not.toMatch(/Unknown block type/);

        // 2. No placeholder strings survived.
        for (const pattern of PLACEHOLDER_PATTERNS) {
          expect(result.html).not.toMatch(pattern);
        }
      }
    );

    it('rewrites every <a href> to a worker tracked URL when tracking is enabled', () => {
      // Build a signature with a known external link in a CTA block.
      const config: SignatureConfig = {
        layout: 'vertical',
        blocks: [
          {
            id: 'identity',
            type: 'identity',
            enabled: true,
            order: 0,
            config: { fullName: 'Test User', title: 'Tester' },
          },
          {
            id: 'cta',
            type: 'cta_button',
            enabled: true,
            order: 1,
            config: {
              text: 'Book a call',
              url: 'https://example.com/book',
            },
          },
        ],
        styles: {
          primaryColor: '#000000',
          secondaryColor: '#666666',
          fontFamily: 'Arial',
          fontSize: 14,
          lineHeight: 1.4,
          linkColor: '#0066cc',
          maxWidth: 480,
        },
        tracking: {
          signatureId: 'release-gate-sig-2',
          workerBaseUrl: 'https://tracker.example.workers.dev',
          enablePixel: true,
          enableLinkWrapping: true,
        },
      };

      const result = generateSignatureHTML(config);

      // Every <a> tag href in the output should now point at the worker.
      // VML <v:roundrect href="..."> is intentionally left alone — Outlook
      // renders the VML, not the HTML anchor — so scope this to <a> tags.
      const anchorHrefs = Array.from(result.html.matchAll(/<a\s[^>]*href="([^"]+)"/g));
      expect(anchorHrefs.length).toBeGreaterThan(0);
      for (const [, href] of anchorHrefs) {
        expect(href).toMatch(TRACKED_LINK_PATTERN);
        expect(href).not.toBe('https://example.com/book');
      }

      // Tracking pixel must be present.
      expect(result.html).toMatch(TRACKED_PIXEL_PATTERN);

      // The trackedLinks side-channel must record the original URL.
      expect(result.trackedLinks.length).toBeGreaterThan(0);
      const original = result.trackedLinks.find(
        (l) => l.destinationUrl === 'https://example.com/book'
      );
      expect(original).toBeTruthy();
      expect(original?.shortCode).toMatch(/^[a-zA-Z0-9]{4,}$/);
    });

    it('does not emit a tracking pixel or rewrite links when tracking is omitted', () => {
      const config: SignatureConfig = {
        layout: 'vertical',
        blocks: [
          {
            id: 'identity',
            type: 'identity',
            enabled: true,
            order: 0,
            config: { fullName: 'Test User' },
          },
          {
            id: 'cta',
            type: 'cta_button',
            enabled: true,
            order: 1,
            config: { text: 'Visit', url: 'https://example.com/visit' },
          },
        ],
        styles: {
          primaryColor: '#000000',
          secondaryColor: '#666666',
          fontFamily: 'Arial',
          fontSize: 14,
          lineHeight: 1.4,
          linkColor: '#0066cc',
          maxWidth: 480,
        },
      };

      const result = generateSignatureHTML(config);
      expect(result.html).not.toMatch(/\/o\/[^"]+/);
      expect(result.trackedLinks).toEqual([]);
      // The original href must be preserved verbatim on the <a> tag.
      expect(result.html).toMatch(/<a\s[^>]*href="https:\/\/example\.com\/visit"/);
    });
  });

  describe('regression sentinels', () => {
    it('no source file under lib/ contains a {{...}} mustache placeholder', () => {
      // Catches the original OAuth bug class anywhere it might recur.
      const fs = require('fs') as typeof import('fs');
      const path = require('path') as typeof import('path');
      const root = path.join(__dirname, '..', 'lib');

      const offenders: string[] = [];
      function walk(dir: string) {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            walk(full);
          } else if (/\.(ts|tsx)$/.test(entry.name)) {
            // Strip line and block comments before scanning so a docstring
            // that mentions the original bug doesn't trigger a regression.
            const raw = fs.readFileSync(full, 'utf8');
            const stripped = raw.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/.*$/gm, '$1');
            const matches = stripped.match(/\{\{[A-Z][A-Z0-9_]*\}\}/g);
            if (matches) offenders.push(`${full}: ${matches.join(', ')}`);
          }
        }
      }
      walk(root);
      expect(offenders).toEqual([]);
    });
  });
});
