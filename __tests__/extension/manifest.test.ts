/**
 * Browser extension manifest + config sanity test.
 *
 * Asserts:
 *   1. extension/manifest.json is valid JSON.
 *   2. manifest_version is 3 (Chrome MV3 / Firefox MV3-compatible).
 *   3. Required permissions are present and minimal (no over-permissioning).
 *   4. Background service worker file exists.
 *   5. Every content script file referenced from manifest exists on disk.
 *   6. Popup HTML loads config.js BEFORE popup.js (config must be a global
 *      by the time popup.js runs).
 *   7. extension/config.js declares EMAIL_SIGGY_CONFIG with the
 *      isPlaceholder field used by the popup login guard.
 *
 * Catches the class of bug where someone reorganizes the extension
 * folder and the popup tries to read EMAIL_SIGGY_CONFIG before
 * config.js loads, or moves a content script and forgets to update
 * the manifest.
 */

import * as fs from 'fs';
import * as path from 'path';

const EXT_DIR = path.join(__dirname, '..', '..', 'extension');

describe('Browser extension manifest + config', () => {
  let manifest: Record<string, unknown>;

  beforeAll(() => {
    const raw = fs.readFileSync(path.join(EXT_DIR, 'manifest.json'), 'utf8');
    manifest = JSON.parse(raw);
  });

  it('manifest.json parses as valid JSON', () => {
    expect(manifest).toBeDefined();
    expect(typeof manifest).toBe('object');
  });

  it('manifest_version is 3', () => {
    expect(manifest.manifest_version).toBe(3);
  });

  it('declares minimal required permissions', () => {
    const perms = manifest.permissions as string[];
    expect(perms).toContain('storage');
    expect(perms).toContain('activeTab');
    // Should NOT have broad permissions like "tabs" or "<all_urls>".
    expect(perms).not.toContain('tabs');
    expect(perms).not.toContain('<all_urls>');
  });

  it('host permissions are scoped to mail clients only', () => {
    const hosts = manifest.host_permissions as string[];
    expect(hosts.length).toBeGreaterThan(0);
    for (const h of hosts) {
      expect(h).toMatch(/mail\.google\.com|outlook\.(live|office|office365)\.com/);
    }
  });

  it('background service worker file exists', () => {
    const bg = manifest.background as { service_worker: string };
    expect(bg).toBeDefined();
    expect(fs.existsSync(path.join(EXT_DIR, bg.service_worker))).toBe(true);
  });

  it('every content_scripts file exists', () => {
    const scripts = manifest.content_scripts as { js: string[] }[];
    for (const block of scripts) {
      for (const js of block.js) {
        expect(fs.existsSync(path.join(EXT_DIR, js))).toBe(true);
      }
    }
  });

  it('action.default_popup file exists', () => {
    const action = manifest.action as { default_popup: string };
    expect(fs.existsSync(path.join(EXT_DIR, action.default_popup))).toBe(true);
  });

  it('popup.html loads ../config.js BEFORE popup.js (script order)', () => {
    // Match actual <script src="..."> tags only, not comments mentioning
    // a filename. The comment "<!-- Signature items injected by popup.js -->"
    // would otherwise be a false positive earlier in the document.
    const popupHtml = fs.readFileSync(path.join(EXT_DIR, 'popup', 'popup.html'), 'utf8');
    const configIdx = popupHtml.indexOf('<script src="../config.js"');
    const popupIdx = popupHtml.indexOf('<script src="popup.js"');
    expect(configIdx).toBeGreaterThan(-1);
    expect(popupIdx).toBeGreaterThan(-1);
    expect(configIdx).toBeLessThan(popupIdx);
  });

  it('config.js declares EMAIL_SIGGY_CONFIG with isPlaceholder', () => {
    const config = fs.readFileSync(path.join(EXT_DIR, 'config.js'), 'utf8');
    expect(config).toMatch(/EMAIL_SIGGY_CONFIG/);
    expect(config).toMatch(/isPlaceholder/);
    expect(config).toMatch(/SUPABASE_URL/);
    expect(config).toMatch(/SUPABASE_ANON_KEY/);
  });

  it('background.js loads config via importScripts', () => {
    const bg = fs.readFileSync(path.join(EXT_DIR, 'background.js'), 'utf8');
    expect(bg).toMatch(/importScripts\s*\(\s*['"]config\.js['"]\s*\)/);
    expect(bg).toMatch(/EMAIL_SIGGY_CONFIG/);
  });

  it('popup.js reads config from EMAIL_SIGGY_CONFIG and refuses login on placeholders', () => {
    const popup = fs.readFileSync(path.join(EXT_DIR, 'popup', 'popup.js'), 'utf8');
    expect(popup).toMatch(/EMAIL_SIGGY_CONFIG/);
    expect(popup).toMatch(/CONFIG_IS_PLACEHOLDER|isPlaceholder/);
    expect(popup).toMatch(/Extension not configured|placeholder/i);
  });

  it('manifest does not request the full <all_urls> origin', () => {
    const json = JSON.stringify(manifest);
    expect(json).not.toContain('<all_urls>');
  });
});
