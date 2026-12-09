import { Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { getCategoryDetail } from "../data/curriculum";
import { getQuestionsForQuiz, loadQuestionBank } from "../data/questions";
import QuizForm from "./quiz/QuizForm";
import { Results, AnswerReview } from "./quiz/Results";

const levels = [
  ["🟢", "Easy"],
  ["🟡", "Medium"],
  ["🔴", "Hard"],
];

export default function Difficulty() {
  const subject = new URLSearchParams(location.search).get("category") || "General Knowledge";
  const [bank, setBank] = useState(null);
  const [difficulty, setDifficulty] = useState("Easy");
  const [questions, setQuestions] = useState([]);
  const [result, setResult] = useState(null);
  const [screen, setScreen] = useState("selection");
  const icon = getCategoryDetail(subject).icon;
  useEffect(() => {
    let active = true;
    loadQuestionBank(subject).then((data) => {
      if (active) setBank(data);
    });
    return () => {
      active = false;
    };
  }, [subject]);

  function startQuiz() {
    setQuestions(getQuestionsForQuiz(bank, subject, difficulty));
    setResult(null);
    setScreen("quiz");
  }
  function backToSelection() {
    setDifficulty("Easy");
    setScreen("selection");
  }
  function finish(result) {
    setResult(result);
    setScreen("results");
  }

  return (
    <main className={"container detail-container screen-" + screen}>
      {screen === "selection" && (
        <>
          <Link className="back-btn" to="/categories.html">
            ← Back to Categories
          </Link>
          <div className="category-selection-card">
            <div className="category-header-icon" id="detail-category-icon">
              {icon}
            </div>
            <h2 className="category-selection-title" id="detail-category-title">
              {subject} Quiz
            </h2>
            <p className="category-selection-desc">
              You are about to start the {subject} Quiz. Select your preferred difficulty level
              below.
            </p>
            <div className="difficulty-wrapper">
              <h4>Choose Difficulty</h4>
              <div className="difficulty-buttons">
                {levels.map(([symbol, level]) => (
                  <button
                    key={level}
                    className={"difficulty-btn" + (level === difficulty ? " active" : "")}
                    aria-pressed={level === difficulty}
                    onClick={() => setDifficulty(level)}
                  >
                    {symbol} {level}
                  </button>
                ))}
              </div>
            </div>
            <button
              className="btn btn-primary btn-start-quiz"
              disabled={bank === null}
              onClick={startQuiz}
            >
              Start Quiz
            </button>
          </div>
        </>
      )}
      {screen === "quiz" && (
        <QuizForm
          subject={subject}
          icon={icon}
          difficulty={difficulty}
          questions={questions}
          onBack={backToSelection}
          onFinish={finish}
        />
      )}
      {screen === "results" && (
        <Results
          subject={subject}
          difficulty={difficulty}
          score={result.score}
          count={questions.length}
          onRetry={startQuiz}
          onReview={() => setScreen("review")}
        />
      )}
      {screen === "review" && (
        <AnswerReview
          questions={questions}
          answers={result.answers}
          onBack={() => setScreen("results")}
        />
      )}
    </main>
  );
}
