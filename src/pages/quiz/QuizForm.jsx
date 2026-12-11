import { useEffect, useRef, useState } from "react";
import { recordQuizAttempt } from "../../data/profile";
import { recordMistakes } from "../../data/mistakes";

const minutes = { Easy: 5, Medium: 10, Hard: 20 };

function Question({ question, index, selected, onSelect, expired }) {
  return (
    <div className="quiz-question" id={"question-card-" + index}>
      <h4>Question {index + 1}</h4>
      <p>{question.question}</p>
      <div className="quiz-options-list">
        {question.options.map((option, i) => (
          <label key={i} className={"quiz-option-label" + (selected === i ? " selected" : "")}>
            <input
              type="radio"
              name={"question_" + index}
              value={i}
              disabled={expired}
              checked={selected === i}
              onChange={() => onSelect(index, i)}
            />
            <span>
              {String.fromCharCode(65 + i)}. {option}
            </span>
          </label>
        ))}
      </div>
    </div>
  );
}

export default function QuizForm({ subject, icon, difficulty, questions, onBack, onFinish }) {
  const [answers, setAnswers] = useState(() => questions.map(() => -1));
  const [remaining, setRemaining] = useState(minutes[difficulty] * 60);
  const [error, setError] = useState("");
  const submitted = useRef(false);
  const expired = remaining === 0;
  const alertBox = useRef(null);

  useEffect(() => {
    document.body.classList.add("quiz-active");
    const end = Date.now() + minutes[difficulty] * 60000;
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setRemaining(seconds);
      if (!seconds) clearInterval(timer);
    }, 1000);
    return () => {
      clearInterval(timer);
      document.body.classList.remove("quiz-active");
    };
  }, [difficulty]);

  function finish() {
    if (submitted.current) return;
    submitted.current = true;
    const score = questions.filter((q, i) => answers[i] === (q.correctIndex ?? q.correct)).length;
    try {
      recordQuizAttempt(subject, difficulty, Math.round((100 * score) / questions.length));
      recordMistakes(questions, answers);
    } catch {
      window.alert("Your result could not be saved to browser storage.");
    }
    onFinish({ score, answers });
  }

  useEffect(() => {
    if (!expired) return;
    alertBox.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    const delay = setTimeout(finish, 1000);
    return () => clearTimeout(delay);
  }, [expired]);

  function selectAnswer(index, choice) {
    setAnswers((current) => current.map((answer, i) => (i === index ? choice : answer)));
  }
  function submit(event) {
    event.preventDefault();
    if (expired) return;
    const missing = answers.map((answer, i) => (answer === -1 ? i + 1 : null)).filter(Boolean);
    if (!missing.length) {
      finish();
      return;
    }
    setError(
      "Please answer all questions before submitting. (Missing: " + missing.join(", ") + ")",
    );
    const first = document.getElementById("question-card-" + (missing[0] - 1));
    first.scrollIntoView({ behavior: "smooth", block: "center" });
    first.animate(
      [
        { borderColor: "#DC2626" },
        { borderColor: "#DC2626" },
        { borderColor: "var(--light-gray)" },
      ],
      2000,
    );
  }
  const duration =
    String(Math.floor(remaining / 60)).padStart(2, "0") +
    ":" +
    String(remaining % 60).padStart(2, "0");
  const timerClass = remaining <= 30 ? " timer-danger" : remaining <= 120 ? " timer-warning" : "";
  return (
    <>
      <button className="back-btn quiz-back" onClick={onBack}>
        ← Back to Selection
      </button>
      <div className="category-selection-card quiz-sheet">
        <div className="quiz-heading">
          <div>
            <h2>
              <span>{icon}</span> {subject} Quiz
            </h2>
            <p>
              {difficulty} Difficulty • Answer all {questions.length} questions
            </p>
          </div>
          <div className="quiz-badges">
            <div id="quiz-timer-container" className={"quiz-timer-badge" + timerClass}>
              <span>⏱</span>
              <span id="quiz-timer-display">{duration}</span>
            </div>
            <div className="quiz-questions-badge">{questions.length} Questions</div>
          </div>
        </div>
        <form id="quiz-form" onSubmit={submit}>
          <div className="quiz-question-list">
            {questions.map((question, index) => (
              <Question
                key={question.id || index}
                question={question}
                index={index}
                selected={answers[index]}
                onSelect={selectAnswer}
                expired={expired}
              />
            ))}
          </div>
          {(error || expired) && (
            <div
              ref={alertBox}
              id="quiz-validation-alert"
              className={expired ? "expired" : ""}
              role="alert"
            >
              ⚠️{" "}
              <span>
                {expired ? "Time's up! Your quiz has been submitted automatically." : error}
              </span>
            </div>
          )}
          <div style={{ textAlign: "center" }}>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={expired}
              style={{ padding: "14px 40px", fontSize: "1.1rem" }}
            >
              Submit Quiz
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
