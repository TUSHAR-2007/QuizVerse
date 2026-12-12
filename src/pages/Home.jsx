import { useContext } from "react";
import { UserContext } from "../context/UserContext";
import { Link } from "react-router-dom";
import { CategoryGrid, MoreCategories } from "../components/CategoryGrid";
import { capitalize } from "../data/curriculum";
import { Features, Stats, Testimonials, CallToAction } from "./HomeSections";

function greeting(user) {
  const goals = (user.goals || []).join(" ").toLowerCase();
  if (user.educationLevel === "school")
    return "Ready to strengthen your school concepts and ace your next examination?";
  if (goals.includes("placement"))
    return "Let's sharpen your technical skills and get you placement-ready.";
  if (goals.includes("coding")) return "Level up your programming and algorithmic thinking today.";
  if (goals.includes("exam")) return "Let's get you exam-ready with focused practice quizzes.";
  return "Challenge yourself with interactive quizzes tailored to your academic profile.";
}

export default function Home({ categories, mobile }) {
  const { user } = useContext(UserContext);
  const course =
    user.course ||
    user.stream ||
    user.classGroup ||
    capitalize(user.educationLevel || "Personalized");
  return (
    <>
      {mobile && <Features />}
      <section className="hero" id="home">
        <div className="container hero-container">
          <div className="hero-content">
            <h1 className="hero-title">
              Welcome back, <span className="logo-accent">{user.name}</span>! 👋
            </h1>
            <p className="hero-description">{greeting(user)}</p>
            {!mobile && (
              <div className="hero-buttons">
                <Link to="/categories.html" className="btn btn-primary">
                  Start Quiz
                </Link>
              </div>
            )}
          </div>
          <div className="hero-image-box">
            <img
              src="images/hero-illustration.png"
              alt="Student studying on laptop"
              className="hero-img"
            />
          </div>
        </div>
      </section>
      {!mobile && <Features />}
      <section
        id="recommended-section"
        className="features-section"
        style={{ borderTop: "1px solid var(--light-gray)" }}
      >
        <div className="container">
          <div className="section-title-box">
            <h2>Recommended for You</h2>
            <p>
              Curated for <strong>{course}</strong> students based on your learning profile.
            </p>
          </div>
          <CategoryGrid subjects={categories.slice(0, 6)} />
          <MoreCategories subjects={categories.slice(6)} home />
        </div>
      </section>
      <Stats />
      <Testimonials />
      <CallToAction />
    </>
  );
}
