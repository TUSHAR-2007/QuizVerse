import {
  clearAllUserMistakes,
  deleteUserMistakesByKeys,
  upsertUserMistakes,
} from "../lib/mistakesService";
import { insertQuizAttempt } from "../lib/quizService";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const DIFFICULTY_MAP = {
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
};

export const SYNC_OPERATION_TYPES = Object.freeze({
  QUIZ_ATTEMPT: "quiz_attempt",
  MISTAKE_UPSERT: "mistake_upsert",
  MISTAKE_DELETE: "mistake_delete",
  MISTAKE_CLEAR: "mistake_clear",
});

const VALID_OPERATION_TYPES = new Set(Object.values(SYNC_OPERATION_TYPES));

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function normalizeUserId(userId) {
  return typeof userId === "string" && userId.trim() ? userId.trim() : "";
}

function normalizeString(value) {
  return typeof value === "string" ? value.trim() : "";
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

/**
 * Generates a lowercase RFC 4122 v4 UUID using Web Crypto when available.
 */
export function generateCryptographicUuid() {
  const cryptoObj = typeof globalThis !== "undefined" ? globalThis.crypto : undefined;

  if (typeof cryptoObj?.randomUUID === "function") {
    return cryptoObj.randomUUID().toLowerCase();
  }

  if (typeof cryptoObj?.getRandomValues === "function") {
    const bytes = new Uint8Array(16);
    cryptoObj.getRandomValues(bytes);
    bytes[6] = (bytes[6] & 0x0f) | 0x40;
    bytes[8] = (bytes[8] & 0x3f) | 0x80;
    const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0"));
    return [
      hex.slice(0, 4).join(""),
      hex.slice(4, 6).join(""),
      hex.slice(6, 8).join(""),
      hex.slice(8, 10).join(""),
      hex.slice(10, 16).join(""),
    ].join("-");
  }

  throw new Error("Cryptographic UUID generation is unavailable in this environment.");
}

export function isValidUuid(value) {
  return typeof value === "string" && UUID_REGEX.test(value.trim());
}

/**
 * Returns the localStorage key for a user's durable sync queue.
 */
export function getQuizVerseSyncQueueKey(userId) {
  const normalizedUserId = normalizeUserId(userId);
  return normalizedUserId ? `quizVerseSyncQueue_${normalizedUserId}` : null;
}

/**
 * Returns the localStorage key used to quarantine corrupted queue entries for a user.
 */
export function getQuizVerseCorruptedQueueKey(userId) {
  const normalizedUserId = normalizeUserId(userId);
  return normalizedUserId ? `quizVerseSyncQueueQuarantine_${normalizedUserId}` : null;
}

function isValidStoredQueueEntry(entry, normalizedUserId) {
  if (!isPlainObject(entry)) {
    return false;
  }
  if (typeof entry.operationId !== "string" || !entry.operationId.trim()) {
    return false;
  }
  if (!VALID_OPERATION_TYPES.has(entry.type)) {
    return false;
  }
  if (normalizeUserId(entry.userId) !== normalizedUserId) {
    return false;
  }
  if (!isPlainObject(entry.payload)) {
    return false;
  }

  if (entry.type === SYNC_OPERATION_TYPES.QUIZ_ATTEMPT) {
    const totalQuestions = entry.payload.totalQuestions ?? entry.payload.total_questions;
    const correctCount = entry.payload.correctCount ?? entry.payload.correct_count;
    return (
      isValidUuid(entry.payload.id) &&
      Boolean(normalizeString(entry.payload.subject)) &&
      Boolean(DIFFICULTY_MAP[normalizeString(entry.payload.difficulty).toLowerCase()]) &&
      Number.isInteger(totalQuestions) &&
      totalQuestions > 0 &&
      Number.isInteger(correctCount) &&
      correctCount >= 0 &&
      correctCount <= totalQuestions
    );
  }
  if (entry.type === SYNC_OPERATION_TYPES.MISTAKE_UPSERT) {
    return (
      Array.isArray(entry.payload.mistakes) &&
      entry.payload.mistakes.every(
        (mistake) =>
          isPlainObject(mistake) &&
          Boolean(normalizeString(mistake.questionKey ?? mistake.question_key ?? mistake.id)) &&
          Boolean(normalizeString(mistake.question)),
      )
    );
  }
  if (entry.type === SYNC_OPERATION_TYPES.MISTAKE_DELETE) {
    return Array.isArray(entry.payload.questionKeys);
  }
  return true;
}

function createCorruptedQueueError(message, details = {}) {
  const error = new Error(message, details.cause ? { cause: details.cause } : undefined);
  error.code = "SYNC_QUEUE_CORRUPTED";
  error.canAutoRepair = Boolean(details.canAutoRepair);
  error.unrecoverable = Boolean(details.unrecoverable);
  error.validCount = Number.isInteger(details.validCount) ? details.validCount : 0;
  error.malformedCount = Number.isInteger(details.malformedCount) ? details.malformedCount : 0;
  return error;
}

/**
 * Inspects the raw persisted sync queue for `userId` without modifying `localStorage`.
 */
export function inspectSyncQueue(userId) {
  const normalizedUserId = normalizeUserId(userId);
  const key = getQuizVerseSyncQueueKey(normalizedUserId);
  if (!key) {
    throw new Error("Authenticated user ID is required to inspect the sync queue.");
  }

  let raw;
  try {
    raw = localStorage.getItem(key);
  } catch (storageError) {
    throw new Error(
      "Could not access pending sync queue in browser storage. Please check browser storage permissions.",
      { cause: storageError },
    );
  }

  if (raw === null || raw === "") {
    return {
      status: "empty",
      validEntries: [],
      malformedEntries: [],
      canAutoRepair: false,
      unrecoverable: false,
      raw: null,
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (parseError) {
    return {
      status: "unparseable",
      validEntries: [],
      malformedEntries: [],
      canAutoRepair: false,
      unrecoverable: true,
      raw,
      parseError,
    };
  }

  if (!Array.isArray(parsed)) {
    return {
      status: "non_array",
      validEntries: [],
      malformedEntries: [],
      canAutoRepair: false,
      unrecoverable: true,
      raw,
    };
  }

  const validEntries = [];
  const malformedEntries = [];
  for (const entry of parsed) {
    if (isValidStoredQueueEntry(entry, normalizedUserId)) {
      validEntries.push(entry);
    } else {
      malformedEntries.push(entry);
    }
  }

  return {
    status: malformedEntries.length > 0 ? "partial_corruption" : "valid",
    validEntries,
    malformedEntries,
    canAutoRepair: malformedEntries.length > 0,
    unrecoverable: false,
    raw,
  };
}

/**
 * Reads the persisted sync queue for `userId`.
 * Preserves operation order, never mixes records across users, and throws an
 * actionable error without altering localStorage if stored data is corrupted or malformed.
 */
export function getSyncQueue(userId) {
  const inspection = inspectSyncQueue(userId);

  if (inspection.status === "empty") {
    return [];
  }

  if (inspection.status === "unparseable") {
    throw createCorruptedQueueError(
      "Pending sync queue data in browser storage is corrupted. The existing data was preserved to prevent data loss.",
      { cause: inspection.parseError, canAutoRepair: false, unrecoverable: true },
    );
  }

  if (inspection.status === "non_array") {
    throw createCorruptedQueueError(
      "Pending sync queue data in browser storage is malformed. The existing data was preserved to prevent data loss.",
      { canAutoRepair: false, unrecoverable: true },
    );
  }

  if (inspection.status === "partial_corruption") {
    throw createCorruptedQueueError(
      "Pending sync queue contains malformed or mismatched entries. The existing data was preserved to prevent data loss.",
      {
        canAutoRepair: true,
        unrecoverable: false,
        validCount: inspection.validEntries.length,
        malformedCount: inspection.malformedEntries.length,
      },
    );
  }

  return [...inspection.validEntries];
}

/**
 * Reads quarantined malformed queue entries previously isolated for `userId`.
 */
export function getQuarantinedSyncQueue(userId) {
  const quarantineKey = getQuizVerseCorruptedQueueKey(userId);
  if (!quarantineKey) {
    throw new Error("Authenticated user ID is required to read quarantined sync data.");
  }

  const raw = localStorage.getItem(quarantineKey);
  if (raw === null || raw === "") {
    return [];
  }

  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/**
 * Recovers a corrupted user-scoped sync queue without silently discarding valid entries:
 * - For arrays with malformed entries, preserves all valid operations in FIFO order and
 *   quarantines only the malformed entries under `quizVerseSyncQueueQuarantine_<userId>`.
 * - For unparseable/non-array payloads, quarantines the raw payload and resets the queue
 *   only when `allowQuarantineUnreadable` is explicitly `true`.
 */
export function recoverSyncQueue(userId, { allowQuarantineUnreadable = false } = {}) {
  const normalizedUserId = normalizeUserId(userId);
  const queueKey = getQuizVerseSyncQueueKey(normalizedUserId);
  const quarantineKey = getQuizVerseCorruptedQueueKey(normalizedUserId);
  if (!queueKey || !quarantineKey) {
    throw new Error("Authenticated user ID is required to recover the sync queue.");
  }

  const inspection = inspectSyncQueue(normalizedUserId);
  if (inspection.status === "empty" || inspection.status === "valid") {
    return {
      ok: true,
      repaired: false,
      recoveredCount: inspection.validEntries.length,
      quarantinedCount: 0,
      unrecoverable: false,
    };
  }

  if (inspection.unrecoverable && !allowQuarantineUnreadable) {
    return {
      ok: false,
      repaired: false,
      recoveredCount: 0,
      quarantinedCount: 0,
      unrecoverable: true,
      error: createCorruptedQueueError(
        "Pending sync queue data is unreadable and requires explicit recovery.",
        { canAutoRepair: false, unrecoverable: true },
      ),
    };
  }

  const existingQuarantine = getQuarantinedSyncQueue(normalizedUserId);
  const timestamp = new Date().toISOString();

  if (inspection.status === "partial_corruption") {
    const quarantinedAdditions = inspection.malformedEntries.map((entry) => ({
      quarantinedAt: timestamp,
      reason: "malformed_or_mismatched_entry",
      userId: normalizedUserId,
      entry,
    }));
    const nextQuarantine = [...existingQuarantine, ...quarantinedAdditions].slice(-50);
    localStorage.setItem(quarantineKey, JSON.stringify(nextQuarantine));
    saveSyncQueue(normalizedUserId, inspection.validEntries);

    return {
      ok: true,
      repaired: true,
      recoveredCount: inspection.validEntries.length,
      quarantinedCount: quarantinedAdditions.length,
      unrecoverable: false,
    };
  }

  const unreadableRecord = {
    quarantinedAt: timestamp,
    reason: inspection.status === "unparseable" ? "unparseable_json" : "non_array_payload",
    userId: normalizedUserId,
    raw: inspection.raw,
  };
  const nextQuarantine = [...existingQuarantine, unreadableRecord].slice(-50);
  localStorage.setItem(quarantineKey, JSON.stringify(nextQuarantine));
  saveSyncQueue(normalizedUserId, []);

  return {
    ok: true,
    repaired: true,
    recoveredCount: 0,
    quarantinedCount: 1,
    unrecoverable: false,
  };
}

/**
 * Persists the sync queue for `userId` immediately in localStorage.
 * Surfaces storage write failures explicitly while leaving prior stored data untouched.
 */
export function saveSyncQueue(userId, queue) {
  const key = getQuizVerseSyncQueueKey(userId);
  if (!key) {
    throw new Error("Cannot save sync queue without an authenticated user.");
  }
  if (!Array.isArray(queue)) {
    throw new Error("Sync queue must be an array.");
  }

  let serialized;
  try {
    serialized = JSON.stringify(queue);
  } catch (serializeError) {
    throw new Error("Could not serialize pending sync queue.", { cause: serializeError });
  }

  try {
    localStorage.setItem(key, serialized);
  } catch (storageError) {
    throw new Error(
      "Could not save pending sync queue to browser storage. Please free storage space or check permissions.",
      { cause: storageError },
    );
  }
}

function normalizeQuizAttemptPayload(attempt) {
  if (!isPlainObject(attempt)) {
    throw new Error("Quiz attempt payload must be an object.");
  }

  if (!isValidUuid(attempt.id)) {
    throw new Error("Quiz attempt requires a valid UUID before queuing.");
  }

  const subject = normalizeString(attempt.subject);
  if (!subject) {
    throw new Error("Quiz attempt requires a non-empty subject.");
  }

  const difficulty = DIFFICULTY_MAP[normalizeString(attempt.difficulty).toLowerCase()];
  if (!difficulty) {
    throw new Error("Quiz attempt requires a valid difficulty (Easy, Medium, or Hard).");
  }

  const totalQuestions = attempt.totalQuestions ?? attempt.total_questions;
  const correctCount = attempt.correctCount ?? attempt.correct_count;

  if (!Number.isInteger(totalQuestions) || totalQuestions <= 0) {
    throw new Error("Quiz attempt requires a positive integer totalQuestions count.");
  }
  if (!Number.isInteger(correctCount) || correctCount < 0 || correctCount > totalQuestions) {
    throw new Error("Quiz attempt requires a valid integer correctCount.");
  }

  const computedScore = Math.round((correctCount / totalQuestions) * 100);
  const score =
    Number.isInteger(attempt.score) && attempt.score >= 0 && attempt.score <= 100
      ? attempt.score
      : computedScore;

  const completedAt = normalizeIsoTimestamp(attempt.completedAt ?? attempt.completed_at);
  if (!completedAt) {
    throw new Error("Quiz attempt requires a valid ISO completedAt timestamp.");
  }

  return {
    id: attempt.id.trim().toLowerCase(),
    subject,
    difficulty,
    correctCount,
    totalQuestions,
    score,
    completedAt,
  };
}

function normalizeMistakesPayload(mistakes) {
  if (!Array.isArray(mistakes)) {
    throw new Error("Mistakes payload must be an array.");
  }

  const byKey = new Map();
  for (const mistake of mistakes) {
    if (!isPlainObject(mistake)) {
      throw new Error("Each queued mistake must be an object.");
    }
    const id = normalizeString(mistake.questionKey ?? mistake.question_key ?? mistake.id);
    const question = normalizeString(mistake.question);
    if (!id || !question) {
      throw new Error("Each queued mistake requires a non-empty question key and text.");
    }

    byKey.set(id, {
      id,
      subject: normalizeString(mistake.subject),
      difficulty: normalizeString(mistake.difficulty).toLowerCase(),
      question,
      options: Array.isArray(mistake.options) ? [...mistake.options] : [],
      answer: typeof mistake.answer === "string" ? mistake.answer : "",
      yourAnswer: typeof mistake.yourAnswer === "string" ? mistake.yourAnswer : "",
      explanation: normalizeString(mistake.explanation),
      wrongCount:
        Number.isInteger(mistake.wrongCount) && mistake.wrongCount >= 1 ? mistake.wrongCount : 1,
      lastWrong: normalizeIsoTimestamp(mistake.lastWrong) ?? new Date().toISOString(),
    });
  }

  return Array.from(byKey.values());
}

function normalizeQuestionKeys(questionKeys) {
  if (!Array.isArray(questionKeys)) {
    throw new Error("Question keys must be an array.");
  }
  return Array.from(
    new Set(
      questionKeys
        .filter((key) => typeof key === "string")
        .map((key) => key.trim())
        .filter(Boolean),
    ),
  );
}

/**
 * Enqueues a sync operation for `userId` in FIFO order and persists immediately.
 * Returns null without writing when an array operation is empty.
 */
export function enqueueSyncOperation(userId, type, payload) {
  const normalizedUserId = normalizeUserId(userId);
  if (!normalizedUserId) {
    throw new Error("Authenticated user ID is required to enqueue a sync operation.");
  }
  if (!VALID_OPERATION_TYPES.has(type)) {
    throw new Error(`Unsupported sync operation type: "${type}".`);
  }

  let queue;
  try {
    queue = getSyncQueue(normalizedUserId);
  } catch (readError) {
    if (readError?.canAutoRepair) {
      recoverSyncQueue(normalizedUserId, { allowQuarantineUnreadable: false });
      queue = getSyncQueue(normalizedUserId);
    } else {
      throw readError;
    }
  }
  let normalizedPayload;

  if (type === SYNC_OPERATION_TYPES.QUIZ_ATTEMPT) {
    normalizedPayload = normalizeQuizAttemptPayload(payload);
    const existing = queue.find(
      (entry) =>
        entry.type === SYNC_OPERATION_TYPES.QUIZ_ATTEMPT &&
        entry.payload?.id === normalizedPayload.id,
    );
    if (existing) {
      return existing;
    }
  } else if (type === SYNC_OPERATION_TYPES.MISTAKE_UPSERT) {
    const normalizedMistakes = normalizeMistakesPayload(payload?.mistakes ?? payload);
    if (normalizedMistakes.length === 0) {
      return null;
    }
    normalizedPayload = { mistakes: normalizedMistakes };
  } else if (type === SYNC_OPERATION_TYPES.MISTAKE_DELETE) {
    const keys = normalizeQuestionKeys(payload?.questionKeys ?? payload);
    if (keys.length === 0) {
      return null;
    }
    normalizedPayload = { questionKeys: keys };
  } else {
    normalizedPayload = {
      clearedAt: normalizeIsoTimestamp(payload?.clearedAt) ?? new Date().toISOString(),
    };
  }

  const entry = {
    operationId: generateCryptographicUuid(),
    type,
    userId: normalizedUserId,
    createdAt: new Date().toISOString(),
    payload: normalizedPayload,
    attempts: 0,
    lastError: null,
  };

  queue.push(entry);
  saveSyncQueue(normalizedUserId, queue);
  return entry;
}

export function enqueueQuizAttemptSync(userId, attempt) {
  return enqueueSyncOperation(userId, SYNC_OPERATION_TYPES.QUIZ_ATTEMPT, attempt);
}

export function enqueueMistakeUpsertSync(userId, mistakes) {
  if (!Array.isArray(mistakes) || mistakes.length === 0) {
    return null;
  }
  return enqueueSyncOperation(userId, SYNC_OPERATION_TYPES.MISTAKE_UPSERT, { mistakes });
}

export function enqueueMistakeDeleteSync(userId, questionKeys) {
  if (!Array.isArray(questionKeys) || questionKeys.length === 0) {
    return null;
  }
  return enqueueSyncOperation(userId, SYNC_OPERATION_TYPES.MISTAKE_DELETE, { questionKeys });
}

export function enqueueMistakeClearSync(userId) {
  return enqueueSyncOperation(userId, SYNC_OPERATION_TYPES.MISTAKE_CLEAR, {});
}

/**
 * Removes a single completed operation by `operationId` and persists immediately.
 */
export function removeSyncOperation(userId, operationId) {
  const normalizedUserId = normalizeUserId(userId);
  const normalizedOpId = normalizeString(operationId);
  if (!normalizedUserId || !normalizedOpId) {
    return getSyncQueue(normalizedUserId);
  }

  let queue;
  try {
    queue = getSyncQueue(normalizedUserId);
  } catch (readError) {
    if (readError?.canAutoRepair) {
      recoverSyncQueue(normalizedUserId, { allowQuarantineUnreadable: false });
      queue = getSyncQueue(normalizedUserId);
    } else {
      throw readError;
    }
  }
  const nextQueue = queue.filter((entry) => entry.operationId !== normalizedOpId);
  if (nextQueue.length !== queue.length) {
    saveSyncQueue(normalizedUserId, nextQueue);
  }
  return nextQueue;
}

/**
 * Removes multiple completed operations by ID and persists immediately.
 */
export function removeSyncOperations(userId, operationIds) {
  const normalizedUserId = normalizeUserId(userId);
  if (!normalizedUserId || !Array.isArray(operationIds) || operationIds.length === 0) {
    return getSyncQueue(normalizedUserId);
  }

  const idSet = new Set(operationIds.filter((id) => typeof id === "string" && id.trim()));
  if (idSet.size === 0) {
    return getSyncQueue(normalizedUserId);
  }

  let queue;
  try {
    queue = getSyncQueue(normalizedUserId);
  } catch (readError) {
    if (readError?.canAutoRepair) {
      recoverSyncQueue(normalizedUserId, { allowQuarantineUnreadable: false });
      queue = getSyncQueue(normalizedUserId);
    } else {
      throw readError;
    }
  }
  const nextQueue = queue.filter((entry) => !idSet.has(entry.operationId));
  if (nextQueue.length !== queue.length) {
    saveSyncQueue(normalizedUserId, nextQueue);
  }
  return nextQueue;
}

/**
 * Updates retry metadata on a failed operation without removing it from the queue.
 */
export function recordSyncOperationFailure(userId, operationId, errorMessage) {
  const normalizedUserId = normalizeUserId(userId);
  const normalizedOpId = normalizeString(operationId);
  if (!normalizedUserId || !normalizedOpId) {
    return getSyncQueue(normalizedUserId);
  }

  let queue;
  try {
    queue = getSyncQueue(normalizedUserId);
  } catch (readError) {
    if (readError?.canAutoRepair) {
      recoverSyncQueue(normalizedUserId, { allowQuarantineUnreadable: false });
      queue = getSyncQueue(normalizedUserId);
    } else {
      throw readError;
    }
  }
  let updated = false;
  const nextQueue = queue.map((entry) => {
    if (entry.operationId !== normalizedOpId) {
      return entry;
    }
    updated = true;
    return {
      ...entry,
      attempts: (Number.isInteger(entry.attempts) ? entry.attempts : 0) + 1,
      lastError: typeof errorMessage === "string" && errorMessage.trim() ? errorMessage.trim() : "Sync failed.",
      lastAttemptAt: new Date().toISOString(),
    };
  });

  if (updated) {
    saveSyncQueue(normalizedUserId, nextQueue);
  }
  return nextQueue;
}

/**
 * Clears the entire local sync queue for `userId`.
 */
export function clearSyncQueue(userId) {
  const key = getQuizVerseSyncQueueKey(userId);
  if (!key) {
    throw new Error("Cannot clear sync queue without an authenticated user.");
  }
  try {
    localStorage.removeItem(key);
  } catch (storageError) {
    throw new Error("Could not clear pending sync queue from browser storage.", {
      cause: storageError,
    });
  }
}

async function executeQueuedOperation(userId, operation) {
  switch (operation.type) {
    case SYNC_OPERATION_TYPES.QUIZ_ATTEMPT: {
      const { data, error } = await insertQuizAttempt(userId, operation.payload);
      if (error || !data) {
        const err = error || new Error("Could not synchronize quiz attempt.");
        return { error: err, nonRetryable: err.retryable === false };
      }
      return { error: null };
    }
    case SYNC_OPERATION_TYPES.MISTAKE_UPSERT: {
      const mistakes = Array.isArray(operation.payload?.mistakes) ? operation.payload.mistakes : [];
      const { error } = await upsertUserMistakes(userId, mistakes);
      if (error) {
        return { error };
      }
      return { error: null };
    }
    case SYNC_OPERATION_TYPES.MISTAKE_DELETE: {
      const keys = Array.isArray(operation.payload?.questionKeys)
        ? operation.payload.questionKeys
        : [];
      const { error } = await deleteUserMistakesByKeys(userId, keys);
      if (error) {
        return { error };
      }
      return { error: null };
    }
    case SYNC_OPERATION_TYPES.MISTAKE_CLEAR: {
      const { error } = await clearAllUserMistakes(userId);
      if (error) {
        return { error };
      }
      return { error: null };
    }
    default:
      return {
        error: new Error(`Unsupported sync operation type: "${operation.type}".`),
      };
  }
}

const activeQueueRuns = new Map();

async function runSingleFlightQueueDrain(normalizedUserId, shouldContinue) {
  let processedCount = 0;
  let lastAttemptedOpId = null;

  while (true) {
    let currentQueue;
    try {
      currentQueue = getSyncQueue(normalizedUserId);
    } catch (readError) {
      return {
        ok: false,
        processedCount,
        remainingCount: 0,
        error:
          readError instanceof Error ? readError : new Error("Could not read pending sync queue."),
        cancelled: false,
      };
    }

    if (typeof shouldContinue === "function" && !shouldContinue()) {
      return {
        ok: false,
        processedCount,
        remainingCount: currentQueue.length,
        error: null,
        cancelled: true,
      };
    }

    if (currentQueue.length === 0) {
      return {
        ok: true,
        processedCount,
        remainingCount: 0,
        error: null,
        cancelled: false,
      };
    }

    const operation = currentQueue[0];
    if (operation.operationId === lastAttemptedOpId) {
      return {
        ok: false,
        processedCount,
        remainingCount: currentQueue.length,
        error: new Error("Pending sync operation could not be removed after completion."),
        cancelled: false,
      };
    }

    let result;
    try {
      result = await executeQueuedOperation(normalizedUserId, operation);
    } catch (unexpectedError) {
      result = {
        error:
          unexpectedError instanceof Error
            ? unexpectedError
            : new Error("Unexpected error while synchronizing pending changes."),
      };
    }

    if (result?.error) {
      if (result.nonRetryable) {
        const quarantineKey = getQuizVerseCorruptedQueueKey(normalizedUserId);
        if (quarantineKey) {
          const existingQuarantine = getQuarantinedSyncQueue(normalizedUserId);
          const nextQuarantine = [
            ...existingQuarantine,
            {
              quarantinedAt: new Date().toISOString(),
              reason: "non_retryable_remote_rejection",
              error: result.error.message || "Rejected by server.",
              userId: normalizedUserId,
              entry: operation,
            },
          ].slice(-50);
          localStorage.setItem(quarantineKey, JSON.stringify(nextQuarantine));
        }
        removeSyncOperation(normalizedUserId, operation.operationId);
        lastAttemptedOpId = operation.operationId;
        continue;
      }

      const message = result.error.message || "Synchronization failed.";
      try {
        recordSyncOperationFailure(normalizedUserId, operation.operationId, message);
      } catch (recordError) {
        return {
          ok: false,
          processedCount,
          remainingCount: currentQueue.length,
          error: recordError instanceof Error ? recordError : result.error,
          cancelled: false,
        };
      }

      let remainingAfterFailure = currentQueue.length;
      try {
        remainingAfterFailure = getSyncQueue(normalizedUserId).length;
      } catch {
        // Keep last known remaining count if re-reading throws.
      }

      return {
        ok: false,
        processedCount,
        remainingCount: remainingAfterFailure,
        error: result.error,
        cancelled: false,
      };
    }

    try {
      const remainingQueue = removeSyncOperation(normalizedUserId, operation.operationId);
      processedCount += 1;
      lastAttemptedOpId = operation.operationId;

      if (typeof shouldContinue === "function" && !shouldContinue()) {
        return {
          ok: false,
          processedCount,
          remainingCount: remainingQueue.length,
          error: null,
          cancelled: true,
        };
      }
    } catch (removeError) {
      return {
        ok: false,
        processedCount,
        remainingCount: currentQueue.length,
        error:
          removeError instanceof Error
            ? removeError
            : new Error("Synchronized operation remotely, but could not update local sync queue."),
        cancelled: false,
      };
    }
  }
}

/**
 * Processes pending sync operations for `userId` sequentially in strict FIFO order.
 * Enforces a per-user single-flight lock so concurrent calls for the same user never overlap,
 * drains operations enqueued mid-run, and stops immediately on the first remote failure.
 */
export async function processSyncQueue(userId, { shouldContinue } = {}) {
  const normalizedUserId = normalizeUserId(userId);
  if (!normalizedUserId) {
    const error = new Error("Authenticated user ID is required to process sync queue.");
    return { ok: false, processedCount: 0, remainingCount: 0, error, cancelled: false };
  }

  while (true) {
    const existingRun = activeQueueRuns.get(normalizedUserId);
    if (existingRun) {
      const existingResult = await existingRun.promise;

      if (typeof shouldContinue === "function" && !shouldContinue()) {
        return {
          ok: false,
          processedCount: 0,
          remainingCount: existingResult.remainingCount,
          error: null,
          cancelled: true,
        };
      }

      if (existingResult.cancelled) {
        continue;
      }

      if (existingResult.ok) {
        let remainingAfterRun = 0;
        try {
          remainingAfterRun = getSyncQueue(normalizedUserId).length;
        } catch (readError) {
          return {
            ok: false,
            processedCount: 0,
            remainingCount: 0,
            error:
              readError instanceof Error
                ? readError
                : new Error("Could not read pending sync queue."),
            cancelled: false,
          };
        }

        if (remainingAfterRun > 0) {
          continue;
        }
      }

      return {
        ok: existingResult.ok,
        processedCount: 0,
        remainingCount: existingResult.remainingCount,
        error: existingResult.error,
        cancelled: false,
        coalesced: true,
      };
    }

    const runPromise = runSingleFlightQueueDrain(normalizedUserId, shouldContinue);
    const runEntry = { promise: runPromise };
    activeQueueRuns.set(normalizedUserId, runEntry);

    try {
      return await runPromise;
    } finally {
      if (activeQueueRuns.get(normalizedUserId) === runEntry) {
        activeQueueRuns.delete(normalizedUserId);
      }
    }
  }
}

/**
 * Attaches a single browser `online` event listener for an authenticated user and
 * returns an idempotent cleanup callback for unmount or account switches.
 */
export function registerOnlineSyncListener(targetWindow, { userId, shouldSync, onOnline } = {}) {
  const normalizedUserId = normalizeUserId(userId);
  if (
    !normalizedUserId ||
    !targetWindow ||
    typeof targetWindow.addEventListener !== "function" ||
    typeof targetWindow.removeEventListener !== "function"
  ) {
    return () => {};
  }

  let active = true;

  const handleOnline = () => {
    if (!active) return;
    if (typeof shouldSync === "function" && !shouldSync(normalizedUserId)) {
      return;
    }
    if (typeof onOnline === "function") {
      onOnline(normalizedUserId);
    }
  };

  targetWindow.addEventListener("online", handleOnline);

  return () => {
    if (!active) return;
    active = false;
    targetWindow.removeEventListener("online", handleOnline);
  };
}
