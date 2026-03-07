# UI/UX Overhaul Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace React Native Paper with NativeWind + custom components, implementing a Brutalist/Swiss Modern design system across all 47 screens.

**Architecture:** Parallel rebuild — Group A (foundation) must complete first, then Groups B–F execute simultaneously. Each group rebuilds its screens from scratch in the new system. Paper is removed last.

**Tech Stack:** NativeWind v4, Tailwind CSS v3, @expo-google-fonts/syne, @expo-google-fonts/space-grotesk, @expo-google-fonts/space-mono, React Native, Expo Router v6, Reanimated, @gorhom/bottom-sheet

---

## GROUP A — Foundation (MUST COMPLETE BEFORE B–F)

### Task 1: Install NativeWind and Tailwind

**Files:**
- Modify: `package.json`
- Create: `tailwind.config.js`
- Create: `global.css`
- Create: `nativewind-env.d.ts`
- Modify: `babel.config.js`
- Modify: `metro.config.js`

**Step 1: Install packages**

```bash
npx expo install nativewind tailwindcss@^3.4.17
npx expo install @expo-google-fonts/syne @expo-google-fonts/space-grotesk @expo-google-fonts/space-mono
npx expo install expo-font
```

**Step 2: Create tailwind.config.js**

```js
/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './app/**/*.{js,jsx,ts,tsx}',
    './components/**/*.{js,jsx,ts,tsx}',
    './lib/**/*.{js,jsx,ts,tsx}',
  ],
  presets: [require('nativewind/preset')],
  theme: {
    extend: {
      colors: {
        bg: '#FFFFFF',
        surface: '#F7F7F7',
        fg: '#0A0A0A',
        'fg-secondary': '#6B6B6B',
        coral: '#E8614A',
        'coral-muted': 'rgba(232,97,74,0.12)',
        border: 'rgba(0,0,0,0.10)',
      },
      fontFamily: {
        'syne-extrabold': ['Syne_800ExtraBold'],
        'syne-bold': ['Syne_700Bold'],
        'space-medium': ['SpaceGrotesk_500Medium'],
        'space-regular': ['SpaceGrotesk_400Regular'],
        'space-mono': ['SpaceMono_400Regular'],
      },
      fontSize: {
        display: ['64px', { lineHeight: '68px', letterSpacing: '-2px' }],
        headline: ['28px', { lineHeight: '32px', letterSpacing: '-0.5px' }],
        title: ['16px', { lineHeight: '22px' }],
        body: ['14px', { lineHeight: '20px' }],
        caption: ['11px', { lineHeight: '14px', letterSpacing: '0.08em' }],
        mono: ['13px', { lineHeight: '20px' }],
      },
      borderRadius: {
        none: '0px',
        DEFAULT: '0px',
      },
      borderWidth: {
        hairline: '0.5px',
      },
    },
  },
  plugins: [],
};
```

**Step 3: Create global.css**

```css
@tailwind base;
@tailwind components;
@tailwind utilities;
```

**Step 4: Create nativewind-env.d.ts**

```ts
/// <reference types="nativewind/types" />
```

**Step 5: Update babel.config.js**

```js
module.exports = function (api) {
  api.cache(true);
  return {
    presets: [
      ['babel-preset-expo', { jsxImportSource: 'nativewind' }],
    ],
    plugins: ['nativewind/babel'],
  };
};
```

**Step 6: Update metro.config.js** (create if missing)

```js
const { getDefaultConfig } = require('expo/metro-config');
const { withNativeWind } = require('nativewind/metro');

const config = getDefaultConfig(__dirname);

module.exports = withNativeWind(config, { input: './global.css' });
```

**Step 7: Verify builds without error**

```bash
npx expo start --clear
```

Expected: Dev server starts, no Metro errors about CSS.

**Step 8: Commit**

```bash
git add -A
git commit -m "feat(ui): install NativeWind v4 + Tailwind + Google Fonts"
```

---

### Task 2: Design Token File

**Files:**
- Create: `lib/constants/design.ts`

**Step 1: Create design tokens**

