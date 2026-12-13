import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import test, { beforeEach, mock } from "node:test";
import { fileURLToPath } from "node:url";

// Node ESM requires explicit .js extensions; resolve extensionless relative imports in src/ during tests.
registerHooks({
  resolve(specifier, context, nextResolve) {
    if (
      (specifier.startsWith("./") || specifier.startsWith("../")) &&
      !/\.[a-z]+$/i.test(specifier) &&
      context.parentURL?.startsWith("file:")
    ) {
      const candidate = new URL(`${specifier}.js`, context.parentURL);
      if (fs.existsSync(fileURLToPath(candidate))) {
        return nextResolve(candidate.href, context);
      }
    }
    return nextResolve(specifier, context);
  },
});

// Minimal in-memory localStorage mock with optional write-failure hook for Part C testing.
function createMockLocalStorage() {
  const store = new Map();
  let writeHook = null;

  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      if (writeHook) {
        writeHook(key, String(value));
      }
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
    setWriteHook(fn) {
      writeHook = fn;
    },
    snapshot() {
      return Object.fromEntries(store.entries());
    },
  };
}

const mockStorage = createMockLocalStorage();
globalThis.localStorage = mockStorage;

// Remote call tracker & controllable handlers for mocked Supabase services.
const remoteCalls = [];
let attemptInsertHandler = async (userId, attempt) => ({
  data: { ...attempt, user_id: userId, points_earned: (attempt.correctCount ?? 0) * 10 },
  error: null,
});
let mistakeUpsertHandler = async (_userId, mistakes) => ({ data: mistakes, error: null });
let mistakeDeleteHandler = async (_userId, keys) => ({ data: keys, error: null });
let mistakeClearHandler = async () => ({ data: [], error: null });

await mock.module("../src/lib/supabaseClient.js", {
  namedExports: {
    isSupabaseConfigured: true,
    supabase: {},
  },
});

await mock.module("../src/lib/quizService.js", {
  namedExports: {
    async insertQuizAttempt(userId, attempt) {
      remoteCalls.push({ type: "quiz_attempt", userId, id: attempt.id, subject: attempt.subject });
      return attemptInsertHandler(userId, attempt);
    },
    async fetchUserQuizAttempts() {
      return { data: [], error: null };
    },
  },
});

await mock.module("../src/lib/mistakesService.js", {
  namedExports: {
    async upsertUserMistakes(userId, mistakes) {
      remoteCalls.push({
        type: "mistake_upsert",
        userId,
        keys: mistakes.map((m) => m.id),
      });
      return mistakeUpsertHandler(userId, mistakes);
    },
    async deleteUserMistakesByKeys(userId, keys) {
      remoteCalls.push({ type: "mistake_delete", userId, keys });
      return mistakeDeleteHandler(userId, keys);
    },
    async clearAllUserMistakes(userId) {
      remoteCalls.push({ type: "mistake_clear", userId });
      return mistakeClearHandler(userId);
    },
    async fetchUserMistakes() {
      return { data: [], error: null };
    },
  },
});

const {
  enqueueMistakeUpsertSync,
  enqueueQuizAttemptSync,
  generateCryptographicUuid,
  getSyncQueue,
  processSyncQueue,
} = await import("../src/data/syncQueue.js");

const {
  getQuizVerseUser,
  recordQuizAttempt,
  saveQuizVerseUser,
  setActiveQuizVerseUserId,
} = await import("../src/data/profile.js");

const {
  clearMistakes,
  getMistakes,
  getWeakSubjects,
  recordMistakes,
} = await import("../src/data/mistakes.js");

const { saveQuizSubmission } = await import("../src/pages/quiz/quizSubmission.js");

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";

function makeAttempt(subject = "Mathematics", correctCount = 8, totalQuestions = 10) {
  return {
    id: generateCryptographicUuid(),
    subject,
    difficulty: "Easy",
    correctCount,
    totalQuestions,
    score: Math.round((correctCount / totalQuestions) * 100),
    completedAt: new Date().toISOString(),
  };
}

function seedUser(userId, name) {
  setActiveQuizVerseUserId(userId);
  saveQuizVerseUser(
    {
      name,
      educationLevel: "undergraduate",
      course: "Computer Science / CSE",
      quizHistory: [],
      subjectProgress: {},
      stats: { completedQuizzes: 0, averageScore: 0, highestScore: 0, rank: "N/A" },
      mistakes: {},
    },
    userId,
  );
}

