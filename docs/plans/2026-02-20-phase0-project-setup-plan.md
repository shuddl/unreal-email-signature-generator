# Phase 0: Project Setup Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Scaffold the Email Siggy iOS app with a working auth flow, tab navigation, full database schema, Cloudflare Workers stubs, and CI/CD pipeline.

**Architecture:** Single Expo project with colocated Supabase backend (`/supabase`) and Cloudflare Workers (`/workers`). Zustand for state, React Native Paper for UI, Expo Router for navigation.

**Tech Stack:** Expo 52, Expo Router 4, React Native Paper, Zustand, Supabase (Auth + PostgreSQL + Edge Functions), Cloudflare Workers + R2 + KV, RevenueCat, EAS Build, GitHub Actions.

**Design Doc:** `docs/plans/2026-02-20-phase0-project-setup-design.md`

---

## Task 1: Initialize Expo Project

**Files:**
- Create: `package.json`
- Create: `app.json`
- Create: `tsconfig.json`
- Create: `babel.config.js`
- Create: `.prettierrc`
- Create: `.eslintrc.js`
- Modify: `.gitignore`

**Step 1: Create the Expo app in the existing repo**

```bash
npx create-expo-app@latest . --template tabs --yes
```

> Note: If `create-expo-app` refuses to run in a non-empty directory, use a temp directory and move files:
> ```bash
> npx create-expo-app@latest /tmp/email-siggy-temp --template tabs --yes
> cp -r /tmp/email-siggy-temp/{app.json,tsconfig.json,babel.config.js,package.json,app,assets,components} .
> rm -rf /tmp/email-siggy-temp
> ```

**Step 2: Replace `.gitignore` with a comprehensive one**

Replace the existing Xcode `.gitignore` with:

```gitignore
# Dependencies
node_modules/

# Expo
.expo/
dist/
web-build/
expo-env.d.ts

# Native builds
ios/
android/

# Environment
.env
.env.local
.env.*.local

# IDE
.vscode/
.idea/
*.swp
*.swo

# OS
.DS_Store
Thumbs.db

# Supabase
supabase/.temp/
supabase/.branches/

# Cloudflare
workers/.wrangler/
workers/node_modules/

# Testing
coverage/

# Build
*.tsbuildinfo
```

**Step 3: Install production dependencies**

```bash
npx expo install react-native-paper react-native-safe-area-context react-native-vector-icons
npx expo install zustand
npx expo install @supabase/supabase-js react-native-url-polyfill
npx expo install expo-secure-store expo-image expo-web-browser expo-apple-authentication
npx expo install react-native-purchases
npx expo install react-native-reanimated react-native-gesture-handler
npx expo install expo-splash-screen expo-status-bar expo-constants expo-linking
```

**Step 4: Install dev dependencies**

```bash
npm install -D @testing-library/react-native @testing-library/jest-native jest-expo
npm install -D eslint @typescript-eslint/eslint-plugin @typescript-eslint/parser eslint-config-expo
npm install -D prettier
```

**Step 5: Configure Prettier (`.prettierrc`)**

```json
{
  "semi": true,
  "singleQuote": true,
  "trailingComma": "es5",
  "tabWidth": 2,
  "printWidth": 100
}
```

**Step 6: Configure ESLint (`.eslintrc.js`)**

```js
module.exports = {
  extends: ['expo', 'prettier'],
  plugins: ['@typescript-eslint'],
  rules: {
    'no-unused-vars': 'off',
    '@typescript-eslint/no-unused-vars': ['warn', { argsIgnorePattern: '^_' }],
  },
};
```

**Step 7: Add scripts to `package.json`**

Add to the `"scripts"` section:

```json
{
  "lint": "eslint . --ext .ts,.tsx",
  "format": "prettier --write .",
  "format:check": "prettier --check .",
  "typecheck": "tsc --noEmit",
  "test": "jest"
}
```

**Step 8: Verify the app builds**

```bash
npx expo start --ios
```

Expected: Expo dev server starts, default tabs template loads in iOS Simulator.

**Step 9: Commit**

```bash
git add -A
git commit -m "feat: initialize Expo project with TypeScript, ESLint, Prettier"
```

---

## Task 2: Create Environment Config

**Files:**
- Create: `.env.example`
- Create: `lib/constants/config.ts`

**Step 1: Create `.env.example`**

```env
# Supabase
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key

# RevenueCat
EXPO_PUBLIC_REVENUECAT_API_KEY=your-revenuecat-key

# Cloudflare
EXPO_PUBLIC_CLOUDFLARE_WORKER_URL=https://email-siggy.your-worker.workers.dev
```

**Step 2: Create a `.env` file locally (NOT committed)**

```bash
cp .env.example .env
```

Fill in real values from your Supabase and Cloudflare dashboards.

**Step 3: Create `lib/constants/config.ts`**

```typescript
export const Config = {
  supabase: {
    url: process.env.EXPO_PUBLIC_SUPABASE_URL ?? '',
    anonKey: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
  },
  revenueCat: {
    apiKey: process.env.EXPO_PUBLIC_REVENUECAT_API_KEY ?? '',
  },
  cloudflare: {
    workerUrl: process.env.EXPO_PUBLIC_CLOUDFLARE_WORKER_URL ?? '',
  },
} as const;
```

**Step 4: Commit**

```bash
git add .env.example lib/constants/config.ts
git commit -m "feat: add environment config and .env.example"
```

---

## Task 3: Set Up Supabase Client

**Files:**
- Create: `lib/supabase.ts`
- Create: `lib/types/database.ts`
- Create: `lib/types/index.ts`

**Step 1: Create `lib/supabase.ts`**

```typescript
import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Config } from './constants/config';
import type { Database } from './types/database';

const ExpoSecureStoreAdapter = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

export const supabase = createClient<Database>(Config.supabase.url, Config.supabase.anonKey, {
  auth: {
    storage: ExpoSecureStoreAdapter,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
```

**Step 2: Create placeholder `lib/types/database.ts`**

This will be auto-generated from Supabase after schema is deployed. Placeholder for now:

```typescript
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          email: string | null;
          company: string | null;
          title: string | null;
          avatar_url: string | null;
          plan: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          full_name?: string | null;
          email?: string | null;
          company?: string | null;
          title?: string | null;
          avatar_url?: string | null;
          plan?: string;
        };
        Update: {
          full_name?: string | null;
          email?: string | null;
          company?: string | null;
          title?: string | null;
          avatar_url?: string | null;
          plan?: string;
        };
      };
    };
    Views: {};
    Functions: {};
    Enums: {};
  };
}
```

