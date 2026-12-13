import { useContext, useState } from "react";
import { UserContext } from "../../context/UserContext";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MIN_PASSWORD_LENGTH = 6;

function validateAuthForm({ mode, email, password, confirmPassword }) {
  const trimmedEmail = email.trim();
  if (!trimmedEmail) return "Please enter your email address.";
  if (!EMAIL_PATTERN.test(trimmedEmail)) return "Please enter a valid email address.";
  if (!password) return "Please enter your password.";
  if (mode === "signup") {
    if (password.length < MIN_PASSWORD_LENGTH) {
      return `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`;
    }
    if (!confirmPassword) return "Please confirm your password.";
    if (password !== confirmPassword) return "Passwords do not match.";
  }
  return "";
}

export default function AuthForm() {
  const {
    signIn,
    signUp,
    isAuthConfigured,
    authError: contextAuthError,
    clearAuthError,
  } = useContext(UserContext);
  const [mode, setMode] = useState("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  function switchMode(nextMode) {
    if (nextMode === mode || submitting) return;
    setMode(nextMode);
    setError("");
    clearAuthError?.();
    setPassword("");
    setConfirmPassword("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    if (!isAuthConfigured) {
      setError(
        contextAuthError ||
          "Supabase authentication is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY and redeploy.",
      );
      return;
    }

    const validationError = validateAuthForm({ mode, email, password, confirmPassword });
    if (validationError) {
      setError(validationError);
      return;
    }

    setSubmitting(true);
    setError("");
    clearAuthError?.();

    try {
      if (mode === "signin") {
        const { error: authError } = await signIn(email, password);
        if (authError) {
          setError(authError.message || "Could not sign in. Please check your credentials.");
        }
        return;
      }

      const { data, error: authError } = await signUp(email, password);
      if (authError) {
        setError(authError.message || "Could not create your account. Please try again.");
        return;
      }

      if (!data?.session) {
        setError(
          "Account signup did not start an active session. Please disable email confirmation in your Supabase Dashboard authentication settings and try again.",
        );
      }
    } catch {
      setError("Something went wrong during authentication. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const isSignUp = mode === "signup";
  const displayedError = error || contextAuthError || "";

  return (
    <form className="onboarding-card auth-card" noValidate onSubmit={handleSubmit}>
      <div className="auth-mode-tabs" role="tablist" aria-label="Authentication mode">
        <button
          type="button"
          role="tab"
          aria-selected={!isSignUp}
          className={"auth-mode-tab" + (!isSignUp ? " active" : "")}
          disabled={submitting}
          onClick={() => switchMode("signin")}
        >
          Sign In
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={isSignUp}
          className={"auth-mode-tab" + (isSignUp ? " active" : "")}
          disabled={submitting}
          onClick={() => switchMode("signup")}
        >
          Create Account
        </button>
      </div>

      <div className="step-header">
        <h1 style={{ fontSize: "1.9rem", fontWeight: 700, marginBottom: 4 }}>
          {isSignUp ? "Create Your Account" : "Welcome Back"}
        </h1>
        <p>
          {isSignUp
            ? "Sign up to start personalizing your QuizVerse learning journey."
            : "Sign in to continue your quizzes, progress, and mistake reviews."}
        </p>
      </div>

      {displayedError && (
        <div id="auth-error-alert" className="validation-alert visible" role="alert">
          <span>⚠️</span>
          <span>{displayedError}</span>
        </div>
      )}

      <div className="form-group">
        <label className="form-label" htmlFor="auth-email">
          Email Address <span style={{ color: "#DC2626" }}>*</span>
        </label>
        <input
          id="auth-email"
          type="email"
          className="form-input"
          autoComplete="email"
          placeholder="student@example.com"
          value={email}
          disabled={submitting}
          onChange={(event) => {
            setEmail(event.target.value);
            setError("");
            clearAuthError?.();
          }}
          required
        />
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="auth-password">
          Password <span style={{ color: "#DC2626" }}>*</span>
        </label>
        <input
          id="auth-password"
          type="password"
          className="form-input"
          autoComplete={isSignUp ? "new-password" : "current-password"}
          placeholder={isSignUp ? "At least 6 characters" : "Enter your password"}
          value={password}
          disabled={submitting}
          onChange={(event) => {
            setPassword(event.target.value);
            setError("");
            clearAuthError?.();
          }}
          required
        />
      </div>

      {isSignUp && (
        <div className="form-group">
          <label className="form-label" htmlFor="auth-confirm-password">
            Confirm Password <span style={{ color: "#DC2626" }}>*</span>
          </label>
          <input
            id="auth-confirm-password"
            type="password"
            className="form-input"
            autoComplete="new-password"
            placeholder="Re-enter your password"
            value={confirmPassword}
            disabled={submitting}
            onChange={(event) => {
              setConfirmPassword(event.target.value);
              setError("");
              clearAuthError?.();
            }}
            required
          />
        </div>
      )}

      <div className="step-actions auth-actions">
        <button
          id="btn-auth-submit"
          className="btn-onboarding btn-continue auth-submit-btn"
          type="submit"
          disabled={submitting}
        >
          {submitting
            ? isSignUp
              ? "Creating Account..."
              : "Signing In..."
            : isSignUp
              ? "Create Account →"
              : "Sign In →"}
        </button>
      </div>
    </form>
  );
}
