/**
 * Email Siggy — Extension Runtime Config
 *
 * SINGLE source of truth for the Supabase project the extension talks to.
 * Edit the two values below once; both background.js and popup.js read
 * from here, so they can never drift apart.
 *
 * Find these values in the iOS app's environment:
 *   cat .env | grep SUPABASE
 * or in: Supabase Dashboard → Project Settings → API
 *
 * Loaded by:
 *   • background.js  via importScripts('config.js')
 *   • popup/popup.html  via <script src="../config.js"> before popup.js
 */

// Replace these placeholders before loading the extension. The popup will
// refuse to sign in and surface an inline error if either is left blank or
// still set to the placeholder string below.
const SUPABASE_URL = 'https://YOUR_PROJECT.supabase.co';
const SUPABASE_ANON_KEY = 'YOUR_ANON_KEY';

// Expose on the global scope for both service-worker and DOM contexts.
// `self` exists in both `window` (popup) and `ServiceWorkerGlobalScope`
// (background.js), so this single assignment covers both runtimes.
self.EMAIL_SIGGY_CONFIG = Object.freeze({
  SUPABASE_URL,
  SUPABASE_ANON_KEY,
  isPlaceholder:
    SUPABASE_URL === 'https://YOUR_PROJECT.supabase.co' ||
    SUPABASE_ANON_KEY === 'YOUR_ANON_KEY' ||
    !SUPABASE_URL ||
    !SUPABASE_ANON_KEY,
});
