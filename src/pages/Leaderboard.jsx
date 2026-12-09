import { Link } from "react-router-dom";
import { DEFAULT_AVATAR } from "../data/profile";

const students = [
  ["🥇", "Aarohi Sharma", "CS Engineering", "42", "96%", "4,150 pts"],
  ["🥈", "Devansh Mehta", "First Year Student", "38", "94%", "3,890 pts"],
  ["🥉", "Ananya Verma", "Data Science", "35", "91%", "3,620 pts"],
  ["#4", "Rohan Gupta", "IT Engineering", "31", "89%", "3,240 pts"],
  ["#5", "Siddharth Rao", "Mechanical Eng.", "28", "87%", "2,980 pts"],
  ["#12", "Alex Johnson (You)", "CS Engineering", "24", "85%", "2,540 pts"],
];

export default function Leaderboard() {
  return (
    <div className="container leaderboard-container">
      <Link className="back-btn" to="/index.html">
        ← Back to Home
      </Link>
      <div className="section-title-box">
        <h2>Student Leaderboard</h2>
        <p>Recognizing top performers across all quiz categories in QuizVerse.</p>
      </div>
      <div className="leaderboard-table-card">
        <table className="leaderboard-table">
          <thead>
            <tr>
              <th>Rank</th>
              <th>Student</th>
              <th>Quizzes Taken</th>
              <th>Avg Score</th>
              <th>Total Points</th>
            </tr>
          </thead>
          <tbody>
            {students.map(([rank, name, course, quizzes, average, points], index) => (
              <tr key={name}>
                <td>
                  <span
                    className={index < 3 ? "rank-badge rank-badge-" + (index + 1) : "rank-number"}
                  >
                    {rank}
                  </span>
                </td>
                <td>
                  <div className="leaderboard-user">
                    <img className="leaderboard-avatar" src={DEFAULT_AVATAR} alt={name} />
                    <div>
                      <div className="leaderboard-name">{name}</div>
                      <div className="leaderboard-course">{course}</div>
                    </div>
                  </div>
                </td>
                <td>{quizzes}</td>
                <td>{average}</td>
                <td>
                  <span className="score-highlight">{points}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
