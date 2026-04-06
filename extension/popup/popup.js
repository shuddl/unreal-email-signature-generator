/**
 * Email Siggy — Extension Popup Script
 *
 * Flow:
 *   1. On open: check chrome.storage.local for a valid Supabase session
 *   2. No session  → show login form
 *   3. Session found → request signatures from background.js → show list
 *   4. Signature clicked → send INSERT_SIGNATURE to active tab content script
 *   5. Sign Out → clear storage → show login form
 *
 * Assumptions:
 *   - SUPABASE_URL and SUPABASE_ANON_KEY match the values in background.js
 *   - Password login (grant_type=password) is used for simplicity;
 *     OAuth / magic-link can be added in a future iteration
 *   - Session is stored as the raw Supabase auth response object
 *   - The popup is only 320 px wide; signature previews are name-only
 */

'use strict';

/* global chrome */

// Loaded by popup.html via <script src="../config.js"> before this file.
const { SUPABASE_URL, SUPABASE_ANON_KEY } = self.EMAIL_SIGGY_CONFIG;
const CONFIG_IS_PLACEHOLDER = self.EMAIL_SIGGY_CONFIG.isPlaceholder;

// ---------------------------------------------------------------------------
// DOM references
// ---------------------------------------------------------------------------
const views = {
  loading:    document.getElementById('loading-view'),
  login:      document.getElementById('login-view'),
  signatures: document.getElementById('signatures-view'),
};

const emailInput    = document.getElementById('email-input');
const passwordInput = document.getElementById('password-input');
const loginBtn      = document.getElementById('login-btn');
const loginError    = document.getElementById('login-error');
const signaturesList = document.getElementById('signatures-list');
const emptyState    = document.getElementById('empty-state');
const logoutBtn     = document.getElementById('logout-btn');
const statusDot     = document.getElementById('status-dot');
const toast         = document.getElementById('toast');

// ---------------------------------------------------------------------------
// View management
// ---------------------------------------------------------------------------

function showView(name) {
  Object.entries(views).forEach(([key, el]) => {
    el.classList.toggle('hidden', key !== name);
  });
}

function setStatus(state) {
  statusDot.className = `dot dot--${state}`;
  const titles = { online: 'Connected', offline: 'Not connected', error: 'Error' };
  statusDot.title = titles[state] || '';
}

// ---------------------------------------------------------------------------
// Toast notification
// ---------------------------------------------------------------------------

let toastTimer = null;

function showToast(message, durationMs = 2000) {
  toast.textContent = message;
  toast.classList.remove('hidden');
  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.add('hidden'), durationMs);
}

// ---------------------------------------------------------------------------
// Error display
// ---------------------------------------------------------------------------

function showLoginError(message) {
  loginError.textContent = message;
  loginError.classList.remove('hidden');
}

function clearLoginError() {
  loginError.textContent = '';
  loginError.classList.add('hidden');
}

// ---------------------------------------------------------------------------
// Startup — check stored session
// ---------------------------------------------------------------------------

async function init() {
  showView('loading');

  const session = await new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: 'GET_AUTH' }, resolve);
  });

  if (!session) {
    setStatus('offline');
    showView('login');
    return;
  }

  // Check expiry
  if (session.expires_at && Date.now() / 1000 > session.expires_at) {
    await clearSession();
    setStatus('offline');
    showView('login');
    return;
  }

  await loadSignatures();
}

// ---------------------------------------------------------------------------
// Load + render signatures
// ---------------------------------------------------------------------------

async function loadSignatures() {
  showView('loading');

  const result = await new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: 'GET_SIGNATURES' }, resolve);
  });

  if (result.error) {
    setStatus('error');
    // If auth-related, drop back to login
    if (result.error.includes('authenticated') || result.error.includes('expired')) {
      await clearSession();
      showView('login');
      return;
    }
    // Otherwise show empty state with error hint
    renderSignatures([]);
    showView('signatures');
    return;
  }

  setStatus('online');
  renderSignatures(result.signatures || []);
  showView('signatures');
}

