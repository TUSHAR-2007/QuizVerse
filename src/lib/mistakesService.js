import { supabase } from "./supabaseClient";

const ALLOWED_DIFFICULTIES = new Set(["", "easy", "medium", "hard"]);

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function normalizeUserId(userId) {
  return typeof userId === "string" && userId.trim() ? userId.trim() : "";
}

function normalizeString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeExactText(value) {
  return typeof value === "string" ? value : "";
}

function normalizeDifficulty(value) {
  const normalized = normalizeString(value).toLowerCase();
  if (!ALLOWED_DIFFICULTIES.has(normalized)) {
    throw new Error(`Unsupported mistake difficulty: "${normalizeString(value)}".`);
  }
  return normalized;
}

function normalizeOptions(value) {
  if (value === undefined || value === null) {
    return [];
  }
  if (!Array.isArray(value)) {
    throw new Error("Mistake options must be an array.");
  }
  return value.map((option) => (typeof option === "string" ? option : String(option ?? "")));
}

function normalizeWrongCount(value) {
  if (value === undefined || value === null) {
    return 1;
  }
  if (!Number.isInteger(value) || value < 1) {
    throw new Error("Wrong count must be a whole number of at least 1.");
  }
  return value;
}

function normalizeTimestamp(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }
  const timestamp = value instanceof Date ? value.getTime() : Date.parse(String(value));
  if (Number.isNaN(timestamp)) {
    throw new Error("Mistake timestamp is invalid.");
  }
  return new Date(timestamp).toISOString();
}

/**
 * Maps a frontend mistake object to a normalized `public.user_mistakes` row payload.
 * Maps `mistake.id` to `question_key` (never the DB UUID) and omits `created_at`/`updated_at`.
 */
export function mapMistakeToDbRow(userId, mistake) {
  const authenticatedUserId = normalizeUserId(userId);
  if (!authenticatedUserId) {
    throw new Error("Authenticated user ID is required to map mistake.");
  }

  if (!isPlainObject(mistake)) {
    throw new Error("Mistake record must be an object.");
  }

  const providedUserId = normalizeUserId(mistake.userId ?? mistake.user_id);
  if (providedUserId && providedUserId !== authenticatedUserId) {
    throw new Error("Mistake user ID does not match the authenticated user.");
  }

  const questionKey = normalizeString(
    mistake.questionKey ?? mistake.question_key ?? mistake.id,
  );
  if (!questionKey) {
    throw new Error("Question key is required and cannot be empty.");
  }

  const question = normalizeString(mistake.question);
  if (!question) {
    throw new Error("Question text is required and cannot be empty.");
  }

  const options = normalizeOptions(mistake.options);
  const difficulty = normalizeDifficulty(mistake.difficulty);
  const wrongCount = normalizeWrongCount(mistake.wrongCount ?? mistake.wrong_count);
  const lastWrong =
    normalizeTimestamp(mistake.lastWrong ?? mistake.last_wrong) ?? new Date().toISOString();

  return {
    user_id: authenticatedUserId,
    question_key: questionKey,
    subject: normalizeString(mistake.subject),
    difficulty,
    question,
    options,
    correct_answer: normalizeExactText(
      mistake.answer ?? mistake.correctAnswer ?? mistake.correct_answer,
    ),
    your_answer: normalizeExactText(mistake.yourAnswer ?? mistake.your_answer),
    explanation: normalizeString(mistake.explanation),
    wrong_count: wrongCount,
    last_wrong: lastWrong,
  };
}

/**
 * Maps a `public.user_mistakes` database row back to the frontend mistake shape.
 * Uses `question_key` as the frontend `id`, not the database UUID primary key.
 */
export function mapDbMistakeToApp(row) {
  if (!row || typeof row !== "object") {
    return null;
  }

  const questionKey = normalizeString(row.question_key);
  if (!questionKey) {
    return null;
  }

  let lastWrong = new Date().toISOString();
  if (row.last_wrong) {
    const parsed = Date.parse(String(row.last_wrong));
    if (!Number.isNaN(parsed)) {
      lastWrong = new Date(parsed).toISOString();
    }
  }

  return {
    id: questionKey,
    subject: normalizeString(row.subject),
    difficulty: normalizeString(row.difficulty),
    question: normalizeString(row.question),
    options: Array.isArray(row.options) ? [...row.options] : [],
    answer: normalizeExactText(row.correct_answer),
    yourAnswer: normalizeExactText(row.your_answer),
    explanation: normalizeString(row.explanation),
    wrongCount:
      typeof row.wrong_count === "number" && Number.isInteger(row.wrong_count) && row.wrong_count >= 1
        ? row.wrong_count
        : 1,
    lastWrong,
  };
}

/**
 * Upserts user mistake records by `(user_id, question_key)`.
 */