```ts
// lib/constants/design.ts
// Single source of truth for all design values.
// Use NativeWind className strings in components — this file is for
// programmatic use (StyleSheet, inline style, dynamic values).

export const colors = {
  bg: '#FFFFFF',
  surface: '#F7F7F7',
  fg: '#0A0A0A',
  fgSecondary: '#6B6B6B',
  coral: '#E8614A',
  coralMuted: 'rgba(232,97,74,0.12)',
  border: 'rgba(0,0,0,0.10)',
  white: '#FFFFFF',
  black: '#0A0A0A',
} as const;

export const fonts = {
  display: 'Syne_800ExtraBold',
  headline: 'Syne_700Bold',
  title: 'SpaceGrotesk_500Medium',
  body: 'SpaceGrotesk_400Regular',
  caption: 'SpaceGrotesk_400Regular',
  mono: 'SpaceMono_400Regular',
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
} as const;

export const type = {
  display: { fontFamily: fonts.display, fontSize: 64, lineHeight: 68, letterSpacing: -2 },
  headline: { fontFamily: fonts.headline, fontSize: 28, lineHeight: 32, letterSpacing: -0.5 },
  title: { fontFamily: fonts.title, fontSize: 16, lineHeight: 22 },
  body: { fontFamily: fonts.body, fontSize: 14, lineHeight: 20 },
  caption: { fontFamily: fonts.caption, fontSize: 11, lineHeight: 14, letterSpacing: 1.2, textTransform: 'uppercase' as const },
  mono: { fontFamily: fonts.mono, fontSize: 13, lineHeight: 20 },
} as const;
```

**Step 2: Commit**

```bash
git add lib/constants/design.ts
git commit -m "feat(ui): add design token constants"
```

---

### Task 3: Core Component Library

**Files:**
- Create: `components/ui/Text.tsx`
- Create: `components/ui/Button.tsx`
- Create: `components/ui/Input.tsx`
- Create: `components/ui/Card.tsx`
- Create: `components/ui/Divider.tsx`
- Create: `components/ui/Stat.tsx`
- Create: `components/ui/EmptyState.tsx`
- Create: `components/ui/ScreenHeader.tsx`
- Create: `components/ui/index.ts`

**Step 1: Text component**

```tsx
// components/ui/Text.tsx
import { Text as RNText, TextProps } from 'react-native';
import { type } from '../../lib/constants/design';

type Variant = keyof typeof type;

interface Props extends TextProps {
  variant?: Variant;
  color?: string;
}

export function Text({ variant = 'body', color, style, ...props }: Props) {
  return (
    <RNText
      style={[type[variant], color ? { color } : undefined, style]}
      {...props}
    />
  );
}
```

**Step 2: Button component**

```tsx
// components/ui/Button.tsx
import { Pressable, View, Text, StyleSheet } from 'react-native';
import { colors, type, spacing } from '../../lib/constants/design';

type Mode = 'primary' | 'ghost' | 'destructive';

interface Props {
  label: string;
  onPress: () => void;
  mode?: Mode;
  fullWidth?: boolean;
  disabled?: boolean;
}

export function Button({ label, onPress, mode = 'primary', fullWidth = true, disabled }: Props) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.base,
        styles[mode],
        fullWidth && styles.full,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text style={[styles.label, styles[`${mode}Label`]]}>{label.toUpperCase()}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  full: { width: '100%' },
  primary: { backgroundColor: colors.fg },
  ghost: { backgroundColor: 'transparent', borderWidth: 0.5, borderColor: colors.border },
  destructive: { backgroundColor: 'transparent', borderWidth: 0.5, borderColor: colors.coral },
  pressed: { opacity: 0.7 },
  disabled: { opacity: 0.4 },
  label: { ...type.caption, letterSpacing: 2 },
  primaryLabel: { color: colors.white },
  ghostLabel: { color: colors.fg },
  destructiveLabel: { color: colors.coral },
});
```

**Step 3: Input component**

```tsx
// components/ui/Input.tsx
import { View, TextInput, Text, StyleSheet, TextInputProps } from 'react-native';
import { colors, type, spacing } from '../../lib/constants/design';

interface Props extends TextInputProps {
  label: string;
  error?: string;
}

export function Input({ label, error, style, ...props }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label.toUpperCase()}</Text>
      <TextInput
        style={[styles.input, error ? styles.inputError : undefined, style]}
        placeholderTextColor={colors.fgSecondary}
        {...props}
      />
      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  label: { ...type.caption, color: colors.fgSecondary },
  input: {
    ...type.body,
    color: colors.fg,
    paddingVertical: spacing.sm,
    borderBottomWidth: 0.5,
    borderBottomColor: colors.border,
  },
  inputError: { borderBottomColor: colors.coral },
  error: { ...type.caption, color: colors.coral },
});
```

