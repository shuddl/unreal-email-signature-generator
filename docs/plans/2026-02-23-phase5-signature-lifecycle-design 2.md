# Phase 5: Signature Lifecycle — Design

**Objective:** User can install, compare versions, and rollback safely.

**Approach:** Snapshot-based versioning with clipboard install flow and test email stub.

---

## 1. Version Snapshots

Every call to `updateSignature` inserts a snapshot of the **previous** config into `signature_versions` before overwriting. This preserves history without changing the current save flow.

- Table: `signature_versions` (matches long-term schema in `00000000000000_initial_schema.sql`)
- Columns: id, signature_id, version, config (JSONB), html, change_summary, changed_by, created_at
- Cap: 20 versions per signature. On insert, delete oldest if count exceeds cap.
- `change_summary`: auto-generated string describing what changed (e.g., "Updated 3 blocks, changed colors").

Rollback is **non-destructive**: restoring version N creates version N+1 with the old config. History is append-only.

## 2. Stores

### `lib/stores/versions.ts`

```
versions: VersionRecord[]
isLoading: boolean
error: string | null

loadVersions(signatureId) → fetch from signature_versions ordered by version DESC
rollbackToVersion(signatureId, versionId) → read version config → call updateSignature → creates new current version
```

### `lib/stores/install.ts`

```
isCopying: boolean
isSendingTest: boolean
copyError: string | null
testEmailError: string | null

copySignatureHTML(signatureId) → get HTML from signatures store → copy to clipboard via expo-clipboard
sendTestEmail(signatureId) → call Supabase Edge Function → sends signature HTML to user's email
```

## 3. Install Flow

- **Copy HTML**: Uses `expo-clipboard` to copy the rendered HTML to clipboard. Shows success toast via Snackbar.
- **Test Email**: Calls `send-test-email` Edge Function with signature ID. Function fetches HTML from DB and sends to authenticated user's email. Rate limited to 5/hour.
- **Install Guides**: Static instructions for Gmail, Outlook, and Apple Mail. Shown on a dedicated screen with the copy button at the top.

## 4. UI Screens

### Version History (`app/signature/[id]/versions.tsx`)
- FlatList of version snapshots
- Each row: version number, date, change summary
- "Restore" button per row → confirmation dialog → rollback
- Empty state when no versions yet (first save hasn't happened)

### Install Guide (`app/signature/[id]/install.tsx`)
- "Copy Signature" button (prominent, top)
- "Send Test Email" button
- Expandable sections for Gmail, Outlook, Apple Mail with step-by-step instructions
- Success/error feedback via Snackbar

### Editor Enhancements
- Add "Copy" icon button to `EditorHeader` (clipboard icon)
- Add "History" icon button to `EditorHeader` (clock/history icon)
- Both navigate to respective screens

### Signature List Enhancements
- Long-press menu on signature cards: Edit, Copy, Version History, Install Guide, Delete
- Replace current delete icon with overflow menu

## 5. Edge Function (`supabase/functions/send-test-email/`)

- Receives `{ signatureId }` in body
- Verifies auth (JWT from request header)
- Fetches signature HTML from DB (with RLS — user can only access own signatures)
- Sends email via Resend API (or stubs response if no API key configured)
- Returns `{ success: true }` or error
- Rate limit: 5 emails per hour per user (tracked via simple in-memory map, acceptable for MVP)

## 6. Database Migration

```sql
CREATE TABLE signature_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  signature_id UUID REFERENCES signatures(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  config JSONB NOT NULL,
  html TEXT,
  change_summary TEXT,
  changed_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(signature_id, version)
);

CREATE INDEX idx_sig_versions_sig_id ON signature_versions(signature_id, version DESC);

ALTER TABLE signature_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view own signature versions" ON signature_versions
  FOR SELECT USING (
    signature_id IN (SELECT id FROM signatures WHERE user_id = auth.uid())
  );

CREATE POLICY "Users can insert own signature versions" ON signature_versions
  FOR INSERT WITH CHECK (
    signature_id IN (SELECT id FROM signatures WHERE user_id = auth.uid())
  );
```

## 7. Types

```typescript
interface VersionRecord {
  id: string;
  signatureId: string;
  version: number;
  config: SignatureConfig;
  html: string | null;
  changeSummary: string | null;
  createdAt: string;
}
```

## 8. What's NOT Included (YAGNI)

- Visual side-by-side diff viewer
- Version branching or forking
- Share sheet / AirDrop
- Automatic version naming
- Version pinning or "starred" versions
- Export as .html file download
