import 'react-native-url-polyfill/auto';
import { Platform } from 'react-native';
import { createClient } from '@supabase/supabase-js';
import * as SecureStore from 'expo-secure-store';
import { Config } from './constants/config';
import type { Database } from './types/database';

type AuthStorageAdapter = {
  getItem: (key: string) => Promise<string | null>;
  setItem: (key: string, value: string) => Promise<void>;
  removeItem: (key: string) => Promise<void>;
};

function createMemoryStorage(): AuthStorageAdapter {
  const store = new Map<string, string>();

  return {
    getItem: async (key) => store.get(key) ?? null,
    setItem: async (key, value) => {
      store.set(key, value);
    },
    removeItem: async (key) => {
      store.delete(key);
    },
  };
}

function createWebStorage(): AuthStorageAdapter {
  if (
    typeof globalThis !== 'undefined' &&
    'localStorage' in globalThis &&
    globalThis.localStorage
  ) {
    return {
      getItem: async (key) => globalThis.localStorage.getItem(key),
      setItem: async (key, value) => {
        globalThis.localStorage.setItem(key, value);
      },
      removeItem: async (key) => {
        globalThis.localStorage.removeItem(key);
      },
    };
  }

  return createMemoryStorage();
}

function createNativeStorage(): AuthStorageAdapter {
  const hasSecureStore =
    typeof SecureStore.getItemAsync === 'function' &&
    typeof SecureStore.setItemAsync === 'function' &&
    typeof SecureStore.deleteItemAsync === 'function';

  if (!hasSecureStore) {
    return createMemoryStorage();
  }

  return {
    getItem: (key) => SecureStore.getItemAsync(key),
    setItem: (key, value) => SecureStore.setItemAsync(key, value),
    removeItem: (key) => SecureStore.deleteItemAsync(key),
  };
}

const authStorage = Platform.OS === 'web' ? createWebStorage() : createNativeStorage();

export const supabase = createClient<Database>(Config.supabase.url, Config.supabase.anonKey, {
  auth: {
    storage: authStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