**Step 3: Create `lib/types/index.ts`**

```typescript
export type { Database, Json } from './database';
```

**Step 4: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: No errors.

**Step 5: Commit**

```bash
git add lib/supabase.ts lib/types/
git commit -m "feat: set up Supabase client with secure token storage"
```

---

## Task 4: Set Up Theme Constants

**Files:**
- Create: `lib/constants/theme.ts`
- Create: `lib/constants/index.ts`

**Step 1: Create `lib/constants/theme.ts`**

```typescript
import { MD3LightTheme, configureFonts } from 'react-native-paper';

const colors = {
  background: '#0A1628',
  surface: '#FFFFFF',
  surfaceVariant: '#F1F5F9',
  primary: '#2563EB',
  primaryContainer: '#DBEAFE',
  secondary: '#64748B',
  tertiary: '#F59E0B',
  tertiaryContainer: '#FEF3C7',
  error: '#EF4444',
  errorContainer: '#FEE2E2',
  onBackground: '#FFFFFF',
  onSurface: '#0F172A',
  onSurfaceVariant: '#475569',
  onPrimary: '#FFFFFF',
  outline: '#CBD5E1',
  elevation: {
    level0: 'transparent',
    level1: '#FFFFFF',
    level2: '#F8FAFC',
    level3: '#F1F5F9',
    level4: '#E2E8F0',
    level5: '#CBD5E1',
  },
};

export const theme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    ...colors,
  },
  roundness: 12,
};

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const borderRadius = {
  sm: 8,
  md: 12,
  lg: 16,
  full: 9999,
} as const;
```

**Step 2: Create `lib/constants/index.ts`**

```typescript
export { Config } from './config';
export { theme, spacing, borderRadius } from './theme';
```

**Step 3: Commit**

```bash
git add lib/constants/
git commit -m "feat: add Opulent Precision theme constants"
```

---

## Task 5: Set Up Zustand Auth Store

**Files:**
- Create: `lib/stores/auth.ts`
- Create: `lib/stores/index.ts`
- Test: `__tests__/stores/auth.test.ts`

**Step 1: Write the failing test**

Create `__tests__/stores/auth.test.ts`:

```typescript
import { useAuthStore } from '../../lib/stores/auth';

// Reset store between tests
beforeEach(() => {
  useAuthStore.setState({
    session: null,
    user: null,
    isLoading: true,
    isAuthenticated: false,
  });
});

describe('auth store', () => {
  it('starts with no session and loading true', () => {
    const state = useAuthStore.getState();
    expect(state.session).toBeNull();
    expect(state.user).toBeNull();
    expect(state.isLoading).toBe(true);
    expect(state.isAuthenticated).toBe(false);
  });

  it('setSession updates session, user, and isAuthenticated', () => {
    const mockSession = {
      access_token: 'token',
      refresh_token: 'refresh',
      user: { id: '123', email: 'test@test.com' },
    };

    useAuthStore.getState().setSession(mockSession as any);

    const state = useAuthStore.getState();
    expect(state.session).toBe(mockSession);
    expect(state.user).toBe(mockSession.user);
    expect(state.isAuthenticated).toBe(true);
    expect(state.isLoading).toBe(false);
  });

  it('setSession with null clears auth state', () => {
    useAuthStore.getState().setSession(null);

    const state = useAuthStore.getState();
    expect(state.session).toBeNull();
    expect(state.user).toBeNull();
    expect(state.isAuthenticated).toBe(false);
    expect(state.isLoading).toBe(false);
  });
});
```

**Step 2: Run test to verify it fails**

```bash
npx jest __tests__/stores/auth.test.ts --no-cache
```

Expected: FAIL — cannot find module `../../lib/stores/auth`.

**Step 3: Write the implementation**

Create `lib/stores/auth.ts`:

```typescript
import { create } from 'zustand';
import type { Session, User } from '@supabase/supabase-js';

interface AuthState {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  setSession: (session: Session | null) => void;
  setLoading: (loading: boolean) => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  session: null,
  user: null,
  isLoading: true,
  isAuthenticated: false,
  setSession: (session) =>
    set({
      session,
      user: session?.user ?? null,
      isAuthenticated: !!session,
      isLoading: false,
    }),
  setLoading: (isLoading) => set({ isLoading }),
}));
```

Create `lib/stores/index.ts`:

```typescript
export { useAuthStore } from './auth';
```

**Step 4: Run test to verify it passes**

```bash
npx jest __tests__/stores/auth.test.ts --no-cache
```

Expected: PASS (3 tests).

**Step 5: Commit**

```bash
git add lib/stores/ __tests__/stores/
git commit -m "feat: add Zustand auth store with tests"
```

---

## Task 6: Create Root Layout with Providers

**Files:**
- Create: `app/_layout.tsx`
- Create: `app/index.tsx`

**Step 1: Create `app/_layout.tsx`**

```tsx
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { PaperProvider } from 'react-native-paper';
import * as SplashScreen from 'expo-splash-screen';
import { theme } from '../lib/constants/theme';
import { supabase } from '../lib/supabase';
import { useAuthStore } from '../lib/stores/auth';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const setSession = useAuthStore((s) => s.setSession);
  const isLoading = useAuthStore((s) => s.isLoading);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
    });

    return () => subscription.unsubscribe();
  }, [setSession]);

  useEffect(() => {
    if (!isLoading) {
      SplashScreen.hideAsync();
    }
  }, [isLoading]);

  if (isLoading) {
    return null;
  }

  return (
    <PaperProvider theme={theme}>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="index" />
      </Stack>
    </PaperProvider>
  );
}
```

**Step 2: Create `app/index.tsx`**

```tsx
import { Redirect } from 'expo-router';
import { useAuthStore } from '../lib/stores/auth';

export default function Index() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  if (isAuthenticated) {
    return <Redirect href="/(tabs)/signatures" />;
  }

  return <Redirect href="/(auth)/login" />;
}
```

**Step 3: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

Expected: No errors (or only pre-existing template warnings).

**Step 4: Commit**

```bash
git add app/_layout.tsx app/index.tsx
git commit -m "feat: add root layout with auth state and Paper provider"
```

---

## Task 7: Create Auth Screens

**Files:**
- Create: `app/(auth)/_layout.tsx`
- Create: `app/(auth)/login.tsx`
- Create: `app/(auth)/signup.tsx`
- Create: `app/(auth)/forgot-password.tsx`