function renderSignatures(signatures) {
  signaturesList.innerHTML = '';

  if (signatures.length === 0) {
    emptyState.classList.remove('hidden');
    return;
  }

  emptyState.classList.add('hidden');

  signatures.forEach((sig) => {
    const btn = document.createElement('button');
    btn.className = 'signature-item';
    btn.setAttribute('role', 'listitem');
    btn.setAttribute('aria-label', `Insert signature: ${sig.name}`);
    btn.innerHTML = `
      <span class="sig-name">${escapeHtml(sig.name)}</span>
      <span class="sig-arrow" aria-hidden="true">&#8594;</span>
    `;
    btn.addEventListener('click', () => insertSignature(sig));
    signaturesList.appendChild(btn);
  });
}

// ---------------------------------------------------------------------------
// Insert signature into active tab
// ---------------------------------------------------------------------------

async function insertSignature(sig) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (!tab) {
    showToast('No active tab found', 2000);
    return;
  }

  // Verify the tab is a supported email client
  const url = tab.url || '';
  const isGmail   = url.includes('mail.google.com');
  const isOutlook = url.includes('outlook.live.com') ||
                    url.includes('outlook.office.com') ||
                    url.includes('outlook.office365.com');

  if (!isGmail && !isOutlook) {
    showToast('Open Gmail or Outlook first', 2500);
    return;
  }

  try {
    const response = await chrome.tabs.sendMessage(tab.id, {
      type: 'INSERT_SIGNATURE',
      html: sig.html_content,
    });

    if (response && response.ok) {
      showToast('Signature inserted!');
    } else {
      showToast('Could not find compose window', 2500);
    }
  } catch (err) {
    // Content script not yet loaded or messaging error
    console.error('[Email Siggy] Insert error:', err);
    showToast('Reload the email page and try again', 3000);
  }
}

// ---------------------------------------------------------------------------
// Login
// ---------------------------------------------------------------------------

loginBtn.addEventListener('click', async () => {
  clearLoginError();

  if (CONFIG_IS_PLACEHOLDER) {
    showLoginError('Extension not configured — edit extension/config.js with your Supabase URL and anon key, then reload the extension.');
    return;
  }

  const email    = emailInput.value.trim();
  const password = passwordInput.value;

  if (!email || !password) {
    showLoginError('Please enter your email and password.');
    return;
  }

  loginBtn.disabled = true;
  loginBtn.textContent = 'Signing in…';

  try {
    const response = await fetch(
      `${SUPABASE_URL}/auth/v1/token?grant_type=password`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SUPABASE_ANON_KEY,
        },
        body: JSON.stringify({ email, password }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      const msg = data?.error_description || data?.message || 'Sign-in failed. Check your credentials.';
      showLoginError(msg);
      return;
    }

    // Store session via background service worker
    await new Promise((resolve) => {
      chrome.runtime.sendMessage({ type: 'SET_AUTH', session: data }, resolve);
    });

    await loadSignatures();
  } catch (err) {
    console.error('[Email Siggy] Login error:', err);
    showLoginError('Network error — check your connection.');
  } finally {
    loginBtn.disabled = false;
    loginBtn.textContent = 'Sign In';
  }
});

// Allow pressing Enter in password field to submit
passwordInput.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') loginBtn.click();
});

// ---------------------------------------------------------------------------
// Logout
// ---------------------------------------------------------------------------

logoutBtn.addEventListener('click', async () => {
  await clearSession();
  setStatus('offline');
  emailInput.value = '';
  passwordInput.value = '';
  clearLoginError();
  showView('login');
});

function clearSession() {
  return new Promise((resolve) => {
    chrome.runtime.sendMessage({ type: 'CLEAR_AUTH' }, resolve);
  });
}

// ---------------------------------------------------------------------------
// Utility
// ---------------------------------------------------------------------------

function escapeHtml(str) {
  const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' };
  return String(str).replace(/[&<>"']/g, (c) => map[c]);
}

// ---------------------------------------------------------------------------
// Boot
// ---------------------------------------------------------------------------
init();
