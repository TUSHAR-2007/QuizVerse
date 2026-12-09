import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import "./styles/global.css";
import "./styles/onboarding.css";
import "./styles/motion.css";
import "./styles/layout.css";
import "./styles/quiz.css";
import "./styles/profile.css";
import "./styles/loading.css";

// All page URLs are siblings, including when QuizVerse is hosted in a subfolder.
const basePath = new URL(".", window.location.href).pathname;

createRoot(document.getElementById("root")).render(
  <BrowserRouter basename={basePath}>
    <App />
  </BrowserRouter>,
);
