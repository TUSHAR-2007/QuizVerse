import ChoiceCard from "./ChoiceCard";
import { skillLevels, goals } from "../../data/educationOptions";

export default function Preferences({ draft, update }) {
  function toggleGoal(value) {
    const goals = draft.goals.includes(value)
      ? draft.goals.filter((goal) => goal !== value)
      : [...draft.goals, value];
    update({ goals });
  }

  return (
    <div className="onboarding-step" id="step-2-content">
      <div style={{ marginBottom: "28px", textAlign: "center" }}>
        <h2 style={{ fontSize: "1.3rem", fontWeight: "600" }}>Tell us how you learn</h2>
      </div>

      <div className="form-group">
        <label className="form-label">
          How would you describe your current level? <span style={{ color: "#DC2626" }}>*</span>
        </label>
        <div
          className="option-cards-grid"
          id="skill-level-cards"
          style={{ gridTemplateColumns: "repeat(3, 1fr)" }}
        >
          {skillLevels.map((card) => (
            <ChoiceCard
              key={card[0]}
              card={card}
              selected={draft.skillLevel === card[0]}
              onClick={() => update({ skillLevel: card[0] })}
            />
          ))}
        </div>
      </div>

      <div className="form-group" style={{ marginTop: "32px" }}>
        <label className="form-label">
          What do you want to achieve with QuizVerse?{" "}
          <span style={{ fontWeight: "400", color: "var(--text-muted)" }}>
            (Select all that apply)
          </span>
        </label>
        <div className="chips-grid" id="learning-goals-chips">
          {goals.map(([value, label]) => (
            <button
              type="button"
              key={value}
              data-value={value}
              className={"chip-item" + (draft.goals.includes(value) ? " selected" : "")}
              aria-pressed={draft.goals.includes(value)}
              onClick={() => toggleGoal(value)}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