**Step 1: Create `app/(auth)/_layout.tsx`**

```tsx
import { Redirect, Stack } from 'expo-router';
import { useAuthStore } from '../../lib/stores/auth';

export default function AuthLayout() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  if (isAuthenticated) {
    return <Redirect href="/(tabs)/signatures" />;
  }

  return (
    <Stack
      screenOptions={{
        headerShown: false,
        contentStyle: { backgroundColor: '#0A1628' },
      }}
    />
  );
}
```

**Step 2: Create `app/(auth)/login.tsx`**

```tsx
import { useState } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { Button, Text, TextInput, HelperText } from 'react-native-paper';
import { Link, router } from 'expo-router';
import * as AppleAuthentication from 'expo-apple-authentication';
import { supabase } from '../../lib/supabase';
import { spacing } from '../../lib/constants/theme';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleLogin() {
    setLoading(true);
    setError('');
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      setError(error.message);
    }
    setLoading(false);
  }

  async function handleAppleSignIn() {
    try {
      const credential = await AppleAuthentication.signInAsync({
        requestedScopes: [
          AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
          AppleAuthentication.AppleAuthenticationScope.EMAIL,
        ],
      });

      if (credential.identityToken) {
        setLoading(true);
        const { error } = await supabase.auth.signInWithIdToken({
          provider: 'apple',
          token: credential.identityToken,
        });
        if (error) setError(error.message);
        setLoading(false);
      }
    } catch (e: any) {
      if (e.code !== 'ERR_REQUEST_CANCELED') {
        setError('Apple Sign-In failed');
      }
    }
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <View style={styles.content}>
        <Text variant="headlineLarge" style={styles.title}>
          Email Siggy
        </Text>
        <Text variant="bodyLarge" style={styles.subtitle}>
          Signatures that sell.
        </Text>

        <TextInput
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          mode="outlined"
          style={styles.input}
        />
        <TextInput
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          mode="outlined"
          style={styles.input}
        />

        {error ? <HelperText type="error">{error}</HelperText> : null}

        <Button mode="contained" onPress={handleLogin} loading={loading} style={styles.button}>
          Sign In
        </Button>

        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
          buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.WHITE}
          cornerRadius={8}
          style={styles.appleButton}
          onPress={handleAppleSignIn}
        />

        <View style={styles.links}>
          <Link href="/(auth)/signup" asChild>
            <Button mode="text">Create account</Button>
          </Link>
          <Link href="/(auth)/forgot-password" asChild>
            <Button mode="text">Forgot password?</Button>
          </Link>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A1628',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  title: {
    color: '#FFFFFF',
    textAlign: 'center',
    fontWeight: 'bold',
  },
  subtitle: {
    color: '#94A3B8',
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  input: {
    marginBottom: spacing.sm,
  },
  button: {
    marginTop: spacing.md,
    borderRadius: 8,
  },
  appleButton: {
    height: 48,
    marginTop: spacing.sm,
  },
  links: {
    flexDirection: 'row',
    justifyContent: 'center',
    marginTop: spacing.md,
  },
});
```

**Step 3: Create `app/(auth)/signup.tsx`**

```tsx
import { useState } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { Button, Text, TextInput, HelperText } from 'react-native-paper';
import { Link } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { spacing } from '../../lib/constants/theme';

export default function SignupScreen() {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  async function handleSignup() {
    setLoading(true);
    setError('');
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        data: { full_name: fullName },
      },
    });
    if (error) {
      setError(error.message);
    } else {
      setSuccess(true);
    }
    setLoading(false);
  }

  if (success) {
    return (
      <View style={[styles.container, styles.content]}>
        <Text variant="headlineSmall" style={styles.title}>
          Check your email
        </Text>
        <Text variant="bodyLarge" style={styles.subtitle}>
          We sent a confirmation link to {email}
        </Text>
        <Link href="/(auth)/login" asChild>
          <Button mode="contained" style={styles.button}>
            Back to Sign In
          </Button>
        </Link>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <View style={styles.content}>
        <Text variant="headlineLarge" style={styles.title}>
          Create Account
        </Text>

        <TextInput
          label="Full Name"
          value={fullName}
          onChangeText={setFullName}
          mode="outlined"
          style={styles.input}
        />
        <TextInput
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          mode="outlined"
          style={styles.input}
        />
        <TextInput
          label="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          mode="outlined"
          style={styles.input}
        />

        {error ? <HelperText type="error">{error}</HelperText> : null}

        <Button mode="contained" onPress={handleSignup} loading={loading} style={styles.button}>
          Create Account
        </Button>

        <Link href="/(auth)/login" asChild>
          <Button mode="text">Already have an account? Sign In</Button>
        </Link>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A1628',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  title: {
    color: '#FFFFFF',
    textAlign: 'center',
    fontWeight: 'bold',
  },
  subtitle: {
    color: '#94A3B8',
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  input: {
    marginBottom: spacing.sm,
  },
  button: {
    marginTop: spacing.md,
    borderRadius: 8,
  },
});
```

**Step 4: Create `app/(auth)/forgot-password.tsx`**

```tsx
import { useState } from 'react';
import { View, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { Button, Text, TextInput, HelperText } from 'react-native-paper';
import { Link } from 'expo-router';
import { supabase } from '../../lib/supabase';
import { spacing } from '../../lib/constants/theme';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [sent, setSent] = useState(false);

  async function handleReset() {
    setLoading(true);
    setError('');
    const { error } = await supabase.auth.resetPasswordForEmail(email);
    if (error) {
      setError(error.message);
    } else {
      setSent(true);
    }
    setLoading(false);
  }

  if (sent) {
    return (
      <View style={[styles.container, styles.content]}>
        <Text variant="headlineSmall" style={styles.title}>
          Check your email
        </Text>
        <Text variant="bodyLarge" style={styles.subtitle}>
          We sent a password reset link to {email}
        </Text>
        <Link href="/(auth)/login" asChild>
          <Button mode="contained" style={styles.button}>
            Back to Sign In
          </Button>
        </Link>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={styles.container}
    >
      <View style={styles.content}>
        <Text variant="headlineLarge" style={styles.title}>
          Reset Password
        </Text>

        <TextInput
          label="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          keyboardType="email-address"
          mode="outlined"
          style={styles.input}
        />

        {error ? <HelperText type="error">{error}</HelperText> : null}

        <Button mode="contained" onPress={handleReset} loading={loading} style={styles.button}>
          Send Reset Link
        </Button>

        <Link href="/(auth)/login" asChild>
          <Button mode="text">Back to Sign In</Button>
        </Link>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A1628',
  },
  content: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  title: {
    color: '#FFFFFF',
    textAlign: 'center',
    fontWeight: 'bold',
  },
  subtitle: {
    color: '#94A3B8',
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  input: {
    marginBottom: spacing.sm,
  },
  button: {
    marginTop: spacing.md,
    borderRadius: 8,
  },
});
```

