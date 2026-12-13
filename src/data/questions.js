import { fallbackQuestions } from "./fallbackQuestions.js";
import { slugify } from "./curriculum.js";

const QUESTION_CACHE_DB_NAME = "quizVerseQuestionCache";
const QUESTION_CACHE_DB_VERSION = 1;
const QUESTION_CACHE_STORE = "subjectBanks";

const bankMemoryCache = new Map();

function getIndexedDbApi() {
  try {
    if (typeof globalThis !== "undefined" && globalThis.indexedDB) {
      return globalThis.indexedDB;
    }
  } catch {
    // Accessing indexedDB can throw in restricted contexts.
  }
  return null;
}

function openQuestionCacheDb() {
  const idb = getIndexedDbApi();
  if (!idb || typeof idb.open !== "function") {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    try {
      const request = idb.open(QUESTION_CACHE_DB_NAME, QUESTION_CACHE_DB_VERSION);
      request.onupgradeneeded = () => {
        try {
          const db = request.result;
          if (!db.objectStoreNames.contains(QUESTION_CACHE_STORE)) {
            db.createObjectStore(QUESTION_CACHE_STORE, { keyPath: "slug" });
          }
        } catch {
          // Ignore upgrade errors and let onsuccess/onerror handle fallback.
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readBankFromIndexedDB(slug) {
  const db = await openQuestionCacheDb();
  if (!db) return null;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      try {
        db.close();
      } catch {
        // Ignore close failures.
      }
      resolve(value);
    };

    try {
      const tx = db.transaction(QUESTION_CACHE_STORE, "readonly");
      const store = tx.objectStore(QUESTION_CACHE_STORE);
      const req = store.get(slug);
      req.onsuccess = () => {
        const record = req.result;
        finish(Array.isArray(record?.questions) ? record.questions : null);
      };
      req.onerror = () => finish(null);
      tx.onabort = () => finish(null);
      tx.onerror = () => finish(null);
    } catch {
      finish(null);
    }
  });
}

async function writeBankToIndexedDB(slug, subject, questions) {
  if (!Array.isArray(questions) || questions.length === 0) return false;
  const db = await openQuestionCacheDb();
  if (!db) return false;

  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok) => {
      if (settled) return;
      settled = true;
      try {
        db.close();
      } catch {
        // Ignore close failures.
      }
      resolve(ok);
    };

    try {
      const tx = db.transaction(QUESTION_CACHE_STORE, "readwrite");
      const store = tx.objectStore(QUESTION_CACHE_STORE);
      const req = store.put({
        slug,
        subject,
        questions,
        cachedAt: Date.now(),
      });
      req.onerror = () => finish(false);
      tx.oncomplete = () => finish(true);
      tx.onabort = () => finish(false);
      tx.onerror = () => finish(false);
    } catch {
      // Handles QuotaExceededError or security restrictions without truncating questions.
      finish(false);
    }
  });
}

function getRecentStorageKey(subject, difficulty, userId = null) {
  const level = String(difficulty || "easy").toLowerCase();
  const scope = typeof userId === "string" && userId.trim() ? `${userId.trim()}_` : "";
  return `recent_questions_${scope}${slugify(subject)}_${level}`;
}

export function getRecentQuestionIds(subject, difficulty, userId = null) {
  const storageKey = getRecentStorageKey(subject, difficulty, userId);
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    return Array.isArray(saved) ? saved.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

export function recordRecentQuestionIds(subject, difficulty, questions, userId = null) {
  if (!Array.isArray(questions) || questions.length === 0) return;
  const storageKey = getRecentStorageKey(subject, difficulty, userId);
  const existing = getRecentQuestionIds(subject, difficulty, userId);
  const next = [
    ...existing,
    ...questions.map((q) => q?.id).filter((id) => typeof id === "string" && id.trim()),
  ];
  try {
    localStorage.setItem(storageKey, JSON.stringify(next.slice(-30)));
  } catch {
    // Handles browser storage quota errors without breaking the quiz.
  }
}

export function clearQuestionBankCache() {
  bankMemoryCache.clear();
}

/**
 * Loads a subject's complete local question bank (90 questions across Easy/Medium/Hard).
 * Reuses cached questions from memory/IndexedDB and safely ignores storage quota errors.
 */
export async function loadQuestionBank(subject) {
  const slug = slugify(subject);
  if (!slug) return [];

  if (bankMemoryCache.has(slug)) {
    return bankMemoryCache.get(slug);
  }

  try {
    const module = await import(`./questionBanks/${slug}.js`);
    const questions = Array.isArray(module?.default) ? module.default : [];
    if (questions.length > 0) {
      bankMemoryCache.set(slug, questions);
      void writeBankToIndexedDB(slug, subject, questions);
    }
    return questions;
  } catch {
    const cached = await readBankFromIndexedDB(slug);
    if (Array.isArray(cached) && cached.length > 0) {
      bankMemoryCache.set(slug, cached);
      return cached;
    }
    return []; // Use the short practice quiz when a bank is unavailable.
  }
}

function shuffleArray(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getQuestionsForQuiz(bank, subject, difficulty, userId = null) {
  const level = String(difficulty || "easy").toLowerCase();
  const safeBank = Array.isArray(bank) ? bank : [];
  const pool = safeBank.filter(
    (question) => String(question?.difficulty || "").toLowerCase() === level,
  );
  if (!pool.length) {
    return fallbackQuestions(subject).map((question) => ({
      ...question,
      correctIndex: question.correctIndex ?? question.correct,
    }));
  }

  const storageKey = getRecentStorageKey(subject, level, userId);
  let recentIds = getRecentQuestionIds(subject, level, userId);

  let available = pool.filter((question) => !recentIds.includes(question.id));
  if (available.length < 10) {
    available = pool;
    recentIds = [];
  }
  const selected = shuffleArray(available).slice(0, 10);
  const history = [...recentIds, ...selected.map((question) => question.id)];
  const limit = Math.max(10, pool.length - 10);
  try {
    localStorage.setItem(storageKey, JSON.stringify(history.slice(-limit)));
  } catch {
    // The current quiz can still run without saving recent questions.
  }

  return selected.map((question) => {
    const options = shuffleArray(question.options);
    return {
      ...question,
      options,
      correctIndex: options.indexOf(question.answer),
    };
  });
}
