import { useContext } from "react";
import { UserContext } from "../context/UserContext";
import { Link } from "react-router-dom";
import { CategoryGrid, MoreCategories } from "../components/CategoryGrid";

function CategoryHeading({ title, badge }) {
  return (
    <div className="category-group-heading">
      <h3>{title}</h3>
      <span className="badge-profile-pill">{badge}</span>
    </div>
  );
}

export default function Categories({ categories }) {
  const { user } = useContext(UserContext);
  const complete = user.course || user.stream || user.classGroup || user.educationLevel;
  if (!complete)
    return (
      <div className="container categories-page-container">
        <div className="section-title-box">
          <h2>Categories</h2>
          <p>Explore subjects and test your knowledge.</p>
        </div>
        <div className="category-selection-card incomplete-profile">
          <div style={{ fontSize: "3.5rem" }}>🎓</div>
          <h3>Learning Profile Incomplete</h3>
          <p>Please complete your learning profile to see subjects relevant to you.</p>
          <Link to="/login.html?edit=true" className="btn btn-primary">
            Complete Setup
          </Link>
        </div>
      </div>
    );
  return (
    <div className="container categories-page-container">
      <Link to="/index.html" className="back-btn">
        ← Back to Home
      </Link>
      <div className="section-title-box">
        <h2>Explore Quiz Categories</h2>
        <p>Select a category to choose your difficulty level and start a quiz.</p>
      </div>
      <div className="categories-dynamic-wrapper">
        <div style={{ marginBottom: 48 }}>
          <CategoryHeading title="🎯 Recommended for You" badge="Based on Profile" />
          <CategoryGrid subjects={categories.slice(0, 6)} />
        </div>
        {categories.length > 6 && (
          <div>
            <CategoryHeading title="🌐 Additional Categories" badge="Explore More" />
            <MoreCategories subjects={categories.slice(6)} />
          </div>
        )}
      </div>
    </div>
  );
}
