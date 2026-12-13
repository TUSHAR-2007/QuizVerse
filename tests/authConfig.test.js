import assert from "node:assert/strict";
import test from "node:test";
import { classifyAuthError } from "../src/lib/authErrors.js";
import {
  isSupabaseConfigured,
  supabase,
  supabaseConfigError,
  validateSupabaseConfig,
} from "../src/lib/supabaseClient.js";

test("validateSupabaseConfig detects missing env variables with exact Vite names", () => {
  const bothMissing = validateSupabaseConfig("", "");
  assert.equal(bothMissing.isConfigured, false);
  assert.match(bothMissing.error, /VITE_SUPABASE_URL/);
  assert.match(bothMissing.error, /VITE_SUPABASE_ANON_KEY/);

  const missingKey = validateSupabaseConfig("https://example.supabase.co", undefined);
  assert.equal(missingKey.isConfigured, false);
  assert.match(missingKey.error, /VITE_SUPABASE_ANON_KEY/);
  assert.doesNotMatch(missingKey.error, /VITE_SUPABASE_URL/);

  const missingUrl = validateSupabaseConfig("   ", "sb_publishable_example_key");
  assert.equal(missingUrl.isConfigured, false);
  assert.match(missingUrl.error, /VITE_SUPABASE_URL/);
});

test("validateSupabaseConfig rejects placeholder, invalid URL, and secret keys", () => {
  const placeholder = validateSupabaseConfig(
    "https://your-project-id.supabase.co",
    "your-supabase-anon-key",
  );
  assert.equal(placeholder.isConfigured, false);
  assert.match(placeholder.error, /placeholder/i);

  const badUrl = validateSupabaseConfig('"https://example.supabase.co"', "sb_publishable_key");
  assert.equal(badUrl.isConfigured, false);
  assert.match(badUrl.error, /not a valid URL/i);

  const secretKey = validateSupabaseConfig("https://example.supabase.co", "sb_secret_123456");
  assert.equal(secretKey.isConfigured, false);
  assert.match(secretKey.error, /public anon\/publishable key/i);
});

test("validateSupabaseConfig accepts valid Supabase URLs and publishable/anon keys", () => {
  const validPublishable = validateSupabaseConfig(
    " https://abcdefghijklmnopqrst.supabase.co ",
    " sb_publishable_1234567890abcdef ",
  );
  assert.equal(validPublishable.isConfigured, true);
  assert.equal(validPublishable.error, null);
  assert.equal(validPublishable.url, "https://abcdefghijklmnopqrst.supabase.co");
  assert.equal(validPublishable.anonKey, "sb_publishable_1234567890abcdef");
});

test("supabaseClient module does not throw unhandled errors when env is absent", () => {
  assert.equal(isSupabaseConfigured, false);
  assert.equal(supabase, null);
  assert.match(supabaseConfigError, /VITE_SUPABASE_URL/);
  assert.match(supabaseConfigError, /VITE_SUPABASE_ANON_KEY/);
});

test("classifyAuthError clearly distinguishes config, credentials, network, and server errors", () => {
  const configErr = classifyAuthError(null, {
    isConfigured: false,
    configError: "Missing VITE_SUPABASE_URL",
  });
  assert.equal(configErr.code, "AUTH_NOT_CONFIGURED");
  assert.equal(configErr.message, "Missing VITE_SUPABASE_URL");

  const credsErr = classifyAuthError(
    { message: "Invalid login credentials", status: 400, code: "invalid_credentials" },
    { isConfigured: true, isOnline: true },
  );
  assert.equal(credsErr.code, "AUTH_INVALID_CREDENTIALS");
  assert.match(credsErr.message, /Invalid email or password/i);

  const networkErr = classifyAuthError(
    { name: "AuthRetryableFetchError", message: "Failed to fetch", status: 0 },
    { isConfigured: true, isOnline: true },
  );
  assert.equal(networkErr.code, "AUTH_NETWORK_ERROR");
  assert.match(networkErr.message, /internet connection/i);

  const offlineErr = classifyAuthError(
    { message: "Some error" },
    { isConfigured: true, isOnline: false },
  );
  assert.equal(offlineErr.code, "AUTH_NETWORK_ERROR");

  const serverErr = classifyAuthError(
    { message: "Internal server error", status: 503 },
    { isConfigured: true, isOnline: true },
  );
  assert.equal(serverErr.code, "AUTH_SERVICE_ERROR");
  assert.match(serverErr.message, /temporary server error/i);

  const duplicateErr = classifyAuthError(
    { message: "User already registered", status: 422, code: "user_already_exists" },
    { isConfigured: true, isOnline: true },
  );
  assert.equal(duplicateErr.code, "AUTH_USER_EXISTS");
});
