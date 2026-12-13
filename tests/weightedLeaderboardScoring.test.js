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

const dbAttempts = new Map();
const dbLeaderboard = new Map();
let simulateOffline = false;

const {
  calculateWeightedPoints,
  getDifficultyMultiplier,
  normalizeQuizDifficulty,
} = await import("../src/lib/quizScoring.js");

function recomputeMockLeaderboard(userId) {
  const attempts = Array.from(dbAttempts.values()).filter((a) => a.user_id === userId);
  const quizzes_taken = attempts.length;
  const avg_score =
    quizzes_taken > 0
      ? Math.round(attempts.reduce((sum, a) => sum + a.score, 0) / quizzes_taken)
      : 0;
  const highest_score =
    quizzes_taken > 0 ? Math.max(...attempts.map((a) => a.score)) : 0;
  const total_points = attempts.reduce((sum, a) => sum + a.points_earned, 0);

  dbLeaderboard.set(userId, {
    user_id: userId,
    display_name: `Student ${userId.slice(0, 4)}`,
    course_label: "CSE",
    avatar_url: null,
    quizzes_taken,
    avg_score,
    highest_score,
    total_points,
  });
}

await mock.module("../src/lib/supabaseClient.js", {
  exports: {
    isSupabaseConfigured: true,
    supabase: {
      from(table) {
        if (table === "quiz_attempts") {
          let insertRow = null;
          const filters = {};
          const builder = {
            insert(payload) {
              insertRow = payload;
              return builder;
            },
            select() {
              return builder;
            },
            eq(col, val) {
              filters[col] = val;
              return builder;
            },
            order() {
              return builder;
            },
            async single() {
              if (simulateOffline) {
                throw new Error("Network offline");
              }
              if (dbAttempts.has(insertRow.id)) {
                return { data: null, error: { code: "23505", message: "duplicate key value" } };
              }
              const normalizedDifficulty = normalizeQuizDifficulty(insertRow.difficulty);
              if (!normalizedDifficulty) {
                return {
                  data: null,
                  error: { code: "23514", message: "check constraint quiz_attempts_difficulty_check" },
                };
              }
              const computedScore = Math.round(
                (insertRow.correct_count / insertRow.total_questions) * 100,
              );
              const stored = {
                ...insertRow,
                difficulty: normalizedDifficulty,
                score: computedScore,
                points_earned: calculateWeightedPoints(computedScore, normalizedDifficulty),
              };
              dbAttempts.set(insertRow.id, stored);
              recomputeMockLeaderboard(insertRow.user_id);
              return { data: stored, error: null };
            },
            async maybeSingle() {
              if (simulateOffline) {
                throw new Error("Network offline");
              }
              const found = dbAttempts.get(filters.id) || null;
              if (found && (!filters.user_id || found.user_id === filters.user_id)) {
                return { data: found, error: null };
              }
              return { data: null, error: null };
            },
          };
          return builder;
        }

        if (table === "leaderboard_stats") {
          const builder = {
            select() {
              return builder;
            },
            order() {
              return builder;
            },
            then(resolve) {
              resolve({
                data: Array.from(dbLeaderboard.values()),
                error: null,
              });
            },
          };
          return builder;
        }

        if (table === "user_mistakes") {
          return {
            upsert(rows) {
              return {
                async select() {
                  if (simulateOffline) throw new Error("Network offline");
                  return { data: rows, error: null };
                },
              };
            },
          };
        }

        throw new Error(`Unexpected table: ${table}`);
      },
    },
  },
});

const {
  computeStatsAndProgress,
  getQuizVerseUser,
  recordQuizAttempt,
  saveQuizVerseUser,
  setActiveQuizVerseUserId,
} = await import("../src/data/profile.js");
const { enqueueQuizAttemptSync, getSyncQueue, processSyncQueue } = await import(
  "../src/data/syncQueue.js"
);
const { insertQuizAttempt, mapAttemptToDbRow } = await import("../src/lib/quizService.js");
const {
  compareLeaderboardEntries,
  fetchLeaderboardStats,
  getUserRankFromLeaderboard,
} = await import("../src/lib/leaderboardService.js");
const { gradeQuizLocally, saveQuizSubmission } = await import(
  "../src/pages/quiz/quizSubmission.js"
);

const USER_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const USER_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";
const USER_C = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";

beforeEach(() => {
  localStorage.clear();
  dbAttempts.clear();
  dbLeaderboard.clear();
  simulateOffline = false;
  setActiveQuizVerseUserId(null);
});

