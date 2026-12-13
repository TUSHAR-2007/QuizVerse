import { calculateWeightedPoints, normalizeQuizDifficulty } from "../lib/quizScoring";
import {
  enqueueQuizAttemptSync,
  generateCryptographicUuid,
  getSyncQueue,
  isValidUuid,
} from "./syncQueue";

export const DEFAULT_AVATAR =
  "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iIzk0QTNCOCIgc3R5bGU9ImJhY2tncm91bmQtY29sb3I6I0UyRThGMDsiPjxwYXRoIGQ9Ik0xMiAxMmMyLjIxIDAgNC0xLjc5IDQtNHMtMS43OS00LTQtNC00IDEuNzktNCA0IDEuNzkgNCA0IDR6bTAgMmMtMi42NyAwLTggMS4zNC04IDR2MmgxNnYtMmMwLTIuNjYtNS4zMy00LTgtNHoiLz48L3N2Zz4=";

export const DEFAULT_PROFILE_STATS = {
  completedQuizzes: 0,
  averageScore: 0,
  highestScore: 0,
  rank: "N/A",
};

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function normalizeDifficultyLabel(difficulty) {
  if (typeof difficulty !== "string") return "";
  return normalizeQuizDifficulty(difficulty) || difficulty.trim();
}

function normalizeIsoTimestamp(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  const parsed = value instanceof Date ? value.getTime() : Date.parse(String(value));
  if (Number.isNaN(parsed)) {
    return null;
  }
  return new Date(parsed).toISOString();
}

export function hasValidAttemptCounts(attempt) {
  if (!isPlainObject(attempt)) return false;
  const correctCount = attempt.correctCount ?? attempt.correct_count;
  const totalQuestions = attempt.totalQuestions ?? attempt.total_questions;
  return (
    Number.isInteger(totalQuestions) &&
    totalQuestions > 0 &&
    Number.isInteger(correctCount) &&
    correctCount >= 0 &&
    correctCount <= totalQuestions
  );
}

export function computeStatsAndProgress(quizHistory) {
  const history = Array.isArray(quizHistory) ? quizHistory : [];
  const subjectTotals = {};
  const subjectCounts = {};
  const validScores = [];

  for (const attempt of history) {
    if (!isPlainObject(attempt) || typeof attempt.score !== "number" || Number.isNaN(attempt.score)) {
      continue;
    }
    validScores.push(attempt.score);
    if (typeof attempt.subject === "string" && attempt.subject.trim()) {
      const subject = attempt.subject.trim();
      subjectTotals[subject] = (subjectTotals[subject] || 0) + attempt.score;
      subjectCounts[subject] = (subjectCounts[subject] || 0) + 1;
    }
  }

  const subjectProgress = {};
  for (const subject of Object.keys(subjectTotals)) {
    subjectProgress[subject] = Math.round(subjectTotals[subject] / subjectCounts[subject]);
  }

  if (validScores.length === 0) {
    return {
      subjectProgress,
      stats: { ...DEFAULT_PROFILE_STATS },
    };
  }

  return {
    subjectProgress,
    stats: {
      completedQuizzes: validScores.length,
      averageScore: Math.round(validScores.reduce((sum, value) => sum + value, 0) / validScores.length),
      highestScore: Math.max(...validScores),
      rank: "N/A",
    },
  };
}

