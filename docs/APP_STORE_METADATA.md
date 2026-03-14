# App Store Connect Metadata (Submission Source of Truth)

Last revised: March 12, 2026  
Owner issue: `DRA-167`  
Dependency note: legal URL text remains blocked on `DRA-138` counsel approval.

This file is the canonical copy/paste source for App Store Connect metadata. It is intentionally constrained to implemented release scope and excludes roadmap-only claims.

---

## 1. Product Identity

- **App Name:** `Email Siggy`
- **Subtitle (<=30 chars):** `Signatures that sell.`
- **Primary Category:** `Business`
- **Secondary Category:** `Productivity`

---

## 2. Promotional Text (<=170 chars)

`Build polished email signatures, rotate banner campaigns, and track engagement from your iPhone. Update once and keep every signature current.`

---

## 3. Description (App Store Long Description)

`Email Siggy helps teams and solo operators build professional email signatures from iPhone, then manage updates without rebuilding from scratch.`

`What you can do in this release:`

- Create signatures with a modular editor and template flows.
- Save, version, and roll back signature variants.
- Configure banner and campaign surfaces in-app.
- Add dynamic blocks (QR code and countdown) for live content.
- Connect integrations and configure automations from dedicated hubs.
- Review analytics dashboards and campaign performance views.
- Manage organization and brand-kit settings for team workflows.

`Built for polished email-first workflows where every sent message should look on-brand and measurable.`

---

## 4. Keywords (<=100 chars total)

`email signature,signature,business email,banners,templates,email analytics,campaigns,automation`

---

## 5. URL Fields

- **Support URL:** `https://emailsiggy.app/support`
- **Marketing URL:** `https://emailsiggy.app`
- **Privacy Policy URL:** `https://emailsiggy.app/privacy`
- **Terms URL (internal reference):** `https://emailsiggy.app/terms`

URL alignment notes:

- In-app legal links currently point to `https://emailsiggy.app/privacy` and `https://emailsiggy.app/terms` in `/app/profile/index.tsx`.
- Policy page legal text is pending counsel-approved replacement under `DRA-138`.

---

## 6. App Review Information

`Do not commit reviewer credentials to git. Enter review credentials directly in App Store Connect secure fields.`

- **Review Sign-In Required:** `Yes`
- **Demo Account Source:** Release manager secure vault entry (`Email Siggy App Review`)
- **Demo Account Scope:** Access to signatures, templates, campaigns, dynamic blocks, integrations, automations, paywall, org screens.

### App Review Notes (paste into ASC)

`Email Siggy requires sign-in to access core functionality.`

`Suggested reviewer flow:`

1. Open Work tab -> Signatures/Templates.
2. Open Create tab -> Dynamic Blocks -> create QR or countdown block.
3. Open Command tab -> Campaigns/Automations.
4. Open Config tab -> Organization/Integrations/Upgrade.

`The app uses hosted policy URLs:`

- `https://emailsiggy.app/privacy`
- `https://emailsiggy.app/terms`

---

## 7. Metadata Guardrails (No Over-Claim)

Do not claim the following in App Store listing copy until corresponding issues are fully complete:

- Counsel-finalized legal policy language (`DRA-138`).
- Final App Store screenshot matrix (`DRA-168`).
- Any feature marked `❌ Missing` in `docs/FEATURE_STATUS_MATRIX.md`.

---

## 8. Submission Checklist

- [ ] App name/subtitle entered exactly as above.
- [ ] Promotional text copied without edits that introduce new claims.
- [ ] Description copied and validated against implemented features.
- [ ] Keywords length verified in App Store Connect.
- [ ] Support/marketing/privacy URLs resolve publicly.
- [ ] Review account credentials added in ASC secure fields (not in repo).
- [ ] Review notes pasted with current navigation flow.
- [ ] Legal owner confirms `DRA-138` approval before submission.
