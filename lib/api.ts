import { isDemoMode } from "./data-mode";
import { supabaseApi } from "./api.supabase";
import { demoApi } from "./demo/api";

/**
 * Single entry point used by all screens. Demo mode (default) serves
 * in-memory seed data; Supabase mode talks to the real backend.
 * The cast keeps one inferred type for call sites — both implementations
 * intentionally return the same shapes (see lib/demo/api.ts).
 */
export const api = (isDemoMode ? demoApi : supabaseApi) as unknown as typeof supabaseApi;
