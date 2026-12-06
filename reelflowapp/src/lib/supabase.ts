/** Supabase client bound to Expo SecureStore (tokens never in plain storage).
 *  When EXPO_PUBLIC_SUPABASE_URL / _ANON_KEY are not set the app runs in
 *  demo mode against bundled sample data instead (see src/lib/api.ts). */

import * as SecureStore from "expo-secure-store";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const isLiveMode = Boolean(url && anon);

/** supabase-js storage adapter over expo-secure-store (encrypted on-device). */
const secureStorage = {
  getItem: (key: string) => SecureStore.getItemAsync(key),
  setItem: (key: string, value: string) => SecureStore.setItemAsync(key, value),
  removeItem: (key: string) => SecureStore.deleteItemAsync(key),
};

export const supabase: SupabaseClient | null = isLiveMode
  ? createClient(url!, anon!, {
      auth: {
        storage: secureStorage as never,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
      },
    })
  : null;