**Step 5: Verify TypeScript compiles**

```bash
npx tsc --noEmit
```

**Step 6: Commit**

```bash
git add app/(auth)/
git commit -m "feat: add auth screens (login, signup, forgot-password) with Apple Sign-In"
```

---

## Task 8: Create Tab Navigation with Placeholder Screens

**Files:**
- Create: `app/(tabs)/_layout.tsx`
- Create: `app/(tabs)/signatures/index.tsx`
- Create: `app/(tabs)/analytics/index.tsx`
- Create: `app/(tabs)/banners/index.tsx`
- Create: `app/(tabs)/settings/index.tsx`

**Step 1: Create `app/(tabs)/_layout.tsx`**

```tsx
import { Redirect, Tabs } from 'expo-router';
import { useTheme } from 'react-native-paper';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useAuthStore } from '../../lib/stores/auth';

export default function TabsLayout() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const theme = useTheme();

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: theme.colors.surface },
        headerTintColor: theme.colors.onSurface,
        tabBarActiveTintColor: theme.colors.primary,
        tabBarInactiveTintColor: theme.colors.onSurfaceVariant,
        tabBarStyle: { backgroundColor: theme.colors.surface },
      }}
    >
      <Tabs.Screen
        name="signatures/index"
        options={{
          title: 'Signatures',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="email-edit-outline" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="analytics/index"
        options={{
          title: 'Analytics',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="chart-line" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="banners/index"
        options={{
          title: 'Banners',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="image-auto-adjust" size={size} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings/index"
        options={{
          title: 'Settings',
          tabBarIcon: ({ color, size }) => (
            <MaterialCommunityIcons name="cog-outline" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
```

**Step 2: Create placeholder tab screens**

Create `app/(tabs)/signatures/index.tsx`:

```tsx
import { View, StyleSheet } from 'react-native';
import { Text, Button, FAB } from 'react-native-paper';
import { spacing } from '../../../lib/constants/theme';

export default function SignaturesScreen() {
  return (
    <View style={styles.container}>
      <Text variant="headlineSmall" style={styles.text}>
        Your Signatures
      </Text>
      <Text variant="bodyMedium" style={styles.subtext}>
        Create your first signature to get started.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  text: {
    marginBottom: spacing.sm,
  },
  subtext: {
    color: '#64748B',
  },
});
```

Create `app/(tabs)/analytics/index.tsx`:

```tsx
import { View, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import { spacing } from '../../../lib/constants/theme';

export default function AnalyticsScreen() {
  return (
    <View style={styles.container}>
      <Text variant="headlineSmall">Analytics</Text>
      <Text variant="bodyMedium" style={styles.subtext}>
        Analytics dashboard coming in Phase 5.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  subtext: {
    color: '#64748B',
    marginTop: spacing.sm,
  },
});
```

Create `app/(tabs)/banners/index.tsx`:

```tsx
import { View, StyleSheet } from 'react-native';
import { Text } from 'react-native-paper';
import { spacing } from '../../../lib/constants/theme';

export default function BannersScreen() {
  return (
    <View style={styles.container}>
      <Text variant="headlineSmall">Nano Banana</Text>
      <Text variant="bodyMedium" style={styles.subtext}>
        AI banner generation coming in Phase 4.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  subtext: {
    color: '#64748B',
    marginTop: spacing.sm,
  },
});
```

Create `app/(tabs)/settings/index.tsx`:

```tsx
import { View, StyleSheet } from 'react-native';
import { Text, Button, Divider } from 'react-native-paper';
import { supabase } from '../../../lib/supabase';
import { useAuthStore } from '../../../lib/stores/auth';
import { spacing } from '../../../lib/constants/theme';

export default function SettingsScreen() {
  const user = useAuthStore((s) => s.user);

  async function handleSignOut() {
    await supabase.auth.signOut();
  }

  return (
    <View style={styles.container}>
      <Text variant="headlineSmall">Settings</Text>
      <Text variant="bodyMedium" style={styles.email}>
        {user?.email}
      </Text>
      <Divider style={styles.divider} />
      <Button mode="outlined" onPress={handleSignOut} style={styles.button}>
        Sign Out
      </Button>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: spacing.lg,
  },
  email: {
    color: '#64748B',
    marginTop: spacing.sm,
  },
  divider: {
    marginVertical: spacing.lg,
  },
  button: {
    borderRadius: 8,
  },
});
```

**Step 3: Clean up any leftover template files from `create-expo-app`**

Remove the default template screens if they exist (e.g., `app/(tabs)/index.tsx`, `app/(tabs)/explore.tsx`). Only keep the screens we created above.

**Step 4: Run the app**

```bash
npx expo start --ios
```

Expected: App launches, shows login screen. After signup/login, shows 4-tab navigation with placeholder content.

**Step 5: Commit**

```bash
git add app/(tabs)/
git commit -m "feat: add tab navigation with placeholder screens (signatures, analytics, banners, settings)"
```

---

## Task 9: Initialize Supabase and Deploy Schema

**Files:**
- Create: `supabase/config.toml` (generated by `supabase init`)
- Create: `supabase/migrations/00000000000000_initial_schema.sql`
- Create: `supabase/seed.sql`

**Step 1: Initialize Supabase CLI project**

```bash
npx supabase init
```

Expected: Creates `supabase/` directory with `config.toml`.

**Step 2: Create the full migration**

Create `supabase/migrations/00000000000000_initial_schema.sql`:

