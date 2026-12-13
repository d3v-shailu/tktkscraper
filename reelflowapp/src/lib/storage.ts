/** Cross-platform secure-ish storage.
 *
 *  Native: expo-secure-store (Android Keystore / iOS Keychain) — used for the
 *  Supabase session, which must never sit in plain text.
 *  Web: localStorage. The web target is only a development preview; the real
 *  clients are the Android and iOS builds. Never store secrets here. */

import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

const isWeb = Platform.OS === "web";

function webStore(): Storage | null {
  try {
    return typeof globalThis.localStorage === "undefined" ? null : globalThis.localStorage;
  } catch {
    return null;
  }
}

export const storage = {
  async getItem(key: string): Promise<string | null> {
    if (isWeb) return webStore()?.getItem(key) ?? null;
    return SecureStore.getItemAsync(key).catch(() => null);
  },
  async setItem(key: string, value: string): Promise<void> {
    if (isWeb) {
      webStore()?.setItem(key, value);
      return;
    }
    await SecureStore.setItemAsync(key, value).catch(() => {});
  },
  async removeItem(key: string): Promise<void> {
    if (isWeb) {
      webStore()?.removeItem(key);
      return;
    }
    await SecureStore.deleteItemAsync(key).catch(() => {});
  },
};
