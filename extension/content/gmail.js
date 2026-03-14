/**
 * Email Siggy — Gmail Content Script
 *
 * Injects email signatures into Gmail compose windows.
 *
 * Approach:
 *   - MutationObserver watches for new compose windows appearing in the DOM
 *   - Popup sends INSERT_SIGNATURE message with the HTML to inject
 *   - Existing Email Siggy signatures are replaced (not duplicated) on re-insert
 *
 * Assumptions:
 *   - Gmail's compose editable div is identified by g_editable="true" attribute
 *   - A fallback selector covers newer Gmail DOM structures
 *   - Auto-insert on compose open is opt-in; no default signature is inserted
 *     automatically (avoids inserting unwanted content on every compose)
 */

'use strict';

/* global chrome */

// ---------------------------------------------------------------------------
// Message listener — receives INSERT_SIGNATURE from popup
// ---------------------------------------------------------------------------
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'INSERT_SIGNATURE') {
    const result = insertSignatureGmail(message.html);
    sendResponse({ ok: result });
    return true;
  }
  if (message.type === 'PING') {
    // Lets popup verify the content script is alive
    sendResponse({ alive: true, platform: 'gmail' });
    return true;
  }
});

// ---------------------------------------------------------------------------
// Signature insertion
// ---------------------------------------------------------------------------

/**
 * Find the active (focused) Gmail compose window and inject the signature HTML.
 * Returns true on success, false if no compose window was found.
 */
function insertSignatureGmail(html) {
  const compose = findActiveCompose();

  if (!compose) {
    console.warn('[Email Siggy] No Gmail compose window found');
    return false;
  }

  // Remove any previously injected Email Siggy signature to avoid duplication
  const existing = compose.querySelector('[data-email-siggy]');
  if (existing) existing.remove();

  // Build signature wrapper with tracking marker
  const sigDiv = document.createElement('div');
  sigDiv.setAttribute('data-email-siggy', 'true');
  sigDiv.style.marginTop = '8px';
  sigDiv.style.borderTop = '1px solid #e0e0e0';
  sigDiv.style.paddingTop = '8px';
  sigDiv.innerHTML = html;

  // Append at the end of the compose body
  compose.appendChild(sigDiv);

  // Move caret to beginning of compose so the user types above the signature
  moveCursorToStart(compose);

  console.log('[Email Siggy] Signature inserted into Gmail compose');
  return true;
}

/**
 * Locate the currently focused or most recently opened compose editable.
 * Tries multiple selectors to handle Gmail DOM variations.
 */
function findActiveCompose() {
  // Primary: Gmail marks the editable body with g_editable="true"
  const editables = document.querySelectorAll('[g_editable="true"][contenteditable="true"]');
  if (editables.length > 0) {
    // Return the last one — most likely the newly opened compose
    return editables[editables.length - 1];
  }

  // Fallback: newer Gmail may use class-based selectors
  const fallback = document.querySelector('.Am.Al.editable[contenteditable="true"]');
  if (fallback) return fallback;

  // Last-resort: any contenteditable inside a compose dialog
  const dialog = document.querySelector('[role="dialog"] [contenteditable="true"]');
  return dialog || null;
}

/**
 * Move the text cursor to the very start of a contenteditable element.
 */
function moveCursorToStart(element) {
  try {
    const range = document.createRange();
    const sel = window.getSelection();
    range.setStart(element, 0);
    range.collapse(true);
    sel.removeAllRanges();
    sel.addRange(range);
    element.focus();
  } catch (_) {
    // Non-critical — cursor placement is a UX enhancement
  }
}

// ---------------------------------------------------------------------------
// MutationObserver — watch for new compose windows
// ---------------------------------------------------------------------------

/**
 * When a new compose editable appears, mark it so we know it's been seen.
 * Auto-insert is intentionally disabled in MVP — the user clicks from the
 * popup to insert a specific signature.
 *
 * Assumption: auto-insert default signature is deferred to a future setting.
 */
function handleNewComposeWindow(compose) {
  if (compose.dataset.siggyWatched) return;
  compose.dataset.siggyWatched = 'true';
  console.log('[Email Siggy] New Gmail compose window detected');
}

const observer = new MutationObserver((mutations) => {
  for (const mutation of mutations) {
    for (const node of mutation.addedNodes) {
      if (node.nodeType !== Node.ELEMENT_NODE) continue;

      // Check if the added node itself is a compose editable
      if (
        node.getAttribute &&
        node.getAttribute('g_editable') === 'true' &&
        node.getAttribute('contenteditable') === 'true'
      ) {
        handleNewComposeWindow(node);
        continue;
      }

      // Or if it contains one
      const nested = node.querySelectorAll
        ? node.querySelectorAll('[g_editable="true"][contenteditable="true"]')
        : [];
      for (const el of nested) {
        handleNewComposeWindow(el);
      }
    }
  }
});

// Start observing once the DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startObserver);
} else {
  startObserver();
}

function startObserver() {
  observer.observe(document.body, { childList: true, subtree: true });
  console.log('[Email Siggy] Gmail content script active');
}
