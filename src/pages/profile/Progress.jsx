import { Link } from "react-router-dom";
import { getCategoryDetail } from "../../data/curriculum";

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
      <section className="profile-section">
        <h3 className="profile-section-title">Recent Activity</h3>
        <div className="recent-activity-grid">
          <Activity history={user.quizHistory || []} />
        </div>
      </section>
    </>
  );
}
