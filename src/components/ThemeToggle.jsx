import { useState } from "react";

export default function ThemeToggle() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark-mode"));
  const label = dark ? "Switch to Light Mode" : "Switch to Dark Mode";
  function toggle() {
    document.documentElement.classList.toggle("dark-mode", !dark);
    localStorage.setItem("theme", dark ? "light" : "dark");
    setDark(!dark);
  }
  return (
    <button
      type="button"
      className="theme-toggle-btn"
      aria-label={label}
      title={label}
      onClick={toggle}
    >
      {dark ? "☀️" : "🌙"}
    </button>
  );
}