export async function upsertUserMistakes(userId, mistakes) {
  const normalizedUserId = normalizeUserId(userId);
  if (!normalizedUserId) {
    return {
      data: null,
      error: new Error("Cannot save mistakes without an authenticated user ID."),
    };
  }

  if (!Array.isArray(mistakes)) {
    return {
      data: null,
      error: new Error("Mistakes payload must be an array."),
    };
  }

  if (mistakes.length === 0) {
    return {
      data: [],
      error: null,
    };
  }

  if (!supabase) {
    return {
      data: null,
      error: new Error("Mistakes service is currently unavailable. Please configure Supabase."),
    };
  }

  let deduplicatedRows;
  try {
    const byKey = new Map();
    for (const mistake of mistakes) {
      const mapped = mapMistakeToDbRow(normalizedUserId, mistake);
      byKey.set(mapped.question_key, mapped);
    }
    deduplicatedRows = Array.from(byKey.values());
  } catch (validationError) {
    return {
      data: null,
      error:
        validationError instanceof Error
          ? validationError
          : new Error("Mistake data failed validation."),
    };
  }

  try {
    const { data, error } = await supabase
      .from("user_mistakes")
      .upsert(deduplicatedRows, { onConflict: "user_id,question_key" })
      .select("*");

    if (error) {
      return {
        data: null,
        error: new Error("Could not save your mistakes right now. Please try again."),
      };
    }

    const mapped = Array.isArray(data) ? data.map(mapDbMistakeToApp).filter(Boolean) : [];
    return {
      data: mapped,
      error: null,
    };
  } catch {
    return {
      data: null,
      error: new Error("Network error while saving your mistakes. Please try again."),
    };
  }
}

/**
 * Fetches all mistakes belonging to the authenticated user, ordered by `last_wrong` descending.
 */
export async function fetchUserMistakes(userId) {
  const normalizedUserId = normalizeUserId(userId);
  if (!normalizedUserId) {
    return {
      data: null,
      error: new Error("Cannot fetch mistakes without an authenticated user ID."),
    };
  }

  if (!supabase) {
    return {
      data: null,
      error: new Error("Mistakes service is currently unavailable. Please configure Supabase."),
    };
  }

  try {
    const { data, error } = await supabase
      .from("user_mistakes")
      .select("*")
      .eq("user_id", normalizedUserId)
      .order("last_wrong", { ascending: false });

    if (error) {
      return {
        data: null,
        error: new Error("Could not load your mistakes right now. Please try again."),
      };
    }

    const mapped = Array.isArray(data) ? data.map(mapDbMistakeToApp).filter(Boolean) : [];
    return {
      data: mapped,
      error: null,
    };
  } catch {
    return {
      data: null,
      error: new Error("Network error while loading your mistakes. Please try again."),
    };
  }
}

/**
 * Deletes only the specified user's mistakes matching `questionKeys`.
 */
export async function deleteUserMistakesByKeys(userId, questionKeys) {
  const normalizedUserId = normalizeUserId(userId);
  if (!normalizedUserId) {
    return {
      data: null,
      error: new Error("Cannot delete mistakes without an authenticated user ID."),
    };
  }

  if (!Array.isArray(questionKeys)) {
    return {
      data: null,
      error: new Error("Question keys must be an array."),
    };
  }

  const normalizedKeys = Array.from(
    new Set(
      questionKeys
        .filter((key) => typeof key === "string")
        .map((key) => key.trim())
        .filter(Boolean),
    ),
  );

  if (normalizedKeys.length === 0) {
    return {
      data: [],
      error: null,
    };
  }

  if (!supabase) {
    return {
      data: null,
      error: new Error("Mistakes service is currently unavailable. Please configure Supabase."),
    };
  }

  try {
    const { data, error } = await supabase
      .from("user_mistakes")
      .delete()
      .eq("user_id", normalizedUserId)
      .in("question_key", normalizedKeys)
      .select("*");

    if (error) {
      return {
        data: null,
        error: new Error("Could not remove mastered mistakes right now. Please try again."),
      };
    }

    const mapped = Array.isArray(data) ? data.map(mapDbMistakeToApp).filter(Boolean) : [];
    return {
      data: mapped,
      error: null,
    };
  } catch {
    return {
      data: null,
      error: new Error("Network error while removing mastered mistakes. Please try again."),
    };
  }
}

/**
 * Deletes all mistakes belonging to the specified user.
 */
export async function clearAllUserMistakes(userId) {
  const normalizedUserId = normalizeUserId(userId);
  if (!normalizedUserId) {
    return {
      data: null,
      error: new Error("Cannot clear mistakes without an authenticated user ID."),
    };
  }

  if (!supabase) {
    return {
      data: null,
      error: new Error("Mistakes service is currently unavailable. Please configure Supabase."),
    };
  }

  try {
    const { data, error } = await supabase
      .from("user_mistakes")
      .delete()
      .eq("user_id", normalizedUserId)
      .select("*");

    if (error) {
      return {
        data: null,
        error: new Error("Could not clear your mistakes right now. Please try again."),
      };
    }

    const mapped = Array.isArray(data) ? data.map(mapDbMistakeToApp).filter(Boolean) : [];
    return {
      data: mapped,
      error: null,
    };
  } catch {
    return {
      data: null,
      error: new Error("Network error while clearing your mistakes. Please try again."),
    };
  }
}
