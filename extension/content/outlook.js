/**
 * Email Siggy — Outlook Web Content Script
 *
 * Injects email signatures into Outlook Web (live.com, office.com, office365.com).
 *
 * Approach:
 *   - MutationObserver watches for Outlook compose panes appearing in the DOM
 *   - Popup sends INSERT_SIGNATURE message with the HTML to inject
 *   - Existing Email Siggy signatures are replaced on re-insert
 *
 * Assumptions:
 *   - Outlook Web compose area uses [contenteditable="true"] with role="textbox"
 *     or an aria-label containing "compose", "message body", or "email body"
 *   - Outlook SPA navigation means compose panes appear/disappear dynamically
 *   - Auto-insert on compose open is deferred (same as Gmail script)
 */

'use strict';

/* global chrome */

// Selectors tried in priority order to locate the Outlook compose area
const OUTLOOK_COMPOSE_SELECTORS = [
  // New Outlook (2023+)
  '[aria-label*="Message body"][contenteditable="true"]',
  '[aria-label*="message body"][contenteditable="true"]',
  '[aria-label*="compose"][contenteditable="true"]',
  // Outlook.com / OWA classic
  'div[contenteditable="true"][role="textbox"]',
  // Broad fallback — any large contenteditable inside the reading pane area
  '.ms-Fabric [contenteditable="true"][role="textbox"]',
];

// ---------------------------------------------------------------------------
// Message listener — receives INSERT_SIGNATURE from popup
// ---------------------------------------------------------------------------
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'INSERT_SIGNATURE') {
    const result = insertSignatureOutlook(message.html);
    sendResponse({ ok: result });
    return true;
  }
  if (message.type === 'PING') {
    sendResponse({ alive: true, platform: 'outlook' });
    return true;
  }
});

// ---------------------------------------------------------------------------
// Signature insertion
// ---------------------------------------------------------------------------

/**
 * Find the active Outlook compose pane and inject the signature HTML.
 * Returns true on success, false if no compose pane was found.
 */
function insertSignatureOutlook(html) {
  const compose = findActiveCompose();

  if (!compose) {
    console.warn('[Email Siggy] No Outlook compose pane found');
    return false;
  }

  // Remove any previously injected Email Siggy signature
  const existing = compose.querySelector('[data-email-siggy]');
  if (existing) existing.remove();

  // Build signature wrapper
  const sigDiv = document.createElement('div');
  sigDiv.setAttribute('data-email-siggy', 'true');
  sigDiv.style.marginTop = '8px';
  sigDiv.style.borderTop = '1px solid #e0e0e0';
  sigDiv.style.paddingTop = '8px';
  sigDiv.innerHTML = html;

  // Outlook's compose area sometimes has a default placeholder — append after it
  compose.appendChild(sigDiv);

  // Move caret to start so user types above the signature
  moveCursorToStart(compose);

  // Dispatch an input event so Outlook's React/Fabric layer knows the DOM changed
  compose.dispatchEvent(new Event('input', { bubbles: true }));

  console.log('[Email Siggy] Signature inserted into Outlook compose');
  return true;
}

/**
 * Try each selector in priority order and return the first match.
 */
function findActiveCompose() {
  for (const selector of OUTLOOK_COMPOSE_SELECTORS) {
    const elements = document.querySelectorAll(selector);
    if (elements.length > 0) {
      // Return the last matching element — typically the most recently opened pane
      return elements[elements.length - 1];
    }
  }
  return null;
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
    // Non-critical
  }
}

// ---------------------------------------------------------------------------
// MutationObserver — watch for new compose panes
// ---------------------------------------------------------------------------

function handleNewComposePane(compose) {
  if (compose.dataset.siggyWatched) return;
  compose.dataset.siggyWatched = 'true';
  console.log('[Email Siggy] New Outlook compose pane detected');
}

const observer = new MutationObserver((mutations) => {
  for (const mutation of mutations) {
    for (const node of mutation.addedNodes) {
      if (node.nodeType !== Node.ELEMENT_NODE) continue;

      // Check if node itself matches any compose selector
      for (const selector of OUTLOOK_COMPOSE_SELECTORS) {
        if (node.matches && node.matches(selector)) {
          handleNewComposePane(node);
          break;
        }
        // Or if it contains a matching element
        if (node.querySelectorAll) {
          const found = node.querySelectorAll(selector);
          for (const el of found) handleNewComposePane(el);
        }
      }
    }
  }
});

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', startObserver);
} else {
  startObserver();
}

function startObserver() {
  observer.observe(document.body, { childList: true, subtree: true });
  console.log('[Email Siggy] Outlook content script active');
}