**Step 4: Card component**

```tsx
// components/ui/Card.tsx
import { View, StyleSheet, ViewProps } from 'react-native';
import { colors, spacing } from '../../lib/constants/design';

interface Props extends ViewProps {
  padding?: number;
}

export function Card({ padding = spacing.md, style, children, ...props }: Props) {
  return (
    <View style={[styles.card, { padding }, style]} {...props}>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderWidth: 0.5,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
});
```

**Step 5: Divider component**

```tsx
// components/ui/Divider.tsx
import { View, StyleSheet } from 'react-native';
import { colors } from '../../lib/constants/design';

export function Divider() {
  return <View style={styles.divider} />;
}

const styles = StyleSheet.create({
  divider: { height: 0.5, backgroundColor: colors.border, width: '100%' },
});
```

**Step 6: Stat component (number as display type)**

```tsx
// components/ui/Stat.tsx
import { View, Text, StyleSheet } from 'react-native';
import { colors, type, spacing } from '../../lib/constants/design';

interface Props {
  value: string | number;
  label: string;
  coral?: boolean;
}

export function Stat({ value, label, coral }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.value}>{value}</Text>
      <Text style={[styles.label, coral && styles.coralLabel]}>{label.toUpperCase()}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xs },
  value: { ...type.display, color: colors.fg },
  label: { ...type.caption, color: colors.fgSecondary },
  coralLabel: { color: colors.coral },
});
```

**Step 7: EmptyState component**

```tsx
// components/ui/EmptyState.tsx
import { View, Text, StyleSheet } from 'react-native';
import { colors, type, spacing } from '../../lib/constants/design';
import { Button } from './Button';

interface Props {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ message, actionLabel, onAction }: Props) {
  return (
    <View style={styles.container}>
      <Text style={styles.message}>{message}</Text>
      {actionLabel && onAction && (
        <Button label={actionLabel} onPress={onAction} mode="ghost" fullWidth={false} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, justifyContent: 'center', paddingHorizontal: spacing.lg, gap: spacing.xl },
  message: { ...type.display, fontSize: 48, color: colors.fg, lineHeight: 52 },
});
```

**Step 8: ScreenHeader component**

```tsx
// components/ui/ScreenHeader.tsx
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { colors, type, spacing } from '../../lib/constants/design';

interface Props {
  title: string;
  showBack?: boolean;
  action?: { label: string; onPress: () => void };
}

export function ScreenHeader({ title, showBack, action }: Props) {
  const router = useRouter();
  return (
    <View style={styles.container}>
      {showBack && (
        <Pressable onPress={() => router.back()} style={styles.back}>
          <Text style={styles.backText}>‹ BACK</Text>
        </Pressable>
      )}
      <Text style={styles.title} numberOfLines={1}>{title}</Text>
      {action && (
        <Pressable onPress={action.onPress}>
          <Text style={styles.action}>{action.label.toUpperCase()}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xl,
    paddingBottom: spacing.md,
    gap: spacing.xs,
    backgroundColor: colors.bg,
  },
  back: { marginBottom: spacing.xs },
  backText: { ...type.caption, color: colors.fgSecondary },
  title: { ...type.display, color: colors.fg },
  action: { ...type.caption, color: colors.coral },
});
```

**Step 9: Create barrel export**

```ts
// components/ui/index.ts
export { Text } from './Text';
export { Button } from './Button';
export { Input } from './Input';
export { Card } from './Card';
export { Divider } from './Divider';
export { Stat } from './Stat';
export { EmptyState } from './EmptyState';
export { ScreenHeader } from './ScreenHeader';
```

**Step 10: Commit**

```bash
git add components/ui/
git commit -m "feat(ui): add core brutalist component library"
```

---

### Task 4: Update Root Layout (remove PaperProvider, load fonts)

**Files:**
- Modify: `app/_layout.tsx`

**Step 1: Rewrite root layout**

