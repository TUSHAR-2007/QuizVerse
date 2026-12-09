import { Link } from "react-router-dom";
export default function Footer() {
  return (
    <footer className="footer" id="footer">
      <div className="container footer-container">
        <div className="footer-col">
          <Link className="logo footer-logo" to="/index.html">
            Quiz<span className="logo-accent">Verse</span>
          </Link>
          <p className="footer-desc">
            An interactive online quiz platform designed for students to practice and excel.
          </p>
        </div>
        <div className="footer-col">
          <h4>Quick Links</h4>
          <div className="footer-links">
            <Link to="/index.html">Home</Link>
            <Link to="/categories.html">Categories</Link>
            <Link to="/leaderboard.html">Leaderboard</Link>
            <Link to="/index.html#stats">About</Link>
            <a href="#footer">Contact</a>
          </div>
        </div>
        <div className="footer-col">
          <h4>Connect</h4>
          <div className="social-links">
            <a href="#">GitHub</a>
            <a href="#">LinkedIn</a>
            <a href="#">Instagram</a>
          </div>
        </div>
      </div>
      <div className="footer-bottom">
        <p>© 2026 QuizVerse. All Rights Reserved.</p>
      </div>
    </footer>
  );
}
