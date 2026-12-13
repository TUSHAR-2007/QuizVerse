import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { UserContext } from "../context/UserContext";
import { DEFAULT_AVATAR } from "../data/profile";
import {
  fetchLeaderboardStats,
  subscribeToLeaderboardStats,
} from "../lib/leaderboardService";

const TOP_RANK_BADGES = ["🥇", "🥈", "🥉"];

export default function Leaderboard() {
  const { authUser } = useContext(UserContext);
  const currentUserId = authUser?.id ?? null;

  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshError, setRefreshError] = useState("");

  const mountedRef = useRef(true);
  const requestIdRef = useRef(0);
  const activeUserIdRef = useRef(currentUserId);
  const entriesRef = useRef(entries);

  activeUserIdRef.current = currentUserId;
  entriesRef.current = entries;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      requestIdRef.current += 1;
    };
  }, []);

  const loadLeaderboard = useCallback(
    async ({ background = false } = {}) => {
      const capturedUserId = currentUserId;
      if (!capturedUserId) {
        setEntries([]);
        setError("");
        setRefreshError("");
        setLoading(false);
        return;
      }

      const requestId = ++requestIdRef.current;
      if (!background) {
        setLoading(true);
        setError("");
      }
      setRefreshError("");

      const { data, error: fetchError } = await fetchLeaderboardStats();

      if (
        !mountedRef.current ||
        activeUserIdRef.current !== capturedUserId ||
        requestIdRef.current !== requestId
      ) {
        return;
      }

      if (fetchError) {
        if (background && entriesRef.current.length > 0) {
          setRefreshError("Could not refresh leaderboard right now. Showing last loaded standings.");
          return;
        }
        setError(
          fetchError.message || "Could not load the leaderboard right now. Please try again.",
        );
        setLoading(false);
        return;
      }

      setEntries(Array.isArray(data) ? data : []);
      setError("");
      setRefreshError("");
      setLoading(false);
    },
    [currentUserId],
  );

  const loadLeaderboardRef = useRef(loadLeaderboard);
  loadLeaderboardRef.current = loadLeaderboard;

  useEffect(() => {
    void loadLeaderboard({ background: false });
  }, [loadLeaderboard]);

  useEffect(() => {
    if (!currentUserId) {
      return;
    }

    let effectActive = true;

    const unsubscribe = subscribeToLeaderboardStats(currentUserId, {
      onChange: () => {
        if (!effectActive || activeUserIdRef.current !== currentUserId) return;
        void loadLeaderboardRef.current({ background: true });
      },
    });

    return () => {
      effectActive = false;
      unsubscribe();
    };
  }, [currentUserId]);

  return (
    <div className="container leaderboard-container">
      <Link className="back-btn" to="/index.html">
        ← Back to Home
      </Link>
      <div className="section-title-box">
        <h2>Student Leaderboard</h2>
        <p>Recognizing top performers across all quiz categories in QuizVerse.</p>
      </div>
      {refreshError && (
        <div className="leaderboard-refresh-note" role="status">
          ⚠️ {refreshError}
        </div>
      )}
      <div className="leaderboard-table-card">
        {loading ? (
          <div className="leaderboard-state" role="status" aria-live="polite">
            <p>Loading leaderboard...</p>
          </div>
        ) : error ? (
          <div className="leaderboard-state leaderboard-state-error" role="alert">
            <p>⚠️ {error}</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => void loadLeaderboard({ background: false })}
            >
              Retry
            </button>
          </div>
        ) : entries.length === 0 ? (
          <div className="leaderboard-state">
            <div className="leaderboard-empty-icon">🏆</div>
            <h3>No leaderboard records yet</h3>
            <p>Complete a quiz to earn points and appear on the leaderboard.</p>
            <Link to="/categories.html" className="btn btn-primary">
              Take a Quiz
            </Link>
          </div>
        ) : (
          <table className="leaderboard-table">
            <thead>
              <tr>
                <th>Rank</th>
                <th>Student</th>
                <th>Quizzes Taken</th>
                <th>Avg Score</th>
                <th>Total Points</th>
              </tr>
            </thead>
            <tbody>
              {entries.map((entry, index) => {
                const isCurrentUser = Boolean(currentUserId && entry.userId === currentUserId);
                const rankLabel = index < 3 ? TOP_RANK_BADGES[index] : `#${index + 1}`;
                const avatarSrc = entry.avatarUrl || DEFAULT_AVATAR;

                return (
                  <tr
                    key={entry.userId}
                    className={isCurrentUser ? "leaderboard-row-current" : undefined}
                  >
                    <td>
                      <span
                        className={index < 3 ? `rank-badge rank-badge-${index + 1}` : "rank-number"}
                      >
                        {rankLabel}
                      </span>
                    </td>
                    <td>
                      <div className="leaderboard-user">
                        <img
                          className="leaderboard-avatar"
                          src={avatarSrc}
                          alt={entry.displayName}
                          onError={(event) => {
                            event.currentTarget.src = DEFAULT_AVATAR;
                          }}
                        />
                        <div>
                          <div className="leaderboard-name">
                            {entry.displayName}
                            {isCurrentUser && <span className="leaderboard-you-badge">You</span>}
                          </div>
                          <div className="leaderboard-course">{entry.courseLabel}</div>
                        </div>
                      </div>
                    </td>
                    <td>{entry.quizzesTaken.toLocaleString()}</td>
                    <td>{entry.avgScore}%</td>
                    <td>
                      <span className="score-highlight">
                        {entry.totalPoints.toLocaleString()} pts
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
