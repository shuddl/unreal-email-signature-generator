# Phase 2: Block System Design

## Goal

Build the signature editor UI and persistence layer so users can create, edit, and manage email signatures with a visual block-based editor. Exit criteria from AGENTS.md: **"Add/remove/reorder blocks persists and renders correctly."**

## Architecture

Bottom-up, state-first approach: build Zustand stores and Supabase persistence first, then wire up the UI. The Phase 1 HTML generator pipeline (`SignatureConfig -> blocks -> layout -> tracking -> TrackedHTML`) already handles rendering — Phase 2 creates the editing surface that produces `SignatureConfig` objects.

### Tech Stack

- **State:** Zustand 5 (stores for signatures + editor UI)
- **UI:** React Native Paper (MD3), react-native-draggable-flatlist (reorder)
- **Preview:** WebView rendering live HTML from `generateSignatureHTML()`
- **Persistence:** Supabase PostgreSQL with RLS
- **Navigation:** Expo Router (modal stack for editor)

---

## Data Layer

### Database Schema

```sql
CREATE TABLE signatures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) NOT NULL,
  name TEXT NOT NULL DEFAULT 'Untitled Signature',
  config JSONB NOT NULL,
  html TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  is_default BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE signatures ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage own signatures" ON signatures
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

CREATE INDEX idx_signatures_user_id ON signatures(user_id);
CREATE INDEX idx_signatures_updated_at ON signatures(updated_at DESC);
```

### Zustand Stores

**`useSignatureStore`** (lib/stores/signatures.ts)

Manages signature CRUD and the list of user signatures.

```typescript
interface SignatureRecord {
  id: string;
  name: string;
  config: SignatureConfig;
  html: string | null;
  version: number;
  isDefault: boolean;
  createdAt: string;
  updatedAt: string;
}

interface SignatureStore {
  signatures: SignatureRecord[];
  currentId: string | null;
  isLoading: boolean;
  error: string | null;

  // CRUD
  loadSignatures: () => Promise<void>;
  createSignature: (name?: string) => Promise<string>; // returns id
  updateSignature: (id: string, config: SignatureConfig) => Promise<void>;
  deleteSignature: (id: string) => Promise<void>;
  renameSignature: (id: string, name: string) => Promise<void>;
  setDefault: (id: string) => Promise<void>;

  // Selection
  setCurrentId: (id: string | null) => void;
  getCurrentConfig: () => SignatureConfig | null;
}
```

**`useEditorStore`** (lib/stores/editor.ts)

Ephemeral editor UI state + block mutation actions that operate on a local draft of `SignatureConfig`.

```typescript
interface EditorStore {
  // Draft config (local copy, saved on explicit save)
  draft: SignatureConfig | null;
  isDirty: boolean;

  // UI state
  selectedBlockId: string | null;
  isInspectorOpen: boolean;
  isBlockPickerOpen: boolean;
  isStylePanelOpen: boolean;

  // Lifecycle
  initDraft: (config: SignatureConfig) => void;
  saveDraft: () => SignatureConfig; // returns config for persistence
  discardDraft: () => void;

  // Block operations
  addBlock: (type: BlockType) => void;
  removeBlock: (id: string) => void;
  moveBlock: (fromIndex: number, toIndex: number) => void;
  toggleBlock: (id: string) => void;
  updateBlockConfig: (id: string, config: Record<string, unknown>) => void;

  // Layout & styles
  setLayout: (layout: LayoutType) => void;
  updateStyles: (styles: Partial<GlobalStyles>) => void;

  // UI actions
  selectBlock: (id: string | null) => void;
  openInspector: () => void;
  closeInspector: () => void;
  openBlockPicker: () => void;
  closeBlockPicker: () => void;
  openStylePanel: () => void;
  closeStylePanel: () => void;
}
```

### Default Block Configs

Each block type has a factory function that returns sensible defaults:

```typescript
// lib/editor/block-defaults.ts
const BLOCK_DEFAULTS: Record<BlockType, () => Record<string, unknown>> = {
  identity: () => ({ fullName: '', title: '', company: '' }),
  contact: () => ({ email: '', phone: '', layout: 'horizontal', showIcons: true }),
  social: () => ({ links: [], iconStyle: 'filled', iconSize: 24 }),
  // ... etc for all 17 types
};
```

---

## UI Components

### Screen Architecture

```
SignaturesListScreen (app/(tabs)/signatures/index.tsx)
  ├─ SignatureCard (card with name, preview thumbnail, last edited)
  └─ FAB "Create New"

SignatureEditorScreen (app/editor/[id].tsx) — full-screen modal
  ├─ EditorHeader (back, name input, save button)
  ├─ EditorCanvas (WebView with live HTML preview, top ~40%)
  ├─ BlockList (bottom ~60%, scrollable, draggable)
  │   └─ BlockListItem (drag handle, icon, name, enabled toggle, delete)
  ├─ BlockToolbar (floating bar at bottom of block list)
  │   └─ "Add Block" button → opens BlockPicker
  ├─ BlockPicker (bottom sheet, categorized grid)
  ├─ BlockInspector (bottom sheet, config form for selected block)
  │   └─ Per-type forms: IdentityForm, ContactForm, SocialForm,
  │      LogoForm, HeadshotForm, CtaButtonForm
  │   └─ GenericConfigForm (JSON fallback for other 11 types)
  └─ StylePanel (bottom sheet: layout picker, color inputs, font picker)
```

