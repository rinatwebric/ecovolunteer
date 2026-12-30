export const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL ?? "";
export const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? "";
const explicitMode = process.env.EXPO_PUBLIC_DATA_MODE ?? "";

/**
 * Demo mode is the safe default: the portfolio web build works with no env
 * vars at all and never depends on a live Supabase project.
 * Supabase mode is used only when explicitly requested AND configured.
 */
export const isSupabaseMode =
  explicitMode === "supabase" && supabaseUrl.length > 0 && supabaseAnonKey.length > 0;

export const isDemoMode = !isSupabaseMode;
