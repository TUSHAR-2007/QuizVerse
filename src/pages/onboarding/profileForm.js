import { getPersonalizedCategories } from "../../data/curriculum";
import { getQuizVerseUser, saveQuizVerseUser } from "../../data/profile";

export const initialProfile = {
  name: "",
  age: "",
  educationLevel: "",
  classGroup: "",
  stream: "",
  streamSub: "",
  course: "",
  year: "",
  semester: "",
  otherEducation: "",
  skillLevel: "",
  goals: [],
  quizHistory: [],
  subjectProgress: {},
  stats: { completedQuizzes: 0, averageScore: 0, highestScore: 0, rank: "N/A" },
};

export function validate(draft, step) {
  if (step === 2) {
    if (!draft.skillLevel) return "Please select your current skill level.";
    if (!draft.goals.length) return "Please select at least one learning goal.";
    return "";
  }
  if (!draft.name.trim()) return "Please enter your name.";
  const age = Number(draft.age);
  if (!Number.isInteger(age) || age < 5 || age > 99) return "Please enter a valid age (5–99).";
  if (!draft.educationLevel) return "Please select your education level.";
  if (draft.educationLevel === "school") {
    if (!draft.classGroup) return "Please select which class you are in.";
    if (draft.classGroup === "Class 11–12" && !draft.stream) return "Please select your stream.";
  } else if (draft.educationLevel === "other") {
    if (!draft.otherEducation.trim()) return "Please describe what you are studying.";
  } else {
    if (!draft.course) return "Please select your course / program.";
    if (!draft.year) return "Please select your current year.";
  }
  return "";
}

export function saveProfile(draft) {
  const previous = getQuizVerseUser();
  const profile = {
    ...draft,
    name: draft.name.trim(),
    age: Number(draft.age),
    personalizedCategories: getPersonalizedCategories(draft).map((subject) => subject.name),
    quizHistory: previous?.quizHistory || [],
    subjectProgress: previous?.subjectProgress || {},
    stats: previous?.stats || initialProfile.stats,
  };
  saveQuizVerseUser(profile);
  localStorage.setItem("quizVerseLoggedIn", "true");
}