```sql
-- ============================================================
-- Email Siggy — Full Initial Schema
-- Phase 0: All tables, indexes, RLS policies
-- ============================================================

-- ============================================================
-- CORE USER & AUTH
-- ============================================================

CREATE TABLE profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  full_name TEXT,
  email TEXT,
  company TEXT,
  title TEXT,
  pronouns TEXT,
  credentials TEXT,
  avatar_url TEXT,
  phone TEXT,
  website TEXT,
  address TEXT,
  plan TEXT DEFAULT 'free' CHECK (plan IN ('free', 'pro', 'business', 'enterprise')),
  plan_expires_at TIMESTAMPTZ,
  onboarding_completed BOOLEAN DEFAULT false,
  enrichment_data JSONB,
  enrichment_updated_at TIMESTAMPTZ,
  notification_preferences JSONB DEFAULT '{"weekly_digest": true, "milestone_alerts": true, "stale_alerts": true}',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, email)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data->>'full_name', ''),
    NEW.email
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Auto-update updated_at
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER profiles_updated_at
  BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- ORGANIZATIONS (Business/Enterprise)
-- ============================================================

CREATE TABLE organizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  domain TEXT,
  owner_id UUID REFERENCES profiles(id),
  logo_url TEXT,
  animated_logo_url TEXT,
  brand_kit JSONB NOT NULL DEFAULT '{}',
  default_template_id TEXT,
  compliance_rules JSONB DEFAULT '{}',
  integrations JSONB DEFAULT '{}',
  timezone TEXT DEFAULT 'America/New_York',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TRIGGER organizations_updated_at
  BEFORE UPDATE ON organizations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TABLE departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  template_id TEXT,
  brand_overrides JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE org_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id UUID REFERENCES organizations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  role TEXT DEFAULT 'member' CHECK (role IN ('owner', 'admin', 'dept_admin', 'member')),
  signature_status TEXT DEFAULT 'pending' CHECK (signature_status IN ('pending', 'active', 'stale', 'non_compliant')),
  last_signature_install TIMESTAMPTZ,
  invited_at TIMESTAMPTZ DEFAULT NOW(),
  joined_at TIMESTAMPTZ,
  UNIQUE(org_id, user_id)
);

-- ============================================================
-- SIGNATURES
-- ============================================================

CREATE TABLE signatures (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  org_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  config JSONB NOT NULL,
  html TEXT,
  is_active BOOLEAN DEFAULT false,
  template_id TEXT,
  version INTEGER DEFAULT 1,
  last_deployed_at TIMESTAMPTZ,
  schedule_config JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TRIGGER signatures_updated_at
  BEFORE UPDATE ON signatures
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE INDEX idx_signatures_user_active ON signatures(user_id, is_active);

CREATE TABLE signature_versions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  signature_id UUID REFERENCES signatures(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  config JSONB NOT NULL,
  html TEXT,
  change_summary TEXT,
  changed_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- TEMPLATES
-- ============================================================

CREATE TABLE templates (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  industry TEXT,
  config JSONB NOT NULL,
  preview_url TEXT,
  is_premium BOOLEAN DEFAULT false,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- BANNERS (Nano Banana)
-- ============================================================

CREATE TABLE banners (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  org_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  signature_id UUID REFERENCES signatures(id) ON DELETE SET NULL,
  prompt TEXT NOT NULL,
  style_preset TEXT DEFAULT 'professional',
  image_url TEXT NOT NULL,
  thumbnail_url TEXT,
  dimensions TEXT NOT NULL,
  link_url TEXT,
  alt_text TEXT,
  is_active BOOLEAN DEFAULT true,
  ab_variant TEXT,
  ab_test_id UUID,
  impressions INTEGER DEFAULT 0,
  clicks INTEGER DEFAULT 0,
  status TEXT DEFAULT 'active' CHECK (status IN ('active', 'scheduled', 'expired', 'draft', 'pending_approval')),
  approved_by UUID REFERENCES profiles(id),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_banners_sig_ab ON banners(signature_id, is_active);

-- ============================================================
-- CAMPAIGNS & SCHEDULING
-- ============================================================

CREATE TABLE campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  org_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  name TEXT NOT NULL,
  description TEXT,
  content_type TEXT NOT NULL CHECK (content_type IN ('banner', 'announcement', 'cta', 'full_signature')),
  content_config JSONB NOT NULL,
  default_content_config JSONB,
  schedule_type TEXT NOT NULL CHECK (schedule_type IN ('one_time', 'recurring', 'rotating')),
  schedule_rules JSONB NOT NULL,
  target_scope TEXT DEFAULT 'self' CHECK (target_scope IN ('self', 'team', 'department', 'org')),
  target_ids UUID[],
  status TEXT DEFAULT 'scheduled' CHECK (status IN ('draft', 'scheduled', 'active', 'completed', 'paused')),
  timezone TEXT DEFAULT 'America/New_York',
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TRIGGER campaigns_updated_at
  BEFORE UPDATE ON campaigns
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- ANALYTICS
-- ============================================================

CREATE TABLE analytics_events (
  id BIGSERIAL PRIMARY KEY,
  signature_id UUID NOT NULL,
  user_id UUID,
  org_id UUID,
  event_type TEXT NOT NULL CHECK (event_type IN ('open', 'click', 'banner_impression', 'banner_click', 'qr_scan')),
  link_id UUID,
  banner_id UUID,
  campaign_id UUID,
  recipient_hash TEXT,
  user_agent TEXT,
  device_type TEXT,
  email_client TEXT,
  country TEXT,
  city TEXT,
  timezone TEXT,
  ab_variant TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_analytics_sig_date ON analytics_events(signature_id, created_at);
CREATE INDEX idx_analytics_org_date ON analytics_events(org_id, created_at);
CREATE INDEX idx_analytics_event_type ON analytics_events(event_type, created_at);
CREATE INDEX idx_analytics_campaign ON analytics_events(campaign_id, created_at);
CREATE INDEX idx_analytics_user_date ON analytics_events(user_id, created_at);

-- Materialized view for fast dashboard queries
CREATE MATERIALIZED VIEW analytics_daily AS
SELECT
  date_trunc('day', created_at) AS day,
  signature_id,
  user_id,
  org_id,
  event_type,
  email_client,
  device_type,
  country,
  campaign_id,
  ab_variant,
  COUNT(*) AS event_count,
  COUNT(DISTINCT recipient_hash) AS unique_count
FROM analytics_events
GROUP BY 1, 2, 3, 4, 5, 6, 7, 8, 9, 10;

CREATE UNIQUE INDEX idx_analytics_daily_unique
  ON analytics_daily(day, signature_id, event_type, email_client, device_type, country, campaign_id, ab_variant);

-- ============================================================
-- TRACKED LINKS
-- ============================================================

CREATE TABLE tracked_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  signature_id UUID REFERENCES signatures(id) ON DELETE CASCADE,
  destination_url TEXT NOT NULL,
  label TEXT,
  short_code TEXT UNIQUE NOT NULL,
  utm_source TEXT DEFAULT 'email_siggy',
  utm_medium TEXT DEFAULT 'email_signature',
  utm_campaign TEXT,
  clicks INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- DYNAMIC CONTENT BLOCKS
-- ============================================================

CREATE TABLE dynamic_blocks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  signature_id UUID REFERENCES signatures(id) ON DELETE SET NULL,
  block_type TEXT NOT NULL CHECK (block_type IN ('countdown', 'testimonial_rotator', 'meeting_scheduler', 'qr_code', 'video_thumb')),
  config JSONB NOT NULL,
  cache_ttl INTEGER DEFAULT 300,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TRIGGER dynamic_blocks_updated_at
  BEFORE UPDATE ON dynamic_blocks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================
-- INTEGRATIONS
-- ============================================================

CREATE TABLE integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  org_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  provider TEXT NOT NULL,
  credentials JSONB NOT NULL,
  config JSONB DEFAULT '{}',
  is_active BOOLEAN DEFAULT true,
  last_sync_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- NOTIFICATIONS & AUTOMATIONS
-- ============================================================

CREATE TABLE notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  type TEXT NOT NULL,
  title TEXT NOT NULL,
  body TEXT,
  action_url TEXT,
  is_read BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE automation_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES profiles(id) ON DELETE CASCADE,
  org_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
  rule_type TEXT NOT NULL,
  config JSONB NOT NULL,
  is_active BOOLEAN DEFAULT true,
  last_triggered_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================
-- ROW LEVEL SECURITY
-- ============================================================

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE signatures ENABLE ROW LEVEL SECURITY;
ALTER TABLE signature_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE banners ENABLE ROW LEVEL SECURITY;
ALTER TABLE campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE tracked_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE dynamic_blocks ENABLE ROW LEVEL SECURITY;
ALTER TABLE integrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE automation_rules ENABLE ROW LEVEL SECURITY;

-- Profiles: users can read/update their own profile
CREATE POLICY "Users can view own profile" ON profiles
  FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can update own profile" ON profiles
  FOR UPDATE USING (auth.uid() = id);

-- Organizations: members can read, owners/admins can modify
CREATE POLICY "Org members can view org" ON organizations
  FOR SELECT USING (
    id IN (SELECT org_id FROM org_members WHERE user_id = auth.uid())
  );
CREATE POLICY "Org owners can update org" ON organizations
  FOR UPDATE USING (owner_id = auth.uid());
CREATE POLICY "Authenticated users can create orgs" ON organizations
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);

-- Departments: org members can read, admins can modify
CREATE POLICY "Org members can view departments" ON departments
  FOR SELECT USING (
    org_id IN (SELECT org_id FROM org_members WHERE user_id = auth.uid())
  );
CREATE POLICY "Org admins can manage departments" ON departments
  FOR ALL USING (
    org_id IN (SELECT org_id FROM org_members WHERE user_id = auth.uid() AND role IN ('owner', 'admin'))
  );

-- Org members: members can view, admins can manage
CREATE POLICY "Org members can view members" ON org_members
  FOR SELECT USING (
    org_id IN (SELECT org_id FROM org_members WHERE user_id = auth.uid())
  );
CREATE POLICY "Org admins can manage members" ON org_members
  FOR ALL USING (
    org_id IN (SELECT org_id FROM org_members WHERE user_id = auth.uid() AND role IN ('owner', 'admin'))
  );

-- Signatures: users can manage own, org members can view org signatures
CREATE POLICY "Users can manage own signatures" ON signatures
  FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Org members can view org signatures" ON signatures
  FOR SELECT USING (
    org_id IN (SELECT org_id FROM org_members WHERE user_id = auth.uid())
  );

-- Signature versions: same as signatures
CREATE POLICY "Users can view own signature versions" ON signature_versions
  FOR SELECT USING (
    signature_id IN (SELECT id FROM signatures WHERE user_id = auth.uid())
  );

-- Templates: everyone can read
CREATE POLICY "Anyone can view templates" ON templates
  FOR SELECT USING (true);

-- Banners: users manage own, org members view org banners
CREATE POLICY "Users can manage own banners" ON banners
  FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Org members can view org banners" ON banners
  FOR SELECT USING (
    org_id IN (SELECT org_id FROM org_members WHERE user_id = auth.uid())
  );

-- Campaigns: users manage own, org admins manage org campaigns
CREATE POLICY "Users can manage own campaigns" ON campaigns
  FOR ALL USING (user_id = auth.uid());
CREATE POLICY "Org members can view org campaigns" ON campaigns
  FOR SELECT USING (
    org_id IN (SELECT org_id FROM org_members WHERE user_id = auth.uid())
  );

-- Analytics: users can read own, org members can read org
CREATE POLICY "Users can view own analytics" ON analytics_events
  FOR SELECT USING (user_id = auth.uid());
CREATE POLICY "Org members can view org analytics" ON analytics_events
  FOR SELECT USING (
    org_id IN (SELECT org_id FROM org_members WHERE user_id = auth.uid())
  );
-- Analytics insert is done by service role (edge functions/workers)

-- Tracked links: follow signature ownership
CREATE POLICY "Users can manage own tracked links" ON tracked_links
  FOR ALL USING (
    signature_id IN (SELECT id FROM signatures WHERE user_id = auth.uid())
  );

-- Dynamic blocks: users manage own
CREATE POLICY "Users can manage own dynamic blocks" ON dynamic_blocks
  FOR ALL USING (user_id = auth.uid());

-- Integrations: users manage own
CREATE POLICY "Users can manage own integrations" ON integrations
  FOR ALL USING (user_id = auth.uid());

-- Notifications: users read own
CREATE POLICY "Users can manage own notifications" ON notifications
  FOR ALL USING (user_id = auth.uid());

-- Automation rules: users manage own
CREATE POLICY "Users can manage own automation rules" ON automation_rules
  FOR ALL USING (user_id = auth.uid());
```