```tsx
// app/_layout.tsx
import { useEffect } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import {
  useFonts,
  Syne_700Bold,
  Syne_800ExtraBold,
} from '@expo-google-fonts/syne';
import {
  SpaceGrotesk_400Regular,
  SpaceGrotesk_500Medium,
} from '@expo-google-fonts/space-grotesk';
import { SpaceMono_400Regular } from '@expo-google-fonts/space-mono';
import '../global.css';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../lib/stores/auth';
import { ErrorBoundary } from '../lib/components/ErrorBoundary';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const setSession = useAuthStore((s) => s.setSession);
  const isLoading = useAuthStore((s) => s.isLoading);

  const [fontsLoaded] = useFonts({
    Syne_700Bold,
    Syne_800ExtraBold,
    SpaceGrotesk_400Regular,
    SpaceGrotesk_500Medium,
    SpaceMono_400Regular,
  });

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });
    return () => subscription.unsubscribe();
  }, [setSession]);

  useEffect(() => {
    if (!isLoading && fontsLoaded) {
      SplashScreen.hideAsync();
    }
  }, [isLoading, fontsLoaded]);

  if (isLoading || !fontsLoaded) {
    return null;
  }

  return (
    <ErrorBoundary>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="editor" options={{ presentation: 'modal' }} />
        <Stack.Screen name="template" />
        <Stack.Screen name="signature" />
        <Stack.Screen name="banner" />
        <Stack.Screen name="dynamic" />
        <Stack.Screen name="setup" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="paywall" />
        <Stack.Screen name="automations" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="integrations" />
        <Stack.Screen name="org" />
        <Stack.Screen name="campaign" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="agent" />
        <Stack.Screen name="index" />
      </Stack>
    </ErrorBoundary>
  );
}
```

**Step 2: Commit**

```bash
git add app/_layout.tsx global.css
git commit -m "feat(ui): remove PaperProvider, load Syne + Space Grotesk fonts"
```

---

### Task 5: Rebuild Tab Navigation (4 text-only tabs)

**Files:**
- Modify: `app/(tabs)/_layout.tsx`

**Step 1: Rewrite tabs layout**

```tsx
// app/(tabs)/_layout.tsx
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Tabs, useRouter } from 'expo-router';
import { Redirect } from 'expo-router';
import { useAuthStore } from '../../lib/stores/auth';
import { colors, type, spacing } from '../../lib/constants/design';

const TAB_LABELS = ['WORK', 'CREATE', 'COMMAND', 'CONFIG'] as const;

function TabBar({ state, descriptors, navigation }: any) {
  return (
    <View style={styles.tabBar}>
      {state.routes.map((route: any, index: number) => {
        const isFocused = state.index === index;
        const label = TAB_LABELS[index] ?? route.name.toUpperCase();

        const onPress = () => {
          if (!isFocused) navigation.navigate(route.name);
        };

        return (
          <Pressable key={route.key} onPress={onPress} style={styles.tab}>
            <Text style={[styles.tabLabel, isFocused && styles.tabLabelActive]}>
              {label}
            </Text>
            {isFocused && <View style={styles.activeIndicator} />}
          </Pressable>
        );
      })}
    </View>
  );
}

export default function TabsLayout() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="signatures/index" />
      <Tabs.Screen name="create/index" />
      <Tabs.Screen name="command/index" />
      <Tabs.Screen name="config/index" />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.bg,
    borderTopWidth: 0.5,
    borderTopColor: colors.border,
    paddingBottom: 28, // safe area
    paddingTop: spacing.sm,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.xs,
    gap: 4,
  },
  tabLabel: { ...type.caption, color: colors.fgSecondary },
  tabLabelActive: { color: colors.fg },
  activeIndicator: {
    height: 1.5,
    width: 20,
    backgroundColor: colors.coral,
  },
});
```

**Note:** The existing tab folder names (signatures, templates, analytics, etc.) will remain for their screens. The 4 new top-level tabs (create, command, config) need hub screens that navigate into existing sub-screens. See Groups B–E for those hub screens.

**Step 2: Create hub screen placeholders**

```bash
mkdir -p app/\(tabs\)/create app/\(tabs\)/command app/\(tabs\)/config
```

These get real implementations in Groups B–E below.

**Step 3: Commit**

```bash
git add app/\(tabs\)/
git commit -m "feat(ui): rebuild tab navigation — 4 text tabs, coral active indicator"
```

