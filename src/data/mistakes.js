import {
  getQuizVerseUser,
  resolveAuthorizedUserId,
  saveQuizVerseUser,
} from "./profile";
import {
  SYNC_OPERATION_TYPES,
  enqueueMistakeClearSync,
  enqueueMistakeDeleteSync,
  enqueueMistakeUpsertSync,
} from "./syncQueue";

function resolveUserId(userId) {
  return resolveAuthorizedUserId(userId, { allowMissingActive: true });
}

function getMistakesMap(user) {
  if (!user || !user.mistakes || typeof user.mistakes !== "object" || Array.isArray(user.mistakes)) {
    return {};
  }
  return user.mistakes;
}

export function recordMistakes(questions, answers, optionsArg = {}) {
  const emptyResult = { upsertedMistakes: [], masteredKeys: [] };
  const resolvedUserId = resolveUserId(optionsArg?.userId);
  if (!resolvedUserId || !Array.isArray(questions) || !Array.isArray(answers)) {
    return emptyResult;
  }

  const user = getQuizVerseUser(resolvedUserId);
  if (!user) {
    return emptyResult;
  }

  const fallbackSubject =
    typeof optionsArg?.subject === "string" ? optionsArg.subject.trim() : "";
  const mistakes = { ...getMistakesMap(user) };
  const upsertedMap = new Map();
  const masteredSet = new Set();

  questions.forEach((q, i) => {
    if (!q || typeof q !== "object") return;

    const rawId = q.id || q.question;
    const id = typeof rawId === "string" ? rawId.trim() : "";
    if (!id) return;

    const chosenIndex = answers[i];
    const correctIndex = q.correctIndex ?? q.correct;
    const isCorrect = chosenIndex !== -1 && chosenIndex === correctIndex;

    if (isCorrect) {
      if (mistakes[id]) {
        delete mistakes[id];
        masteredSet.add(id);
      }
      upsertedMap.delete(id);
      return;
    }

    const prev = mistakes[id];
    const options = Array.isArray(q.options) ? [...q.options] : [];
    const answer = q.answer ?? options[correctIndex] ?? "";
    const yourAnswer =
      chosenIndex === -1 || chosenIndex == null ? "Not answered" : (options[chosenIndex] ?? "Not answered");
    const subject =
      typeof q.subject === "string" && q.subject.trim() ? q.subject.trim() : fallbackSubject;
    const difficulty = typeof q.difficulty === "string" ? q.difficulty.trim() : "";

    const record = {
      id,
      subject,
      difficulty,
      question: q.question,
      options,
      answer,
      yourAnswer,
      explanation: q.explanation || "",
      wrongCount: (prev?.wrongCount || 0) + 1,
      lastWrong: new Date().toISOString(),
    };

    mistakes[id] = record;
    masteredSet.delete(id);
    upsertedMap.set(id, record);
  });

  const upsertedMistakes = Array.from(upsertedMap.values());
  const masteredKeys = Array.from(masteredSet);

  user.mistakes = mistakes;
  saveQuizVerseUser(user, resolvedUserId);

  if (optionsArg?.enqueue !== false) {
    let firstQueueError = null;
    if (masteredKeys.length > 0) {
      try {
        enqueueMistakeDeleteSync(resolvedUserId, masteredKeys);
      } catch (err) {
        firstQueueError = err;
      }
    }
    if (upsertedMistakes.length > 0) {
      try {
        enqueueMistakeUpsertSync(resolvedUserId, upsertedMistakes);
      } catch (err) {
        if (!firstQueueError) firstQueueError = err;
      }
    }
    if (firstQueueError) {
      const wrapped = new Error(
        firstQueueError instanceof Error && firstQueueError.message
          ? `Mistakes saved locally, but sync queue failed: ${firstQueueError.message}`
          : "Mistakes saved locally, but could not be queued for synchronization.",
        { cause: firstQueueError },
      );
      wrapped.result = { upsertedMistakes, masteredKeys };
      wrapped.localSaved = true;
      wrapped.queueFailed = true;
      throw wrapped;
    }
  }

  return { upsertedMistakes, masteredKeys };
}

export function getMistakes(userId) {
  const resolvedUserId = resolveUserId(userId);
  if (!resolvedUserId) {
    return [];
  }
  const user = getQuizVerseUser(resolvedUserId);
  const mistakes = getMistakesMap(user);
  return Object.values(mistakes).sort(
    (a, b) => (Date.parse(b.lastWrong) || 0) - (Date.parse(a.lastWrong) || 0),
  );
}

