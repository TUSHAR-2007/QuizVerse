export const DIFFICULTY_LABELS = Object.freeze({
  easy: "Easy",
  medium: "Medium",
  hard: "Hard",
});

export const DIFFICULTY_MULTIPLIERS = Object.freeze({
  easy: 1.0,
  medium: 1.5,
  hard: 2.0,
});

/**
 * Normalizes a difficulty string to canonical `"Easy"`, `"Medium"`, or `"Hard"`.
 * Returns `""` when the input is missing or not a supported difficulty label.
 */
export function normalizeQuizDifficulty(value) {
  if (typeof value !== "string") return "";
  const key = value.trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(DIFFICULTY_LABELS, key)
    ? DIFFICULTY_LABELS[key]
    : "";
}

/**
 * Returns the leaderboard difficulty multiplier (`1.0`, `1.5`, or `2.0`).
 * Safely defaults invalid or unknown difficulty values to `1.0`.
 */
export function getDifficultyMultiplier(difficulty) {
  if (typeof difficulty !== "string") return 1.0;
  const key = difficulty.trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(DIFFICULTY_MULTIPLIERS, key)
    ? DIFFICULTY_MULTIPLIERS[key]
    : 1.0;
}

/**
 * Calculates difficulty-weighted leaderboard points from a quiz percentage score (0-100)
 * and difficulty label, matching the Supabase `calculate_quiz_attempt_points()` trigger.
 */
export function calculateWeightedPoints(percentageScore, difficulty) {
  const numericScore = Number(percentageScore);
  if (!Number.isFinite(numericScore)) return 0;
  const clampedScore = Math.max(0, Math.min(100, Math.round(numericScore)));
  return Math.round(clampedScore * getDifficultyMultiplier(difficulty));
}
