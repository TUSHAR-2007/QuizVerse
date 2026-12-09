import { Link } from "react-router-dom";
import { DEFAULT_AVATAR } from "../data/profile";

export function Features() {
  return (
    <section className="features-section" id="features">
      <div className="container">
        <div className="section-title-box">
          <h2>Why Choose QuizVerse?</h2>
          <p>
            Simple and effective features designed to make learning enjoyable for every student.
          </p>
        </div>
        <div className="features-grid">
          <div className="feature-card">
            <div className="feature-icon">⚡</div>
            <h3>Instant Results</h3>
            <p>Get immediate score feedback right after completing every quiz attempt.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">⏱️</div>
            <h3>Timed Quiz</h3>
            <p>Improve your speed and time management with countdown timers for questions.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">📚</div>
            <h3>Many Categories</h3>
            <p>Access a wide variety of subjects curated for students across all programs.</p>
          </div>
          <div className="feature-card">
            <div className="feature-icon">📱</div>
            <h3>Easy to Use</h3>
            <p>Clean, mobile-friendly interface designed for effortless study sessions.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Stats() {
  return (
    <section className="stats-section" id="stats">
      <div className="container">
        <div className="stats-grid">
          <div className="stat-card">
            <h3 className="stat-number">500+</h3>
            <p className="stat-label">Quizzes</p>
          </div>
          <div className="stat-card">
            <h3 className="stat-number">1000+</h3>
            <p className="stat-label">Students</p>
          </div>
          <div className="stat-card">
            <h3 className="stat-number">40+</h3>
            <p className="stat-label">Categories</p>
          </div>
          <div className="stat-card">
            <h3 className="stat-number">95%</h3>
            <p className="stat-label">Success Rate</p>
          </div>
        </div>
      </div>
    </section>
  );
}

export function Testimonials() {
  return (
    <section className="testimonials-section">
      <div className="container">
        <div className="section-title-box">
          <h2>What Our Students Say</h2>
          <p>Hear from students across different academic programs who use QuizVerse daily.</p>
        </div>
        <div className="testimonials-grid">
          <div className="testimonial-card">
            <p className="review-text">
              "QuizVerse helped me revise data structures quickly before my placement interviews.
              The timed format is super effective!"
            </p>
            <div className="student-info">
              <img alt="Aarohi Sharma" className="student-img" src={DEFAULT_AVATAR} />
              <div>
                <h4 className="student-name">Aarohi Sharma</h4>
                <p className="student-course">CS Engineering</p>
              </div>
            </div>
          </div>
          <div className="testimonial-card">
            <p className="review-text">
              "The clean interface makes it easy to practice Accounting and Economics questions
              whenever I have free time."
            </p>
            <div className="student-info">
              <img alt="Devansh Mehta" className="student-img" src={DEFAULT_AVATAR} />
              <div>
                <h4 className="student-name">Devansh Mehta</h4>
                <p className="student-course">BBA Student</p>
              </div>
            </div>
          </div>
          <div className="testimonial-card">
            <p className="review-text">
              "Great platform for testing fundamentals. The personalization actually shows subjects
              relevant to my BCA course!"
            </p>
            <div className="student-info">
              <img alt="Ananya Verma" className="student-img" src={DEFAULT_AVATAR} />
              <div>
                <h4 className="student-name">Ananya Verma</h4>
                <p className="student-course">BCA Final Year</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export function CallToAction() {
  return (
    <section className="cta-section">
      <div className="container">
        <div className="cta-box">
          <h2>Ready to Start Learning?</h2>
          <p>Join thousands of students and test your knowledge today with QuizVerse.</p>
          <Link className="btn btn-cta" to="/categories.html">
            Start Quiz
          </Link>
        </div>
      </div>
    </section>
  );
}
