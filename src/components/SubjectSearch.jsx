import { Link } from "react-router-dom";
import { useState } from "react";

export function subjectUrl(name) {
  return "/difficulty.html?category=" + encodeURIComponent(name);
}

export default function SubjectSearch({ categories }) {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);
  const term = query.trim().toLowerCase();
  const matches = categories.filter((subject) => subject.name.toLowerCase().includes(term));
  return (
    <div
      className="nav-search-container"
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
    >
      <div className="search-input-wrap">
        <span aria-hidden="true">🔍</span>
        <input
          id="nav-subject-search"
          aria-label="Search subjects"
          placeholder="Search subjects..."
          autoComplete="off"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") event.target.blur();
          }}
        />
      </div>
      {focused && term && (
        <div id="nav-search-dropdown">
          {matches.length === 0 && <div className="search-empty">No subjects found.</div>}
          {matches.map((subject) => (
            <Link className="search-dropdown-item" key={subject.id} to={subjectUrl(subject.name)}>
              <span>{subject.icon}</span>
              <span>{subject.name}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
