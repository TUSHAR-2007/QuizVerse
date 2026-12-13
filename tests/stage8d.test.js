import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import test, { beforeEach, mock } from "node:test";
import { fileURLToPath } from "node:url";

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

function createMockLocalStorage() {
  const store = new Map();
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
  };
}

globalThis.localStorage = createMockLocalStorage();

const remoteMistakesByUser = new Map();
let remoteOnline = true;

await mock.module("../src/lib/supabaseClient.js", {
  namedExports: {
    isSupabaseConfigured: true,
    supabase: {},
  },
});

await mock.module("../src/lib/quizService.js", {
  namedExports: {
    async insertQuizAttempt(userId, attempt) {
      return { data: { ...attempt, user_id: userId, points_earned: 10 }, error: null };
    },
    async fetchUserQuizAttempts() {
      return { data: [], error: null };
    },
  },
});

await mock.module("../src/lib/mistakesService.js", {
  namedExports: {
    async upsertUserMistakes(userId, mistakes) {
      if (!remoteOnline) return { data: null, error: new Error("Offline") };
      const map = new Map((remoteMistakesByUser.get(userId) || []).map((m) => [m.id, m]));
      for (const m of mistakes) map.set(m.id, m);
      remoteMistakesByUser.set(userId, Array.from(map.values()));
      return { data: mistakes, error: null };
    },
    async deleteUserMistakesByKeys(userId, keys) {
      if (!remoteOnline) return { data: null, error: new Error("Offline") };
      const keySet = new Set(keys);
      const next = (remoteMistakesByUser.get(userId) || []).filter((m) => !keySet.has(m.id));
      remoteMistakesByUser.set(userId, next);
      return { data: [], error: null };
    },
    async clearAllUserMistakes(userId) {
      if (!remoteOnline) return { data: null, error: new Error("Offline") };
      remoteMistakesByUser.set(userId, []);
      return { data: [], error: null };
    },
    async fetchUserMistakes(userId) {
      if (!remoteOnline) return { data: null, error: new Error("Offline") };
      return { data: [...(remoteMistakesByUser.get(userId) || [])], error: null };
    },
  },
});

const {
  enqueueMistakeClearSync,
  enqueueMistakeDeleteSync,
  enqueueMistakeUpsertSync,
  enqueueQuizAttemptSync,
  generateCryptographicUuid,
  getQuarantinedSyncQueue,
  getQuizVerseCorruptedQueueKey,
  getQuizVerseSyncQueueKey,
  getSyncQueue,
  processSyncQueue,
  recoverSyncQueue,
  registerOnlineSyncListener,
} = await import("../src/data/syncQueue.js");

const { mergeRemoteMistakesWithLocal, recordMistakes } = await import("../src/data/mistakes.js");
const { saveQuizVerseUser, setActiveQuizVerseUserId } = await import("../src/data/profile.js");

const USER_A = "11111111-1111-4111-8111-111111111111";
const USER_B = "22222222-2222-4222-8222-222222222222";

function makeMistake(id, lastWrong = "2026-12-10T10:00:00.000Z") {
  return {
    id,
    subject: "Mathematics",
    difficulty: "easy",
    question: `Question ${id}?`,
    options: ["A", "B", "C", "D"],
    answer: "B",
    yourAnswer: "A",
    explanation: "Because B",
    wrongCount: 1,
    lastWrong,
  };
}

function seedLocalUser(userId, mistakes = {}) {
  setActiveQuizVerseUserId(userId);
  saveQuizVerseUser(
    {
      name: "Student",
      educationLevel: "undergraduate",
      course: "Computer Science / CSE",
      quizHistory: [],
      subjectProgress: {},
      stats: { completedQuizzes: 0, averageScore: 0, highestScore: 0, rank: "N/A" },
      mistakes,
    },
    userId,
  );
}

beforeEach(() => {
  localStorage.clear();
  remoteMistakesByUser.clear();
  remoteOnline = true;
  setActiveQuizVerseUserId(null);
});

test("1. Mistake deleted on Device A does not reappear after Device B synchronizes", () => {
  const q1 = makeMistake("q-deleted-on-a");
  const q2 = makeMistake("q-still-active");

  // Device B has stale localStorage cache containing both q1 and q2, and an empty sync queue.
  const staleDeviceBLocal = { [q1.id]: q1, [q2.id]: q2 };
  // Device A already synced deletion of q1, so remote authoritative state has only q2.
  const authoritativeRemote = [q2];

  const merged = mergeRemoteMistakesWithLocal(authoritativeRemote, staleDeviceBLocal, [], {
    remoteAuthoritative: true,
  });

  assert.equal(merged[q1.id], undefined, "Deleted mistake q1 must not reappear on Device B");
  assert.ok(merged[q2.id], "Existing remote mistake q2 must remain");
});