beforeEach(() => {
  mockStorage.clear();
  mockStorage.setWriteHook(null);
  remoteCalls.length = 0;
  setActiveQuizVerseUserId(null);

  attemptInsertHandler = async (userId, attempt) => ({
    data: { ...attempt, user_id: userId, points_earned: (attempt.correctCount ?? 0) * 10 },
    error: null,
  });
  mistakeUpsertHandler = async (_userId, mistakes) => ({ data: mistakes, error: null });
  mistakeDeleteHandler = async (_userId, keys) => ({ data: keys, error: null });
  mistakeClearHandler = async () => ({ data: [], error: null });
});

test("1. Two simultaneous sync requests for the same user do not overlap and execute each op once in FIFO order", async () => {
  const a1 = makeAttempt("Mathematics");
  const a2 = makeAttempt("Physics");
  enqueueQuizAttemptSync(USER_A, a1);
  enqueueQuizAttemptSync(USER_A, a2);

  let activeInFlight = 0;
  let maxConcurrent = 0;

  attemptInsertHandler = async (userId, attempt) => {
    activeInFlight += 1;
    maxConcurrent = Math.max(maxConcurrent, activeInFlight);
    await new Promise((resolve) => setTimeout(resolve, 25));
    activeInFlight -= 1;
    return { data: { ...attempt, user_id: userId }, error: null };
  };

  const [res1, res2] = await Promise.all([processSyncQueue(USER_A), processSyncQueue(USER_A)]);

  assert.equal(maxConcurrent, 1, "Same-user operations must never execute concurrently");
  assert.equal(res1.ok, true);
  assert.equal(res2.ok, true);
  assert.equal(res1.remainingCount, 0);
  assert.equal(res2.remainingCount, 0);
  assert.deepEqual(
    remoteCalls.map((c) => c.id),
    [a1.id, a2.id],
    "Each queued attempt must be sent remotely once in strict FIFO order",
  );
  assert.equal(getSyncQueue(USER_A).length, 0);
});

test("2. Two different users synchronize independently without blocking or cross-contamination", async () => {
  const a1 = makeAttempt("Mathematics");
  const b1 = makeAttempt("Chemistry");
  enqueueQuizAttemptSync(USER_A, a1);
  enqueueQuizAttemptSync(USER_B, b1);

  let bothInFlightSimultaneously = false;
  let inFlightUsers = new Set();

  attemptInsertHandler = async (userId, attempt) => {
    inFlightUsers.add(userId);
    if (inFlightUsers.has(USER_A) && inFlightUsers.has(USER_B)) {
      bothInFlightSimultaneously = true;
    }
    await new Promise((resolve) => setTimeout(resolve, 30));
    inFlightUsers.delete(userId);
    return { data: { ...attempt, user_id: userId }, error: null };
  };

  const [resA, resB] = await Promise.all([processSyncQueue(USER_A), processSyncQueue(USER_B)]);

  assert.equal(resA.ok, true);
  assert.equal(resB.ok, true);
  assert.equal(bothInFlightSimultaneously, true, "Different users should sync independently");
  assert.equal(getSyncQueue(USER_A).length, 0);
  assert.equal(getSyncQueue(USER_B).length, 0);
  assert.deepEqual(
    remoteCalls.filter((c) => c.userId === USER_A).map((c) => c.id),
    [a1.id],
  );
  assert.deepEqual(
    remoteCalls.filter((c) => c.userId === USER_B).map((c) => c.id),
    [b1.id],
  );
});

test("3 & 5. New operation enqueued while synchronization is running is drained cleanly with no false Sync Error", async () => {
  const a1 = makeAttempt("Mathematics");
  const a2 = makeAttempt("Algorithms");
  enqueueQuizAttemptSync(USER_A, a1);

  let enqueuedMidFlight = false;
  attemptInsertHandler = async (userId, attempt) => {
    if (!enqueuedMidFlight) {
      enqueuedMidFlight = true;
      await new Promise((resolve) => setTimeout(resolve, 15));
      enqueueQuizAttemptSync(USER_A, a2);
    }
    return { data: { ...attempt, user_id: userId }, error: null };
  };

  const result = await processSyncQueue(USER_A);

  assert.equal(result.ok, true);
  assert.equal(result.error, null);
  assert.equal(result.processedCount, 2);
  assert.equal(result.remainingCount, 0);
  assert.equal(getSyncQueue(USER_A).length, 0);
  assert.deepEqual(
    remoteCalls.map((c) => c.id),
    [a1.id, a2.id],
  );
});

