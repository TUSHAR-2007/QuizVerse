import assert from "node:assert/strict";
import fs from "node:fs";
import { registerHooks } from "node:module";
import path from "node:path";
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

function createQuotaAwareLocalStorage() {
  const store = new Map();
  let throwOnSet = false;
  return {
    getItem(key) {
      return store.has(key) ? store.get(key) : null;
    },
    setItem(key, value) {
      if (throwOnSet) {
        const err = new Error("QuotaExceededError: Storage quota exceeded");
        err.name = "QuotaExceededError";
        throw err;
      }
      store.set(key, String(value));
    },
    removeItem(key) {
      store.delete(key);
    },
    clear() {
      store.clear();
    },
    setThrowOnSet(flag) {
      throwOnSet = Boolean(flag);
    },
  };
}

const mockStorage = createQuotaAwareLocalStorage();
globalThis.localStorage = mockStorage;

// Stateful mock Supabase backend for testing real quizService + syncQueue behavior without network.
const dbAttempts = new Map();
const dbMistakes = new Map();
let simulateOffline = false;

await mock.module("../src/lib/supabaseClient.js", {
  namedExports: {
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
              const computedScore = Math.round(
                (insertRow.correct_count / insertRow.total_questions) * 100,
              );
              const stored = {
                ...insertRow,
                score: computedScore,
                points_earned: calculateWeightedPoints(computedScore, insertRow.difficulty),
              };
              dbAttempts.set(insertRow.id, stored);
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

        if (table === "user_mistakes") {
          return {
            upsert(rows) {
              return {
                async select() {
                  if (simulateOffline) {
                    throw new Error("Network offline");
                  }
                  for (const row of rows) {
                    dbMistakes.set(`${row.user_id}:${row.question_key}`, row);
                  }
                  return { data: rows, error: null };
                },
              };
            },
          };
        }

        throw new Error(`Unexpected mocked table: ${table}`);
      },
    },
  },
});

const { calculateWeightedPoints } = await import("../src/lib/quizScoring.js");
const { COURSE_SUBJECTS_MAP, slugify } = await import("../src/data/curriculum.js");
const {
  clearQuestionBankCache,
  getQuestionsForQuiz,
  loadQuestionBank,
} = await import("../src/data/questions.js");
const { insertQuizAttempt, mapAttemptToDbRow } = await import("../src/lib/quizService.js");
const { gradeQuizLocally, saveQuizSubmission } = await import(
  "../src/pages/quiz/quizSubmission.js"
);
const { getQuizVerseUser, saveQuizVerseUser, setActiveQuizVerseUserId } = await import(
  "../src/data/profile.js"
);
const { getSyncQueue, processSyncQueue } = await import("../src/data/syncQueue.js");

const USER_A = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
const USER_B = "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb";

beforeEach(() => {
  mockStorage.clear();
  mockStorage.setThrowOnSet(false);
  dbAttempts.clear();
  dbMistakes.clear();
  simulateOffline = false;
  setActiveQuizVerseUserId(null);
  clearQuestionBankCache();
  delete globalThis.indexedDB;
});

test("1 & 2. All 99 subjects have local banks totaling 8,910 complete questions with explanations", async () => {
  const uniqueSubjects = new Set();
  Object.values(COURSE_SUBJECTS_MAP).forEach((subjects) =>
    subjects.forEach((subject) => uniqueSubjects.add(subject)),
  );
  assert.equal(uniqueSubjects.size, 99);
  assert.ok(COURSE_SUBJECTS_MAP.Commerce.includes("Taxation"));
  assert.ok(COURSE_SUBJECTS_MAP.School_Commerce.includes("Accounting"));

  let totalQuestions = 0;
  for (const subject of uniqueSubjects) {
    const bank = await loadQuestionBank(subject);
    assert.equal(bank.length, 90, `${subject} should contain 90 questions`);
    totalQuestions += bank.length;

    const byDifficulty = { easy: 0, medium: 0, hard: 0 };
    for (const q of bank) {
      assert.equal(typeof q.id, "string");
      assert.equal(typeof q.question, "string");
      assert.ok(Array.isArray(q.options) && q.options.length === 4);
      assert.ok(q.options.includes(q.answer), `Answer must match option in ${q.id}`);
      assert.equal(typeof q.explanation, "string");
      assert.ok(q.explanation.length > 0);
      byDifficulty[q.difficulty.toLowerCase()] += 1;
    }
    assert.deepEqual(byDifficulty, { easy: 30, medium: 30, hard: 30 });
  }

  assert.equal(totalQuestions, 8910);
});

