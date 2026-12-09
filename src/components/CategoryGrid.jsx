import { Link } from "react-router-dom";
import { useState } from "react";
import { CATEGORY_COLORS, SUBJECT_VISUALS } from "../data/subjectImages";
import { subjectUrl } from "./SubjectSearch";

function CategoryCard({ subject }) {
  const [failed, setFailed] = useState(false);
  const visual = SUBJECT_VISUALS[subject.name];
  return (
    <Link to={subjectUrl(subject.name)} className="category-page-card">
      <div
        className={"category-card-image" + (visual ? "" : " category-card-image--emoji")}
        style={{ background: CATEGORY_COLORS[visual?.category] || "var(--surface-secondary)" }}
      >
        {visual && !failed ? (
          <img src={visual.image} alt={visual.alt} loading="lazy" onError={() => setFailed(true)} />
        ) : (
          <div className="category-card-icon">{subject.icon}</div>
        )}
      </div>
      <div className="category-card-body">
        <div className="category-card-icon category-card-icon--small">{subject.icon}</div>
        <h3>{subject.name}</h3>
        <p>{subject.desc}</p>
        <span className="quiz-count-badge">{subject.quizCount}</span>
        <span className="card-open" aria-hidden="true">
          ↗
        </span>
      </div>
    </Link>
  );
}

export function CategoryGrid({ subjects }) {
  return (
    <div className="categories-page-grid">
      {subjects.map((subject) => (
        <CategoryCard key={subject.id} subject={subject} />
      ))}
    </div>
  );
}

export function MoreCategories({ subjects, home = false }) {
  const [expanded, setExpanded] = useState(false);
  if (!subjects.length && !home) return null;
  return (
    <>
      {subjects.length > 0 && (
        <div className={"extra-subjects" + (expanded ? " expanded" : "")} inert={!expanded}>
          <div>
            <div style={{ paddingTop: home ? 20 : 10 }}>
              <CategoryGrid subjects={subjects} />
            </div>
          </div>
        </div>
      )}
      <div style={{ textAlign: "center", marginTop: 32 }}>
        {subjects.length ? (
          <button
            className="btn btn-secondary"
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? "Show Less ↑" : "Explore All Categories →"}
          </button>
        ) : (
          <Link className="btn btn-secondary" to="/categories.html">
            Explore All Categories →
          </Link>
        )}
      </div>
    </>
  );
}