---

## GROUP B — WORK Tab Screens

> Start after Group A is merged/complete.

**Screens:** Signatures list, Templates list, Template detail

### Task 6: Signatures Screen

**Files:**
- Modify: `app/(tabs)/signatures/index.tsx`

Replace the entire screen with the new design system. Key patterns:
- `ScreenHeader` with title "SIGNATURES"
- `FlatList` of `Card` components: signature name in `title` variant, domain in `caption`, open/click counts separated by coral `·`
- Long-press card → bottom sheet with actions (Edit, Copy HTML, Version History, Install, Delete)
- `Button` mode="ghost" fullWidth={false} at bottom for "NEW SIGNATURE" — left-aligned, not FAB
- `EmptyState` message="NOTHING\nHERE YET." actionLabel="CREATE SIGNATURE"
- No Paper components. No icons. No FAB.

**Step 1:** Read current `app/(tabs)/signatures/index.tsx` fully
**Step 2:** Rewrite using `ScreenHeader`, `Card`, `EmptyState`, `Button`, `Divider` from `components/ui`
**Step 3:** Replace Menu/FAB with `@gorhom/bottom-sheet` for actions
**Step 4:** Run app, verify screen renders correctly
**Step 5:** Commit: `feat(ui): rebuild signatures screen — brutalist design`

---

### Task 7: Templates Screen + Detail

**Files:**
- Modify: `app/(tabs)/templates/index.tsx`
- Modify: `app/template/[id].tsx`

Same pattern as signatures. Template cards show name + category label (coral, caption uppercase). Detail screen shows oversized title + preview + "USE TEMPLATE" primary button.

**Steps:** Read → Rewrite → Test → Commit: `feat(ui): rebuild templates screens`

---

## GROUP C — CREATE Tab Screens

> Start after Group A is complete.

**Hub screen:** `app/(tabs)/create/index.tsx` — list of 3 options (Editor, Banners, Dynamic Blocks) as ruled list items with `→` arrow. Oversized "CREATE." title.

### Task 8: CREATE Hub + Editor

**Files:**
- Create: `app/(tabs)/create/index.tsx`
- Modify: `app/editor/[id].tsx`

The editor is the most complex screen. Key points:
- Keep block drag-and-drop logic (`react-native-draggable-flatlist`) unchanged
- Replace all Paper components: Surface → `View`, Card → `Card`, Button → `Button`, TextInput → `Input`
- Block list items: hairline border, block type in caption uppercase, content preview in body
- Toolbar at bottom: row of text-only action labels (ADD BLOCK, PREVIEW, SAVE) separated by hairlines
- No FAB, no Paper icons

**Steps:** Read → Rewrite → Test → Commit: `feat(ui): rebuild editor screen`

---

### Task 9: Banner Screens

**Files:**
- Modify: `app/(tabs)/banners/index.tsx`
- Modify: `app/banner/create.tsx`
- Modify: `app/banner/[id].tsx`

Banner cards show name + dimensions as caption. Create form uses `Input` components. Image upload area: dashed 0.5px border box with "UPLOAD IMAGE" caption centered.

**Steps:** Read → Rewrite → Test → Commit: `feat(ui): rebuild banner screens`

---

### Task 10: Dynamic Block Screens

**Files:**
- Modify: `app/(tabs)/dynamic/index.tsx` (if exists, else list under create hub)
- Modify: `app/dynamic/[id].tsx`
- Modify: `app/dynamic/qr.tsx`
- Modify: `app/dynamic/countdown.tsx`

QR screen: large QR preview centered, "QR CODE" oversized title, URL input below. Countdown: large number display using `Stat` component.

**Steps:** Read → Rewrite → Test → Commit: `feat(ui): rebuild dynamic block screens`

---

## GROUP D — COMMAND Tab Screens

> Start after Group A is complete.

**Hub screen:** `app/(tabs)/command/index.tsx` — 4 ruled list items: Agent, Analytics, Campaigns, Automations.

### Task 11: COMMAND Hub

**Files:**
- Create: `app/(tabs)/command/index.tsx`

```tsx
// Oversized "COMMAND." title
// Ruled list:
// AGENT                                  →
// ─────────────────────────────────────────
// ANALYTICS                              →
// ─────────────────────────────────────────
// CAMPAIGNS                              →
// ─────────────────────────────────────────
// AUTOMATIONS                            →
```

