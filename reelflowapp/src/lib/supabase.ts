/** Supabase client bound to Expo SecureStore (tokens never in plain storage).
 *  When EXPO_PUBLIC_SUPABASE_URL / _ANON_KEY are not set the app runs in
 *  demo mode against bundled sample data instead (see src/lib/api.ts). */

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { storage } from "./storage";

const url = process.env.EXPO_PUBLIC_SUPABASE_URL;
const anon = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

export const isLiveMode = Boolean(url && anon);

/** supabase-js storage adapter (keystore on device, localStorage on web). */
const secureStorage = {
  getItem: (key: string) => storage.getItem(key),
  setItem: (key: string, value: string) => storage.setItem(key, value),
  removeItem: (key: string) => storage.removeItem(key),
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