### EditorCanvas (Live Preview)

- Uses `react-native-webview` to render the HTML output
- Calls `generateSignatureHTML(draft)` from Phase 1
- Debounced at 300ms to avoid re-rendering on every keystroke
- Shows a placeholder when no blocks are enabled
- No tracking applied in preview mode (omit `tracking` config)

### BlockList (Drag-and-Drop Reorder)

- Uses `react-native-draggable-flatlist` (wraps Reanimated)
- Each item shows: drag handle icon | block type icon | block name | toggle switch | delete button
- On drag end: calls `moveBlock(from, to)` which recomputes `order` fields
- Tapping a block item selects it and opens the inspector

### BlockPicker (Add Blocks)

Bottom sheet presenting the 17 block types in a categorized grid:

| Category | Blocks |
|----------|--------|
| Essential | identity, contact, social, logo, headshot |
| Actions | cta_button, meeting_scheduler, app_download |
| Content | banner, announcement, testimonial, video_thumbnail |
| Utility | divider, disclaimer, green_dot, qr_code, countdown |

Each block type shows an icon and name. Tapping adds the block at the end of the list with defaults, selects it, and opens the inspector.

### BlockInspector (Edit Block Config)

Bottom sheet with a form specific to the selected block's type.

**Phase 2 scope — typed forms for 6 essential blocks:**
- `IdentityForm` — fullName (required), title, company, pronouns, credentials, colors
- `ContactForm` — email, phone, address, fax, website, layout toggle, showIcons
- `SocialForm` — dynamic list of platform+URL pairs, icon style picker, size slider
- `LogoForm` — image URL input (later: image picker), dimensions, link URL, alt text
- `HeadshotForm` — image URL input, shape picker (circle/rounded/square), size, border
- `CtaButtonForm` — text (required), URL (required), colors, border radius, padding

**Remaining 11 block types** get `GenericConfigForm` — a dynamic form that renders TextInput fields for each key in the block's config object. Functional but not polished; typed forms ship in later phases.

### StylePanel

Bottom sheet with:
- **Layout picker** — 5 options (vertical, horizontal, hybrid, two_column, card) shown as small visual previews
- **Primary/secondary/link colors** — color input fields (text hex input for now; full color picker in Phase 3)
- **Font family** — dropdown of email-safe fonts (Arial, Georgia, Verdana, Tahoma, Times New Roman)
- **Font size** — number input with stepper
- **Max width** — number input (default 600)

### Navigation

```
(tabs)/signatures/index.tsx  →  tap card or FAB  →  /editor/[id]
```

The editor is presented as a **full-screen modal** (Expo Router `presentation: 'modal'`). This keeps tab navigation out of the way and gives maximum screen space.

Back navigation triggers a "discard unsaved changes?" alert if `isDirty` is true.

---

## Block Operation Behaviors

| Operation | Behavior |
|-----------|----------|
| **Add** | Append to end, assign `order = blocks.length`, set `enabled = true`, fill with defaults |
| **Remove** | Remove from array, recompute `order` for remaining blocks |
| **Reorder** | Swap positions, recompute all `order` fields sequentially |
| **Toggle** | Flip `enabled` flag; block stays in list but is excluded from HTML output |
| **Edit config** | Shallow merge new config values into existing `block.config` |
| **Save** | Copy `draft` from editor store → call `updateSignature()` on signature store → upsert to Supabase |

---

## Persistence Flow

1. User opens editor → `initDraft(config)` copies the saved config
2. All edits mutate the local `draft` only
3. User taps "Save" → `saveDraft()` returns config → `updateSignature(id, config)` → Supabase upsert
4. On upsert, server also regenerates `html` column via `generateSignatureHTML()`
5. User taps "Back" → if dirty, show discard dialog

Auto-save is explicitly **not** included in Phase 2. Manual save keeps the UX predictable and avoids race conditions.

---

## Scope Boundaries

### In Scope (Phase 2)
- Signature CRUD (create, read, update, delete)
- Block add/remove/reorder/toggle/edit
- Live WebView preview
- 6 typed block inspector forms + generic fallback
- Global style editing (colors, font, layout)
- Supabase persistence with RLS
- Signature list screen with cards

### Out of Scope (Phase 3+)
- Image picker / upload (Phase 2 uses URL text input)
- Color picker component (Phase 2 uses hex text input)
- Templates / presets
- Signature versioning / undo-redo
- Analytics integration
- Banner management
- Auto-save / conflict resolution
- Clipboard copy / share
- Dark mode preview toggle
- Remaining 11 typed block inspector forms

---

## Success Criteria

Phase 2 is complete when:
1. User can create a new signature from the signatures list
2. User can add blocks from all 17 types via the block picker
3. User can remove blocks from the editor
4. User can reorder blocks via drag-and-drop
5. User can edit block config via the inspector (6 typed forms + generic)
6. User can change layout and global styles
7. Live preview updates as blocks are modified
8. Saving persists to Supabase and reloading shows the same signature
9. All operations are covered by tests (stores unit tests, component tests)
