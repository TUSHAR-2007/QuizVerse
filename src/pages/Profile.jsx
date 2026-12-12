import { Link, useNavigate } from "react-router-dom";
import { useContext, useRef } from "react";
import { UserContext } from "../context/UserContext";
import { COURSE_SUBJECTS_MAP, capitalize, getCourseKey } from "../data/curriculum";
import { DEFAULT_AVATAR, getQuizVerseUser, saveQuizVerseUser } from "../data/profile";
import { Progress, LearningProfile } from "./profile/Progress";

function Avatar() {
  const { user, setUser } = useContext(UserContext);
  const input = useRef(null);
  function savePicture(profilePicture) {
    const current = getQuizVerseUser();
    if (!current) return;
    const updated = { ...current, profilePicture };
    try {
      saveQuizVerseUser(updated);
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
  const { user } = useContext(UserContext);
  const navigate = useNavigate();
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
  function logout() {
    if (!confirm("Are you sure you want to log out?")) return;
    localStorage.removeItem("quizVerseLoggedIn");
    navigate("/login.html");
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
          <p className="profile-email">
            {user.name.toLowerCase().replace(/\s+/g, ".")}@quizverse.edu
          </p>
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
          <button className="btn btn-secondary btn-logout-profile" onClick={logout}>
            ⇥ Log Out
          </button>
        </div>
      </div>
      <LearningProfile user={user} subjects={subjects} />
      <Progress user={user} subjects={subjects} />
    </main>
  );
}