**Steps:** Create → Test → Commit: `feat(ui): add COMMAND hub screen`

---

### Task 12: Agent Screens

**Files:**
- Modify: `app/agent/dashboard.tsx`
- Modify: `app/agent/inbox.tsx`
- Modify: `app/agent/brief.tsx`
- Modify: `app/agent/signature-lab.tsx`
- Modify: `app/agent/profile.tsx`

Dashboard: 3 `Stat` components in a row (pending tasks, last brief date, top variant). 4 ruled list nav items below. Brief: oversized date as display type, bullet list in body font. Inbox: task cards with hairline border, action buttons (APPROVE / REJECT) as ghost/destructive.

**Steps:** Read each → Rewrite → Test → Commit: `feat(ui): rebuild agent screens`

---

### Task 13: Analytics Screen

**Files:**
- Modify: `app/(tabs)/analytics/index.tsx`

This is the most data-dense screen. Key changes:
- Replace chip filters with plain text row: `ALL  ·  SIG 1  ·  SIG 2` (coral `·` separator, tapping makes active item coral)
- Replace SegmentedButtons with plain text: `7D  ·  30D  ·  90D`
- Keep `react-native-chart-kit` charts — they're fine, just remove Paper surface wrappers
- Stats: use `Stat` component for open/click counts
- Tables: ruled divider rows, no Card wrappers

**Steps:** Read → Rewrite → Test → Commit: `feat(ui): rebuild analytics screen`

---

### Task 14: Campaigns Screen

**Files:**
- Modify: `app/(tabs)/campaigns/index.tsx`
- Modify: `app/campaign/create.tsx`
- Modify: `app/campaign/[id].tsx`

Replace date TextInput with `@react-native-community/datetimepicker`. Campaign cards show name + scheduled date as caption, status badge (SCHEDULED / SENT) in coral if active.

**Steps:** Read → Rewrite → Test → Commit: `feat(ui): rebuild campaigns screens`

---

### Task 15: Automations Screen

**Files:**
- Modify: `app/automations/index.tsx`

Automation rule cards: trigger label in caption, action description in body, on/off toggle (replace Paper Switch with custom: a 24×14 rect with 0.5px border, filled rect inside when on, coral when active).

**Steps:** Read → Rewrite → Test → Commit: `feat(ui): rebuild automations screen`

---

## GROUP E — CONFIG Tab Screens

> Start after Group A is complete.

**Hub screen:** `app/(tabs)/config/index.tsx` — ruled list: Settings, Organization, Integrations, Profile, Notifications.

### Task 16: CONFIG Hub

**Files:**
- Create: `app/(tabs)/config/index.tsx`

Same ruled list pattern as COMMAND hub.

**Steps:** Create → Test → Commit: `feat(ui): add CONFIG hub screen`

---

### Task 17: Settings Screen (with real toggles)

**Files:**
- Modify: `app/(tabs)/settings/index.tsx`

Real toggles (custom, no Paper Switch) for:
- Notifications (on/off)
- Weekly digest (on/off)

Navigation list items:
- Organization
- Integrations
- Profile
- About (version number in caption)

Destructive "SIGN OUT" button at bottom.

**Steps:** Read → Rewrite → Test → Commit: `feat(ui): rebuild settings screen with real toggles`

---

### Task 18: Profile Screen (complete the stub)

**Files:**
- Modify or create: `app/profile/index.tsx`

Sections:
- Display name input
- Email (read-only, caption)
- Company + title inputs
- "SAVE CHANGES" primary button
- Account section: Change Password (ghost button), Delete Account (destructive)

Use `Input` + `Button` components throughout.

**Steps:** Read → Implement → Test → Commit: `feat(ui): implement profile screen`

---

### Task 19: Organization + Brand Kit Screens

**Files:**
- Modify: `app/org/index.tsx`
- Modify: `app/org/brand-kit.tsx`

Team members as ruled list rows with initials in a 32×32 square (0.5px border) instead of avatar circle. Invite button: ghost. Brand kit: color swatches as 48×48 squares with 0.5px border.

**Steps:** Read → Rewrite → Test → Commit: `feat(ui): rebuild org screens`

---

### Task 20: Integrations Screen

