import { Link } from "react-router-dom";
import { useContext, useEffect, useState } from "react";
import { UserContext } from "../context/UserContext";
import { getCategoryDetail } from "../data/curriculum";
import { getQuestionsForQuiz, loadQuestionBank } from "../data/questions";
import { calculateWeightedPoints } from "../lib/quizScoring";
import QuizForm from "./quiz/QuizForm";
import { AnswerReview, Results } from "./quiz/Results";

const levels = [
  ["🟢", "Easy"],
  ["🟡", "Medium"],
  ["🔴", "Hard"],
];

export default function Difficulty() {
  const { authUser } = useContext(UserContext);
  const subject = new URLSearchParams(location.search).get("category") || "General Knowledge";
  const [difficulty, setDifficulty] = useState("Easy");
  const [bank, setBank] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [result, setResult] = useState(null);
  const [screen, setScreen] = useState("selection");
  const icon = getCategoryDetail(subject).icon;

  useEffect(() => {
    let active = true;
    setBank(null);
    loadQuestionBank(subject).then((loadedBank) => {
      if (active) {
        setBank(Array.isArray(loadedBank) ? loadedBank : []);
      }
    });
    return () => {
      active = false;
    };
  }, [subject]);

  function startQuiz() {
    if (!bank) return;
    setQuestions(getQuestionsForQuiz(bank, subject, difficulty, authUser?.id ?? null));
    setResult(null);
    setScreen("quiz");
  }

  function backToSelection() {
    setResult(null);
    setQuestions([]);
    setDifficulty("Easy");
    setScreen("selection");
  }

  function finish(quizResult) {
    setResult(quizResult);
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
              {bank === null ? "Loading Questions..." : "Start Quiz"}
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
      {screen === "results" && result && (
        <Results
          subject={subject}
          difficulty={difficulty}
          score={result.score}
          count={questions.length}
          pointsEarned={
            result.attempt?.pointsEarned ??
            calculateWeightedPoints(
              questions.length > 0 ? Math.round((100 * result.score) / questions.length) : 0,
              difficulty,
            )
          }
          onRetry={startQuiz}
          onReview={() => setScreen("review")}
        />
      )}
      {screen === "review" && result && (
        <AnswerReview
          questions={questions}
          answers={result.answers}
          onBack={() => setScreen("results")}
        />
      )}
    </main>
  );
}
