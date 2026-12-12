import { Link, useLocation } from "react-router-dom";
import { useContext, useEffect, useRef, useState } from "react";
import { UserContext } from "../context/UserContext";
import { DEFAULT_AVATAR } from "../data/profile";
import SubjectSearch, { subjectUrl } from "./SubjectSearch";
import ThemeToggle from "./ThemeToggle";
import Footer from "./Footer";

const links = [
  ["Home", "index.html"],
  ["Categories", "categories.html"],
  ["Leaderboard", "leaderboard.html"],
  ["My Mistakes", "mistakes.html"],
  ["About", "index.html#stats"],
  ["Contact", "#footer"],
];
function Brand({ className }) {
  return (
    <Link to="/index.html" className={className}>
      Quiz<span className="logo-accent">Verse</span>
    </Link>
  );
}

export default function Layout({ page, categories, mobile, children }) {
  const { user } = useContext(UserContext);
  const { pathname, search } = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const menu = useRef(null);
  const hamburger = useRef(null);
  const mobileHome = mobile && page === "index.html";
  const current = new URLSearchParams(search).get("category")?.toLowerCase();
  const activeLink = page === "difficulty.html" ? "categories.html" : page;

  useEffect(() => {
    document.body.classList.toggle("sidebar-open", sidebarOpen);
    return () => document.body.classList.remove("sidebar-open");
  }, [sidebarOpen]);
  useEffect(() => {
    function outside(event) {
      if (!menu.current.contains(event.target) && !hamburger.current.contains(event.target))
        setMenuOpen(false);
    }
    if (menuOpen) document.addEventListener("click", outside);
    return () => document.removeEventListener("click", outside);
  }, [menuOpen]);

  return (
    <>
      <div className="page-layout">
        <aside className="sidebar">
          <div className="sidebar-header">
            <Brand className="sidebar-logo" />
            <p className="sidebar-subtitle">Quiz Categories</p>
            <button
              className="sidebar-close-btn"
              aria-label="Close subjects"
              onClick={() => setSidebarOpen(false)}
            >
              ✕
            </button>
          </div>
          <div className="sidebar-menu">
            {categories.slice(0, 8).map((subject) => (
              <Link
                key={subject.id}
                className={
                  "sidebar-item" + (subject.name.toLowerCase() === current ? " active" : "")
                }
                to={subjectUrl(subject.name)}
              >
                <span className="sidebar-icon">{subject.icon}</span>
                <span className="sidebar-label">{subject.name}</span>
              </Link>
            ))}
          </div>
        </aside>
        <div className="main-content">
          <header className="header">
            <nav className="navbar">
              <button
                ref={hamburger}
                className="nav-hamburger"
                aria-label="Toggle navigation"
                aria-expanded={menuOpen}
                onClick={() => setMenuOpen(!menuOpen)}
              >
                {menuOpen ? "✕" : "☰"}
              </button>
              <Brand className="logo" />
              <div ref={menu} className={"nav-menu" + (menuOpen ? " active" : "")}>
                {links.map(([label, href]) => (
                  <Link
                    key={label}
                    to={href === "#footer" ? { pathname, search, hash: "#footer" } : "/" + href}
                    className={"nav-link" + (href === activeLink ? " active" : "")}
                    onClick={() => setMenuOpen(false)}
                  >
                    {label}
                  </Link>
                ))}
              </div>
              {!mobileHome && <SubjectSearch categories={categories} />}
              <div className="nav-user-control">
                <ThemeToggle />
                <span className="nav-user-name">{user.name}</span>
                <Link
                  to="/profile.html"
                  className="user-profile-icon"
                  title={user.name + " — View Profile"}
                >
                  <img
                    className="nav-avatar-img"
                    src={user.profilePicture || DEFAULT_AVATAR}
                    alt="User Profile"
                    onError={(event) => {
                      event.currentTarget.src = DEFAULT_AVATAR;
                    }}
                  />
                </Link>
              </div>
            </nav>
          </header>
          {mobileHome && (
            <section className="mobile-search-quiz-section">
              <SubjectSearch categories={categories} />
              <div className="hero-buttons">
                <Link to="/categories.html" className="btn btn-primary">
                  Start Quiz
                </Link>
              </div>
            </section>
          )}
          {children}
          <Footer />
        </div>
      </div>
      <div
        className={"sidebar-backdrop" + (sidebarOpen ? " visible" : "")}
        onClick={() => setSidebarOpen(false)}
      />
      <button
        className="sidebar-fab"
        title="Open Quiz Subjects"
        aria-expanded={sidebarOpen}
        onClick={() => setSidebarOpen(!sidebarOpen)}
      >
        📚
      </button>
    </>
  );
}
