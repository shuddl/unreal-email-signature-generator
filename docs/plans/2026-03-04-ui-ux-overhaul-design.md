# UI/UX Overhaul — Brutalist/Swiss Modern Design System

**Date:** 2026-03-04
**Branch:** feat/phase2-block-system
**Approach:** Parallel screen rebuild (Approach B) — NativeWind alongside existing Paper, replace screen by screen

---

## Vision

Brutalist/Swiss Modern aesthetic. Negative space as a primary design asset. Asymmetric oversized display typography. Monochrome with coral as a single tasteful accent. No icons unless absolutely unavoidable. Hairline borders only.

Reference aesthetic: Swiss International Typographic Style meets digital brutalism. Think Müller-Brockmann grids broken intentionally. Type at scale. Nothing decorative that isn't structural.

---

## Design System

### Colors

```
bg:           #FFFFFF
surface:      #F7F7F7
fg:           #0A0A0A
fg-secondary: #6B6B6B

coral:        #E8614A   (one element per screen maximum)
coral-muted:  rgba(232,97,74,0.12)

border:       rgba(0,0,0,0.10)   (hairline, 0.5px–1px only)
```

### Typography

| Role | Font | Weight | Size | Notes |
|------|------|--------|------|-------|
| display | Syne | 800 | 48–72px | Oversized, left-aligned, may bleed right edge |
| headline | Syne | 700 | 28px | Section titles |
| title | Space Grotesk | 500 | 16px | Card titles |
| body | Space Grotesk | 400 | 14px | Content |
| caption | Space Grotesk | 400 | 11px | Uppercase, tracked wide |
| mono | Space Mono | 400 | 13px | HTML/code preview |

Fonts loaded via `@expo-google-fonts/syne`, `@expo-google-fonts/space-grotesk`, `@expo-google-fonts/space-mono`.

### Spacing

NativeWind defaults (4px base grid). Generous — whitespace is intentional.

### Border Radius

`none` on all components. Square edges throughout. Brutalist principle.

---

## Navigation

**4 text-only tabs** (no icons, no labels below — the text IS the label):

```
WORK  |  CREATE  |  COMMAND  |  CONFIG
────                                     ← coral underline on active tab
```

Tab groupings:
- **WORK** — Signatures, Templates
- **CREATE** — Editor, Banners, Dynamic Blocks
- **COMMAND** — Agent hub, Analytics, Campaigns, Automations
- **CONFIG** — Settings, Org, Integrations, Profile, Paywall

**Screen headers:** No Appbar. Each screen renders its own oversized Syne 800 display title, left-aligned, asymmetric. Back nav is plain `‹` text character.

---

## Component Patterns

### Cards
- No background fill
- 0.5px hairline border `rgba(0,0,0,0.10)`
- No border radius
- Long-press or swipe for actions (no 3-dot menus)

### Buttons
- **Primary:** Full-width, black fill `#0A0A0A`, white text, no border radius
- **Ghost:** No fill, 0.5px border, black text
- **Destructive:** Ghost + coral text `#E8614A`
- No icons inside buttons. No pill shapes.

### Inputs
- Bottom-border only (hairline), no box
- Label: uppercase, 10px, Space Grotesk, tracked wide
- No border radius

### Data/Stats
- Numbers rendered as display type: Syne 800, 56px
- Label below: uppercase caption, coral color

### Empty States
- Oversized Syne 800 message fills ~60% screen width
- Ghost button, left-aligned (not centered)
- No illustrations

### Lists
- Hairline ruled lines between items
- No card chrome
- Arrow `→` right-aligned for navigable items

---

## Implementation Stack

- **NativeWind v4** + Tailwind config replacing React Native Paper
- **@expo-google-fonts/syne** — display + headline
- **@expo-google-fonts/space-grotesk** — body
- **@expo-google-fonts/space-mono** — code
- **Reanimated** — kept for animations
- **@gorhom/bottom-sheet** — kept for modals/sheets
- Remove: `react-native-paper`, `react-native-vector-icons`

---

## Parallel Agent Groups

### Group A — Foundation (must complete first)
1. NativeWind setup, tailwind.config, fonts, global CSS
2. Design token file (`lib/constants/design.ts`)
3. Core component library (`components/ui/`)
4. Navigation restructure (4 tabs)

### Group B — WORK tab screens
- Signatures list
- Templates list
- Template detail

### Group C — CREATE tab screens
- Editor
- Banner create/detail
- Dynamic blocks (list, QR, countdown)

### Group D — COMMAND tab screens
- Agent dashboard + inbox + brief + lab + profile
- Analytics
- Campaigns
- Automations

### Group E — CONFIG tab screens
- Settings (with real toggles)
- Org + brand-kit
- Integrations
- Profile
- Paywall
- Notifications

### Group F — Auth screens
- Login, Signup, Forgot Password
- Onboarding wizard
- Setup wizard

---

## Phasing

1. **Group A first** — foundation must exist before screen groups
2. **Groups B–F in parallel** — once foundation is done
3. **Remove Paper** — after all screens migrated
4. **Polish pass** — animations, edge cases, accessibility