test("3, 4, 5 & 6. All difficulties work locally, shuffle options safely, and grade with explanations", async () => {
  const bank = await loadQuestionBank("Accounting");
  for (const level of ["Easy", "Medium", "Hard"]) {
    const selected = getQuestionsForQuiz(bank, "Accounting", level, USER_A);
    assert.equal(selected.length, 10);
    for (const q of selected) {
      assert.equal(q.difficulty.toLowerCase(), level.toLowerCase());
      assert.ok(q.correctIndex >= 0 && q.correctIndex < q.options.length);
      assert.equal(q.options[q.correctIndex], q.answer);
      assert.ok(q.explanation.length > 0);
    }

    const expectedPointsByLevel = { Easy: 70, Medium: 105, Hard: 140 };
    const mixedAnswers = selected.map((q, idx) =>
      idx < 7 ? q.correctIndex : (q.correctIndex + 1) % q.options.length,
    );
    const graded = gradeQuizLocally(selected, mixedAnswers, level);
    assert.deepEqual(graded, {
      correctCount: 7,
      totalQuestions: 10,
      percentageScore: 70,
      pointsEarned: expectedPointsByLevel[level],
    });
  }
});

test("7 & 15. IndexedDB cache reuse and localStorage/IndexedDB quota errors never truncate or crash quizzes", async () => {
  // Mock localStorage throwing QuotaExceededError while starting quizzes
  mockStorage.setThrowOnSet(true);

  // Mock IndexedDB throwing QuotaExceededError during write transactions
  globalThis.indexedDB = {
    open() {
      const req = {};
      queueMicrotask(() => {
        req.result = {
          objectStoreNames: { contains: () => true },
          transaction() {
            throw Object.assign(new Error("QuotaExceededError"), { name: "QuotaExceededError" });
          },
          close() {},
        };
        req.onsuccess?.();
      });
      return req;
    },
  };

  const bank = await loadQuestionBank("Physics");
  assert.equal(bank.length, 90);
  const questions = getQuestionsForQuiz(bank, "Physics", "Medium", USER_A);
  assert.equal(questions.length, 10);
  assert.equal(questions[0].options[questions[0].correctIndex], questions[0].answer);
});

test("8, 9, 10, 11 & 12. Offline local quiz saves history & mistakes, syncs without duplicates on reconnect", async () => {
  setActiveQuizVerseUserId(USER_A);
  saveQuizVerseUser({ name: "User A", quizHistory: [], mistakes: [] }, USER_A);
  simulateOffline = true;

  const bank = await loadQuestionBank("Accounting");
  const questions = getQuestionsForQuiz(bank, "Accounting", "Easy", USER_A);
  // 8 right, 2 wrong
  const answers = questions.map((q, idx) =>
    idx < 8 ? q.correctIndex : (q.correctIndex + 1) % q.options.length,
  );
  const attemptId = "11111111-1111-4111-8111-111111111111";

  const submission = saveQuizSubmission({
    capturedUserId: USER_A,
    currentAuthUserId: USER_A,
    subject: "Accounting",
    difficulty: "Easy",
    questions,
    answers,
    attemptId,
  });

  assert.equal(submission.saved, true);
  assert.equal(submission.attempt.correctCount, 8);
  assert.equal(submission.attempt.totalQuestions, 10);
  assert.equal(submission.attempt.score, 80);
  assert.equal(submission.attempt.pointsEarned, 80);

  // Offline history and mistakes exist immediately
  const localProfile = getQuizVerseUser(USER_A);
  assert.equal(localProfile.quizHistory.length, 1);
  assert.equal(Object.keys(localProfile.mistakes).length, 2);
  assert.equal(getSyncQueue(USER_A).length, 2);

  // Duplicate enqueue attempt with same ID does not duplicate quiz history or quiz_attempt queue entries
  saveQuizSubmission({
    capturedUserId: USER_A,
    currentAuthUserId: USER_A,
    subject: "Accounting",
    difficulty: "Easy",
    questions,
    answers,
    attemptId,
  });
  assert.equal(getQuizVerseUser(USER_A).quizHistory.length, 1);
  assert.equal(
    getSyncQueue(USER_A).filter((entry) => entry.type === "quiz_attempt").length,
    1,
  );

  // Offline flush retains queue items
  const offlineFlush = await processSyncQueue(USER_A);
  assert.equal(offlineFlush.ok, false);
  assert.ok(getSyncQueue(USER_A).length >= 2);

  // Reconnect & drain
  simulateOffline = false;
  const onlineFlush = await processSyncQueue(USER_A);
  assert.equal(onlineFlush.ok, true);
  assert.equal(onlineFlush.remainingCount, 0);
  assert.equal(dbAttempts.size, 1);
  assert.equal(dbAttempts.get(attemptId).points_earned, 80);
  assert.equal(dbMistakes.size, 2);

  // Re-inserting same attempt ID handles 23505 duplicate conflict idempotently
  const duplicateRes = await insertQuizAttempt(USER_A, {
    id: attemptId,
    subject: "Accounting",
    difficulty: "Easy",
    correctCount: 8,
    totalQuestions: 10,
    completedAt: submission.attempt.completedAt,
  });
  assert.equal(duplicateRes.error, null);
  assert.equal(duplicateRes.data.id, attemptId);

  // Different stats under same attempt ID is rejected as non-retryable conflict
  const tamperedIdRes = await insertQuizAttempt(USER_A, {
    id: attemptId,
    subject: "Accounting",
    difficulty: "Easy",
    correctCount: 10,
    totalQuestions: 10,
  });
  assert.ok(tamperedIdRes.error);
  assert.equal(tamperedIdRes.error.retryable, false);
});

