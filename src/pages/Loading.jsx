import { useNavigate } from "react-router-dom";
import { useEffect } from "react";

export default function Loading() {
  const navigate = useNavigate();
  useEffect(() => {
    const fade = setTimeout(() => {
      document.body.style.opacity = "0";
    }, 1600);
    const redirect = setTimeout(() => {
      navigate("/index.html");
    }, 2000);
    return () => {
      clearTimeout(fade);
      clearTimeout(redirect);
      document.body.style.opacity = "";
    };
  }, [navigate]);

  return (
    <div className="loading-container">
      <div className="brand-logo">
        Quiz<span className="accent">Verse</span>
      </div>

      <div className="progress-bar-container">
        <div className="progress-bar-fill"></div>
      </div>

      <div className="loading-text">Preparing your quiz experience...</div>
    </div>
  );
}