test("4. Genuine remote failure stops FIFO immediately and retains failed and later operations", async () => {
  const a1 = makeAttempt("Mathematics");
  const a2 = makeAttempt("Physics");
  const a3 = makeAttempt("Biology");
  enqueueQuizAttemptSync(USER_A, a1);
  enqueueQuizAttemptSync(USER_A, a2);
  enqueueQuizAttemptSync(USER_A, a3);

  attemptInsertHandler = async (userId, attempt) => {
    if (attempt.id === a2.id) {
      return { data: null, error: new Error("Network timeout") };
    }
    return { data: { ...attempt, user_id: userId }, error: null };
  };

  const result = await processSyncQueue(USER_A);

  assert.equal(result.ok, false);
  assert.equal(result.processedCount, 1);
  assert.equal(result.remainingCount, 2);
  assert.match(result.error.message, /Network timeout/);

  assert.deepEqual(
    remoteCalls.map((c) => c.id),
    [a1.id, a2.id],
    "a3 must not run after a2 fails",
  );

  const remaining = getSyncQueue(USER_A);
  assert.equal(remaining.length, 2);
  assert.equal(remaining[0].payload.id, a2.id);
  assert.equal(remaining[0].attempts, 1);
  assert.equal(remaining[0].lastError, "Network timeout");
  assert.equal(remaining[1].payload.id, a3.id);
  assert.equal(remaining[1].attempts, 0);
});

test("6. Quiz started under User A while User A remains authenticated saves to User A only", () => {
  seedUser(USER_A, "Alice");

  const questions = [
    {
      id: "math-1",
      question: "2 + 2 = ?",
      options: ["3", "4", "5", "6"],
      correctIndex: 1,
      answer: "4",
      difficulty: "Easy",
    },
    {
      id: "math-2",
      question: "3 + 3 = ?",
      options: ["5", "6", "7", "8"],
      correctIndex: 1,
      answer: "6",
      difficulty: "Easy",
    },
  ];
  const answers = [1, 0]; // 1 correct, 1 wrong

  const res = saveQuizSubmission({
    capturedUserId: USER_A,
    currentAuthUserId: USER_A,
    subject: "Mathematics",
    difficulty: "Easy",
    questions,
    answers,
    score: 1,
  });

  assert.equal(res.saved, true);
  assert.equal(res.localSaved, true);
  assert.equal(res.accountChanged, false);
  assert.equal(res.shouldRetrySync, true);

  const userA = getQuizVerseUser(USER_A);
  assert.equal(userA.quizHistory.length, 1);
  assert.equal(userA.quizHistory[0].score, 50);
  assert.ok(userA.mistakes["math-2"]);
  assert.equal(getSyncQueue(USER_A).length, 2);
  assert.equal(getQuizVerseUser(USER_B), null);
});

test("7 & 8. Account switch from User A to User B during active quiz never writes User A data to User B", async () => {
  seedUser(USER_A, "Alice");
  seedUser(USER_B, "Bob"); // Active user switched to User B during Alice's quiz

  const questions = [
    {
      id: "phy-1",
      question: "Unit of force?",
      options: ["Joule", "Newton", "Watt", "Pascal"],
      correctIndex: 1,
      answer: "Newton",
      difficulty: "Easy",
    },
  ];

  const res = saveQuizSubmission({
    capturedUserId: USER_A,
    currentAuthUserId: USER_B,
    subject: "Physics",
    difficulty: "Easy",
    questions,
    answers: [0],
    score: 0,
  });

  assert.equal(res.saved, false);
  assert.equal(res.localSaved, false);
  assert.equal(res.accountChanged, true);
  assert.equal(res.shouldRetrySync, false);

  const userA = getQuizVerseUser(USER_A);
  const userB = getQuizVerseUser(USER_B);
  assert.equal(userA.quizHistory.length, 0);
  assert.equal(userB.quizHistory.length, 0);
  assert.deepEqual(userB.mistakes, {});
  assert.equal(getSyncQueue(USER_A).length, 0);
  assert.equal(getSyncQueue(USER_B).length, 0);
  assert.equal(remoteCalls.length, 0);
});

