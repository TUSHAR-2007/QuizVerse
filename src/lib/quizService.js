import { supabase } from "./supabaseClient";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const DIFFICULTY_MAP = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

const MAX_RETRY_TIMESTAMP_CACHE = 1000;
const retryAttemptTimestamps = new Map();

function normalizeUserId(userId) {
  return typeof userId === "string" && userId.trim() ? userId.trim() : "";
}

function normalizeString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeUuid(value, label = "ID") {
  const normalized = normalizeString(value);
  if (!normalized || !UUID_REGEX.test(normalized)) {
    throw new Error(`A valid ${label} UUID is required.`);
  }
  return normalized.toLowerCase();
}

function normalizeDifficulty(value) {
  const key = normalizeString(value).toLowerCase();
  const normalized = DIFFICULTY_MAP[key];
  if (!normalized) {
    throw new Error(`Unsupported quiz difficulty: "${normalizeString(value)}".`);
  }
  return normalized;
}

function getStableAttemptTimestamp(attemptId, rawDate) {
  if (rawDate !== undefined && rawDate !== null && String(rawDate).trim() !== "") {
    const parsed = Date.parse(String(rawDate));
    if (!Number.isNaN(parsed)) {
      return new Date(parsed).toISOString();
    }
  }

  if (retryAttemptTimestamps.has(attemptId)) {
    return retryAttemptTimestamps.get(attemptId);
  }

  const nowIso = new Date().toISOString();
  if (retryAttemptTimestamps.size >= MAX_RETRY_TIMESTAMP_CACHE) {
    const oldestKey = retryAttemptTimestamps.keys().next().value;
    if (oldestKey !== undefined) {
      retryAttemptTimestamps.delete(oldestKey);
    }
  }
  retryAttemptTimestamps.set(attemptId, nowIso);
  return nowIso;
}

/**
 * Validates and maps a local quiz attempt into a `public.quiz_attempts` insert row.
 * `points_earned` is intentionally omitted because the database trigger computes it.
 */
export function mapAttemptToDbRow(userId, attempt) {
  if (!attempt || typeof attempt !== "object") {
    throw new Error("A quiz attempt object is required.");
  }

  const normalizedUserId = normalizeUuid(userId, "user");
  const id = normalizeUuid(attempt.id, "attempt");
  const subject = normalizeString(attempt.subject);
  if (!subject) {
    throw new Error("Quiz attempt subject is required.");
  }

  const difficulty = normalizeDifficulty(attempt.difficulty);
  const totalQuestions = attempt.totalQuestions ?? attempt.total_questions;
  const correctCount = attempt.correctCount ?? attempt.correct_count;

  if (!Number.isInteger(totalQuestions) || totalQuestions <= 0) {
    throw new Error("Quiz attempt totalQuestions must be a positive integer.");
  }

  if (!Number.isInteger(correctCount) || correctCount < 0 || correctCount > totalQuestions) {
    throw new Error("Quiz attempt correctCount must be between 0 and totalQuestions.");
  }

  const score = Math.round((correctCount / totalQuestions) * 100);
  const completedAt = getStableAttemptTimestamp(id, attempt.completedAt ?? attempt.date);

  return {
    id,
    user_id: normalizedUserId,
    subject,
    difficulty,
    correct_count: correctCount,
    total_questions: totalQuestions,
    score,
    completed_at: completedAt,
  };
}

function isSameAttemptRow(existingRow, payload) {
  if (!existingRow || typeof existingRow !== "object") return false;
  return (
    normalizeString(existingRow.id).toLowerCase() === payload.id &&
    normalizeString(existingRow.user_id).toLowerCase() === payload.user_id &&
    normalizeString(existingRow.subject) === payload.subject &&
    normalizeString(existingRow.difficulty) === payload.difficulty &&
    existingRow.correct_count === payload.correct_count &&
    existingRow.total_questions === payload.total_questions
  );
}

function createServiceError(message, { retryable = true, cause = null } = {}) {
  const error = cause ? new Error(message, { cause }) : new Error(message);
  error.retryable = retryable;
  return error;
}

function isNonRetryableDbCode(code) {
  return ["22P02", "23502", "23503", "23514", "42501", "PGRST116"].includes(code);
}