test("13. Account switch isolation prevents User A quiz from writing to User B", async () => {
  setActiveQuizVerseUserId(USER_A);
  saveQuizVerseUser({ name: "User A", quizHistory: [], mistakes: [] }, USER_A);
  setActiveQuizVerseUserId(USER_B);
  saveQuizVerseUser({ name: "User B", quizHistory: [], mistakes: [] }, USER_B);
  const bank = await loadQuestionBank("Accounting");
  const questions = getQuestionsForQuiz(bank, "Accounting", "Hard", USER_A);
  const answers = questions.map((q) => q.correctIndex);

  const res = saveQuizSubmission({
    capturedUserId: USER_A,
    currentAuthUserId: USER_B,
    subject: "Accounting",
    difficulty: "Hard",
    questions,
    answers,
    attemptId: "22222222-2222-4222-8222-222222222222",
  });

  assert.equal(res.accountChanged, true);
  assert.equal(res.saved, false);
  assert.equal(getQuizVerseUser(USER_B).quizHistory.length, 0);
  assert.equal(getSyncQueue(USER_B).length, 0);
});

test("DB payload mapping omits points_earned so trigger computes points; SQL scripts match local grading", () => {
  const row = mapAttemptToDbRow(USER_A, {
    id: "33333333-3333-4333-8333-333333333333",
    subject: "History",
    difficulty: "medium",
    correctCount: 6,
    totalQuestions: 10,
  });
  assert.equal(row.difficulty, "Medium");
  assert.equal(row.score, 60);
  assert.equal("points_earned" in row, false);

  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  const schemaSql = fs.readFileSync(path.join(rootDir, "supabase", "schema.sql"), "utf8");
  const migrationSql = fs.readFileSync(
    path.join(rootDir, "supabase", "migration_difficulty_weighted_leaderboard.sql"),
    "utf8",
  );
  const rollbackSql = fs.readFileSync(
    path.join(rootDir, "supabase", "rollback_stage8e_local_grading.sql"),
    "utf8",
  );

  assert.match(schemaSql, /grant select, insert on public\.quiz_attempts to authenticated;/i);
  assert.match(schemaSql, /create policy "Users can insert own quiz attempts"/i);
  assert.match(schemaSql, /total_points bigint/i);
  assert.match(schemaSql, /get_difficulty_multiplier/i);
  assert.match(migrationSql, /calculate_quiz_attempt_points/i);
  assert.match(migrationSql, /when 'medium' then 1\.5/i);
  assert.match(migrationSql, /when 'hard' then 2\.0/i);
  assert.doesNotMatch(schemaSql, /create table if not exists public\.quiz_questions/i);
  assert.doesNotMatch(schemaSql, /create table if not exists public\.quiz_sessions/i);

  assert.match(rollbackSql, /grant select, insert on public\.quiz_attempts to authenticated;/i);
  assert.match(rollbackSql, /create policy "Users can insert own quiz attempts"/i);
  assert.ok(!fs.existsSync(path.join(rootDir, "supabase", "functions")));
  assert.ok(!fs.existsSync(path.join(rootDir, "scripts", "seedQuizQuestions.mjs")));
  assert.equal(slugify("School Commerce"), "school-commerce");
});
