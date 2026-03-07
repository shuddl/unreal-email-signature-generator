# Email Siggy — Browser Extension

Companion Chrome/Firefox browser extension for the Email Siggy iOS app.
Insert your signatures into Gmail and Outlook Web with one click.

---

## One-Time Setup

### 1. Add your Supabase credentials

The extension talks directly to the same Supabase project as the iOS app.
You need to set two constants in **two files**:

| File | Constant |
|------|----------|
| `background.js` | `SUPABASE_URL`, `SUPABASE_ANON_KEY` |
| `popup/popup.js` | `SUPABASE_URL`, `SUPABASE_ANON_KEY` |

Find these values in the iOS app's environment:

```bash
# From the iOS project root:
cat .env | grep SUPABASE
# or
cat supabase/config.toml | grep api_url
```

Replace the placeholder strings in both files:

```js
// Before
const SUPABASE_URL = 'https://YOUR_PROJECT.supabase.co';
const SUPABASE_ANON_KEY = 'YOUR_ANON_KEY';

// After
const SUPABASE_URL = 'https://xyzabcdef.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...';
```

### 2. (Optional) Regenerate icons

The placeholder icons (solid violet squares) work for development.
To generate pixel-perfect icons with the lettermark:

**Option A — ImageMagick:**
```bash
chmod +x create-icons.sh
./create-icons.sh
```

**Option B — Node canvas:**
```bash
npm install canvas   # may require: brew install pkg-config cairo pango libpng jpeg
node icons/generate.js
```

---

## Loading in Chrome

1. Open `chrome://extensions/`
2. Enable **Developer mode** (top-right toggle)
3. Click **Load unpacked**
4. Select the `extension/` directory

The "Email Siggy" extension appears in your toolbar.

### Reloading after edits

On the `chrome://extensions/` page, click the refresh icon on the Email Siggy card.
For content script changes, also reload the Gmail/Outlook tab.

---

## Loading in Firefox (Temporary)

1. Open `about:debugging#/runtime/this-firefox`
2. Click **Load Temporary Add-on…**
3. Navigate to the `extension/` directory and select `manifest.json`

> Note: Firefox requires the extension to be reloaded after each browser restart
> when loaded as a temporary add-on. For a permanent install, the extension must
> be signed via [addons.mozilla.org](https://addons.mozilla.org).

---

## How to Use

1. Click the **Email Siggy** icon in your browser toolbar
2. Sign in with your Email Siggy account (same credentials as the iOS app)
3. Open Gmail (`mail.google.com`) or Outlook Web
4. Start composing a new email
5. Click a signature in the popup — it inserts at the bottom of the compose area
6. Type your message above the inserted signature

---

## Troubleshooting

| Symptom | Fix |
|---------|-----|
| "No active tab found" | Make sure Gmail or Outlook is the active tab |
| "Could not find compose window" | Open a compose/new-email window first |
| "Reload the email page and try again" | The content script may not have loaded yet; reload the email tab |
| "Session expired" | Sign out and sign back in |
| Signature not appearing | Check the browser console for `[Email Siggy]` log lines |

---

## Architecture

```
extension/
  manifest.json          MV3 manifest — permissions, content scripts, popup
  background.js          Service worker — auth storage, Supabase REST calls
  content/
    gmail.js             Injected into mail.google.com — inserts HTML into compose
    outlook.js           Injected into Outlook Web — same pattern
  popup/
    popup.html           Extension popup UI (320px wide)
    popup.js             Login flow, signature list, message dispatch
    popup.css            Dark theme (bg #080810, accent #7C3AED)
  icons/
    icon16.png           Toolbar icon (16x16)
    icon48.png           Extension management page (48x48)
    icon128.png          Chrome Web Store listing (128x128)
    generate.js          Node canvas icon generator
  create-icons.sh        ImageMagick icon generator
```

### Message Flow

```
popup.js  ──GET_SIGNATURES──▶  background.js  ──REST──▶  Supabase
popup.js  ◀──{ signatures }──  background.js

popup.js  ──INSERT_SIGNATURE──▶  content/gmail.js   (or outlook.js)
                                  └─ injects HTML into compose
```

---

## Development Notes

- No build step required — vanilla JS, load unpacked directly
- Content scripts use `MutationObserver` for SPA navigation compatibility
- `data-email-siggy` attribute prevents duplicate signature injection
- Existing Email Siggy signature is replaced (not appended) on each insert
- Token expiry is checked client-side; re-login is required when expired (MVP)
