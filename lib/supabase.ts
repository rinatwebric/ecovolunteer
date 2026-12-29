import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import type { Database } from "./supabase.types";

export const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
export const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";

const hasConfig = supabaseUrl.length > 0 && supabaseAnonKey.length > 0;

if (!hasConfig) {
  console.warn(
    "Supabase env vars are missing; the app runs in demo mode. " +
      "Set EXPO_PUBLIC_SUPABASE_URL and EXPO_PUBLIC_SUPABASE_ANON_KEY to use the real backend."
  );
}

/**
 * Null in demo mode (no config): the client must not be constructed with
 * empty credentials. The `as unknown as` cast keeps the existing call sites
 * in api.supabase.ts unchanged; that module is only selected when
 * isSupabaseMode is true (see lib/data-mode.ts), which requires config.
 */
export const supabase = (
  hasConfig
    ? createClient<Database>(supabaseUrl, supabaseAnonKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
          // Native has no localStorage: without an adapter the session
          // would live in memory only and vanish on app restart.
          storage: Platform.OS === "web" ? undefined : AsyncStorage,
        },
      })
    : null
) as unknown as SupabaseClient<Database>;
