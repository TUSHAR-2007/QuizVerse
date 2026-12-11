import { Link } from "react-router-dom";
import { getCategoryDetail } from "../../data/curriculum";
import { getMistakes, getWeakSubjects } from "../../data/mistakes";

const skills = {
  beginner: "🌱 Beginner",
  intermediate: "⚡ Intermediate",
  advanced: "🚀 Advanced",
};

export function LearningProfile({ user, subjects }) {
  return (
    <section className="profile-section" id="learning-profile-section">
      <h3 className="profile-section-title">Learning Profile &amp; Preferences</h3>
      <div className="preferences-card">
        <div className="preferences-grid">
          <div>
            <h4>Current Skill Level</h4>
            <span className="profile-pref-skill">
              {skills[user.skillLevel?.toLowerCase()] || skills.intermediate}
            </span>
          </div>
          <div>
            <h4>Selected Goals</h4>
            <div className="preference-chips">
              {user.goals?.length ? (
                user.goals.map((goal) => (
                  <span className="profile-pref-goal" key={goal}>
                    {goal}
                  </span>
                ))
              ) : (
                <small>None specified</small>
              )}
            </div>
          </div>
          <div>
            <h4>Curriculum Subjects</h4>
            <div className="preference-chips">
              {subjects.slice(0, 6).map((name) => (
                <span className="profile-pref-subject" key={name}>
                  {name}
                </span>
              ))}
              {subjects.length > 6 && <small>+{subjects.length - 6} more</small>}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function Activity({ history }) {
  if (!history.length)
    return (
      <div className="no-activity">
        <div>📝</div>
        <p>No quizzes attempted yet.</p>
        <p>
          Start a quiz from the <Link to="/categories.html">Categories</Link> page!
        </p>
      </div>
    );
  return history.slice(0, 6).map((attempt, index) => (
    <div className="activity-card" key={index}>
      <div className="activity-header">
        <span className="activity-name">
          {getCategoryDetail(attempt.subject).icon} {attempt.subject} Quiz
        </span>
        <span className={"activity-difficulty badge-" + attempt.difficulty.toLowerCase()}>
          {attempt.difficulty}
        </span>
      </div>
      <div className="activity-details">
        <p>
          Score: <strong>{attempt.score}%</strong>
        </p>
        <p>
          Date: <span>{attempt.date}</span>
        </p>
      </div>
    </div>
  ));
}

function MistakesAndWeakAreas({ user }) {
  const weakSubjects = getWeakSubjects();
  const mistakes = getMistakes();
  const hasQuizzes =
    (user.quizHistory?.length || 0) > 0 || Object.keys(user.subjectProgress || {}).length > 0;

  return (
    <section className="profile-section" id="mistakes-weak-areas-section">
      <h3 className="profile-section-title">Mistakes &amp; Weak Areas</h3>
      <div className="mistakes-weak-grid">
        <div className="mistakes-area-card">
          <h4>Where am I weak?</h4>
          {!hasQuizzes ? (
            <p className="mistakes-area-empty">Take a quiz to find your weak areas</p>
          ) : weakSubjects.length === 0 ? (
            <p className="mistakes-area-good">No weak subjects. Great job!</p>
          ) : (
            <div className="weak-subjects-list">
              {weakSubjects.map((item) => (
                <div
                  className={
                    "weak-subject-chip " +
                    (item.average < 40 ? "severity-high" : "severity-medium")
                  }
                  key={item.subject}
                >
                  <span className="weak-subject-label">
                    {item.subject} — {item.average}%
                  </span>
                  {item.mistakeCount > 0 && (
                    <span className="weak-subject-count">
                      {item.mistakeCount} {item.mistakeCount === 1 ? "mistake" : "mistakes"}
                    </span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <Link to="/mistakes.html" className="mistakes-area-card mistakes-area-card-link">
          <div className="mistakes-card-link-header">
            <h4>What exactly did I get wrong?</h4>
            <span className="mistakes-preview-badge">
              {mistakes.length} {mistakes.length === 1 ? "question" : "questions"}
            </span>
          </div>
          {mistakes.length === 0 ? (
            <p className="mistakes-area-empty">No mistakes recorded yet. Keep it up!</p>
          ) : (
            <ul className="mistakes-preview-list">
              {mistakes.slice(0, 3).map((mistake) => (
                <li className="mistakes-preview-item" key={mistake.id} title={mistake.question}>
                  {mistake.question}
                </li>
              ))}
            </ul>
          )}
        </Link>
      </div>
      <div className="mistakes-section-footer">
        <Link to="/mistakes.html" className="view-mistakes-link">
          View all my mistakes →
        </Link>
      </div>
    </section>
  );
}

export function Progress({ user, subjects }) {
  const stats = user.stats || {};
  const cards = [
    ["🏆", stats.completedQuizzes || 0, "Completed Quizzes"],
    ["🎯", (stats.averageScore || 0) + "%", "Average Score"],
    ["⭐", (stats.highestScore || 0) + "%", "Highest Score"],
    ["🏅", stats.rank || "N/A", "Current Rank"],
  ];
  return (
    <>
      <section className="profile-section">
        <h3 className="profile-section-title">Overall Progress</h3>
        <div className="overall-stats-grid">
          {cards.map(([icon, value, label]) => (
            <div className="profile-stat-card" key={label}>
              <div className="profile-stat-icon">{icon}</div>
              <h4 className="profile-stat-number">{value}</h4>
              <p className="profile-stat-label">{label}</p>
            </div>
          ))}
        </div>
      </section>
      <section className="profile-section">
        <h3 className="profile-section-title">Subject-Wise Progress</h3>
        <div className="subject-progress-grid">
          {subjects.map((subject) => {
            const percent = user.subjectProgress?.[subject] || 0;
            return (
              <div className="subject-progress-card" key={subject}>
                <div className="subject-card-header">
                  <span className="subject-title">
                    {getCategoryDetail(subject).icon} {subject}
                  </span>
                  <span className="subject-percent">{percent}%</span>
                </div>
                <div className="progress-bar-bg">
                  <div className="progress-bar-fill" style={{ width: percent + "%" }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>
      <MistakesAndWeakAreas user={user} />
      <section className="profile-section">
        <h3 className="profile-section-title">Recent Activity</h3>
        <div className="recent-activity-grid">
          <Activity history={user.quizHistory || []} />
        </div>
      </section>
    </>
  );
}