**Step 3: Create seed data**

Create `supabase/seed.sql`:

```sql
-- Seed templates for development
INSERT INTO templates (id, name, category, industry, config, is_premium, sort_order) VALUES
  ('minimal-pro', 'Minimal Pro', 'professional', 'general', '{"layout": "horizontal", "blocks": []}', false, 1),
  ('bold-executive', 'Bold Executive', 'professional', 'general', '{"layout": "vertical", "blocks": []}', false, 2),
  ('creative-studio', 'Creative Studio', 'creative', 'general', '{"layout": "horizontal", "blocks": []}', false, 3),
  ('real-estate-agent', 'Real Estate Agent', 'industry', 'real_estate', '{"layout": "vertical", "blocks": []}', true, 4),
  ('legal-counsel', 'Legal Counsel', 'industry', 'legal', '{"layout": "horizontal", "blocks": []}', true, 5);
```

**Step 4: Link to your remote Supabase project**

```bash
npx supabase link --project-ref YOUR_PROJECT_REF
```

Replace `YOUR_PROJECT_REF` with your actual Supabase project reference ID from the dashboard.

**Step 5: Push the migration to remote**

```bash
npx supabase db push
```

Expected: Migration applies successfully. All tables created.

**Step 6: Run seed data**

```bash
npx supabase db seed
```

