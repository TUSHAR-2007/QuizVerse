import { Link, useNavigate } from "react-router-dom";
import { useContext, useEffect, useRef, useState } from "react";
import ThemeToggle from "../components/ThemeToggle";
import { UserContext } from "../context/UserContext";
import AuthForm from "./onboarding/AuthForm";
import AboutYou from "./onboarding/AboutYou";
import Preferences from "./onboarding/Preferences";
import { initialProfile, validate, saveProfile } from "./onboarding/profileForm";

export default function Onboarding({ existing }) {
  const navigate = useNavigate();
  const { session, authUser, setUser } = useContext(UserContext);
  const authUserId = authUser?.id ?? null;
  const [draft, setDraft] = useState(() => ({ ...initialProfile, ...existing }));
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const prevAuthUserIdRef = useRef(authUserId);
  const activeAuthUserIdRef = useRef(authUserId);
  const savingRef = useRef(false);
  const saveRequestIdRef = useRef(0);
  const mountedRef = useRef(true);

  activeAuthUserIdRef.current = authUserId;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      saveRequestIdRef.current += 1;
    };
  }, []);

  useEffect(() => {
    if (prevAuthUserIdRef.current !== authUserId) {
      prevAuthUserIdRef.current = authUserId;
      saveRequestIdRef.current += 1;
      savingRef.current = false;
      setSaving(false);
      setStep(1);
      setError("");
      setDraft({ ...initialProfile, ...existing });
      return;
    }
    if (existing && !savingRef.current) {
      setDraft({ ...initialProfile, ...existing });
    }
  }, [authUserId, existing]);

  function update(fields) {
    if (savingRef.current) return;
    setDraft((previous) => ({ ...previous, ...fields }));
    setError("");
  }

  async function advance(event) {
    event.preventDefault();
    if (savingRef.current) return;

    const message = validate(draft, step);
    setError(message);
    if (message) return;
    if (step === 1) {
      setStep(2);
      return;
    }

    const requestUserId = authUserId;
    if (!requestUserId) {
      setError("Your session is no longer active. Please sign in again to save your profile.");
      return;
    }

    const requestId = ++saveRequestIdRef.current;
    savingRef.current = true;
    setSaving(true);
    setError("");

    const isCurrentRequest = () =>
      mountedRef.current &&
      activeAuthUserIdRef.current === requestUserId &&
      saveRequestIdRef.current === requestId;

    try {
      const { data: savedProfile, error: saveError } = await saveProfile(draft, requestUserId);
      if (!isCurrentRequest()) return;

      if (saveError || !savedProfile) {
        setError(
          "Could not save your profile right now. Please check your connection and try again.",
        );
        return;
      }
      setUser(savedProfile);
      navigate("/index.html");
    } catch {
      if (!isCurrentRequest()) return;
      setError("Could not save your profile right now. Please check your connection and try again.");
    } finally {
      if (isCurrentRequest()) {
        savingRef.current = false;
        setSaving(false);
      }
    }
  }
  return (
    <>
      <header className="onboarding-header">
        <Link className="logo" to="/index.html">
          Quiz<span className="logo-accent">Verse</span>
        </Link>
        <span style={{ fontSize: ".85rem", color: "var(--text-muted)", fontWeight: 500 }}>
          Personalized Student Onboarding
        </span>
        <ThemeToggle />
      </header>
      <main className="onboarding-container">
        {!session ? (
          <AuthForm />
        ) : (
          <form className="onboarding-card" noValidate onSubmit={advance}>
            <div className="stepper-wrapper">
              <div className="stepper-status" id="stepper-status-text">
                Step {step} of 2
              </div>
              <div className="stepper-progress">
                <div className={"stepper-node " + (step === 1 ? "active" : "completed")}>1</div>
                <div className={"stepper-line" + (step === 2 ? " active" : "")}></div>
                <div className={"stepper-node" + (step === 2 ? " active" : "")}>2</div>
              </div>
            </div>
            <div className="step-header">
              <h1 style={{ fontSize: "1.9rem", fontWeight: 700, marginBottom: 4 }}>
                {existing ? "Edit Your Profile" : "Welcome to QuizVerse"}
              </h1>
              <p>
                {existing
                  ? "Update your learning preferences and interests."
                  : "Let's personalize your learning experience."}
              </p>
            </div>
            {error && (
              <div id="validation-alert" className="validation-alert visible" role="alert">
                <span>⚠️</span>
                <span>{error}</span>
              </div>
            )}
            {step === 1 ? (
              <AboutYou draft={draft} update={update} />
            ) : (
              <Preferences draft={draft} update={update} />
            )}
            <div className="step-actions">
              <button
                id="btn-back"
                className="btn-onboarding btn-back"
                type="button"
                disabled={saving}
                style={{ visibility: step === 1 ? "hidden" : "visible" }}
                onClick={() => {
                  if (saving) return;
                  setStep(1);
                  setError("");
                }}
              >
                ← Back
              </button>
              <button
                id="btn-continue"
                className="btn-onboarding btn-continue"
                type="submit"
                disabled={saving}
              >
                {step === 1
                  ? "Continue →"
                  : saving
                    ? "Saving Profile..."
                    : "Start Learning 🚀"}
              </button>
            </div>
          </form>
        )}
      </main>
      <footer
        style={{ textAlign: "center", padding: 20, fontSize: ".85rem", color: "var(--text-muted)" }}
      >
        © 2026 QuizVerse. All Rights Reserved.
      </footer>
    </>
  );
}