test("2. Clear All on Device A does not allow old mistakes to reappear on Device B", () => {
  const q1 = makeMistake("q-old-1");
  const q2 = makeMistake("q-old-2");
  const staleDeviceBLocal = { [q1.id]: q1, [q2.id]: q2 };

  // Remote returned empty array after Device A synced Clear All.
  const merged = mergeRemoteMistakesWithLocal([], staleDeviceBLocal, [], {
    remoteAuthoritative: true,
  });

  assert.deepEqual(merged, {}, "Clear All on Device A must clear stale local mistakes on Device B");
});

test("3. New offline mistake remains visible locally and synchronizes after reconnection", async () => {
  seedLocalUser(USER_A, {});
  remoteOnline = false;

  recordMistakes(
    [
      {
        id: "q-offline-new",
        question: "Offline question?",
        options: ["X", "Y"],
        correctIndex: 1,
        answer: "Y",
        difficulty: "Easy",
      },
    ],
    [0],
    { subject: "Physics", userId: USER_A },
  );

  // While offline, fetch fails, so queue retains the pending upsert and UI merges with remote=[] if needed:
  const pendingQueue = getSyncQueue(USER_A);
  assert.equal(pendingQueue.length, 1);

  const mergedWhilePending = mergeRemoteMistakesWithLocal([], {}, pendingQueue, {
    remoteAuthoritative: true,
  });
  assert.ok(mergedWhilePending["q-offline-new"], "Pending offline mistake must remain visible");

  // Reconnect and process queue:
  remoteOnline = true;
  const syncRes = await processSyncQueue(USER_A);
  assert.equal(syncRes.ok, true);
  assert.equal(getSyncQueue(USER_A).length, 0);

  const remoteAfterSync = remoteMistakesByUser.get(USER_A);
  assert.equal(remoteAfterSync.length, 1);
  assert.equal(remoteAfterSync[0].id, "q-offline-new");
});

test("4. Pending upserts, deletions, and Clear All are overlaid in FIFO order on authoritative remote fetches", () => {
  const r1 = makeMistake("q-1");
  const r2 = makeMistake("q-2");
  const r3 = makeMistake("q-3");
  const localNew = makeMistake("q-4", "2026-12-12T10:00:00.000Z");

  // Case A: delete r1, upsert q4 on top of remote [r1, r2, r3]
  enqueueMistakeDeleteSync(USER_A, ["q-1"]);
  enqueueMistakeUpsertSync(USER_A, [localNew]);
  const queueA = getSyncQueue(USER_A);

  const mergedA = mergeRemoteMistakesWithLocal([r1, r2, r3], { "q-stale": makeMistake("q-stale") }, queueA, {
    remoteAuthoritative: true,
  });

  assert.equal(mergedA["q-1"], undefined);
  assert.equal(mergedA["q-stale"], undefined);
  assert.ok(mergedA["q-2"]);
  assert.ok(mergedA["q-3"]);
  assert.ok(mergedA["q-4"]);

  // Case B: Clear All followed by a new offline mistake q-5
  localStorage.clear();
  enqueueMistakeClearSync(USER_A);
  const q5 = makeMistake("q-5", "2026-12-13T10:00:00.000Z");
  enqueueMistakeUpsertSync(USER_A, [q5]);
  const queueB = getSyncQueue(USER_A);

  const mergedB = mergeRemoteMistakesWithLocal([r1, r2], { [r3.id]: r3 }, queueB, {
    remoteAuthoritative: true,
  });
  assert.deepEqual(Object.keys(mergedB), ["q-5"]);
});

test("5. Failed/incomplete remote fetch does not drop local mistakes when remoteAuthoritative is false or remote is null", () => {
  const localOnly = makeMistake("q-local-preserved");
  const mergedNull = mergeRemoteMistakesWithLocal(null, { [localOnly.id]: localOnly }, []);
  assert.ok(mergedNull[localOnly.id], "Null remote must not wipe local mistakes");

  const mergedNonAuth = mergeRemoteMistakesWithLocal([], { [localOnly.id]: localOnly }, [], {
    remoteAuthoritative: false,
  });
  assert.ok(
    mergedNonAuth[localOnly.id],
    "Failed/incomplete remote fetch marked non-authoritative must preserve local mistakes",
  );
});

test("6 & 7. Online listener triggers sync for current authenticated user and cleans up on account change/unmount", () => {
  function createMockWindow() {
    const listeners = new Map();
    return {
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type).add(fn);
      },
      removeEventListener(type, fn) {
        listeners.get(type)?.delete(fn);
      },
      dispatch(type) {
        for (const fn of listeners.get(type) || []) fn();
      },
      listenerCount(type) {
        return listeners.get(type)?.size || 0;
      },
    };
  }

  const win = createMockWindow();
  let activeUser = USER_A;
  const triggeredFor = [];

  const cleanupA = registerOnlineSyncListener(win, {
    userId: USER_A,
    shouldSync: (id) => activeUser === id,
    onOnline: (id) => triggeredFor.push(id),
  });

  assert.equal(win.listenerCount("online"), 1);
  win.dispatch("online");
  assert.deepEqual(triggeredFor, [USER_A]);

  // Simulate account switch to USER_B: cleanup old listener, register new listener for USER_B
  cleanupA();
  assert.equal(win.listenerCount("online"), 0);

  activeUser = USER_B;
  const cleanupB = registerOnlineSyncListener(win, {
    userId: USER_B,
    shouldSync: (id) => activeUser === id,
    onOnline: (id) => triggeredFor.push(id),
  });

  assert.equal(win.listenerCount("online"), 1);
  win.dispatch("online");
  assert.deepEqual(triggeredFor, [USER_A, USER_B]);

  // Simulate unmount: cleanup removes listener completely
  cleanupB();
  assert.equal(win.listenerCount("online"), 0);
  win.dispatch("online");
  assert.deepEqual(triggeredFor, [USER_A, USER_B]);
});

