import { calculateWeightedPoints } from "../../lib/quizScoring";
import { recordMistakes } from "../../data/mistakes";
import { getActiveQuizVerseUserId, recordQuizAttempt } from "../../data/profile";
import { generateCryptographicUuid } from "../../data/syncQueue";

function normalizeId(value) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

/**
 * Grades a locally completed quiz against the local question bank's answer keys.
 * Because grading runs in the browser, client-side scores are not tamper-proof.
 */
export function gradeQuizLocally(questions, answers, difficulty = "Easy") {
  const safeQuestions = Array.isArray(questions) ? questions : [];
  const safeAnswers = Array.isArray(answers) ? answers : [];

  let correctCount = 0;
  for (let i = 0; i < safeQuestions.length; i += 1) {
    const q = safeQuestions[i];
    const correctIndex = q?.correctIndex ?? q?.correct;
    if (Number.isInteger(safeAnswers[i]) && safeAnswers[i] === correctIndex) {
      correctCount += 1;
    }
  }

  const totalQuestions = safeQuestions.length;
  const percentageScore = totalQuestions > 0 ? Math.round((100 * correctCount) / totalQuestions) : 0;

  return {
    correctCount,
    totalQuestions,
    percentageScore,
    pointsEarned: calculateWeightedPoints(percentageScore, difficulty),
  };
}

/**
 * Validates account continuity, saves a locally graded attempt & mistakes for
 * `capturedUserId`, and queues background Supabase synchronization.
 */
export function saveQuizSubmission({
  capturedUserId,
  currentAuthUserId,
  subject,
  difficulty,
  questions,
  answers,
  score,
  attemptId = generateCryptographicUuid(),
  enqueueAttempt = true,
}) {
  const normalizedCaptured = normalizeId(capturedUserId);
  const normalizedCurrent = normalizeId(currentAuthUserId);
  const activeStorageUserId = getActiveQuizVerseUserId();

  if (
    !normalizedCaptured ||
    !normalizedCurrent ||
    normalizedCaptured !== normalizedCurrent ||
    (activeStorageUserId && activeStorageUserId !== normalizedCaptured)
  ) {
    return {
      saved: false,
      localSaved: false,
      queueFailed: false,
      accountChanged: true,
      shouldRetrySync: false,
      attempt: null,
      error: new Error(
        "Your account session changed while this quiz was active. To protect your data, this quiz result was not saved under the active account.",
      ),
    };
  }

  const totalQuestions = Array.isArray(questions) ? questions.length : 0;
  const correctCount = Number.isInteger(score)
    ? score
    : gradeQuizLocally(questions, answers, difficulty).correctCount;
  const percentageScore =
    totalQuestions > 0 ? Math.round((100 * correctCount) / totalQuestions) : 0;

  let attempt = null;
  let localAttemptSaved = false;
  let storageError = null;
  let queueError = null;

  try {
    attempt = recordQuizAttempt(subject, difficulty, percentageScore, {
      id: attemptId,
      userId: normalizedCaptured,
      correctCount,
      totalQuestions,
      enqueue: enqueueAttempt,
    });
    localAttemptSaved = Boolean(attempt);
  } catch (err) {
    if (err?.localSaved && err?.queueFailed) {
      attempt = err.attempt ?? null;
      localAttemptSaved = Boolean(attempt);
      queueError = err;
    } else {
      storageError = err;
    }
  }

  if (localAttemptSaved) {
    try {
      recordMistakes(questions, answers, {
        subject,
        userId: normalizedCaptured,
      });
    } catch (err) {
      if (err?.localSaved && err?.queueFailed) {
        queueError = queueError || err;
      } else {
        storageError = storageError || err;
      }
    }
  }

  if (storageError) {
    return {
      saved: false,
      localSaved: localAttemptSaved,
      queueFailed: Boolean(queueError),
      accountChanged: false,
      shouldRetrySync: localAttemptSaved,
      attempt,
      error:
        storageError instanceof Error ? storageError : new Error("Could not save quiz result."),
    };
  }

  if (queueError) {
    return {
      saved: false,
      localSaved: localAttemptSaved,
      queueFailed: true,
      accountChanged: false,
      shouldRetrySync: localAttemptSaved,
      attempt,
      error: queueError instanceof Error ? queueError : new Error("Could not queue quiz sync."),
    };
  }

  return {
    saved: localAttemptSaved,
    localSaved: localAttemptSaved,
    queueFailed: false,
    accountChanged: false,
    shouldRetrySync: localAttemptSaved,
    attempt,
    error: null,
  };
}
