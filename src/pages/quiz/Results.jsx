import { Link } from "react-router-dom";
import SyncStatusBanner from "../../components/SyncStatusBanner";

export function Results({
  subject,
  difficulty,
  score,
  count,
  pointsEarned,
  onReview,
  onRetry,
}) {
  const accuracy = count > 0 ? Math.round((100 * score) / count) : 0;
  return (
    <div className="category-selection-card quiz-result">
      <div className="result-icon">{accuracy >= 70 ? "🎉" : accuracy >= 40 ? "👍" : "📚"}</div>
      <h2>Quiz Completed!</h2>
      <div className="result-score">
        {score}/{count}
      </div>
      <h3>{subject}</h3>
      <p className="result-level">{difficulty} Difficulty</p>
      <div className="quiz-results-summary">
        <p>
          <strong>{score}</strong> correct answers • <strong>{Math.max(0, count - score)}</strong>{" "}
          incorrect
        </p>
        <small>
          Accuracy: {accuracy}%
          {typeof pointsEarned === "number" ? ` • +${pointsEarned} pts` : ""}
        </small>
      </div>
      <SyncStatusBanner compact />
      <div className="result-actions">
        <button onClick={onReview} className="btn btn-secondary">
          👁️ Review Answers
        </button>
        <div>
          <button onClick={onRetry} className="btn btn-primary">
            Try Again
          </button>
          <Link to="/categories.html" className="btn btn-secondary">
            Categories
          </Link>
        </div>
      </div>
    </div>
  );
}

export function AnswerReview({ questions, answers, onBack }) {
  return (
    <div className="category-selection-card quiz-review">
      <h2>Review Quiz Answers</h2>
      <div className="review-questions">
        {questions.map((question, index) => (
          <div key={question.id || index} className="review-question">
            <h4>
              Q{index + 1}. {question.question}
            </h4>
            <div className="review-choices">
              {question.options.map((option, i) => {
                const correct = i === (question.correctIndex ?? question.correct);
                const chosen = i === (question.yourIndex ?? answers?.[index]);
                const state = correct ? "correct" : chosen ? "chosen-incorrect" : "";
                const label = correct ? " (Correct)" : chosen ? " (Your Answer)" : "";
                return (
                  <div className={"review-option " + state} key={i}>
                    {String.fromCharCode(65 + i)}. {option}
                    {label}
                  </div>
                );
              })}
            </div>
            <p className="review-explanation">
              <strong>Explanation:</strong> {question.explanation || "No explanation available."}
            </p>
          </div>
        ))}
      </div>
      <div style={{ textAlign: "center" }}>
        <button onClick={onBack} className="btn btn-primary" style={{ padding: "12px 28px" }}>
          Back to Results
        </button>
      </div>
    </div>
  );
}
