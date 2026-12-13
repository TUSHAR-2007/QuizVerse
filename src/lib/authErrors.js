const DEFAULT_CONFIG_ERROR =
  "Supabase authentication is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY and redeploy.";

const ACTION_FALLBACK_MESSAGES = {
  signin: "Could not sign in. Please check your credentials and try again.",
  signup: "Could not create your account. Please try again.",
  signout: "Could not sign out right now. Please try again.",
  session: "Could not restore your authentication session. Please sign in again.",
};

function createClassifiedError(message, code, cause = null) {
  const err = cause ? new Error(message, { cause }) : new Error(message);
  err.code = code;
  if (typeof cause?.status === "number") {
    err.status = cause.status;
  }
  return err;
}

/**
 * Distinguishes missing build configuration, invalid credentials, network failures,
 * rate limits, and Supabase server errors instead of treating all failures alike.
 */
export function classifyAuthError(
  error,
  {
    action = "signin",
    isConfigured = true,
    configError = null,
    isOnline = typeof navigator === "undefined" ? true : navigator.onLine !== false,
  } = {},
) {
  if (!isConfigured) {
    return createClassifiedError(
      configError || DEFAULT_CONFIG_ERROR,
      "AUTH_NOT_CONFIGURED",
      error || null,
    );
  }

  const rawMessage =
    typeof error?.message === "string"
      ? error.message.trim()
      : typeof error === "string"
        ? error.trim()
        : "";
  const errorCode = typeof error?.code === "string" ? error.code.toLowerCase() : "";
  const status = typeof error?.status === "number" ? error.status : null;

  if (
    !isOnline ||
    error?.name === "AuthRetryableFetchError" ||
    status === 0 ||
    /failed to fetch|networkerror|network request failed|load failed|err_internet_disconnected|econnrefused|enotfound|etimedout/i.test(
      rawMessage,
    )
  ) {
    return createClassifiedError(
      "Unable to reach the authentication server. Please check your internet connection and try again.",
      "AUTH_NETWORK_ERROR",
      error || null,
    );
  }

  if (
    errorCode === "invalid_credentials" ||
    /invalid login credentials/i.test(rawMessage)
  ) {
    return createClassifiedError(
      "Invalid email or password. Please check your credentials and try again.",
      "AUTH_INVALID_CREDENTIALS",
      error,
    );
  }

  if (
    errorCode === "email_not_confirmed" ||
    /email not confirmed/i.test(rawMessage)
  ) {
    return createClassifiedError(
      "Email confirmation is enabled in Supabase. Please disable email confirmation in your Supabase Dashboard authentication settings for password-only login.",
      "AUTH_EMAIL_NOT_CONFIRMED",
      error,
    );
  }

  if (
    errorCode === "user_already_exists" ||
    /user already registered/i.test(rawMessage)
  ) {
    return createClassifiedError(
      "An account with this email already exists. Please sign in instead.",
      "AUTH_USER_EXISTS",
      error,
    );
  }

  if (status === 429 || errorCode === "over_request_rate_limit") {
    return createClassifiedError(
      "Too many authentication attempts. Please wait a moment and try again.",
      "AUTH_RATE_LIMITED",
      error,
    );
  }

  if (status !== null && status >= 500) {
    return createClassifiedError(
      "Authentication service encountered a temporary server error. Please try again shortly.",
      "AUTH_SERVICE_ERROR",
      error,
    );
  }

  if (
    errorCode === "refresh_token_not_found" ||
    /invalid refresh token|refresh token not found/i.test(rawMessage)
  ) {
    return createClassifiedError(
      "Your previous session expired. Please sign in again.",
      "AUTH_SESSION_EXPIRED",
      error,
    );
  }

  return createClassifiedError(
    rawMessage || ACTION_FALLBACK_MESSAGES[action] || ACTION_FALLBACK_MESSAGES.signin,
    errorCode || "AUTH_ERROR",
    error || null,
  );
}
