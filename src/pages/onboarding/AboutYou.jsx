import EducationFields from "./EducationFields";
import ChoiceCard from "./ChoiceCard";
import { educationLevels } from "../../data/educationOptions";

export default function AboutYou({ draft, update }) {
  function changeEducation(level) {
    if (draft.educationLevel !== level)
      update({
        educationLevel: level,
        classGroup: "",
        stream: "",
        streamSub: "",
        course: "",
        year: "",
        semester: "",
        otherEducation: "",
      });
  }

  return (
    <div className="onboarding-step" id="step-1-content">
      <div style={{ marginBottom: "24px", textAlign: "center" }}>
        <h2 style={{ fontSize: "1.3rem", fontWeight: "600" }}>Let's get to know you</h2>
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="user-name">
          What should we call you? <span style={{ color: "#DC2626" }}>*</span>
        </label>
        <input
          autoComplete="name"
          className="form-input"
          id="user-name"
          value={draft.name}
          onChange={(event) => update({ name: event.target.value })}
          placeholder="Enter your name"
          required
          type="text"
        />
      </div>

      <div className="form-group">
        <label className="form-label" htmlFor="user-age">
          How old are you? <span style={{ color: "#DC2626" }}>*</span>
        </label>
        <input
          className="form-input"
          id="user-age"
          value={draft.age}
          onChange={(event) => update({ age: event.target.value })}
          max="99"
          min="5"
          placeholder="Enter your age"
          required
          type="number"
        />
      </div>

      <div className="form-group">
        <label className="form-label">
          What are you currently studying? <span style={{ color: "#DC2626" }}>*</span>
        </label>
        <div className="option-cards-grid" id="edu-level-cards">
          {educationLevels.map((card) => (
            <ChoiceCard
              key={card[0]}
              card={card}
              selected={draft.educationLevel === card[0]}
              onClick={() => changeEducation(card[0])}
            />
          ))}
        </div>
      </div>

      <div id="dynamic-edu-fields" style={{ marginTop: "20px" }}>
        <EducationFields draft={draft} update={update} />
      </div>
    </div>
  );
}