test("1. Difficulty multipliers apply 1.0x (Easy), 1.5x (Medium), and 2.0x (Hard) for partial and perfect scores", () => {
  assert.equal(getDifficultyMultiplier("Easy"), 1.0);
  assert.equal(getDifficultyMultiplier("Medium"), 1.5);
  assert.equal(getDifficultyMultiplier("Hard"), 2.0);
  assert.equal(getDifficultyMultiplier("  easy "), 1.0);
  assert.equal(getDifficultyMultiplier("MEDIUM"), 1.5);
  assert.equal(getDifficultyMultiplier("hard"), 2.0);

  // Prompt examples: 80% score
  assert.equal(calculateWeightedPoints(80, "Easy"), 80);
  assert.equal(calculateWeightedPoints(80, "Medium"), 120);
  assert.equal(calculateWeightedPoints(80, "Hard"), 160);

  // Perfect scores (100%)
  assert.equal(calculateWeightedPoints(100, "Easy"), 100);
  assert.equal(calculateWeightedPoints(100, "Medium"), 150);
  assert.equal(calculateWeightedPoints(100, "Hard"), 200);

  // Zero and odd partial scores (half-up rounding matches PostgreSQL round(numeric))
  assert.equal(calculateWeightedPoints(0, "Easy"), 0);
  assert.equal(calculateWeightedPoints(0, "Medium"), 0);
  assert.equal(calculateWeightedPoints(0, "Hard"), 0);
  assert.equal(calculateWeightedPoints(75, "Medium"), 113);
  assert.equal(calculateWeightedPoints(75, "Hard"), 150);
});

test("2. Quiz percentage score, counts, and stats remain unweighted while points reflect difficulty", () => {
  setActiveQuizVerseUserId(USER_A);
  saveQuizVerseUser({ name: "Alice", quizHistory: [], mistakes: {} }, USER_A);

  const questions = Array.from({ length: 5 }, (_, idx) => ({
    id: `q-${idx}`,
    question: `Q${idx}?`,
    options: ["A", "B"],
    correctIndex: 0,
    answer: "A",
    difficulty: "hard",
  }));
  // 4 out of 5 correct = 80%
  const answers = [0, 0, 0, 0, 1];

  const graded = gradeQuizLocally(questions, answers, "Hard");
  assert.deepEqual(graded, {
    correctCount: 4,
    totalQuestions: 5,
    percentageScore: 80,
    pointsEarned: 160,
  });

  const sub = saveQuizSubmission({
    capturedUserId: USER_A,
    currentAuthUserId: USER_A,
    subject: "Physics",
    difficulty: "Hard",
    questions,
    answers,
    attemptId: "11111111-1111-4111-8111-111111111111",
  });

  assert.equal(sub.saved, true);
  assert.equal(sub.attempt.score, 80);
  assert.equal(sub.attempt.correctCount, 4);
  assert.equal(sub.attempt.totalQuestions, 5);
  assert.equal(sub.attempt.pointsEarned, 160);

  const profile = getQuizVerseUser(USER_A);
  const { subjectProgress, stats } = computeStatsAndProgress(profile.quizHistory);
  assert.equal(subjectProgress.Physics, 80);
  assert.equal(stats.averageScore, 80);
  assert.equal(stats.highestScore, 80);
});

test("3. Invalid or unknown difficulty values are handled safely without crashes or NaN", async () => {
  assert.equal(normalizeQuizDifficulty(null), "");
  assert.equal(normalizeQuizDifficulty(undefined), "");
  assert.equal(normalizeQuizDifficulty("Extreme"), "");
  assert.equal(normalizeQuizDifficulty("constructor"), "");

  assert.equal(getDifficultyMultiplier(null), 1.0);
  assert.equal(getDifficultyMultiplier(123), 1.0);
  assert.equal(getDifficultyMultiplier("Extreme"), 1.0);
  assert.equal(getDifficultyMultiplier("toString"), 1.0);
  assert.equal(calculateWeightedPoints(80, "Extreme"), 80);
  assert.equal(calculateWeightedPoints(NaN, "Hard"), 0);

  assert.throws(
    () =>
      mapAttemptToDbRow(USER_A, {
        id: "22222222-2222-4222-8222-222222222222",
        subject: "Physics",
        difficulty: "Extreme",
        correctCount: 8,
        totalQuestions: 10,
      }),
    /Unsupported quiz difficulty/,
  );

  assert.throws(
    () =>
      enqueueQuizAttemptSync(USER_A, {
        id: "22222222-2222-4222-8222-222222222222",
        subject: "Physics",
        difficulty: "unknown",
        correctCount: 8,
        totalQuestions: 10,
        completedAt: new Date().toISOString(),
      }),
    /valid difficulty/i,
  );

  const res = await insertQuizAttempt(USER_A, {
    id: "22222222-2222-4222-8222-222222222222",
    subject: "Physics",
    difficulty: "Extreme",
    correctCount: 8,
    totalQuestions: 10,
  });
  assert.ok(res.error);
  assert.equal(res.error.retryable, false);
});