test("9. Queue insertion failure after local history persistence preserves result, avoids duplicates, and surfaces failure", () => {
  seedUser(USER_A, "Alice");

  const questions = [
    {
      id: "cs-1",
      question: "LIFO structure?",
      options: ["Queue", "Stack"],
      correctIndex: 1,
      answer: "Stack",
      difficulty: "Easy",
    },
  ];
  const attemptId = generateCryptographicUuid();

  // Fail writes ONLY to the sync queue key (simulating quota or corrupted queue after profile save succeeds).
  mockStorage.setWriteHook((key) => {
    if (key.startsWith("quizVerseSyncQueue_")) {
      throw new Error("QuotaExceededError: sync queue full");
    }
  });

  const res = saveQuizSubmission({
    capturedUserId: USER_A,
    currentAuthUserId: USER_A,
    subject: "Programming",
    difficulty: "Easy",
    questions,
    answers: [0],
    score: 0,
    attemptId,
  });

  assert.equal(res.saved, false, "Must NOT silently report complete success when queue fails");
  assert.equal(res.localSaved, true, "Local quiz history must be preserved");
  assert.equal(res.queueFailed, true);
  assert.equal(res.shouldRetrySync, true);
  assert.match(res.error.message, /sync queue/i);

  // Verify local history and mistake were preserved without loss.
  const stored = getQuizVerseUser(USER_A);
  assert.equal(stored.quizHistory.length, 1);
  assert.equal(stored.quizHistory[0].id, attemptId);
  assert.ok(stored.mistakes["cs-1"]);

  // Clear storage failure and retry with same attemptId: must enqueue without duplicating local history.
  mockStorage.setWriteHook(null);
  const retriedAttempt = recordQuizAttempt("Programming", "Easy", 0, {
    id: attemptId,
    userId: USER_A,
    correctCount: 0,
    totalQuestions: 1,
  });

  assert.equal(retriedAttempt.id, attemptId);
  assert.equal(getQuizVerseUser(USER_A).quizHistory.length, 1, "Must not create duplicate attempt");
  assert.equal(getSyncQueue(USER_A).length, 1);
  assert.equal(getSyncQueue(USER_A)[0].payload.id, attemptId);
});

test("10. Backward compatibility of existing callers without explicit userId and rejection of explicit null/empty userId", () => {
  seedUser(USER_A, "Alice");

  // Legacy signatures (omitting userId) continue using activeQuizVerseUserId.
  const attempt = recordQuizAttempt("Mathematics", "Easy", 100, {
    correctCount: 5,
    totalQuestions: 5,
  });
  assert.ok(attempt?.id);

  const mistakesRes = recordMistakes(
    [
      {
        id: "m-legacy",
        question: "1+1?",
        options: ["1", "2"],
        correctIndex: 1,
        answer: "2",
        difficulty: "Easy",
      },
    ],
    [0],
    { subject: "Mathematics" },
  );
  assert.equal(mistakesRes.upsertedMistakes.length, 1);
  assert.equal(getMistakes().length, 1);
  assert.ok(Array.isArray(getWeakSubjects()));

  // Explicitly passing null/empty userId must NOT silently fall back to active user.
  assert.throws(
    () =>
      recordQuizAttempt("Mathematics", "Easy", 100, {
        userId: null,
        correctCount: 1,
        totalQuestions: 1,
      }),
    /Provided user ID is invalid/,
  );

  // Explicit mismatching userId must also throw.
  assert.throws(
    () =>
      recordMistakes([], [], {
        userId: USER_B,
      }),
    /another user's data/,
  );

  const clearOp = clearMistakes();
  assert.ok(clearOp?.operationId);
  assert.equal(getMistakes().length, 0);
});

test("11. Cancelled in-flight sync hands off cleanly to waiting non-cancelled sync for same user", async () => {
  const a1 = makeAttempt("Mathematics");
  const a2 = makeAttempt("Physics");
  enqueueQuizAttemptSync(USER_A, a1);
  enqueueQuizAttemptSync(USER_A, a2);

  let call1Active = true;
  attemptInsertHandler = async (userId, attempt) => {
    await new Promise((resolve) => setTimeout(resolve, 20));
    call1Active = false; // Cancel caller 1 after first op completes
    return { data: { ...attempt, user_id: userId }, error: null };
  };

  const [res1, res2] = await Promise.all([
    processSyncQueue(USER_A, { shouldContinue: () => call1Active }),
    processSyncQueue(USER_A),
  ]);

  assert.equal(res1.cancelled, true);
  assert.equal(res2.ok, true);
  assert.equal(res2.remainingCount, 0);
  assert.equal(getSyncQueue(USER_A).length, 0);
  assert.deepEqual(
    remoteCalls.map((c) => c.id),
    [a1.id, a2.id],
  );
});

test("12. recordMistakes queue failure preserves local mistakes and throws enriched queue error", () => {
  seedUser(USER_A, "Alice");
  mockStorage.setWriteHook((key) => {
    if (key.startsWith("quizVerseSyncQueue_")) {
      throw new Error("Queue write failed");
    }
  });

  let caught = null;
  try {
    recordMistakes(
      [
        {
          id: "q-queue-fail",
          question: "Test?",
          options: ["A", "B"],
          correctIndex: 1,
          answer: "B",
          difficulty: "Easy",
        },
      ],
      [0],
      { subject: "Physics", userId: USER_A },
    );
  } catch (err) {
    caught = err;
  }

  assert.ok(caught, "recordMistakes must not swallow queue failures");
  assert.equal(caught.localSaved, true);
  assert.equal(caught.queueFailed, true);
  assert.equal(getMistakes(USER_A).length, 1);
});