**Files:**
- Modify: `app/integrations/index.tsx`

11 provider rows in ruled list. Status indicator: CONNECTED (coral) or — (dash, fgSecondary). No provider logos/icons — just provider name in title + status caption.

**Steps:** Read → Rewrite → Test → Commit: `feat(ui): rebuild integrations screen`

---

### Task 21: Notifications Screen

**Files:**
- Modify: `app/notifications/index.tsx`

Notification list: timestamp in caption right-aligned, message in body. Unread items: left 2px coral bar. Empty state: "ALL CLEAR."

**Steps:** Read → Rewrite → Test → Commit: `feat(ui): rebuild notifications screen`

---

### Task 22: Paywall Screen

**Files:**
- Modify: `app/paywall/index.tsx`

4 plan tiers as `Card` rows stacked vertically. Selected plan: coral border (replace `borderColor: colors.border` with `colors.coral`). Price in `headline` variant. Feature list as plain text rows separated by hairlines. CTA: full-width primary button "START [PLAN NAME]".

**Steps:** Read → Rewrite → Test → Commit: `feat(ui): rebuild paywall screen`

---

## GROUP F — Auth + Onboarding Screens

> Start after Group A is complete. Independent of B–E.

### Task 23: Auth Screens

**Files:**
- Modify: `app/(auth)/login.tsx`
- Modify: `app/(auth)/signup.tsx`
- Modify: `app/(auth)/forgot-password.tsx`
- Modify: `app/(auth)/_layout.tsx`

Oversized "SIGGY." app name as display type, left-aligned, at top. Inputs use `Input` component (bottom-border only). Primary button "SIGN IN" / "CREATE ACCOUNT". Ghost button for secondary actions. No logos, no icons.

**Steps:** Read → Rewrite → Test → Commit: `feat(ui): rebuild auth screens`

---

### Task 24: Onboarding + Setup Wizards

**Files:**
- Modify: `app/onboarding/index.tsx`
- Modify: `app/setup/index.tsx`
- Modify: `app/setup/review.tsx`

Step indicator: plain text "1 / 4" in caption, top-right. Step title in headline. Content in body. Progress: thin 0.5px line at top, coral fill progressing left-to-right. No dots, no circles.

**Steps:** Read → Rewrite → Test → Commit: `feat(ui): rebuild onboarding + setup screens`

---

## GROUP G — Cleanup (after all groups complete)

### Task 25: Remove React Native Paper

**Files:**
- Modify: `package.json`
- Modify: any remaining files still importing from `react-native-paper`

**Step 1: Search for Paper imports**

```bash
grep -r "react-native-paper" app/ lib/ components/ --include="*.tsx" --include="*.ts" -l
```

**Step 2:** Fix any remaining imports

**Step 3: Remove packages**

```bash
npm uninstall react-native-paper react-native-vector-icons @expo/vector-icons
```

**Step 4:** Remove `lib/theme.ts` (replaced by `lib/constants/design.ts`)

**Step 5:** Run full test suite

```bash
npm test
```

**Step 6:** Commit

```bash
git commit -m "feat(ui): remove react-native-paper, complete NativeWind migration"
```

---

### Task 26: Update tests for new component structure

**Files:**
- Modify: `__tests__/screens/*.test.tsx` (any that reference Paper components)

Replace Paper component queries with plain Text/Pressable queries in `@testing-library/react-native`.

**Steps:** Run tests → Fix failures → Commit: `test: update screen tests for new component system`

---

## Execution Notes

- **NativeWind className strings** — Use `className` prop on View/Text/Pressable for layout (flex, padding, margin). Use `StyleSheet` for dynamic values (colors from state, conditional styles).
- **No border radius anywhere** — Tailwind `rounded-none` or just omit. Brutalism = square edges.
- **No icons** — If you catch yourself reaching for MaterialCommunityIcons, use a text character or Unicode symbol instead. `→` `‹` `·` `—` are all acceptable.
- **Coral discipline** — One coral element per screen. Not two. Pick the most important.
- **Font must load** — Every screen renders inside the root layout which awaits `fontsLoaded`. If fonts aren't showing, check that `global.css` is imported in `_layout.tsx`.
- **Test the tab bar** — The custom tab bar replaces expo-router's default. If navigation breaks, check that `Tabs.Screen name` values match actual file paths.
