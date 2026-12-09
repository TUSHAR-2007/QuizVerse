import {
  classes,
  streams,
  scienceGroups,
  undergraduateCourses,
  postgraduateCourses,
  years,
  postgraduateYears,
  semesters,
} from "../../data/educationOptions";

function SelectField({ id, label, value, placeholder, options, onChange, optional }) {
  return (
    <div className="form-group">
      <label className="form-label" htmlFor={id}>
        {label}{" "}
        {optional ? (
          <span className="optional">(Optional)</span>
        ) : (
          <span className="required">*</span>
        )}
      </label>
      <select
        className="form-select"
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{placeholder}</option>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </div>
  );
}

export default function EducationFields({ draft, update }) {
  if (!draft.educationLevel) return null;
  if (draft.educationLevel === "school")
    return (
      <>
        <SelectField
          id="school-class"
          label="Which class are you currently in?"
          placeholder="Select your class"
          options={classes}
          value={draft.classGroup}
          onChange={(classGroup) => update({ classGroup, stream: "", streamSub: "" })}
        />
        {draft.classGroup === "Class 11–12" && (
          <SelectField
            id="school-stream"
            label="What's your stream?"
            placeholder="Select stream"
            options={streams}
            value={draft.stream}
            onChange={(stream) => update({ stream, streamSub: "" })}
          />
        )}
        {draft.stream === "Science" && (
          <SelectField
            id="school-stream-sub"
            label="Subject Group"
            placeholder="Select group"
            options={scienceGroups}
            optional
            value={draft.streamSub}
            onChange={(streamSub) => update({ streamSub })}
          />
        )}
      </>
    );
  if (draft.educationLevel === "other")
    return (
      <div className="form-group">
        <label className="form-label" htmlFor="other-edu-input">
          Tell us what you're currently studying <span className="required">*</span>
        </label>
        <input
          className="form-input"
          id="other-edu-input"
          value={draft.otherEducation}
          placeholder="e.g. Self-taught developer, Competitive exam prep"
          onChange={(event) => update({ otherEducation: event.target.value })}
        />
      </div>
    );
  const pg = draft.educationLevel === "postgraduate";
  return (
    <>
      <SelectField
        id="ug-course"
        label="What's your course / program?"
        placeholder={pg ? "Select program" : "Select your course"}
        options={pg ? postgraduateCourses : undergraduateCourses}
        value={draft.course}
        onChange={(course) => update({ course })}
      />
      <div className={pg ? "" : "education-year-semester"}>
        <SelectField
          id="ug-year"
          label={pg ? "Current Year" : "Which year?"}
          placeholder="Select year"
          options={pg ? postgraduateYears : years}
          value={draft.year}
          onChange={(year) => update({ year })}
        />
        {!pg && (
          <SelectField
            id="ug-sem"
            label="Semester"
            placeholder="Select semester"
            options={semesters}
            optional
            value={draft.semester}
            onChange={(semester) => update({ semester })}
          />
        )}
      </div>
    </>
  );
}
