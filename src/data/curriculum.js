import { CATEGORY_DETAILS } from "./subjects.js";

const COURSE_SUBJECTS_MAP = {
  // ---- UNDERGRADUATE: COMPUTER SCIENCE / ENGINEERING ----
  "Computer Science / CSE": [
    "Programming",
    "Data Structures",
    "Algorithms",
    "Database Systems",
    "Operating Systems",
    "Computer Networks",
    "Web Development",
    "Computer Architecture",
    "Software Engineering",
    "Mathematics",
  ],
  "Information Technology": [
    "Programming",
    "Data Structures",
    "Database Systems",
    "Operating Systems",
    "Computer Networks",
    "Web Development",
    "Software Engineering",
    "Cyber Security",
    "Cloud Computing",
    "Mathematics",
  ],
  BCA: [
    "Programming",
    "Data Structures",
    "Database Systems",
    "Operating Systems",
    "Computer Networks",
    "Web Development",
    "Software Engineering",
    "Mathematics",
    "Python",
    "Digital Electronics",
  ],

  // ---- UNDERGRADUATE: AI / DATA SCIENCE ----
  "AI / Machine Learning": [
    "Python",
    "Machine Learning",
    "Artificial Intelligence",
    "Deep Learning",
    "Data Science",
    "Statistics",
    "Mathematics",
    "Computer Vision",
    "Natural Language Processing",
    "Database Systems",
    "Programming",
    "Data Structures",
    "Algorithms",
  ],

  // ---- UNDERGRADUATE: ELECTRONICS ----
  "Electronics / ECE": [
    "Digital Electronics",
    "Analog Electronics",
    "Signals & Systems",
    "Communication Systems",
    "Microprocessors",
    "Mathematics",
    "Programming",
    "Control Systems",
    "VLSI Design",
    "Electromagnetics",
  ],

  // ---- UNDERGRADUATE: ENGINEERING (MECH, CIVIL, EEE) ----
  "Mechanical Engineering": [
    "Engineering Mechanics",
    "Thermodynamics",
    "Fluid Mechanics",
    "Manufacturing Technology",
    "Machine Design",
    "Mathematics",
    "Material Science",
    "Heat Transfer",
    "Kinematics",
    "CAD/CAM",
  ],
  "Civil Engineering": [
    "Structural Engineering",
    "Geotechnical Engineering",
    "Surveying",
    "Fluid Mechanics",
    "Construction Management",
    "Mathematics",
    "Environmental Engineering",
    "Transportation Engineering",
    "Concrete Technology",
    "Soil Mechanics",
  ],
  "Electrical Engineering": [
    "Electrical Circuits",
    "Electrical Machines",
    "Power Systems",
    "Control Systems",
    "Electronics",
    "Mathematics",
    "Power Electronics",
    "Electromagnetics",
    "Microprocessors",
    "Instrumentation",
  ],

  // ---- UNDERGRADUATE: COMMERCE / MANAGEMENT ----
  BBA: [
    "Business Studies",
    "Accounting",
    "Economics",
    "Marketing Management",
    "Human Resource Management",
    "Financial Management",
    "Business Law",
    "Operations Management",
    "Business Communication",
    "Entrepreneurship",
  ],
  Commerce: [
    "Accounting",
    "Business Economics",
    "Business Law",
    "Financial Management",
    "Taxation",
    "Auditing",
    "Business Studies",
    "Statistics",
    "Costing",
    "Banking",
  ],

  // ---- UNDERGRADUATE: SCIENCE ----
  BSc: [
    "Mathematics",
    "Physics",
    "Chemistry",
    "Statistics",
    "Biology",
    "Computer Science Basics",
    "Environmental Science",
    "Electronics",
    "Geology",
    "Astronomy",
  ],

  // ---- POSTGRADUATE ----
  "M.Tech": [
    "Advanced Algorithms",
    "Machine Learning",
    "Advanced Computer Networks",
    "Cloud Computing",
    "Research Methodology",
    "Data Mining",
    "Artificial Intelligence",
    "Advanced DBMS",
    "Cryptography",
    "IoT",
  ],
  MCA: [
    "Programming",
    "Data Structures",
    "Algorithms",
    "Database Systems",
    "Operating Systems",
    "Computer Networks",
    "Web Development",
    "Software Engineering",
    "Project Management",
    "Python",
  ],
  MBA: [
    "Strategic Management",
    "Marketing Management",
    "Financial Management",
    "Human Resource Management",
    "Operations Management",
    "Business Analytics",
    "Economics",
    "Entrepreneurship",
    "Business Law",
    "International Business",
  ],
  MSc: [
    "Advanced Mathematics",
    "Statistics",
    "Data Science",
    "Machine Learning",
    "Physics",
    "Chemistry",
    "Research Methodology",
    "Programming",
    "Bioinformatics",
    "Environmental Science",
  ],
  Other: [
    "General Knowledge",
    "Logical Reasoning",
    "English Language",
    "Mathematics",
    "Aptitude",
    "Current Affairs",
  ],

  // ---- SCHOOL: CLASS GROUPS ----
  "Class 1–5": [
    "Mathematics",
    "Science",
    "English Language",
    "Social Science",
    "General Knowledge",
    "Logical Reasoning",
  ],
  "Class 6–8": [
    "Mathematics",
    "Science",
    "English Language",
    "Social Science",
    "General Knowledge",
    "Computer Basics",
    "Logical Reasoning",
  ],
  "Class 9–10": [
    "Mathematics",
    "Physics",
    "Chemistry",
    "Biology",
    "English Language",
    "Social Science",
    "Computer Science Basics",
    "Logical Reasoning",
  ],

  // ---- SCHOOL: CLASS 11-12 STREAMS ----
  Science_PCM: [
    "Physics",
    "Chemistry",
    "Mathematics",
    "Computer Science Basics",
    "English Language",
    "Logical Reasoning",
  ],
  Science_PCB: [
    "Physics",
    "Chemistry",
    "Biology",
    "English Language",
    "General Knowledge",
    "Logical Reasoning",
  ],
  Science_PCMB: [
    "Physics",
    "Chemistry",
    "Mathematics",
    "Biology",
    "Computer Science Basics",
    "English Language",
    "Logical Reasoning",
  ],
  Science_Other: ["Physics", "Chemistry", "Mathematics", "English Language", "General Knowledge"],
  School_Commerce: [
    "Accounting",
    "Business Studies",
    "Economics",
    "Mathematics",
    "English Language",
    "General Knowledge",
    "Logical Reasoning",
  ],
  "Humanities / Arts": [
    "History",
    "Political Science",
    "Geography",
    "Sociology",
    "Psychology",
    "English Language",
    "General Knowledge",
    "Economics",
  ],
};

