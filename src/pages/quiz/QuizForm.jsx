import { useContext, useEffect, useRef, useState } from "react";
import { UserContext } from "../../context/UserContext";
import { getActiveQuizVerseUserId } from "../../data/profile";
import { generateCryptographicUuid } from "../../data/syncQueue";
import { gradeQuizLocally, saveQuizSubmission } from "./quizSubmission";

const minutes = { Easy: 5, Medium: 10, Hard: 20 };

function Question({ question, index, selected, onSelect, locked }) {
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
              disabled={locked}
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

export default function QuizForm({ subject, icon, difficulty, questions, onBack, onFinish, userId }) {
  const { authUser, retrySync } = useContext(UserContext);
  const totalSeconds = (minutes[difficulty] || 5) * 60;
  const [answers, setAnswers] = useState(() => questions.map(() => -1));
  const [remaining, setRemaining] = useState(totalSeconds);
  const [error, setError] = useState("");
  const submitted = useRef(false);
  const capturedUserIdRef = useRef(userId ?? authUser?.id ?? getActiveQuizVerseUserId() ?? null);
  const attemptIdRef = useRef(generateCryptographicUuid());
  const expired = remaining === 0;
  const alertBox = useRef(null);

  useEffect(() => {
    document.body.classList.add("quiz-active");
    const end = Date.now() + totalSeconds * 1000;
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.ceil((end - Date.now()) / 1000));
      setRemaining(seconds);
      if (!seconds) clearInterval(timer);
    }, 1000);
    return () => {
      clearInterval(timer);
      document.body.classList.remove("quiz-active");
    };
  }, [totalSeconds]);

  function finish() {
    if (submitted.current) return;
    submitted.current = true;

    const { correctCount: score } = gradeQuizLocally(questions, answers, difficulty);

    const result = saveQuizSubmission({
      capturedUserId: capturedUserIdRef.current,
      currentAuthUserId: authUser?.id ?? getActiveQuizVerseUserId() ?? null,
      subject,
      difficulty,
      questions,
      answers,
      score,
      attemptId: attemptIdRef.current,
    });

    if (result.accountChanged) {
      if (typeof window !== "undefined" && typeof window.alert === "function") {
        window.alert(
          result.error?.message ||
            "Your account changed during this quiz. This attempt was not saved under the active account.",
        );
      }
      onBack();
      return;
    }

    if (!result.localSaved) {
      if (typeof window !== "undefined" && typeof window.alert === "function") {
        window.alert(
          result.error?.message ||
            "Could not save your quiz history locally (browser storage may be full).",
        );
      }
    } else if (result.queueFailed) {
      if (typeof window !== "undefined" && typeof window.alert === "function") {
        window.alert(
          "Your quiz score was saved locally, but background Supabase sync could not be queued. Synchronization will retry automatically when you reconnect.",
        );
      }
    }

    if (result.shouldRetrySync && typeof retrySync === "function") {
      void Promise.resolve(retrySync()).catch(() => {});
    }

    onFinish({ score, answers, attempt: result.attempt });
  }

  useEffect(() => {
    if (!expired || submitted.current) return;
    alertBox.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    const delay = setTimeout(finish, 1000);
    return () => clearTimeout(delay);
  }, [expired]);

  function selectAnswer(index, choice) {
    if (expired) return;
    setAnswers((current) => current.map((answer, i) => (i === index ? choice : answer)));
  }

  function submit(event) {
    event.preventDefault();
    if (expired) {
      finish();
      return;
    }
    const missing = answers.map((answer, i) => (answer === -1 ? i + 1 : null)).filter(Boolean);
    if (!missing.length) {
      finish();
      return;
    }
    setError(
      "Please answer all questions before submitting. (Missing: " + missing.join(", ") + ")",
    );
    const first = document.getElementById("question-card-" + (missing[0] - 1));
    first?.scrollIntoView({ behavior: "smooth", block: "center" });
    first?.animate(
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
      <button className="back-btn quiz-back" type="button" onClick={onBack}>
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
                locked={expired}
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
                {expired ? "Time's up! Your quiz is being submitted automatically." : error}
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
