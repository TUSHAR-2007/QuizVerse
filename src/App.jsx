import { useContext, useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import Categories from "./pages/Categories";
import Difficulty from "./pages/Difficulty";
import Profile from "./pages/Profile";
import Leaderboard from "./pages/Leaderboard";
import Mistakes from "./pages/Mistakes";
import Onboarding from "./pages/Onboarding";
import Loading from "./pages/Loading";
import { getPersonalizedCategories } from "./data/curriculum";
import { pageDetails } from "./data/pageDetails";
import { usePageMotion } from "./hooks/usePageMotion";
import { UserContext, UserProvider } from "./context/UserContext";

export default function App() {
  const { pathname, search } = useLocation();
  // A different subject or page starts a fresh screen. Section links keep its state.
  return (
    <UserProvider>
      <Page key={pathname + search} />
    </UserProvider>
  );
}

function AuthLoadingScreen({ message = "Loading your session..." }) {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 12,
        padding: 24,
        backgroundColor: "var(--bg-color)",
        color: "var(--text-muted)",
        fontSize: "0.95rem",
        fontWeight: 500,
      }}
    >
      <div className="brand-logo" style={{ marginBottom: 0, fontSize: "2.2rem" }}>
        Quiz<span className="accent">Verse</span>
      </div>
      <span>{message}</span>
    </div>
  );
}

function ProfileErrorScreen({ onRetry, onSignOut }) {
  const navigate = useNavigate();
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState("");

  async function handleSignOut() {
    if (signingOut) return;
    setSigningOut(true);
    setSignOutError("");
    try {
      const { error } = await onSignOut();
      if (error) {
        setSignOutError("Could not sign out right now. Please try again.");
        return;
      }
      navigate("/login.html", { replace: true });
    } catch {
      setSignOutError("Could not sign out right now. Please try again.");
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <main
      style={{
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: 24,
        backgroundColor: "var(--bg-color)",
      }}
    >
      <div
        className="onboarding-card"
        role="alert"
        style={{ maxWidth: 480, width: "100%", textAlign: "center" }}
      >
        <div className="brand-logo" style={{ marginBottom: 16, fontSize: "2rem" }}>
          Quiz<span className="accent">Verse</span>
        </div>
        <h1 style={{ fontSize: "1.6rem", fontWeight: 700, marginBottom: 10 }}>
          Unable to Load Your Profile
        </h1>
        <p style={{ color: "var(--text-muted)", marginBottom: 24, lineHeight: 1.6 }}>
          QuizVerse could not retrieve your profile from Supabase. Please check your connection and
          try again.
        </p>
        {signOutError && (
          <div className="validation-alert visible" role="alert" style={{ textAlign: "left" }}>
            <span>⚠️</span>
            <span>{signOutError}</span>
          </div>
        )}
        <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
          <button type="button" className="btn btn-primary" onClick={onRetry} disabled={signingOut}>
            Retry
          </button>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleSignOut}
            disabled={signingOut}
          >
            {signingOut ? "Signing Out..." : "Sign Out"}
          </button>
        </div>
      </div>
    </main>
  );
}

function Page() {
  const { pathname, search, hash } = useLocation();
  const page = pathname.slice(1) || "index.html";
  const {
    session,
    user,
    authLoading,
    profileLoading,
    profileError,
    retryProfileLoad,
    signOut,
  } = useContext(UserContext);
  const [mobile, setMobile] = useState(() => matchMedia("(max-width: 768px)").matches);
  const editing = new URLSearchParams(search).get("edit") === "true";
  usePageMotion();

  useEffect(() => {
    const details = pageDetails[page] || pageDetails["index.html"];
    document.title = details.title;
    document.querySelector('meta[name="description"]').content = details.description;
    document.body.classList.toggle("onboarding-page", page === "login.html");
    document.body.classList.toggle("loading-page", page === "load.html");
    return () => document.body.classList.remove("onboarding-page", "loading-page");
  }, [page]);

  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView({ behavior: "instant" });
    else window.scrollTo({ top: 0, behavior: "instant" });
  }, [hash]);

  useEffect(() => {
    const media = matchMedia("(max-width: 768px)");
    function resize() {
      setMobile(media.matches);
    }
    media.addEventListener("change", resize);
    resize();
    return () => {
      media.removeEventListener("change", resize);
    };
  }, []);

  const isAuthenticated = Boolean(session);
  const hasProfile = Boolean(user?.name);

  if (authLoading || (isAuthenticated && profileLoading)) {
    return (
      <AuthLoadingScreen
        message={authLoading ? "Loading your session..." : "Loading your profile..."}
      />
    );
  }

  if (page === "load.html") return <Loading />;

  if (isAuthenticated && !profileLoading && profileError && !hasProfile) {
    return <ProfileErrorScreen onRetry={retryProfileLoad} onSignOut={signOut} />;
  }

  if (page === "login.html") {
    if (isAuthenticated && hasProfile && !editing) {
      return <Navigate to="/index.html" replace />;
    }
    return <Onboarding existing={isAuthenticated && editing ? user : null} />;
  }
  if (!isAuthenticated || !hasProfile) return <Navigate to="/login.html" replace />;

  const categories = getPersonalizedCategories(user);
  const home = <Home categories={categories} mobile={mobile} />;
  return (
    <Layout page={page} categories={categories} mobile={mobile}>
      <Routes>
        <Route path="/" element={home} />
        <Route path="/index.html" element={home} />
        <Route
          path="/categories.html"
          element={<Categories categories={categories} />}
        />
        <Route path="/difficulty.html" element={<Difficulty />} />
        <Route path="/profile.html" element={<Profile />} />
        <Route path="/leaderboard.html" element={<Leaderboard />} />
        <Route path="/mistakes.html" element={<Mistakes />} />
        <Route path="*" element={<Navigate to="/index.html" replace />} />
      </Routes>
    </Layout>
  );
}