**Step 7: Generate TypeScript types from the live schema**

```bash
npx supabase gen types typescript --linked > lib/types/database.ts
```

This replaces the placeholder `database.ts` with the real auto-generated types.

**Step 8: Verify types compile**

```bash
npx tsc --noEmit
```

**Step 9: Commit**

```bash
git add supabase/ lib/types/database.ts
git commit -m "feat: add full database schema with RLS policies and seed data"
```

---

## Task 10: Set Up Cloudflare Workers

**Files:**
- Create: `workers/package.json`
- Create: `workers/tsconfig.json`
- Create: `workers/wrangler.toml`
- Create: `workers/src/index.ts`
- Create: `workers/src/routes/pixel.ts`
- Create: `workers/src/routes/click.ts`
- Create: `workers/src/routes/banner.ts`
- Create: `workers/src/routes/dynamic.ts`
- Create: `workers/src/routes/qr.ts`

**Step 1: Initialize the workers directory**

```bash
cd workers && npm init -y && cd ..
```

**Step 2: Install worker dependencies**

```bash
cd workers && npm install -D wrangler typescript @cloudflare/workers-types && cd ..
```

**Step 3: Create `workers/tsconfig.json`**

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "lib": ["ES2022"],
    "types": ["@cloudflare/workers-types"],
    "strict": true,
    "noEmit": true,
    "skipLibCheck": true
  },
  "include": ["src/**/*.ts"]
}
```

**Step 4: Create `workers/wrangler.toml`**

```toml
name = "email-siggy"
main = "src/index.ts"
compatibility_date = "2024-12-01"

[vars]
SUPABASE_URL = ""
ENVIRONMENT = "production"

# R2 bucket for banner/logo assets
[[r2_buckets]]
binding = "ASSETS"
bucket_name = "email-siggy-assets"

# KV namespace for dynamic block configs
[[kv_namespaces]]
binding = "BLOCK_CONFIGS"
id = ""
```

> Note: Fill in the KV namespace ID after creating it via `wrangler kv namespace create BLOCK_CONFIGS`.

**Step 5: Create route stubs**

Create `workers/src/routes/pixel.ts`:

```typescript
export async function handlePixel(request: Request, hash: string, env: Env): Promise<Response> {
  // TODO: Phase 1 — log open event, return 1x1 transparent GIF
  const gif = new Uint8Array([
    0x47, 0x49, 0x46, 0x38, 0x39, 0x61, 0x01, 0x00, 0x01, 0x00, 0x80, 0x00, 0x00, 0xff, 0xff,
    0xff, 0x00, 0x00, 0x00, 0x21, 0xf9, 0x04, 0x01, 0x00, 0x00, 0x00, 0x00, 0x2c, 0x00, 0x00,
    0x00, 0x00, 0x01, 0x00, 0x01, 0x00, 0x00, 0x02, 0x02, 0x44, 0x01, 0x00, 0x3b,
  ]);
  return new Response(gif, {
    headers: {
      'Content-Type': 'image/gif',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  });
}
```

Create `workers/src/routes/click.ts`:

```typescript
export async function handleClick(request: Request, hash: string, env: Env): Promise<Response> {
  // TODO: Phase 1 — log click event, resolve destination, redirect
  return new Response('Click tracking coming soon', { status: 501 });
}
```

Create `workers/src/routes/banner.ts`:

```typescript
export async function handleBanner(request: Request, id: string, env: Env): Promise<Response> {
  // TODO: Phase 4 — serve banner image from R2
  return new Response('Banner serving coming soon', { status: 501 });
}
```

Create `workers/src/routes/dynamic.ts`:

```typescript
export async function handleDynamic(request: Request, id: string, env: Env): Promise<Response> {
  // TODO: Phase 8 — render dynamic block as PNG
  return new Response('Dynamic blocks coming soon', { status: 501 });
}
```

Create `workers/src/routes/qr.ts`:

```typescript
export async function handleQR(request: Request, id: string, env: Env): Promise<Response> {
  // TODO: Phase 8 — generate and return QR code
  return new Response('QR generation coming soon', { status: 501 });
}
```

**Step 6: Create the router**

Create `workers/src/index.ts`:

```typescript
import { handlePixel } from './routes/pixel';
import { handleClick } from './routes/click';
import { handleBanner } from './routes/banner';
import { handleDynamic } from './routes/dynamic';
import { handleQR } from './routes/qr';

export interface Env {
  SUPABASE_URL: string;
  ENVIRONMENT: string;
  ASSETS: R2Bucket;
  BLOCK_CONFIGS: KVNamespace;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    // Health check
    if (path === '/health') {
      return new Response(JSON.stringify({ status: 'ok', timestamp: new Date().toISOString() }), {
        headers: { 'Content-Type': 'application/json' },
      });
    }

    // Route matching
    const segments = path.split('/').filter(Boolean);
    if (segments.length === 2) {
      const [route, param] = segments;
      switch (route) {
        case 'o':
          return handlePixel(request, param, env);
        case 'c':
          return handleClick(request, param, env);
        case 'b':
          return handleBanner(request, param, env);
        case 'dyn':
          return handleDynamic(request, param, env);
        case 'qr':
          return handleQR(request, param, env);
      }
    }

    return new Response('Not Found', { status: 404 });
  },
};
```

**Step 7: Verify worker builds**

```bash
cd workers && npx wrangler deploy --dry-run && cd ..
```

Expected: Build succeeds (dry run, no actual deploy).

**Step 8: Deploy the worker**

```bash
cd workers && npx wrangler deploy && cd ..
```

Expected: Worker deployed. Health check available at `https://email-siggy.YOUR-SUBDOMAIN.workers.dev/health`.

**Step 9: Commit**

