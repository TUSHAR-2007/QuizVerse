import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import ThemeToggle from "../components/ThemeToggle";
import AboutYou from "./onboarding/AboutYou";
import Preferences from "./onboarding/Preferences";
import { initialProfile, validate, saveProfile } from "./onboarding/profileForm";

export default function Onboarding({ existing }) {
  const navigate = useNavigate();
  const [draft, setDraft] = useState(() => ({ ...initialProfile, ...existing }));
  const [step, setStep] = useState(1);
  const [error, setError] = useState("");
  function update(fields) {
    setDraft((previous) => ({ ...previous, ...fields }));
    setError("");
  }
  function advance(event) {
    event.preventDefault();
    const message = validate(draft, step);
    setError(message);
    if (message) return;
    if (step === 1) {
      setStep(2);
      return;
    }
    try {
      saveProfile(draft);
      navigate("/index.html");
    } catch {
      setError("Could not save your profile. Please allow browser storage and try again.");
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
              style={{ visibility: step === 1 ? "hidden" : "visible" }}
              onClick={() => {
                setStep(1);
                setError("");
              }}
            >
              ← Back
            </button>
            <button id="btn-continue" className="btn-onboarding btn-continue" type="submit">
              {step === 1 ? "Continue →" : "Start Learning 🚀"}
            </button>
          </div>
        </form>
      </main>
      <footer
        style={{ textAlign: "center", padding: 20, fontSize: ".85rem", color: "var(--text-muted)" }}
      >
        © 2026 QuizVerse. All Rights Reserved.
      </footer>
    </>
  );
}