test("4. Offline queued attempts across Easy/Medium/Hard receive weighted points on sync without duplicates", async () => {
  setActiveQuizVerseUserId(USER_A);
  saveQuizVerseUser({ name: "Alice", quizHistory: [], mistakes: {} }, USER_A);
  simulateOffline = true;

  const ids = {
    easy: "11111111-1111-4111-8111-000000000001",
    medium: "11111111-1111-4111-8111-000000000002",
    hard: "11111111-1111-4111-8111-000000000003",
  };

  recordQuizAttempt("Math", "easy", 80, {
    id: ids.easy,
    userId: USER_A,
    correctCount: 8,
    totalQuestions: 10,
  });
  recordQuizAttempt("Math", "Medium", 80, {
    id: ids.medium,
    userId: USER_A,
    correctCount: 8,
    totalQuestions: 10,
  });
  recordQuizAttempt("Math", "HARD", 80, {
    id: ids.hard,
    userId: USER_A,
    correctCount: 8,
    totalQuestions: 10,
  });

  assert.equal(getSyncQueue(USER_A).length, 3);

  // Reconnect and sync
  simulateOffline = false;
  const syncResult = await processSyncQueue(USER_A);
  assert.equal(syncResult.ok, true);
  assert.equal(syncResult.processedCount, 3);
  assert.equal(getSyncQueue(USER_A).length, 0);

  assert.equal(dbAttempts.get(ids.easy).points_earned, 80);
  assert.equal(dbAttempts.get(ids.medium).points_earned, 120);
  assert.equal(dbAttempts.get(ids.hard).points_earned, 160);
  assert.equal(dbLeaderboard.get(USER_A).total_points, 360);
  assert.equal(dbLeaderboard.get(USER_A).avg_score, 80);

  // Repeated sync / re-insert of same attempt must not award duplicate points
  const dup = await insertQuizAttempt(USER_A, {
    id: ids.hard,
    subject: "Math",
    difficulty: "Hard",
    correctCount: 8,
    totalQuestions: 10,
    completedAt: new Date().toISOString(),
  });
  assert.equal(dup.error, null);
  assert.equal(dup.data.pointsEarned, 160);
  assert.equal(dbAttempts.size, 3);
  assert.equal(dbLeaderboard.get(USER_A).total_points, 360);
});

test("5. Leaderboard ranking, tie-breaking, and Profile rank calculation stay consistent with weighted points", async () => {
  // User A: 1 Hard quiz at 80% -> 160 pts, avg 80%
  await insertQuizAttempt(USER_A, {
    id: "33333333-3333-4333-8333-000000000001",
    subject: "Physics",
    difficulty: "Hard",
    correctCount: 8,
    totalQuestions: 10,
  });

  // User B: 2 Easy quizzes at 80% -> 80 + 80 = 160 pts (ties User A on points & avgScore, wins on quizzesTaken!)
  await insertQuizAttempt(USER_B, {
    id: "33333333-3333-4333-8333-000000000002",
    subject: "Physics",
    difficulty: "Easy",
    correctCount: 8,
    totalQuestions: 10,
  });
  await insertQuizAttempt(USER_B, {
    id: "33333333-3333-4333-8333-000000000003",
    subject: "Physics",
    difficulty: "Easy",
    correctCount: 8,
    totalQuestions: 10,
  });

  // User C: 1 Medium quiz at 80% -> 120 pts, avg 80%
  await insertQuizAttempt(USER_C, {
    id: "33333333-3333-4333-8333-000000000004",
    subject: "Physics",
    difficulty: "Medium",
    correctCount: 8,
    totalQuestions: 10,
  });

  const { data: leaderboard, error } = await fetchLeaderboardStats();
  assert.equal(error, null);
  assert.deepEqual(
    leaderboard.map((e) => ({ userId: e.userId, totalPoints: e.totalPoints, avgScore: e.avgScore })),
    [
      { userId: USER_B, totalPoints: 160, avgScore: 80 },
      { userId: USER_A, totalPoints: 160, avgScore: 80 },
      { userId: USER_C, totalPoints: 120, avgScore: 80 },
    ],
  );

  // Verify Profile rank matches Leaderboard order for each user
  assert.equal(getUserRankFromLeaderboard(leaderboard, USER_B).rank, 1);
  assert.equal(getUserRankFromLeaderboard(leaderboard, USER_A).rank, 2);
  assert.equal(getUserRankFromLeaderboard(leaderboard, USER_C).rank, 3);
  assert.equal(compareLeaderboardEntries(leaderboard[0], leaderboard[1]) < 0, true);
});
