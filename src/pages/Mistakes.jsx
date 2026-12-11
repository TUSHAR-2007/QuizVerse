import { useState } from "react";
import { Link } from "react-router-dom";
import { clearMistakes, getMistakes } from "../data/mistakes";
import { capitalize, getCategoryDetail } from "../data/curriculum";

export default function Mistakes() {
  const [mistakes, setMistakes] = useState(getMistakes);

  function handleClearAll() {
    if (!window.confirm("Are you sure you want to clear all saved mistakes?")) return;
    clearMistakes();
    setMistakes([]);
  }

  return (
    <main className="container mistakes-container">
      <Link className="back-btn" to="/index.html">
        ← Back to Home
      </Link>

      <div className="mistakes-header">
        <div>
          <h2>My Mistakes</h2>
          <p className="mistakes-count">
            You have {mistakes.length} {mistakes.length === 1 ? "question" : "questions"} to review
          </p>
        </div>
        {mistakes.length > 0 && (
          <button
            type="button"
            className="btn btn-secondary btn-clear-mistakes"
            onClick={handleClearAll}
          >
            🗑️ Clear all
          </button>
        )}
      </div>

      {mistakes.length === 0 ? (
        <div className="mistakes-empty-card">
          <div className="mistakes-empty-icon">🎉</div>
          <h3>No mistakes yet. Take a quiz!</h3>
          <p>
            Whenever you answer a question incorrectly, it will appear here so you can review and
            master it.
          </p>
          <Link to="/categories.html" className="btn btn-primary">
            Explore Categories
          </Link>
        </div>
      ) : (
        <div className="mistakes-list">
          {mistakes.map((mistake) => {
            const detail = getCategoryDetail(mistake.subject || "General Knowledge");
            const diffKey = (mistake.difficulty || "easy").toLowerCase();
            const wrongCount = mistake.wrongCount || 1;
            const notAnswered = mistake.yourAnswer === "Not answered";

            return (
              <article className="mistake-card" key={mistake.id}>
                <div className="mistake-card-top">
                  <div className="mistake-badges">
                    {mistake.subject && (
                      <span className="mistake-subject-badge">
                        {detail.icon} {mistake.subject}
                      </span>
                    )}
                    {mistake.difficulty && (
                      <span className={"activity-difficulty badge-" + diffKey}>
                        {capitalize(diffKey)}
                      </span>
                    )}
                  </div>
                  <span className="mistake-wrong-count">
                    Got wrong {wrongCount} {wrongCount === 1 ? "time" : "times"}
                  </span>
                </div>

                <h3 className="mistake-question">{mistake.question}</h3>

                {notAnswered && (
                  <p className="mistake-unanswered-note">You did not answer this question.</p>
                )}

                <div className="review-choices">
                  {(mistake.options || []).map((option, i) => {
                    const isCorrect = option === mistake.answer;
                    const isChosenWrong = !isCorrect && option === mistake.yourAnswer;
                    const state = isCorrect
                      ? "correct"
                      : isChosenWrong
                        ? "chosen-incorrect"
                        : "";
                    const label = isCorrect
                      ? " (Correct)"
                      : isChosenWrong
                        ? " (Your Answer)"
                        : "";
                    return (
                      <div className={"review-option " + state} key={i}>
                        {String.fromCharCode(65 + i)}. {option}
                        {label}
                      </div>
                    );
                  })}
                </div>

                <p className="review-explanation">
                  <strong>Explanation:</strong>{" "}
                  {mistake.explanation || "No explanation available."}
                </p>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
