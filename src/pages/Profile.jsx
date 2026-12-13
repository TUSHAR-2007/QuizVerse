import { Link, useNavigate } from "react-router-dom";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { UserContext } from "../context/UserContext";
import { COURSE_SUBJECTS_MAP, capitalize, getCourseKey } from "../data/curriculum";
import { DEFAULT_AVATAR, getQuizVerseUser, saveQuizVerseUser } from "../data/profile";
import {
  fetchLeaderboardStats,
  getUserRankFromLeaderboard,
  subscribeToLeaderboardStats,
} from "../lib/leaderboardService";
import { Progress, LearningProfile } from "./profile/Progress";

function Avatar() {
  const { authUser, user, setUser } = useContext(UserContext);
  const input = useRef(null);
  function savePicture(profilePicture) {
    const current = getQuizVerseUser(authUser?.id);
    if (!current) return;
    const updated = { ...current, profilePicture };
    try {
      saveQuizVerseUser(updated, authUser?.id);
      setUser(updated);
    } catch {
      alert("Could not save your profile picture. Check your browser storage and try again.");
    }
  }
  function upload(event) {
    const file = event.target.files[0];
    event.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      alert("Please select a valid image file (PNG, JPEG, or WEBP).");
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      alert("Selected image is too large. Please select an image smaller than 1.5MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => savePicture(reader.result);
    reader.onerror = () => alert("Could not read this image. Please try another file.");
    reader.readAsDataURL(file);
  }
  return (
    <div className="profile-avatar-wrapper">
      <img
        className="profile-large-avatar"
        id="profile-avatar-circle"
        src={user.profilePicture || DEFAULT_AVATAR}
        alt="User Profile"
        onError={(event) => {
          event.currentTarget.src = DEFAULT_AVATAR;
        }}
      />
      <div className="avatar-controls">
        <button
          id="btn-add-avatar"
          className="avatar-control-btn"
          onClick={() => input.current.click()}
        >
          {user.profilePicture ? "🔄 Change Image" : "📷 Add Image"}
        </button>
        {user.profilePicture && (
          <button
            id="btn-remove-avatar"
            className="avatar-control-btn"
            onClick={() => {
              if (confirm("Are you sure you want to remove your profile image?")) savePicture(null);
            }}
          >
            🗑️ Remove
          </button>
        )}
      </div>
      <input
        ref={input}
        id="avatar-file-input"
        type="file"
        accept="image/png, image/jpeg, image/webp"
        hidden
        onChange={upload}
      />
    </div>
  );
}

export default function Profile() {
  const { authUser, user, signOut, syncStatus } = useContext(UserContext);
  const currentUserId = authUser?.id ?? null;
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [rankState, setRankState] = useState(() => ({
    loading: Boolean(currentUserId),
    rank: null,
    totalUsers: 0,
    error: "",
  }));

  const mountedRef = useRef(true);
  const rankRequestIdRef = useRef(0);
  const activeUserIdRef = useRef(currentUserId);
  const prevSyncStatusRef = useRef(syncStatus);

  activeUserIdRef.current = currentUserId;

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      rankRequestIdRef.current += 1;
    };
  }, []);

  const loadRank = useCallback(
    async ({ silent = false } = {}) => {
      const capturedUserId = currentUserId;
      if (!capturedUserId) {
        setRankState({ loading: false, rank: null, totalUsers: 0, error: "" });
        return;
      }

      const requestId = ++rankRequestIdRef.current;
      if (!silent) {
        setRankState((previous) => ({
          ...previous,
          loading: true,
          error: "",
        }));
      }

      const { data, error: fetchError } = await fetchLeaderboardStats();

      if (
        !mountedRef.current ||
        activeUserIdRef.current !== capturedUserId ||
        rankRequestIdRef.current !== requestId
      ) {
        return;
      }

      if (fetchError) {
        setRankState((previous) => {
          if (silent && previous.rank !== null) {
            return { ...previous, loading: false };
          }
          return {
            loading: false,
            rank: null,
            totalUsers: 0,
            error: fetchError.message || "Could not load rank.",
          };
        });
        return;
      }

      const { rank, totalUsers } = getUserRankFromLeaderboard(data, capturedUserId);
      setRankState({
        loading: false,
        rank,
        totalUsers,
        error: "",
      });
    },
    [currentUserId],
  );

  const loadRankRef = useRef(loadRank);
  loadRankRef.current = loadRank;

  useEffect(() => {
    setRankState({
      loading: Boolean(currentUserId),
      rank: null,
      totalUsers: 0,
      error: "",
    });
    void loadRank({ silent: false });
  }, [currentUserId, loadRank]);

  useEffect(() => {
    if (prevSyncStatusRef.current !== "synced" && syncStatus === "synced" && currentUserId) {
      void loadRankRef.current({ silent: true });
    }
    prevSyncStatusRef.current = syncStatus;
  }, [currentUserId, syncStatus]);

  useEffect(() => {
    if (!currentUserId) return;

    let effectActive = true;
    const unsubscribe = subscribeToLeaderboardStats(currentUserId, {
      onChange: () => {
        if (!effectActive || activeUserIdRef.current !== currentUserId) return;
        void loadRankRef.current({ silent: true });
      },
    });

    return () => {
      effectActive = false;
      unsubscribe();
    };
  }, [currentUserId]);
  const subjects = COURSE_SUBJECTS_MAP[getCourseKey(user)] || [
    "General Knowledge",
    "Logical Reasoning",
  ];
  const program =
    user.educationLevel === "school"
      ? [user.classGroup, user.stream, user.streamSub]
      : [user.course, user.year, user.semester];
  const details = [
    ["Education:", capitalize(user.educationLevel || "Student")],
    ["Program / Class:", program.filter(Boolean).join(" • ") || "Not specified"],
    ["Age:", (user.age || "N/A") + " years old"],
  ];
  async function logout() {
    if (loggingOut) return;
    if (!confirm("Are you sure you want to log out?")) return;
    setLoggingOut(true);
    setLogoutError("");
    try {
      const { error } = await signOut();
      if (error) {
        setLogoutError(error.message || "Could not log out. Please try again.");
        return;
      }
      navigate("/login.html", { replace: true });
    } catch (err) {
      setLogoutError(err?.message || "Could not log out. Please try again.");
    } finally {
      setLoggingOut(false);
    }
  }
  return (
    <main className="container profile-container">
      <Link to="/index.html" className="back-btn">
        ← Back to Home
      </Link>
      <div className="profile-header-card">
        <Avatar />
        <div className="profile-info">
          <h2 className="profile-name">{user.name}</h2>
          {authUser?.email && <p className="profile-email">{authUser.email}</p>}
          <div className="profile-meta-grid">
            {details.map(([label, value]) => (
              <div className="profile-meta-item" key={label}>
                <span className="meta-label">{label}</span>{" "}
                <span className="meta-value">{value}</span>
              </div>
            ))}
          </div>
          <Link to="/login.html?edit=true" className="btn btn-secondary btn-edit-profile">
            ✏️ Edit Profile
          </Link>
          <button
            className="btn btn-secondary btn-logout-profile"
            onClick={logout}
            disabled={loggingOut}
          >
            {loggingOut ? "Logging out..." : "⇥ Log Out"}
          </button>
          {logoutError && (
            <div
              className="validation-alert visible"
              role="alert"
              style={{ marginTop: 14, marginBottom: 0 }}
            >
              <span>⚠️</span>
              <span>{logoutError}</span>
            </div>
          )}
        </div>
      </div>
      <LearningProfile user={user} subjects={subjects} />
      <Progress
        user={user}
        subjects={subjects}
        rankState={rankState}
        onRetryRank={() => void loadRank({ silent: false })}
      />
    </main>
  );
}