function getCategoryDetail(subjectName) {
  return (
    CATEGORY_DETAILS[subjectName] || {
      icon: "📚",
      desc: `Practice quizzes for ${subjectName}.`,
      quizCount: "10 Quizzes",
    }
  );
}

function getCourseKey(user) {
  if (!user) return "Other";
  const edu = (user.educationLevel || "").toLowerCase();

  if (edu === "school") {
    const cg = user.classGroup || "";
    if (cg === "Class 1–5") return "Class 1–5";
    if (cg === "Class 6–8") return "Class 6–8";
    if (cg === "Class 9–10") return "Class 9–10";
    if (cg === "Class 11–12") {
      const stream = user.stream || "";
      const sub = user.streamSub || "";
      if (stream === "Science") {
        if (sub === "PCM") return "Science_PCM";
        if (sub === "PCB") return "Science_PCB";
        if (sub === "PCMB") return "Science_PCMB";
        return "Science_Other";
      }
      if (stream === "Commerce") return "School_Commerce";
      if (stream === "Humanities / Arts") return "Humanities / Arts";
    }
    return "Class 6–8"; // fallback
  }

  // UG / PG / Diploma → use course field
  const course = user.course || "";
  if (COURSE_SUBJECTS_MAP[course]) return course;

  // Fuzzy match fallback
  for (const key of Object.keys(COURSE_SUBJECTS_MAP)) {
    if (
      course.toLowerCase().includes(key.toLowerCase()) ||
      key.toLowerCase().includes(course.toLowerCase())
    ) {
      return key;
    }
  }
  return "Other";
}

function getPersonalizedCategories(user) {
  if (!user)
    return buildCategoryObjects([
      "General Knowledge",
      "Logical Reasoning",
      "Mathematics",
      "English Language",
    ]);

  const courseKey = getCourseKey(user);
  const courseSubjects = COURSE_SUBJECTS_MAP[courseKey] || [
    "General Knowledge",
    "Logical Reasoning",
    "Mathematics",
  ];

  const userInterests = user.interests || [];
  const userGoals = (user.goals || []).map((g) => g.toLowerCase());

  // Score subjects: course subjects are base, interests get boosted, goals add weight
  const subjectScores = {};

  // All course subjects get a base score
  courseSubjects.forEach((sub, idx) => {
    subjectScores[sub] = (courseSubjects.length - idx) * 10; // positional weight: first = highest
  });

  // Older profiles may include separately selected subjects.
  userInterests.forEach((interest) => {
    if (subjectScores.hasOwnProperty(interest)) {
      subjectScores[interest] += 50;
    }
  });

  // Goal-based boosts
  const goalBoostMap = {
    "exam preparation": [
      "Mathematics",
      "Physics",
      "Chemistry",
      "Biology",
      "Accounting",
      "Business Studies",
      "Economics",
      "English Language",
    ],
    "placement preparation": [
      "Data Structures",
      "Algorithms",
      "Programming",
      "Database Systems",
      "Operating Systems",
      "Logical Reasoning",
      "Aptitude",
    ],
    "improve coding skills": [
      "Programming",
      "Data Structures",
      "Algorithms",
      "Web Development",
      "Python",
    ],
    "strengthen concepts": [],
    "build knowledge": ["General Knowledge", "Current Affairs"],
    "competitive exams": ["Logical Reasoning", "Aptitude", "General Knowledge", "Mathematics"],
    "regular practice": [], // no specific boost
  };

  userGoals.forEach((goal) => {
    const boostSubjects = goalBoostMap[goal] || [];
    boostSubjects.forEach((sub) => {
      if (subjectScores.hasOwnProperty(sub)) {
        subjectScores[sub] += 30;
      }
    });
  });

  // Sort by score descending
  const sortedSubjects = Object.keys(subjectScores).sort(
    (a, b) => subjectScores[b] - subjectScores[a],
  );

  return buildCategoryObjects(sortedSubjects);
}

function buildCategoryObjects(subjectNames) {
  return subjectNames.map((name) => {
    const detail = getCategoryDetail(name);
    return {
      id: slugify(name),
      name,
      icon: detail.icon,
      desc: detail.desc,
      quizCount: detail.quizCount,
    };
  });
}

function slugify(str) {
  return str
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function capitalize(str) {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export {
  COURSE_SUBJECTS_MAP,
  getCourseKey,
  getCategoryDetail,
  getPersonalizedCategories,
  slugify,
  capitalize,
};
