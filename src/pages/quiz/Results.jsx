import { Link } from "react-router-dom";
export function Results({ subject, difficulty, score, count, onReview, onRetry }) {
  const accuracy = Math.round((100 * score) / count);
  return (
    <div className="category-selection-card quiz-result">
      <div className="result-icon">{score >= 7 ? "🎉" : score >= 4 ? "👍" : "📚"}</div>
      <h2>Quiz Completed!</h2>
      <div className="result-score">
        {score}/{count}
      </div>
      <h3>{subject}</h3>
      <p className="result-level">{difficulty} Difficulty</p>
      <div className="quiz-results-summary">
        <p>
          <strong>{score}</strong> correct answers • <strong>{count - score}</strong> incorrect
        </p>
        <small>Accuracy: {accuracy}%</small>
      </div>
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
                const chosen = i === answers[index];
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
