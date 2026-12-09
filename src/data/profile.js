export const DEFAULT_AVATAR =
  "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iIzk0QTNCOCIgc3R5bGU9ImJhY2tncm91bmQtY29sb3I6I0UyRThGMDsiPjxwYXRoIGQ9Ik0xMiAxMmMyLjIxIDAgNC0xLjc5IDQtNHMtMS43OS00LTQtNC00IDEuNzktNCA0IDEuNzkgNCA0IDR6bTAgMmMtMi42NyAwLTggMS4zNC04IDR2MmgxNnYtMmMwLTIuNjYtNS4zMy00LTgtNHoiLz48L3N2Zz4=";

export function getQuizVerseUser() {
  try {
    const data = localStorage.getItem("quizVerseUser");
    return data ? JSON.parse(data) : null;
  } catch (e) {
    console.error("Error reading quizVerseUser:", e);
    return null;
  }
}
export function saveQuizVerseUser(user) {
  localStorage.setItem("quizVerseUser", JSON.stringify(user));
}

export function recordQuizAttempt(subjectName, difficulty, score) {
  const user = getQuizVerseUser();
  if (!user) return;

  // Initialize storage arrays if missing (backward compat)
  if (!user.quizHistory) user.quizHistory = [];
  if (!user.subjectProgress) user.subjectProgress = {};

  const attempt = {
    subject: subjectName,
    difficulty: difficulty,
    score: score,
    date: new Date().toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }),
  };

  user.quizHistory.unshift(attempt); // newest first

  // Recalculate subject progress (average of all attempts for that subject)
  const subjectAttempts = user.quizHistory.filter((a) => a.subject === subjectName);
  const avg = Math.round(
    subjectAttempts.reduce((sum, a) => sum + a.score, 0) / subjectAttempts.length,
  );
  user.subjectProgress[subjectName] = avg;

  // Recalculate overall stats
  const allScores = user.quizHistory.map((a) => a.score);
  user.stats = {
    completedQuizzes: user.quizHistory.length,
    averageScore: Math.round(allScores.reduce((s, v) => s + v, 0) / allScores.length),
    highestScore: Math.max(...allScores),
    rank: "N/A", // Rank requires a backend; kept N/A for frontend-only
  };

  saveQuizVerseUser(user);
}
