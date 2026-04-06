/**
 * Email Siggy — Background Service Worker (Manifest V3)
 *
 * Responsibilities:
 *   1. Store and retrieve Supabase auth session via chrome.storage.local
 *   2. Fetch the user's active signatures from Supabase REST API
 *   3. Handle message passing between popup and content scripts
 *
 * Assumptions:
 *   - Supabase JWT is stored as { access_token, refresh_token, expires_at }
 *   - Only signatures with is_active = true are fetched
 *   - Token refresh is handled by re-login (silent refresh not implemented here)
 */

/* global chrome, importScripts */

// Load the shared config (single source of truth — see extension/config.js).
// MV3 service workers support importScripts at top-level.
importScripts('config.js');

const { SUPABASE_URL, SUPABASE_ANON_KEY } = self.EMAIL_SIGGY_CONFIG;

if (self.EMAIL_SIGGY_CONFIG.isPlaceholder) {
  console.error(
    '[Email Siggy] extension/config.js still contains placeholder values. ' +
      'Edit it to point at your Supabase project before reloading the extension.',
  );
}

// ---------------------------------------------------------------------------
// Message router
// ---------------------------------------------------------------------------
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  switch (message.type) {
    case 'GET_SIGNATURES':
      getSignatures().then(sendResponse);
      return true; // keep channel open for async response

    case 'GET_AUTH':
      chrome.storage.local.get(['supabase_session'], (result) => {
        sendResponse(result.supabase_session || null);
      });
      return true;

    case 'SET_AUTH':
      chrome.storage.local.set({ supabase_session: message.session }, () => {
        sendResponse({ ok: true });
      });
      return true;

    case 'CLEAR_AUTH':
      chrome.storage.local.remove(['supabase_session'], () => {
        sendResponse({ ok: true });
      });
      return true;

    default:
      // Unknown message — ignore
      break;
  }
});

// ---------------------------------------------------------------------------
// Supabase helpers
// ---------------------------------------------------------------------------

/**
 * Retrieve the stored session and fetch active signatures.
 * Returns { signatures: [] } on success or { error: string, signatures: [] } on failure.
 */
async function getSignatures() {
  const stored = await getStoredSession();

  if (!stored) {
    return { error: 'Not authenticated', signatures: [] };
  }

  // Check token expiry (Supabase sets expires_at as Unix timestamp in seconds)
  if (stored.expires_at && Date.now() / 1000 > stored.expires_at) {
    return { error: 'Session expired — please sign in again', signatures: [] };
  }

  try {
    const url =
      `${SUPABASE_URL}/rest/v1/signatures` +
      `?select=id,name,html_content,created_at` +
      `&is_active=eq.true` +
      `&order=created_at.desc`;

    const response = await fetch(url, {
      headers: {
        Authorization: `Bearer ${stored.access_token}`,
        apikey: SUPABASE_ANON_KEY,
        'Content-Type': 'application/json',
      },
    });

    if (response.status === 401) {
      // Token rejected — clear storage so popup shows login
      await clearStoredSession();
      return { error: 'Session expired — please sign in again', signatures: [] };
    }

    if (!response.ok) {
      const body = await response.text();
      console.error('[Email Siggy] Failed to fetch signatures:', response.status, body);
      return { error: 'Failed to load signatures', signatures: [] };
    }

    const signatures = await response.json();
    console.log(`[Email Siggy] Loaded ${signatures.length} signature(s)`);
    return { signatures };
  } catch (err) {
    console.error('[Email Siggy] Network error fetching signatures:', err);
    return { error: 'Network error — check your connection', signatures: [] };
  }
}

// ---------------------------------------------------------------------------
// Storage helpers (promisified wrappers)
// ---------------------------------------------------------------------------

function getStoredSession() {
  return new Promise((resolve) => {
    chrome.storage.local.get(['supabase_session'], (result) => {
      resolve(result.supabase_session || null);
    });
  });
}

function clearStoredSession() {
  return new Promise((resolve) => {
    chrome.storage.local.remove(['supabase_session'], resolve);
  });
}
