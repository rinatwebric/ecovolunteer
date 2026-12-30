import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Platform } from "react-native";
import type { Database } from "./supabase.types";
import { isSupabaseMode, supabaseUrl, supabaseAnonKey } from "./data-mode";

// Only the Supabase API and auth branches use this client. Do not start
// session restoration or token refresh in demo, even with saved keys.
export const supabase = (
  isSupabaseMode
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
