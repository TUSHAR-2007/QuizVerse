import { supabase } from "./supabaseClient";

const LEADERBOARD_COLUMNS =
  "user_id, display_name, course_label, avatar_url, quizzes_taken, avg_score, highest_score, total_points";

let realtimeChannelCounter = 0;

function normalizeString(value, fallback = "") {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function normalizeNonNegativeInt(value) {
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? Math.trunc(value)
    : 0;
}

/**
 * Shared leaderboard comparator matching `idx_leaderboard_stats_ranking`:
 * total_points desc, avg_score desc, quizzes_taken desc, user_id asc.
 */
export function compareLeaderboardEntries(a, b) {
  const pointsDiff = normalizeNonNegativeInt(b?.totalPoints) - normalizeNonNegativeInt(a?.totalPoints);
  if (pointsDiff !== 0) return pointsDiff;

  const avgDiff = normalizeNonNegativeInt(b?.avgScore) - normalizeNonNegativeInt(a?.avgScore);
  if (avgDiff !== 0) return avgDiff;

  const quizzesDiff =
    normalizeNonNegativeInt(b?.quizzesTaken) - normalizeNonNegativeInt(a?.quizzesTaken);
  if (quizzesDiff !== 0) return quizzesDiff;

  const aId = normalizeString(a?.userId).toLowerCase();
  const bId = normalizeString(b?.userId).toLowerCase();
  if (aId < bId) return -1;
  if (aId > bId) return 1;
  return 0;
}

/**
 * Computes the 1-based rank of `userId` using the exact leaderboard sorting order.
 */
export function getUserRankFromLeaderboard(entries, userId) {
  const normalizedUserId = normalizeString(userId).toLowerCase();
  const list = Array.isArray(entries) ? entries.filter((entry) => Boolean(entry?.userId)) : [];
  const sorted = [...list].sort(compareLeaderboardEntries);

  if (!normalizedUserId) {
    return { rank: null, totalUsers: sorted.length, entry: null };
  }

  const index = sorted.findIndex(
    (entry) => normalizeString(entry.userId).toLowerCase() === normalizedUserId,
  );
  if (index < 0) {
    return { rank: null, totalUsers: sorted.length, entry: null };
  }

  return {
    rank: index + 1,
    totalUsers: sorted.length,
    entry: sorted[index],
  };
}

/**
 * Maps a `public.leaderboard_stats` row to the frontend leaderboard entry shape.
 */
export function mapDbLeaderboardRowToApp(row) {
  if (!row || typeof row !== "object") {
    return null;
  }

  const userId = normalizeString(row.user_id);
  if (!userId) {
    return null;
  }

  return {
    userId,
    displayName: normalizeString(row.display_name, "Student"),
    courseLabel: normalizeString(row.course_label, "Student"),
    avatarUrl: normalizeString(row.avatar_url) || null,
    quizzesTaken: normalizeNonNegativeInt(row.quizzes_taken),
    avgScore: Math.min(100, normalizeNonNegativeInt(row.avg_score)),
    highestScore: Math.min(100, normalizeNonNegativeInt(row.highest_score)),
    totalPoints: normalizeNonNegativeInt(row.total_points),
  };
}

/**
 * Fetches leaderboard standings from `public.leaderboard_stats` ordered by:
 * total_points desc, avg_score desc, quizzes_taken desc, user_id asc.
 */
export async function fetchLeaderboardStats() {
  if (!supabase) {
    return {
      data: null,
      error: new Error("Leaderboard service is currently unavailable. Please configure Supabase."),
    };
  }

  try {
    const { data, error } = await supabase
      .from("leaderboard_stats")
      .select(LEADERBOARD_COLUMNS)
      .order("total_points", { ascending: false })
      .order("avg_score", { ascending: false })
      .order("quizzes_taken", { ascending: false })
      .order("user_id", { ascending: true });

    if (error) {
      return {
        data: null,
        error: new Error("Could not load the leaderboard right now. Please try again."),
      };
    }

    const mapped = Array.isArray(data)
      ? data.map(mapDbLeaderboardRowToApp).filter(Boolean).sort(compareLeaderboardEntries)
      : [];

    return {
      data: mapped,
      error: null,
    };
  } catch {
    return {
      data: null,
      error: new Error("Network error while loading the leaderboard. Please try again."),
    };
  }
}

/**
 * Subscribes to INSERT, UPDATE, and DELETE changes on `public.leaderboard_stats`.
 * Returns an idempotent unsubscribe callback and handles connection errors safely.
 */
export function subscribeToLeaderboardStats(userId, { onChange, onStatusChange } = {}) {
  const normalizedUserId = normalizeString(userId);
  if (!normalizedUserId || !supabase || typeof supabase.channel !== "function") {
    onStatusChange?.("unavailable");
    return () => {};
  }

  let cleanedUp = false;
  let channel = null;

  const cleanup = () => {
    if (cleanedUp) return;
    cleanedUp = true;
    if (channel && typeof supabase.removeChannel === "function") {
      try {
        void Promise.resolve(supabase.removeChannel(channel)).catch(() => {});
      } catch {
        // Ignore cleanup errors on unmount or account switch.
      }
    }
    channel = null;
  };

  try {
    realtimeChannelCounter += 1;
    const channelName = `leaderboard_stats_${normalizedUserId}_${realtimeChannelCounter}`;

    channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "leaderboard_stats",
        },
        (payload) => {
          if (cleanedUp) return;
          if (typeof onChange === "function") {
            onChange(payload);
          }
        },
      )
      .subscribe((status, err) => {
        if (cleanedUp) return;
        if (status === "SUBSCRIBED") {
          onStatusChange?.("subscribed");
        } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
          onStatusChange?.("error", err);
          cleanup();
        } else if (status === "CLOSED") {
          onStatusChange?.("closed");
        }
      });
  } catch (error) {
    onStatusChange?.("error", error);
    cleanup();
    return () => {};
  }

  return cleanup;
}