function formatAttemptDisplayDate(isoTimestamp) {
  if (!isoTimestamp) return "";
  const parsed = Date.parse(String(isoTimestamp));
  if (Number.isNaN(parsed)) return "";
  return new Date(parsed).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function getAttemptSortTimestamp(attempt) {
  if (!isPlainObject(attempt)) return 0;
  if (attempt.completedAt) {
    const parsed = Date.parse(String(attempt.completedAt));
    if (!Number.isNaN(parsed)) return parsed;
  }
  if (attempt.date) {
    const parsed = Date.parse(String(attempt.date));
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

/**
 * Merges remote Supabase `quiz_attempts` with local `quizHistory`.
 * Deduplicates by UUID `id`, preserves legacy attempts without counts,
 * and orders results newest-first.
 */
export function mergeQuizAttempts(remoteAttempts, localHistory = []) {
  const remoteList = Array.isArray(remoteAttempts) ? remoteAttempts : [];
  const localList = Array.isArray(localHistory) ? localHistory : [];

  const byId = new Map();
  const legacyEntries = [];

  for (const remote of remoteList) {
    if (!isPlainObject(remote) || !isValidUuid(remote.id)) continue;
    const id = remote.id.trim().toLowerCase();
    const completedAt = normalizeIsoTimestamp(remote.completedAt ?? remote.completed_at);
    byId.set(id, {
      id,
      subject: typeof remote.subject === "string" ? remote.subject.trim() : "",
      difficulty: normalizeDifficultyLabel(remote.difficulty),
      score: typeof remote.score === "number" ? remote.score : 0,
      correctCount:
        typeof remote.correctCount === "number" && Number.isInteger(remote.correctCount)
          ? remote.correctCount
          : null,
      totalQuestions:
        typeof remote.totalQuestions === "number" && Number.isInteger(remote.totalQuestions)
          ? remote.totalQuestions
          : null,
      pointsEarned: typeof remote.pointsEarned === "number" ? remote.pointsEarned : 0,
      completedAt,
      date:
        typeof remote.date === "string" && remote.date.trim()
          ? remote.date.trim()
          : formatAttemptDisplayDate(completedAt),
    });
  }

  for (const local of localList) {
    if (!isPlainObject(local)) continue;
    if (isValidUuid(local.id)) {
      const id = local.id.trim().toLowerCase();
      if (!byId.has(id)) {
        const completedAt = normalizeIsoTimestamp(local.completedAt ?? local.completed_at);
        byId.set(id, {
          ...local,
          id,
          difficulty: normalizeDifficultyLabel(local.difficulty),
          completedAt: completedAt ?? local.completedAt ?? null,
          date:
            typeof local.date === "string" && local.date.trim()
              ? local.date.trim()
              : formatAttemptDisplayDate(completedAt),
        });
      }
      continue;
    }

    // Legacy localStorage entry without a UUID or counts
    legacyEntries.push({ ...local });
  }

  const combined = [...Array.from(byId.values()), ...legacyEntries].map((entry, index) => ({
    entry,
    index,
    sortTs: getAttemptSortTimestamp(entry),
  }));

  combined.sort((a, b) => {
    if (b.sortTs !== a.sortTs) {
      return b.sortTs - a.sortTs;
    }
    return a.index - b.index;
  });

  return combined.map((item) => item.entry);
}

/**
 * Recovers locally saved quiz attempts that have valid UUIDs, valid counts, and
 * ISO timestamps, are missing from successfully fetched remote attempts, and are
 * not already queued. Legacy attempts without counts are never enqueued.
 */
export function recoverLocalQuizAttempts(userId, localHistory, remoteAttempts) {
  const authorizedUserId = resolveAuthorizedUserId(userId);
  if (!Array.isArray(remoteAttempts)) {
    throw new Error("Remote quiz attempts must be fetched before recovering local attempts.");
  }

  const localList = Array.isArray(localHistory) ? localHistory : [];
  if (localList.length === 0) {
    return [];
  }

  const remoteIds = new Set(
    remoteAttempts
      .filter((attempt) => isPlainObject(attempt) && isValidUuid(attempt.id))
      .map((attempt) => attempt.id.trim().toLowerCase()),
  );

  const existingQueue = getSyncQueue(authorizedUserId);
  const queuedAttemptIds = new Set(
    existingQueue
      .filter((entry) => entry.type === "quiz_attempt" && isValidUuid(entry.payload?.id))
      .map((entry) => entry.payload.id.trim().toLowerCase()),
  );

  const candidates = localList
    .filter((attempt) => {
      if (!isPlainObject(attempt) || !isValidUuid(attempt.id) || !hasValidAttemptCounts(attempt)) {
        return false;
      }
      if (!normalizeIsoTimestamp(attempt.completedAt ?? attempt.completed_at)) {
        return false;
      }
      const id = attempt.id.trim().toLowerCase();
      return !remoteIds.has(id) && !queuedAttemptIds.has(id);
    })
    .sort((a, b) => getAttemptSortTimestamp(a) - getAttemptSortTimestamp(b));

  const recovered = [];
  for (const attempt of candidates) {
    const entry = enqueueQuizAttemptSync(authorizedUserId, attempt);
    if (entry) {
      queuedAttemptIds.add(attempt.id.trim().toLowerCase());
      recovered.push(entry);
    }
  }

  return recovered;
}

/**
 * Merges a remote profile object with local-only fields stored in
 * `quizVerseUser_<supabase_user_id>` without overwriting existing local quiz data or avatar.
 */
export function mergeProfileWithLocalData(remoteProfile, localUser = null) {
  if (!remoteProfile || typeof remoteProfile !== "object") {
    return null;
  }

  const existingLocal = isPlainObject(localUser) ? localUser : {};
  const quizHistory = Array.isArray(existingLocal.quizHistory) ? existingLocal.quizHistory : [];
  const subjectProgress = isPlainObject(existingLocal.subjectProgress)
    ? { ...existingLocal.subjectProgress }
    : {};
  const stats = isPlainObject(existingLocal.stats)
    ? { ...DEFAULT_PROFILE_STATS, ...existingLocal.stats }
    : { ...DEFAULT_PROFILE_STATS };
  const mistakes = isPlainObject(existingLocal.mistakes) ? { ...existingLocal.mistakes } : {};
  const profilePicture = existingLocal.profilePicture ?? null;
  const interests = Array.isArray(remoteProfile.interests)
    ? remoteProfile.interests
    : Array.isArray(existingLocal.interests)
      ? existingLocal.interests
      : [];

  return {
    ...remoteProfile,
    interests,
    profilePicture,
    quizHistory,
    subjectProgress,
    stats,
    mistakes,
  };
}

let activeQuizVerseUserId = null;

export function setActiveQuizVerseUserId(userId) {
  activeQuizVerseUserId =
    typeof userId === "string" && userId.trim() ? userId.trim() : null;
}

export function getActiveQuizVerseUserId() {
  return activeQuizVerseUserId;
}

export function resolveAuthorizedUserId(explicitUserId, { allowMissingActive = false } = {}) {
  const hasExplicit = explicitUserId !== undefined;
  if (hasExplicit) {
    if (typeof explicitUserId !== "string" || !explicitUserId.trim()) {
      throw new Error("Provided user ID is invalid.");
    }
    const trimmed = explicitUserId.trim();
    if (!activeQuizVerseUserId) {
      throw new Error("Cannot access user-scoped data without an active authenticated user.");
    }
    if (trimmed !== activeQuizVerseUserId) {
      throw new Error("Cannot access or modify another user's data.");
    }
    return activeQuizVerseUserId;
  }

  if (!activeQuizVerseUserId) {
    if (allowMissingActive) {
      return null;
    }
    throw new Error("Cannot save profile without an authenticated user.");
  }

  return activeQuizVerseUserId;
}

export function getQuizVerseUserKey(userId = activeQuizVerseUserId) {
  if (typeof userId !== "string") return null;
  const trimmed = userId.trim();
  return trimmed ? `quizVerseUser_${trimmed}` : null;
}

export function getRawQuizVerseUser(userId = activeQuizVerseUserId) {
  const key = getQuizVerseUserKey(userId);
  if (!key) return null;
  return localStorage.getItem(key);
}

export function getQuizVerseUser(userId = activeQuizVerseUserId) {
  try {
    const data = getRawQuizVerseUser(userId);
    return data ? JSON.parse(data) : null;
  } catch (e) {
    console.error("Error reading scoped quizVerseUser:", e);
    return null;
  }
}

export function saveQuizVerseUser(user, userId = activeQuizVerseUserId) {
  const authorizedUserId = resolveAuthorizedUserId(userId);
  const key = getQuizVerseUserKey(authorizedUserId);
  if (!key) {
    throw new Error("Cannot save profile without an authenticated user.");
  }
  try {
    localStorage.setItem(key, JSON.stringify(user));
  } catch (storageError) {
    throw new Error("Could not save profile data to browser storage.", { cause: storageError });
  }
}

function enqueueAttemptWithLocalSafeguard(resolvedUserId, attempt) {
  try {
    enqueueQuizAttemptSync(resolvedUserId, attempt);
  } catch (enqueueError) {
    const wrapped = new Error(
      enqueueError instanceof Error && enqueueError.message
        ? `Quiz attempt saved locally, but sync queue failed: ${enqueueError.message}`
        : "Quiz attempt saved locally, but could not be queued for synchronization.",
      { cause: enqueueError },
    );
    wrapped.attempt = attempt;
    wrapped.localSaved = true;
    wrapped.queueFailed = true;
    throw wrapped;
  }
}

export function recordQuizAttempt(subjectName, difficulty, score, details = {}) {
  const resolvedUserId = resolveAuthorizedUserId(details?.userId, { allowMissingActive: true });
  if (!resolvedUserId) return null;

  const user = getQuizVerseUser(resolvedUserId);
  if (!user) return null;

  // Initialize storage arrays if missing (backward compat)
  if (!Array.isArray(user.quizHistory)) user.quizHistory = [];
  if (!isPlainObject(user.subjectProgress)) user.subjectProgress = {};

  const hasExplicitId = details?.id !== undefined && details?.id !== null && details?.id !== "";
  if (hasExplicitId && !isValidUuid(details.id)) {
    throw new Error("Quiz attempt ID must be a valid UUID.");
  }

  const requestedId = hasExplicitId ? details.id.trim().toLowerCase() : null;
  const existingAttempt = requestedId
    ? user.quizHistory.find(
        (entry) => isPlainObject(entry) && typeof entry.id === "string" && entry.id.toLowerCase() === requestedId,
      )
    : null;

  if (existingAttempt) {
    if (hasValidAttemptCounts(existingAttempt) && details?.enqueue !== false) {
      enqueueAttemptWithLocalSafeguard(resolvedUserId, existingAttempt);
    }
    return existingAttempt;
  }

  const attemptId = requestedId ?? generateCryptographicUuid();
  const completedAt =
    normalizeIsoTimestamp(details?.completedAt ?? details?.completed_at) ?? new Date().toISOString();
  const normalizedDifficulty = normalizeDifficultyLabel(difficulty);

  const rawCorrect = details?.correctCount ?? details?.correct_count;
  const rawTotal = details?.totalQuestions ?? details?.total_questions;
  const validCounts =
    Number.isInteger(rawTotal) &&
    rawTotal > 0 &&
    Number.isInteger(rawCorrect) &&
    rawCorrect >= 0 &&
    rawCorrect <= rawTotal;

  const correctCount = validCounts ? rawCorrect : null;
  const totalQuestions = validCounts ? rawTotal : null;
  const normalizedScore =
    Number.isInteger(score) && score >= 0 && score <= 100
      ? score
      : validCounts
        ? Math.round((correctCount / totalQuestions) * 100)
        : Math.max(0, Math.min(100, Math.round(Number(score) || 0)));

  const attempt = {
    id: attemptId,
    subject: subjectName,
    difficulty: normalizedDifficulty,
    score: normalizedScore,
    correctCount,
    totalQuestions,
    pointsEarned: validCounts
      ? calculateWeightedPoints(normalizedScore, normalizedDifficulty)
      : 0,
    completedAt,
    date: new Date(completedAt).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
  };

  user.quizHistory.unshift(attempt); // newest first

  const { subjectProgress, stats } = computeStatsAndProgress(user.quizHistory);
  user.subjectProgress = subjectProgress;
  user.stats = stats;

  saveQuizVerseUser(user, resolvedUserId);

  if (validCounts && details?.enqueue !== false) {
    enqueueAttemptWithLocalSafeguard(resolvedUserId, attempt);
  }

  return attempt;
}