```bash
git add workers/
git commit -m "feat: scaffold Cloudflare Workers with route stubs and health check"
```

---

## Task 11: Configure EAS Build

**Files:**
- Create: `eas.json`
- Modify: `app.json` (add EAS config)

**Step 1: Install EAS CLI globally (if not already)**

```bash
npm install -g eas-cli
```

**Step 2: Log in to EAS**

```bash
eas login
```

**Step 3: Create `eas.json`**

```json
{
  "cli": {
    "version": ">= 12.0.0"
  },
  "build": {
    "development": {
      "developmentClient": true,
      "distribution": "internal",
      "ios": {
        "simulator": true
      }
    },
    "preview": {
      "distribution": "internal"
    },
    "production": {}
  },
  "submit": {
    "production": {
      "ios": {
        "appleId": "",
        "ascAppId": "",
        "appleTeamId": ""
      }
    }
  }
}
```

> Fill in the Apple IDs from your Apple Developer account.

**Step 4: Update `app.json` with required fields**

Ensure `app.json` includes:

```json
{
  "expo": {
    "name": "Email Siggy",
    "slug": "email-siggy",
    "version": "0.1.0",
    "orientation": "portrait",
    "icon": "./assets/icon.png",
    "scheme": "emailsiggy",
    "ios": {
      "supportsTablet": false,
      "bundleIdentifier": "com.emailsiggy.app",
      "usesAppleSignIn": true
    },
    "plugins": [
      "expo-router",
      "expo-secure-store",
      "expo-apple-authentication"
    ]
  }
}
```

**Step 5: Verify EAS config**

```bash
eas build:configure
```

**Step 6: Commit**

```bash
git add eas.json app.json
git commit -m "feat: configure EAS Build with dev/preview/production profiles"
```

---

## Task 12: Set Up GitHub Actions CI/CD

**Files:**
- Create: `.github/workflows/ci.yml`
- Create: `.github/workflows/deploy.yml`

**Step 1: Create `.github/workflows/ci.yml`**

```yaml
name: CI

on:
  pull_request:
    branches: [main]

jobs:
  lint-and-test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm

      - run: npm ci

      - name: Lint
        run: npm run lint

      - name: Format check
        run: npm run format:check

      - name: Type check
        run: npm run typecheck

      - name: Tests
        run: npm test -- --ci --coverage

  worker-typecheck:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 20

      - run: cd workers && npm ci

      - name: Type check workers
        run: cd workers && npx tsc --noEmit
```

**Step 2: Create `.github/workflows/deploy.yml`**

```yaml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  deploy-worker:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 20

      - run: cd workers && npm ci

      - name: Deploy Cloudflare Worker
        uses: cloudflare/wrangler-action@v3
        with:
          apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
          workingDirectory: workers

  deploy-supabase:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4

      - uses: supabase/setup-cli@v1

      - name: Push migrations
        run: supabase db push --linked
        env:
          SUPABASE_ACCESS_TOKEN: ${{ secrets.SUPABASE_ACCESS_TOKEN }}
          SUPABASE_DB_PASSWORD: ${{ secrets.SUPABASE_DB_PASSWORD }}

  build-ios:
    runs-on: ubuntu-latest
    needs: [deploy-worker, deploy-supabase]
    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: npm

      - run: npm ci

      - uses: expo/expo-github-action@v8
        with:
          eas-version: latest
          token: ${{ secrets.EXPO_TOKEN }}

      - name: Build iOS (preview)
        run: eas build --platform ios --profile preview --non-interactive
```

**Step 3: Commit**

```bash
git add .github/
git commit -m "feat: add GitHub Actions CI/CD (lint, test, deploy worker, build iOS)"
```

---

## Task 13: Final Cleanup and Verification

**Step 1: Remove any leftover template files from `create-expo-app`**

Check for and remove default template files that conflict with our structure (e.g., default `app/(tabs)/index.tsx`, `app/(tabs)/explore.tsx`, `app/+not-found.tsx`, `components/` defaults).

```bash
# Check what template files exist
ls app/(tabs)/ app/ components/
```

Remove anything we didn't create. Keep only our files.

**Step 2: Run all checks**

```bash
npm run lint
npm run format:check
npm run typecheck
npm test
```

Fix any issues.

**Step 3: Run the app end-to-end**

```bash
npx expo start --ios
```

Verify:
- App launches in iOS Simulator
- Login screen appears
- Can create an account (signup)
- After login, 4-tab navigation appears
- Can navigate between Signatures, Analytics, Banners, Settings tabs
- Can sign out from Settings
- Redirects back to login after sign out

**Step 4: Verify Cloudflare Worker**

```bash
curl https://email-siggy.YOUR-SUBDOMAIN.workers.dev/health
```

Expected: `{"status":"ok","timestamp":"..."}`

**Step 5: Verify database**

Check the Supabase dashboard. Confirm:
- All 15 tables exist
- RLS is enabled on all tables
- Indexes are created
- Materialized view exists
- Seed templates are in the `templates` table
- The `handle_new_user` trigger exists

**Step 6: Final commit**

```bash
git add -A
git commit -m "chore: final Phase 0 cleanup — remove template files, verify all checks pass"
```

---

## Summary of Commits

| # | Message | What it includes |
|---|---------|------------------|
| 1 | `feat: initialize Expo project with TypeScript, ESLint, Prettier` | Expo scaffold, deps, config |
| 2 | `feat: add environment config and .env.example` | Config constants, env template |
| 3 | `feat: set up Supabase client with secure token storage` | Supabase client, type placeholders |
| 4 | `feat: add Opulent Precision theme constants` | Theme, spacing, border radius |
| 5 | `feat: add Zustand auth store with tests` | Auth store + unit tests |
| 6 | `feat: add root layout with auth state and Paper provider` | Root layout, index redirect |
| 7 | `feat: add auth screens (login, signup, forgot-password) with Apple Sign-In` | 3 auth screens |
| 8 | `feat: add tab navigation with placeholder screens` | Tabs layout + 4 screens |
| 9 | `feat: add full database schema with RLS policies and seed data` | Migration, RLS, seed, generated types |
| 10 | `feat: scaffold Cloudflare Workers with route stubs and health check` | Worker router + stub routes |
| 11 | `feat: configure EAS Build with dev/preview/production profiles` | EAS config |
| 12 | `feat: add GitHub Actions CI/CD (lint, test, deploy worker, build iOS)` | CI + deploy workflows |
| 13 | `chore: final Phase 0 cleanup` | Cleanup + verification |