test("8 & 9. Corrupted queue entry preserves valid pending operations, quarantines malformed entry, and stays user-scoped", async () => {
  const validAttempt1 = {
    id: generateCryptographicUuid(),
    subject: "Mathematics",
    difficulty: "Easy",
    correctCount: 9,
    totalQuestions: 10,
    score: 90,
    completedAt: "2026-12-13T10:00:00.000Z",
  };
  const validAttempt2 = {
    id: generateCryptographicUuid(),
    subject: "Physics",
    difficulty: "Medium",
    correctCount: 7,
    totalQuestions: 10,
    score: 70,
    completedAt: "2026-12-13T10:05:00.000Z",
  };
  const userBAttempt = {
    id: generateCryptographicUuid(),
    subject: "Chemistry",
    difficulty: "Easy",
    correctCount: 8,
    totalQuestions: 10,
    score: 80,
    completedAt: "2026-12-13T10:06:00.000Z",
  };

  enqueueQuizAttemptSync(USER_A, validAttempt1);
  enqueueQuizAttemptSync(USER_A, validAttempt2);
  enqueueQuizAttemptSync(USER_B, userBAttempt);

  // Inject one malformed entry and one cross-user entry into USER_A's queue array.
  const keyA = getQuizVerseSyncQueueKey(USER_A);
  const existingA = JSON.parse(localStorage.getItem(keyA));
  localStorage.setItem(
    keyA,
    JSON.stringify([
      existingA[0],
      { operationId: "bad-op", type: "quiz_attempt", userId: USER_A, payload: { id: "not-a-uuid" } },
      { operationId: "wrong-user", type: "quiz_attempt", userId: USER_B, payload: userBAttempt },
      existingA[1],
    ]),
  );

  // Strict read still throws without silent mutation.
  assert.throws(() => getSyncQueue(USER_A), (err) => err.code === "SYNC_QUEUE_CORRUPTED" && err.canAutoRepair === true);

  // Recovery preserves both valid operations in FIFO order and quarantines only malformed entries for USER_A.
  const recovery = recoverSyncQueue(USER_A, { allowQuarantineUnreadable: false });
  assert.equal(recovery.ok, true);
  assert.equal(recovery.repaired, true);
  assert.equal(recovery.recoveredCount, 2);
  assert.equal(recovery.quarantinedCount, 2);

  const repairedA = getSyncQueue(USER_A);
  assert.equal(repairedA.length, 2);
  assert.equal(repairedA[0].payload.id, validAttempt1.id);
  assert.equal(repairedA[1].payload.id, validAttempt2.id);

  const quarantineA = getQuarantinedSyncQueue(USER_A);
  assert.equal(quarantineA.length, 2);

  // USER_B's queue and quarantine remain completely unaffected.
  assert.equal(getSyncQueue(USER_B).length, 1);
  assert.equal(localStorage.getItem(getQuizVerseCorruptedQueueKey(USER_B)), null);

  // Enqueuing a new operation and syncing USER_A now succeeds cleanly.
  const syncA = await processSyncQueue(USER_A);
  assert.equal(syncA.ok, true);
  assert.equal(syncA.processedCount, 2);
  assert.equal(getSyncQueue(USER_B).length, 1);
});

test("9b. Unparseable queue JSON is not silently cleared until explicit recovery is requested", () => {
  const keyA = getQuizVerseSyncQueueKey(USER_A);
  localStorage.setItem(keyA, "{corrupted-json");

  const autoAttempt = recoverSyncQueue(USER_A, { allowQuarantineUnreadable: false });
  assert.equal(autoAttempt.ok, false);
  assert.equal(autoAttempt.unrecoverable, true);
  assert.equal(localStorage.getItem(keyA), "{corrupted-json", "Unreadable queue must not be silently wiped");

  const controlled = recoverSyncQueue(USER_A, { allowQuarantineUnreadable: true });
  assert.equal(controlled.ok, true);
  assert.equal(controlled.quarantinedCount, 1);
  assert.deepEqual(getSyncQueue(USER_A), []);
  assert.equal(getQuarantinedSyncQueue(USER_A)[0].raw, "{corrupted-json");
});