/**
 * Maps a `public.quiz_attempts` database row back to the frontend attempt shape.
 */
export function mapDbAttemptToApp(row) {
  if (!row || typeof row !== "object") {
    return null;
  }

  let completedAt = null;
  if (row.completed_at) {
    const parsed = Date.parse(String(row.completed_at));
    completedAt = Number.isNaN(parsed) ? null : new Date(parsed).toISOString();
  }

  return {
    id: normalizeString(row.id),
    subject: normalizeString(row.subject),
    difficulty: normalizeString(row.difficulty),
    correctCount:
      typeof row.correct_count === "number" && Number.isInteger(row.correct_count)
        ? row.correct_count
        : null,
    totalQuestions:
      typeof row.total_questions === "number" && Number.isInteger(row.total_questions)
        ? row.total_questions
        : null,
    score: typeof row.score === "number" ? row.score : 0,
    pointsEarned: typeof row.points_earned === "number" ? row.points_earned : 0,
    completedAt,
  };
}

/**
 * Inserts a locally graded quiz attempt into `public.quiz_attempts` for the authenticated user.
 * Handles duplicate attempt IDs (`23505`) idempotently so retries never create duplicates.
 */
export async function insertQuizAttempt(userId, attempt) {
  let payload;
  try {
    payload = mapAttemptToDbRow(userId, attempt);
  } catch (validationError) {
    return {
      data: null,
      error: createServiceError(
        validationError instanceof Error ? validationError.message : "Invalid quiz attempt data.",
        { retryable: false, cause: validationError },
      ),
    };
  }

  if (!supabase) {
    return {
      data: null,
      error: createServiceError("Quiz service is currently unavailable. Please configure Supabase.", {
        retryable: true,
      }),
    };
  }

  try {
    const { data, error } = await supabase
      .from("quiz_attempts")
      .insert(payload)
      .select("*")
      .single();

    if (!error) {
      return {
        data: mapDbAttemptToApp(data) || mapDbAttemptToApp(payload),
        error: null,
      };
    }

    if (error.code === "23505") {
      const { data: existingRow, error: lookupError } = await supabase
        .from("quiz_attempts")
        .select("*")
        .eq("id", payload.id)
        .eq("user_id", payload.user_id)
        .maybeSingle();

      if (!lookupError && isSameAttemptRow(existingRow, payload)) {
        return {
          data: mapDbAttemptToApp(existingRow),
          error: null,
        };
      }

      return {
        data: null,
        error: createServiceError("A different quiz attempt already exists with this ID.", {
          retryable: false,
          cause: error,
        }),
      };
    }

    const nonRetryable = isNonRetryableDbCode(error.code);
    return {
      data: null,
      error: createServiceError(
        nonRetryable
          ? "Quiz attempt was rejected by database validation or permissions."
          : "Could not sync quiz attempt right now. It will retry automatically.",
        { retryable: !nonRetryable, cause: error },
      ),
    };
  } catch (networkError) {
    return {
      data: null,
      error: createServiceError(
        "Network error while syncing your quiz attempt. It will retry automatically.",
        { retryable: true, cause: networkError },
      ),
    };
  }
}

/**
 * Fetches all quiz attempts belonging to the authenticated user, newest first.
 */
export async function fetchUserQuizAttempts(userId) {
  const normalizedUserId = normalizeUserId(userId);
  if (!normalizedUserId) {
    return {
      data: null,
      error: new Error("Cannot fetch quiz attempts without an authenticated user ID."),
    };
  }

  if (!supabase) {
    return {
      data: null,
      error: new Error("Quiz service is currently unavailable. Please configure Supabase."),
    };
  }

  try {
    const { data, error } = await supabase
      .from("quiz_attempts")
      .select("*")
      .eq("user_id", normalizedUserId)
      .order("completed_at", { ascending: false });

    if (error) {
      return {
        data: null,
        error: new Error("Could not load your quiz history right now. Please try again."),
      };
    }

    const mapped = Array.isArray(data) ? data.map(mapDbAttemptToApp).filter(Boolean) : [];
    return {
      data: mapped,
      error: null,
    };
  } catch {
    return {
      data: null,
      error: new Error("Network error while loading your quiz history. Please try again."),
    };
  }
}
