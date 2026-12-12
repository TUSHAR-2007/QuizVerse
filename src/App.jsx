import { useEffect, useState } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import Layout from "./components/Layout";
import Home from "./pages/Home";
import Categories from "./pages/Categories";
import Difficulty from "./pages/Difficulty";
import Profile from "./pages/Profile";
import Leaderboard from "./pages/Leaderboard";
import Mistakes from "./pages/Mistakes";
import Onboarding from "./pages/Onboarding";
import Loading from "./pages/Loading";
import { getQuizVerseUser } from "./data/profile";
import { getPersonalizedCategories } from "./data/curriculum";
import { pageDetails } from "./data/pageDetails";
import { usePageMotion } from "./hooks/usePageMotion";
import { UserContext } from "./context/UserContext";

export default function App() {
  const { pathname, search } = useLocation();
  // A different subject or page starts a fresh screen. Section links keep its state.
  return <Page key={pathname + search} />;
}

function Page() {
  const { pathname, search, hash } = useLocation();
  const page = pathname.slice(1) || "index.html";
  const [user, setUser] = useState(getQuizVerseUser);
  const [mobile, setMobile] = useState(() => matchMedia("(max-width: 768px)").matches);
  const signedIn = user?.name && localStorage.getItem("quizVerseLoggedIn") === "true";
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
    function refresh() {
      setUser(getQuizVerseUser());
    }
    media.addEventListener("change", resize);
    resize();
    window.addEventListener("pageshow", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      media.removeEventListener("change", resize);
      window.removeEventListener("pageshow", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, []);

  if (page === "load.html") return <Loading />;
  if (page === "login.html") {
    if (signedIn && !editing) return <Navigate to="/index.html" replace />;
    return <Onboarding existing={editing ? user : null} />;
  }
  if (!signedIn) return <Navigate to="/login.html" replace />;

  const categories = getPersonalizedCategories(user);
  const home = <Home categories={categories} mobile={mobile} />;
  return (
    <UserContext.Provider value={{ user, setUser }}>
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
    </UserContext.Provider>
  );
}
