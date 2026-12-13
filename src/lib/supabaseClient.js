import { createClient } from "@supabase/supabase-js";

/**
 * Validates public Vite Supabase environment variables without exposing secrets.
 */
export function validateSupabaseConfig(rawUrl, rawAnonKey) {
  const url = typeof rawUrl === "string" ? rawUrl.trim() : "";
  const anonKey = typeof rawAnonKey === "string" ? rawAnonKey.trim() : "";

  const missing = [];
  if (!url) missing.push("VITE_SUPABASE_URL");
  if (!anonKey) missing.push("VITE_SUPABASE_ANON_KEY");

  if (missing.length > 0) {
    return {
      isConfigured: false,
      url: "",
      anonKey: "",
      error: `Supabase authentication is not configured: missing ${missing.join(" and ")} in the build environment. Set them in .env.local (local) or Vercel Project Environment Variables and redeploy.`,
    };
  }

  if (url === "https://your-project-id.supabase.co" || anonKey === "your-supabase-anon-key") {
    return {
      isConfigured: false,
      url: "",
      anonKey: "",
      error:
        "Supabase environment variables still contain placeholder values from .env.example. Set real VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY values and redeploy.",
    };
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(url);
  } catch {
    return {
      isConfigured: false,
      url: "",
      anonKey: "",
      error:
        "VITE_SUPABASE_URL is not a valid URL. Ensure it starts with https:// and has no extra quotes or spaces.",
    };
  }

  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    return {
      isConfigured: false,
      url: "",
      anonKey: "",
      error: "VITE_SUPABASE_URL must use an http:// or https:// URL.",
    };
  }

  if (anonKey.startsWith("sb_secret_")) {
    return {
      isConfigured: false,
      url: "",
      anonKey: "",
      error:
        "VITE_SUPABASE_ANON_KEY must be the public anon/publishable key, never a secret/service_role key.",
    };
  }

  return {
    isConfigured: true,
    url,
    anonKey,
    error: null,
  };
}

const rawSupabaseUrl =
  typeof import.meta !== "undefined" && import.meta.env
    ? import.meta.env.VITE_SUPABASE_URL
    : undefined;
const rawSupabaseAnonKey =
  typeof import.meta !== "undefined" && import.meta.env
    ? import.meta.env.VITE_SUPABASE_ANON_KEY
    : undefined;

const config = validateSupabaseConfig(rawSupabaseUrl, rawSupabaseAnonKey);

let clientInstance = null;
let configError = config.error;

if (config.isConfigured) {
  try {
    clientInstance = createClient(config.url, config.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  } catch (initError) {
    const detail = initError instanceof Error && initError.message ? initError.message : String(initError);
    configError = `Failed to initialize Supabase client: ${detail}`;
    clientInstance = null;
  }
}

if (configError) {
  console.error(`[QuizVerse] ${configError}`);
}

/**
 * Diagnostic error message when Supabase client configuration or initialization fails.
 */
export const supabaseConfigError = configError;

/**
 * True when both required public Vite Supabase environment variables are valid
 * and the singleton Supabase client initialized successfully.
 */
export const isSupabaseConfigured = Boolean(clientInstance);

/**
 * Singleton Supabase client for browser authentication, database queries,
 * Realtime subscriptions, and Storage operations.
 * Returns null if environment variables are missing or invalid.
 */
export const supabase = clientInstance;
