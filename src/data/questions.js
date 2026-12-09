import { fallbackQuestions } from "./fallbackQuestions.js";
import { slugify } from "./curriculum.js";

export async function loadQuestionBank(subject) {
  try {
    const module = await import(`./questionBanks/${slugify(subject)}.js`);
    return module.default;
  } catch {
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

export function getQuestionsForQuiz(bank, subject, difficulty) {
  const level = difficulty.toLowerCase();
  const pool = bank.filter((question) => question.difficulty.toLowerCase() === level);
  if (!pool.length) return fallbackQuestions(subject);

  const storageKey = "recent_questions_" + slugify(subject) + "_" + level;
  let recentIds = [];
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved)) recentIds = saved;
  } catch {
    // A damaged history should still allow a new quiz.
  }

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
    return { ...question, options, correctIndex: options.indexOf(question.answer) };
  });
}