export function getWeakSubjects(userId) {
  const resolvedUserId = resolveUserId(userId);
  if (!resolvedUserId) {
    return [];
  }
  const user = getQuizVerseUser(resolvedUserId);
  if (!user || !user.subjectProgress || typeof user.subjectProgress !== "object") {
    return [];
  }

  const mistakes = Object.values(getMistakesMap(user));
  const mistakeCounts = {};
  for (const mistake of mistakes) {
    if (mistake.subject) {
      mistakeCounts[mistake.subject] = (mistakeCounts[mistake.subject] || 0) + 1;
    }
  }

  return Object.entries(user.subjectProgress)
    .filter(([, average]) => typeof average === "number" && average < 60)
    .map(([subject, average]) => ({
      subject,
      average,
      mistakeCount: mistakeCounts[subject] || 0,
    }))
    .sort((a, b) => a.average - b.average);
}

export function clearMistakes(userId) {
  const resolvedUserId = resolveUserId(userId);
  if (!resolvedUserId) return null;
  const user = getQuizVerseUser(resolvedUserId);
  if (!user) return null;
  user.mistakes = {};
  saveQuizVerseUser(user, resolvedUserId);
  return enqueueMistakeClearSync(resolvedUserId);
}

function parseMistakeTimestamp(mistake) {
  if (!mistake || typeof mistake !== "object" || !mistake.lastWrong) return 0;
  const parsed = Date.parse(String(mistake.lastWrong));
  return Number.isNaN(parsed) ? 0 : parsed;
}

function pickNewerMistake(existing, incoming) {
  if (!existing) return incoming;
  if (!incoming) return existing;

  const existingTs = parseMistakeTimestamp(existing);
  const incomingTs = parseMistakeTimestamp(incoming);
  if (incomingTs > existingTs) return incoming;
  if (existingTs > incomingTs) return existing;

  const existingWrong = Number.isInteger(existing.wrongCount) ? existing.wrongCount : 1;
  const incomingWrong = Number.isInteger(incoming.wrongCount) ? incoming.wrongCount : 1;
  return incomingWrong > existingWrong ? incoming : existing;
}

/**
 * Merges remote Supabase `user_mistakes` with pending local queue operations in FIFO order.
 *
 * When `remoteMistakes` comes from a successful fetch (`Array.isArray(remoteMistakes)` and
 * `options.remoteAuthoritative !== false`), remote state is treated as the authoritative base so
 * deletions and Clear All actions performed on other devices are never resurrected from stale
 * `localMistakesMap` cache. Only pending local queue operations are overlaid on top.
 *
 * When remote data is unavailable (`remoteMistakes == null` or `remoteAuthoritative: false`),
 * `localMistakesMap` is preserved before applying `pendingQueue`.
 */
export function mergeRemoteMistakesWithLocal(
  remoteMistakes = [],
  localMistakesMap = {},
  pendingQueue = [],
  options = {},
) {
  const merged = {};
  const hasRemoteArray = Array.isArray(remoteMistakes);
  const isRemoteAuthoritative = hasRemoteArray && options?.remoteAuthoritative !== false;

  if (hasRemoteArray) {
    for (const remote of remoteMistakes) {
      if (!remote || typeof remote !== "object") continue;
      const key = typeof remote.id === "string" ? remote.id.trim() : "";
      if (!key) continue;
      merged[key] = pickNewerMistake(merged[key], { ...remote, id: key });
    }
  }

  if (
    !isRemoteAuthoritative &&
    localMistakesMap &&
    typeof localMistakesMap === "object" &&
    !Array.isArray(localMistakesMap)
  ) {
    for (const [rawKey, local] of Object.entries(localMistakesMap)) {
      if (!local || typeof local !== "object") continue;
      const key =
        typeof local.id === "string" && local.id.trim() ? local.id.trim() : rawKey.trim();
      if (!key) continue;
      merged[key] = pickNewerMistake(merged[key], { ...local, id: key });
    }
  }

  if (Array.isArray(pendingQueue)) {
    for (const operation of pendingQueue) {
      if (!operation || typeof operation !== "object") continue;
      if (operation.type === SYNC_OPERATION_TYPES.MISTAKE_CLEAR) {
        for (const existingKey of Object.keys(merged)) {
          delete merged[existingKey];
        }
      } else if (operation.type === SYNC_OPERATION_TYPES.MISTAKE_DELETE) {
        const keys = Array.isArray(operation.payload?.questionKeys)
          ? operation.payload.questionKeys
          : [];
        for (const key of keys) {
          if (typeof key === "string" && key.trim()) {
            delete merged[key.trim()];
          }
        }
      } else if (operation.type === SYNC_OPERATION_TYPES.MISTAKE_UPSERT) {
        const mistakes = Array.isArray(operation.payload?.mistakes)
          ? operation.payload.mistakes
          : [];
        for (const mistake of mistakes) {
          if (!mistake || typeof mistake !== "object") continue;
          const key = typeof mistake.id === "string" ? mistake.id.trim() : "";
          if (!key) continue;
          merged[key] = pickNewerMistake(merged[key], { ...mistake, id: key });
        }
      }
    }
  }

  return merged;
}
