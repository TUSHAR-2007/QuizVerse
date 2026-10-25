/**
 * QuizVerse — Central Script, Course Engine & Personalization System
 * Single source of truth for all academic data, category rendering,
 * quiz recording, progress calculation, and page synchronization.
 */

const DEFAULT_AVATAR = "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCIgZmlsbD0iIzk0QTNCOCIgc3R5bGU9ImJhY2tncm91bmQtY29sb3I6I0UyRThGMDsiPjxwYXRoIGQ9Ik0xMiAxMmMyLjIxIDAgNC0xLjc5IDQtNHMtMS43OS00LTQtNC00IDEuNzktNCA0IDEuNzkgNCA0IDR6bTAgMmMtMi42NyAwLTggMS4zNC04IDR2MmgxNnYtMmMwLTIuNjYtNS4zMy00LTgtNHoiLz48L3N2Zz4=";

// Global error handler for all images to fallback to default avatar if they fail to load
if (typeof window !== "undefined") {
  window.addEventListener("error", function(e) {
    if (e.target && e.target.tagName === "IMG") {
      const isAvatar = e.target.classList.contains("nav-avatar-img") || 
                       e.target.classList.contains("leaderboard-avatar") || 
                       e.target.classList.contains("student-img") || 
                       e.target.id === "profile-avatar-circle";
      if (isAvatar) {
        e.target.src = DEFAULT_AVATAR;
      }
    }
  }, true);
}

// ==========================================
// 1. COURSE → SUBJECTS MAP (Single Source of Truth)
// ==========================================
/**
 * Maps every academic program/course to its specific curriculum subjects.
 * Keys match the values used in login.html's course selectors.
 * Add new courses here to extend the system — no other file needs editing.
 */
const COURSE_SUBJECTS_MAP = {
  // ---- UNDERGRADUATE: COMPUTER SCIENCE / ENGINEERING ----
  "Computer Science / CSE": [
    "Programming", "Data Structures", "Algorithms", "Database Systems",
    "Operating Systems", "Computer Networks", "Web Development",
    "Computer Architecture", "Software Engineering", "Mathematics"
  ],
  "Information Technology": [
    "Programming", "Data Structures", "Database Systems", "Operating Systems",
    "Computer Networks", "Web Development", "Software Engineering",
    "Cyber Security", "Cloud Computing", "Mathematics"
  ],
  "BCA": [
    "Programming", "Data Structures", "Database Systems", "Operating Systems",
    "Computer Networks", "Web Development", "Software Engineering",
    "Mathematics", "Python", "Digital Electronics"
  ],

  // ---- UNDERGRADUATE: AI / DATA SCIENCE ----
  "AI / Machine Learning": [
    "Python", "Machine Learning", "Artificial Intelligence", "Deep Learning",
    "Data Science", "Statistics", "Mathematics", "Computer Vision",
    "Natural Language Processing", "Database Systems", "Programming",
    "Data Structures", "Algorithms"
  ],

  // ---- UNDERGRADUATE: ELECTRONICS ----
  "Electronics / ECE": [
    "Digital Electronics", "Analog Electronics", "Signals & Systems",
    "Communication Systems", "Microprocessors", "Mathematics",
    "Programming", "Control Systems", "VLSI Design", "Electromagnetics"
  ],

  // ---- UNDERGRADUATE: ENGINEERING (MECH, CIVIL, EEE) ----
  "Mechanical Engineering": [
    "Engineering Mechanics", "Thermodynamics", "Fluid Mechanics",
    "Manufacturing Technology", "Machine Design", "Mathematics",
    "Material Science", "Heat Transfer", "Kinematics", "CAD/CAM"
  ],
  "Civil Engineering": [
    "Structural Engineering", "Geotechnical Engineering", "Surveying",
    "Fluid Mechanics", "Construction Management", "Mathematics",
    "Environmental Engineering", "Transportation Engineering",
    "Concrete Technology", "Soil Mechanics"
  ],
  "Electrical Engineering": [
    "Electrical Circuits", "Electrical Machines", "Power Systems",
    "Control Systems", "Electronics", "Mathematics",
    "Power Electronics", "Electromagnetics", "Microprocessors", "Instrumentation"
  ],

  // ---- UNDERGRADUATE: COMMERCE / MANAGEMENT ----
  "BBA": [
    "Business Studies", "Accounting", "Economics", "Marketing Management",
    "Human Resource Management", "Financial Management", "Business Law",
    "Operations Management", "Business Communication", "Entrepreneurship"
  ],
  "Commerce": [
    "Accounting", "Business Economics", "Business Law", "Financial Management",
    "Taxation", "Auditing", "Business Studies", "Statistics", "Costing", "Banking"
  ],

  // ---- UNDERGRADUATE: SCIENCE ----
  "BSc": [
    "Mathematics", "Physics", "Chemistry", "Statistics",
    "Biology", "Computer Science Basics", "Environmental Science",
    "Electronics", "Geology", "Astronomy"
  ],

  // ---- POSTGRADUATE ----
  "M.Tech": [
    "Advanced Algorithms", "Machine Learning", "Advanced Computer Networks",
    "Cloud Computing", "Research Methodology", "Data Mining",
    "Artificial Intelligence", "Advanced DBMS", "Cryptography", "IoT"
  ],
  "MCA": [
    "Programming", "Data Structures", "Algorithms", "Database Systems",
    "Operating Systems", "Computer Networks", "Web Development",
    "Software Engineering", "Project Management", "Python"
  ],
  "MBA": [
    "Strategic Management", "Marketing Management", "Financial Management",
    "Human Resource Management", "Operations Management", "Business Analytics",
    "Economics", "Entrepreneurship", "Business Law", "International Business"
  ],
  "MSc": [
    "Advanced Mathematics", "Statistics", "Data Science",
    "Machine Learning", "Physics", "Chemistry", "Research Methodology",
    "Programming", "Bioinformatics", "Environmental Science"
  ],
  "Other": [
    "General Knowledge", "Logical Reasoning", "English Language",
    "Mathematics", "Aptitude", "Current Affairs"
  ],

  // ---- SCHOOL: CLASS GROUPS ----
  "Class 1–5": [
    "Mathematics", "Science", "English Language", "Social Science",
    "General Knowledge", "Logical Reasoning"
  ],
  "Class 6–8": [
    "Mathematics", "Science", "English Language", "Social Science",
    "General Knowledge", "Computer Basics", "Logical Reasoning"
  ],
  "Class 9–10": [
    "Mathematics", "Physics", "Chemistry", "Biology",
    "English Language", "Social Science", "Computer Science Basics", "Logical Reasoning"
  ],

  // ---- SCHOOL: CLASS 11-12 STREAMS ----
  "Science_PCM": [
    "Physics", "Chemistry", "Mathematics",
    "Computer Science Basics", "English Language", "Logical Reasoning"
  ],
  "Science_PCB": [
    "Physics", "Chemistry", "Biology",
    "English Language", "General Knowledge", "Logical Reasoning"
  ],
  "Science_PCMB": [
    "Physics", "Chemistry", "Mathematics", "Biology",
    "Computer Science Basics", "English Language", "Logical Reasoning"
  ],
  "Science_Other": [
    "Physics", "Chemistry", "Mathematics", "English Language", "General Knowledge"
  ],
  "Commerce": [
    "Accounting", "Business Studies", "Economics", "Mathematics",
    "English Language", "General Knowledge", "Logical Reasoning"
  ],
  "Humanities / Arts": [
    "History", "Political Science", "Geography", "Sociology",
    "Psychology", "English Language", "General Knowledge", "Economics"
  ]
};

// ==========================================
// 2. CATEGORY DETAILS REGISTRY
// ==========================================
/**
 * Full metadata for every subject/category available in QuizVerse.
 * Provides icon, description, and quiz count for UI rendering.
 * Keyed by subject name (must match COURSE_SUBJECTS_MAP values exactly).
 */
const CATEGORY_DETAILS = {
  // CS / IT / BCA
  "Programming":           { icon: "💻", desc: "Master Python, C++, Java, JavaScript, and core programming fundamentals.", quizCount: "45 Quizzes" },
  "Data Structures":       { icon: "🧩", desc: "Arrays, Linked Lists, Trees, Graphs, Stacks, Queues, and Hash Tables.", quizCount: "38 Quizzes" },
  "Algorithms":            { icon: "⚡", desc: "Sorting, Searching, Dynamic Programming, Greedy Algorithms, and Complexity.", quizCount: "32 Quizzes" },
  "Database Systems":      { icon: "🗄️", desc: "SQL, Normalization, Relational Algebra, Indexing, and NoSQL databases.", quizCount: "30 Quizzes" },
  "Operating Systems":     { icon: "💿", desc: "Process Management, Deadlocks, Memory Management, and File Systems.", quizCount: "25 Quizzes" },
  "Computer Networks":     { icon: "🌐", desc: "OSI Model, TCP/IP, Routing Protocols, Network Security, and IP Addressing.", quizCount: "26 Quizzes" },
  "Web Development":       { icon: "🕸️", desc: "HTML5, CSS3, JavaScript, REST APIs, Frontend Frameworks, and Web Security.", quizCount: "34 Quizzes" },
  "Computer Architecture": { icon: "🖥️", desc: "CPU design, Memory hierarchy, Pipelining, and Instruction Sets.", quizCount: "20 Quizzes" },
  "Software Engineering":  { icon: "🛠️", desc: "SDLC, Agile, Design Patterns, Testing, and Project Management.", quizCount: "22 Quizzes" },
  "Python":                { icon: "🐍", desc: "Python syntax, OOP, standard libraries, Data Analysis, and Scripting.", quizCount: "40 Quizzes" },
  "Digital Electronics":   { icon: "🔌", desc: "Logic Gates, Boolean Algebra, Combinational & Sequential Circuits.", quizCount: "20 Quizzes" },
  "Cyber Security":        { icon: "🔒", desc: "Network security, cryptography, ethical hacking, and data protection.", quizCount: "18 Quizzes" },
  "Cloud Computing":       { icon: "☁️", desc: "AWS, Azure, GCP, virtualization, containers, and distributed systems.", quizCount: "16 Quizzes" },

  // AI / ML / Data Science
  "Machine Learning":           { icon: "🤖", desc: "Supervised & Unsupervised Learning, Regression, Classification, Clustering.", quizCount: "28 Quizzes" },
  "Artificial Intelligence":    { icon: "🧠", desc: "Search Algorithms, Knowledge Representation, Expert Systems, and NLP.", quizCount: "24 Quizzes" },
  "Deep Learning":              { icon: "🔮", desc: "Neural Networks, CNNs, RNNs, GANs, and Transformer Architectures.", quizCount: "22 Quizzes" },
  "Data Science":               { icon: "📊", desc: "Data Wrangling, Visualization, Statistical Analysis, and Predictive Modeling.", quizCount: "26 Quizzes" },
  "Statistics":                 { icon: "📉", desc: "Descriptive Statistics, Probability, Hypothesis Testing, and Regression.", quizCount: "24 Quizzes" },
  "Computer Vision":            { icon: "👁️", desc: "Image processing, object detection, feature extraction, and OpenCV.", quizCount: "18 Quizzes" },
  "Natural Language Processing":{ icon: "💬", desc: "Text processing, sentiment analysis, NER, and language models.", quizCount: "16 Quizzes" },

  // ECE / EEE
  "Analog Electronics":     { icon: "📡", desc: "Diodes, Transistors, Amplifiers, Oscillators, and Op-Amps.", quizCount: "18 Quizzes" },
  "Signals & Systems":      { icon: "〰️", desc: "Fourier Transform, Laplace Transform, Z-Transform, and Filters.", quizCount: "16 Quizzes" },
  "Communication Systems":  { icon: "📻", desc: "AM, FM, Digital Modulation, Multiplexing, and Wireless Communication.", quizCount: "18 Quizzes" },
  "Microprocessors":        { icon: "🔧", desc: "8085/8086 Architecture, Assembly Language, and Embedded Systems.", quizCount: "20 Quizzes" },
  "Control Systems":        { icon: "🕹️", desc: "Transfer Functions, Block Diagrams, Stability, and PID Controllers.", quizCount: "16 Quizzes" },
  "VLSI Design":            { icon: "🔬", desc: "CMOS logic, IC design, layout, and FPGA programming.", quizCount: "14 Quizzes" },
  "Electromagnetics":       { icon: "🌊", desc: "Maxwell's Equations, Wave propagation, Transmission lines, and Antennas.", quizCount: "14 Quizzes" },
  "Electrical Circuits":    { icon: "⚡", desc: "KVL, KCL, Network Theorems, AC/DC Circuits, and Resonance.", quizCount: "22 Quizzes" },
  "Electrical Machines":    { icon: "⚙️", desc: "Transformers, DC Motors, Induction Machines, and Synchronous Machines.", quizCount: "18 Quizzes" },
  "Power Systems":          { icon: "🔋", desc: "Power generation, transmission, distribution, and load flow analysis.", quizCount: "16 Quizzes" },
  "Power Electronics":      { icon: "🔆", desc: "Rectifiers, Inverters, DC-DC converters, and motor drives.", quizCount: "14 Quizzes" },
  "Instrumentation":        { icon: "🧪", desc: "Sensors, transducers, measurement systems, and process control.", quizCount: "12 Quizzes" },

  // Mechanical
  "Engineering Mechanics":     { icon: "⚙️", desc: "Statics, Dynamics, Kinematics, and Strength of Materials.", quizCount: "22 Quizzes" },
  "Thermodynamics":            { icon: "🔥", desc: "Laws of Thermodynamics, Heat Transfer, Entropy, and Power Cycles.", quizCount: "18 Quizzes" },
  "Fluid Mechanics":           { icon: "💧", desc: "Fluid statics, Bernoulli's equation, Pipe flow, and Turbomachinery.", quizCount: "18 Quizzes" },
  "Manufacturing Technology":  { icon: "🏭", desc: "Casting, Welding, Machining, Forming, and Metrology.", quizCount: "16 Quizzes" },
  "Machine Design":            { icon: "📐", desc: "Stress analysis, Fatigue, Shafts, Bearings, and Gears.", quizCount: "16 Quizzes" },
  "Material Science":          { icon: "🧲", desc: "Crystal structure, Phase diagrams, Mechanical properties, and Composites.", quizCount: "14 Quizzes" },
  "Heat Transfer":             { icon: "🌡️", desc: "Conduction, Convection, Radiation, and Heat Exchangers.", quizCount: "14 Quizzes" },
  "Kinematics":                { icon: "🔄", desc: "Mechanisms, Velocity and acceleration analysis, Cams, and Gears.", quizCount: "12 Quizzes" },
  "CAD/CAM":                   { icon: "🖱️", desc: "Computer-Aided Design, CNC machining, and manufacturing automation.", quizCount: "12 Quizzes" },

  // Civil
  "Structural Engineering":      { icon: "🏗️", desc: "Beams, Columns, Trusses, RCC Design, and Structural Analysis.", quizCount: "20 Quizzes" },
  "Geotechnical Engineering":    { icon: "⛏️", desc: "Soil classification, Permeability, Shear strength, and Foundation design.", quizCount: "16 Quizzes" },
  "Surveying":                   { icon: "🗺️", desc: "Chain surveying, Levelling, Theodolite, and GPS-based surveying.", quizCount: "14 Quizzes" },
  "Construction Management":     { icon: "🏢", desc: "Project planning, CPM/PERT, Contract management, and Cost estimation.", quizCount: "14 Quizzes" },
  "Environmental Engineering":   { icon: "🌿", desc: "Water supply, Sewage treatment, Air pollution, and Solid waste.", quizCount: "14 Quizzes" },
  "Transportation Engineering":  { icon: "🛤️", desc: "Highway design, Traffic engineering, Railways, and Airports.", quizCount: "12 Quizzes" },
  "Concrete Technology":         { icon: "🏛️", desc: "Cement, Concrete mix design, Admixtures, and Durability.", quizCount: "12 Quizzes" },
  "Soil Mechanics":              { icon: "🌍", desc: "Soil properties, Consolidation, Settlement, and Bearing capacity.", quizCount: "14 Quizzes" },

  // Commerce / BBA / BCom
  "Business Studies":           { icon: "💼", desc: "Principles of Management, Organisational structure, and Business environment.", quizCount: "28 Quizzes" },
  "Accounting":                 { icon: "📊", desc: "Financial Accounting, Journal entries, Ledger, Trial Balance, and P&L.", quizCount: "30 Quizzes" },
  "Economics":                  { icon: "📈", desc: "Microeconomics, Macroeconomics, Demand-Supply, and National Income.", quizCount: "26 Quizzes" },
  "Marketing Management":       { icon: "📣", desc: "Marketing Mix (4Ps), Consumer behaviour, Market segmentation, and Branding.", quizCount: "24 Quizzes" },
  "Human Resource Management":  { icon: "👥", desc: "Recruitment, Training, Performance appraisal, Labour laws, and Motivation.", quizCount: "22 Quizzes" },
  "Financial Management":       { icon: "💰", desc: "Capital budgeting, Cost of capital, Working capital, and Dividend policy.", quizCount: "22 Quizzes" },
  "Business Law":               { icon: "⚖️", desc: "Contract Act, Company Law, Consumer Protection, and Partnership Act.", quizCount: "20 Quizzes" },
  "Operations Management":      { icon: "🏭", desc: "Production planning, Inventory management, Quality control, and Lean.", quizCount: "18 Quizzes" },
  "Business Communication":     { icon: "💬", desc: "Written and oral communication, Report writing, Negotiation, and Presentations.", quizCount: "16 Quizzes" },
  "Entrepreneurship":           { icon: "🚀", desc: "Startup concepts, Business plan, Venture capital, and Innovation.", quizCount: "18 Quizzes" },
  "Business Economics":         { icon: "🏦", desc: "Market structures, Pricing theory, Business cycles, and Trade policies.", quizCount: "22 Quizzes" },
  "Taxation":                   { icon: "📋", desc: "Income Tax, GST, TDS, Tax planning, and Corporate taxation.", quizCount: "20 Quizzes" },
  "Auditing":                   { icon: "🔍", desc: "Audit process, Internal audit, Vouching, Verification, and Audit report.", quizCount: "18 Quizzes" },
  "Costing":                    { icon: "🧮", desc: "Cost concepts, Marginal costing, Standard costing, and Variance analysis.", quizCount: "18 Quizzes" },
  "Banking":                    { icon: "🏛️", desc: "Banking functions, RBI, Credit creation, Digital banking, and NPA.", quizCount: "16 Quizzes" },
  "Strategic Management":       { icon: "♟️", desc: "SWOT analysis, Porter's Five Forces, Corporate strategy, and Mergers.", quizCount: "20 Quizzes" },
  "Business Analytics":         { icon: "📉", desc: "Data-driven decision making, dashboards, regression, and forecasting.", quizCount: "18 Quizzes" },
  "International Business":     { icon: "🌐", desc: "Global trade, FDI, WTO, International finance, and Export-Import.", quizCount: "16 Quizzes" },

  // Science / School
  "Mathematics":               { icon: "➗", desc: "Calculus, Algebra, Geometry, Trigonometry, and Logical Problem Solving.", quizCount: "42 Quizzes" },
  "Physics":                   { icon: "⚛️", desc: "Mechanics, Electromagnetism, Optics, Quantum Physics, and Thermodynamics.", quizCount: "35 Quizzes" },
  "Chemistry":                 { icon: "⚗️", desc: "Organic, Inorganic, Physical Chemistry, Chemical Equations, and Periodic Table.", quizCount: "30 Quizzes" },
  "Biology":                   { icon: "🧬", desc: "Genetics, Human Anatomy, Cell Biology, Ecology, and Biotechnology.", quizCount: "28 Quizzes" },
  "Science":                   { icon: "🔬", desc: "Fundamental concepts in General Physics, Chemistry, Earth Science, and Space.", quizCount: "36 Quizzes" },
  "Social Science":            { icon: "🌍", desc: "History, Civics, Geography, Economics, and Environmental Science.", quizCount: "29 Quizzes" },
  "English Language":          { icon: "📖", desc: "Grammar, Vocabulary, Reading Comprehension, and Verbal Ability.", quizCount: "35 Quizzes" },
  "Computer Science Basics":   { icon: "💻", desc: "Fundamentals of computers, MS Office, Networks, and Internet basics.", quizCount: "20 Quizzes" },
  "Computer Basics":           { icon: "🖥️", desc: "Introduction to computers, hardware, software, and basic operations.", quizCount: "16 Quizzes" },
  "History":                   { icon: "📜", desc: "World Civilizations, Freedom Movements, Historic Empires, and Leaders.", quizCount: "25 Quizzes" },
  "Political Science":         { icon: "🏛️", desc: "Indian Constitution, Democracy, Government structures, and Political ideologies.", quizCount: "20 Quizzes" },
  "Geography":                 { icon: "🗺️", desc: "Physical geography, Climatology, World regions, and Environmental issues.", quizCount: "20 Quizzes" },
  "Sociology":                 { icon: "👥", desc: "Social institutions, Culture, Social stratification, and Group dynamics.", quizCount: "16 Quizzes" },
  "Psychology":                { icon: "🧠", desc: "Human behavior, Cognitive processes, Personality, and Mental health.", quizCount: "16 Quizzes" },

  // General / Common
  "General Knowledge":         { icon: "🌍", desc: "Current Affairs, World Geography, Science Facts, and Global Awards.", quizCount: "35 Quizzes" },
  "Logical Reasoning":         { icon: "🧩", desc: "Aptitude, Pattern Recognition, Analytical Thinking, and Puzzle Solving.", quizCount: "30 Quizzes" },
  "Aptitude":                  { icon: "🎯", desc: "Quantitative aptitude, speed maths, time & work, and number systems.", quizCount: "28 Quizzes" },
  "Current Affairs":           { icon: "📰", desc: "Latest national & international events, government schemes, and sports.", quizCount: "20 Quizzes" },

  // Research / PG
  "Advanced Algorithms":           { icon: "⚡", desc: "NP-Completeness, Approximation algorithms, Randomized algorithms.", quizCount: "16 Quizzes" },
  "Advanced Computer Networks":    { icon: "🌐", desc: "Software Defined Networking, 5G, Network Security, and Protocols.", quizCount: "14 Quizzes" },
  "Research Methodology":          { icon: "🔭", desc: "Research design, Data collection, Literature review, and Statistical tools.", quizCount: "14 Quizzes" },
  "Data Mining":                   { icon: "⛏️", desc: "Association rules, Clustering, Classification, and Pattern recognition.", quizCount: "16 Quizzes" },
  "Advanced DBMS":                 { icon: "🗄️", desc: "Distributed databases, NoSQL, Query optimization, and Transactions.", quizCount: "14 Quizzes" },
  "Cryptography":                  { icon: "🔐", desc: "Symmetric/Asymmetric encryption, Hash functions, PKI, and Blockchain.", quizCount: "14 Quizzes" },
  "IoT":                           { icon: "📡", desc: "Internet of Things architecture, sensors, MQTT, and smart systems.", quizCount: "12 Quizzes" },
  "Advanced Mathematics":          { icon: "➗", desc: "Real Analysis, Abstract Algebra, Topology, and Complex Analysis.", quizCount: "16 Quizzes" },
  "Bioinformatics":                { icon: "🧬", desc: "Sequence alignment, Protein structure, Genomics, and Computational biology.", quizCount: "12 Quizzes" },
  "Environmental Science":         { icon: "🌿", desc: "Ecosystem, Biodiversity, Pollution, Climate change, and Sustainability.", quizCount: "16 Quizzes" },
  "Project Management":            { icon: "📋", desc: "Agile, Scrum, PMBOK, Risk management, and Stakeholder communication.", quizCount: "16 Quizzes" },

  // Astronomy / Geology
  "Astronomy":                  { icon: "🌌", desc: "Solar system, Stars, Galaxies, Black holes, and Space exploration.", quizCount: "14 Quizzes" },
  "Geology":                    { icon: "🪨", desc: "Rock types, Plate tectonics, Minerals, Earthquakes, and Earth's interior.", quizCount: "12 Quizzes" },
  "Electronics":                { icon: "🔌", desc: "Electronic components, Circuits, Sensors, and basic signal processing.", quizCount: "14 Quizzes" }
};

// ==========================================
// 3. HELPER: Get Category Detail (icon, desc, quizCount)
// ==========================================
function getCategoryDetail(subjectName) {
  return CATEGORY_DETAILS[subjectName] || {
    icon: "📚",
    desc: `Practice quizzes for ${subjectName}.`,
    quizCount: "10 Quizzes"
  };
}

// ==========================================
// 4. HELPER: Get Course Key for COURSE_SUBJECTS_MAP
// ==========================================
/**
 * Resolves the correct key for COURSE_SUBJECTS_MAP based on user profile.
 * Handles School → Stream → Sub-stream branching, UG/PG course mapping.
 */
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
      if (stream === "Commerce") return "Commerce";
      if (stream === "Humanities / Arts") return "Humanities / Arts";
    }
    return "Class 6–8"; // fallback
  }

  // UG / PG / Diploma → use course field
  const course = user.course || "";
  if (COURSE_SUBJECTS_MAP[course]) return course;

  // Fuzzy match fallback
  for (const key of Object.keys(COURSE_SUBJECTS_MAP)) {
    if (course.toLowerCase().includes(key.toLowerCase()) || key.toLowerCase().includes(course.toLowerCase())) {
      return key;
    }
  }
  return "Other";
}

// ==========================================
// 5. PERSONALIZATION ENGINE
// ==========================================
/**
 * Returns an ordered array of category objects for a user.
 * Sources subjects strictly from COURSE_SUBJECTS_MAP for the user's course.
 * Boosts subjects that match user's explicit interests and goals.
 */
function getPersonalizedCategories(user) {
  if (!user) return buildCategoryObjects(["General Knowledge", "Logical Reasoning", "Mathematics", "English Language"]);

  const courseKey = getCourseKey(user);
  const courseSubjects = COURSE_SUBJECTS_MAP[courseKey] || ["General Knowledge", "Logical Reasoning", "Mathematics"];

  const userInterests = (user.interests || []);
  const userGoals = (user.goals || []).map(g => g.toLowerCase());

  // Score subjects: course subjects are base, interests get boosted, goals add weight
  const subjectScores = {};

  // All course subjects get a base score
  courseSubjects.forEach((sub, idx) => {
    subjectScores[sub] = (courseSubjects.length - idx) * 10; // positional weight: first = highest
  });

  // Boost user interests (they appear first in step 3 anyway, but keep in ordering)
  userInterests.forEach(interest => {
    if (subjectScores.hasOwnProperty(interest)) {
      subjectScores[interest] += 50;
    }
    // If interest is from their course, just boost it; don't inject alien subjects
  });

  // Goal-based boosts
  const goalBoostMap = {
    "exam preparation": ["Mathematics", "Physics", "Chemistry", "Biology", "Accounting", "Business Studies", "Economics", "English Language"],
    "placement preparation": ["Data Structures", "Algorithms", "Programming", "Database Systems", "Operating Systems", "Logical Reasoning", "Aptitude"],
    "improve coding skills": ["Programming", "Data Structures", "Algorithms", "Web Development", "Python"],
    "strengthen concepts": [], // boost weaker subjects (handled by progress engine)
    "build knowledge": ["General Knowledge", "Current Affairs"],
    "competitive exams": ["Logical Reasoning", "Aptitude", "General Knowledge", "Mathematics"],
    "regular practice": [] // no specific boost
  };

  userGoals.forEach(goal => {
    const boostSubjects = goalBoostMap[goal] || [];
    boostSubjects.forEach(sub => {
      if (subjectScores.hasOwnProperty(sub)) {
        subjectScores[sub] += 30;
      }
    });
  });

  // Sort by score descending
  const sortedSubjects = Object.keys(subjectScores).sort((a, b) => subjectScores[b] - subjectScores[a]);

  return buildCategoryObjects(sortedSubjects);
}

/**
 * Converts an array of subject name strings into full category objects
 * with icon, description, and quiz count from CATEGORY_DETAILS.
 */
function buildCategoryObjects(subjectNames) {
  return subjectNames.map(name => {
    const detail = getCategoryDetail(name);
    return { id: slugify(name), name, icon: detail.icon, desc: detail.desc, quizCount: detail.quizCount };
  });
}

function slugify(str) {
  return str.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

// ==========================================
// 6. LOCALSTORAGE HELPERS
// ==========================================
function getQuizVerseUser() {
  try {
    const data = localStorage.getItem("quizVerseUser");
    return data ? JSON.parse(data) : null;
  } catch (e) {
    console.error("Error reading quizVerseUser:", e);
    return null;
  }
}

function saveQuizVerseUser(userObj) {
  try {
    localStorage.setItem("quizVerseUser", JSON.stringify(userObj));
  } catch (e) {
    console.error("Error saving quizVerseUser:", e);
  }
}

function resetQuizVerseUser() {
  if (confirm("Are you sure you want to reset your QuizVerse profile?\nThis will return you to the onboarding screen.")) {
    localStorage.removeItem("quizVerseUser");
    localStorage.removeItem("quizVerseLoggedIn");
    window.location.href = "login.html";
  }
}

function logoutQuizVerseUser() {
  localStorage.removeItem("quizVerseLoggedIn");
  window.location.href = "login.html";
}

// ==========================================
// 7. QUIZ RECORDING & PROGRESS CALCULATION
// ==========================================
/**
 * Call this when a user completes a quiz.
 * Saves the attempt to localStorage and recalculates all stats.
 * @param {string} subjectName - The subject attempted
 * @param {string} difficulty  - "Easy" | "Medium" | "Hard"
 * @param {number} score       - Percentage score 0–100
 */
function recordQuizAttempt(subjectName, difficulty, score) {
  const user = getQuizVerseUser();
  if (!user) return;

  // Initialize storage arrays if missing (backward compat)
  if (!user.quizHistory) user.quizHistory = [];
  if (!user.subjectProgress) user.subjectProgress = {};

  const attempt = {
    subject: subjectName,
    difficulty: difficulty,
    score: score,
    date: new Date().toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" })
  };

  user.quizHistory.unshift(attempt); // newest first

  // Recalculate subject progress (average of all attempts for that subject)
  const subjectAttempts = user.quizHistory.filter(a => a.subject === subjectName);
  const avg = Math.round(subjectAttempts.reduce((sum, a) => sum + a.score, 0) / subjectAttempts.length);
  user.subjectProgress[subjectName] = avg;

  // Recalculate overall stats
  const allScores = user.quizHistory.map(a => a.score);
  user.stats = {
    completedQuizzes: user.quizHistory.length,
    averageScore: Math.round(allScores.reduce((s, v) => s + v, 0) / allScores.length),
    highestScore: Math.max(...allScores),
    rank: "N/A" // Rank requires a backend; kept N/A for frontend-only
  };

  saveQuizVerseUser(user);
}

// ==========================================
// 8. GLOBAL AUTH GUARD
// ==========================================
function checkAuth() {
  const currentPage = window.location.pathname.split("/").pop() || "index.html";
  const isLoggedIn = localStorage.getItem("quizVerseLoggedIn") === "true";
  const user = getQuizVerseUser();

  if (currentPage === "login.html") {
    const urlParams = new URLSearchParams(window.location.search);
    if (isLoggedIn && user && urlParams.get("edit") !== "true") {
      window.location.href = "index.html";
    }
    return;
  }

  // Block access to all pages if not logged in or profile missing
  if (!isLoggedIn || !user || !user.name) {
    localStorage.removeItem("quizVerseLoggedIn");
    window.location.href = "login.html";
  }
}

// ==========================================
// 9. SIDEBAR RENDERER
// ==========================================
function renderSidebar() {
  const sidebarMenu = document.querySelector(".sidebar-menu");
  if (!sidebarMenu) return;

  const user = getQuizVerseUser();
  const categories = getPersonalizedCategories(user).slice(0, 8);

  const urlParams = new URLSearchParams(window.location.search);
  const currentCategory = (urlParams.get("category") || "").toLowerCase();

  sidebarMenu.innerHTML = categories.map(cat => {
    const isActive = cat.name.toLowerCase() === currentCategory ? " active" : "";
    return `
      <a href="difficulty.html?category=${encodeURIComponent(cat.name)}" class="sidebar-item${isActive}">
        <span class="sidebar-icon">${cat.icon}</span>
        <span class="sidebar-label">${cat.name}</span>
      </a>
    `;
  }).join("");
}

// ==========================================
// 10. HEADER PROFILE SYNC
// ==========================================
function syncHeaderProfile() {
  const user = getQuizVerseUser();
  const profileLink = document.querySelector(".user-profile-icon");
  if (profileLink) {
    // Check/create wrapper .nav-user-control
    let controlDiv = profileLink.parentNode;
    if (!controlDiv.classList.contains("nav-user-control")) {
      controlDiv = document.createElement("div");
      controlDiv.className = "nav-user-control";
      profileLink.parentNode.insertBefore(controlDiv, profileLink);
      controlDiv.appendChild(profileLink);
    }

    // Set user name beside the avatar
    if (user && user.name) {
      profileLink.setAttribute("title", `${user.name} — View Profile`);
      let nameSpan = controlDiv.querySelector(".nav-user-name");
      if (!nameSpan) {
        nameSpan = document.createElement("span");
        nameSpan.className = "nav-user-name";
        controlDiv.insertBefore(nameSpan, profileLink);
      }
      nameSpan.textContent = user.name;
    }

    // Inject Search Bar just to the left of the user profile control
    let searchContainer = document.querySelector(".nav-search-container");
    if (!searchContainer && controlDiv.parentNode) {
      searchContainer = document.createElement("div");
      searchContainer.className = "nav-search-container";
      controlDiv.parentNode.insertBefore(searchContainer, controlDiv);
      
      searchContainer.innerHTML = `
        <div style="position: relative;">
          <span style="position: absolute; left: 10px; top: 50%; transform: translateY(-50%); font-size: 0.9rem; pointer-events: none;">🔍</span>
          <input type="text" id="nav-subject-search" placeholder="Search subjects..." autocomplete="off">
        </div>
        <div id="nav-search-dropdown" style="display: none; position: absolute; top: calc(100% + 5px); right: 0; width: 220px; background: var(--card-bg-elevated); border: 1px solid var(--light-gray); border-radius: 8px; box-shadow: var(--box-shadow-hover); z-index: 1000; max-height: 250px; overflow-y: auto; padding: 4px 0;">
        </div>
      `;
      setupSearchLogic();
    }

    // Update avatar image
    const img = profileLink.querySelector("img");
    if (img) {
      if (user && user.profilePicture) {
        img.src = user.profilePicture;
      } else {
        img.src = DEFAULT_AVATAR;
      }
      img.onerror = function() {
        img.src = DEFAULT_AVATAR;
      };
    }
  }
}

window.openSubject = function(subjectName) {
  const url = `difficulty.html?category=${encodeURIComponent(subjectName)}`;
  window.location.href = url;
};

function setupSearchLogic() {
  const input = document.getElementById("nav-subject-search");
  const dropdown = document.getElementById("nav-search-dropdown");
  if (!input || !dropdown) return;
  
  input.addEventListener("focus", () => {
    renderSearchResults(input.value);
  });
  
  input.addEventListener("blur", () => {
    // Delay to let mousedown event execute
    setTimeout(() => {
      dropdown.style.display = "none";
    }, 200);
  });
  
  input.addEventListener("input", () => {
    renderSearchResults(input.value);
  });

  // Event delegation on dropdown using 'mousedown' to handle clicks instantly
  dropdown.addEventListener("mousedown", (e) => {
    const item = e.target.closest(".search-dropdown-item");
    if (item) {
      const subject = item.getAttribute("data-subject");
      if (subject) {
        // Clear search input and hide dropdown before navigating
        dropdown.style.display = "none";
        input.value = "";
        openSubject(subject);
      }
    }
  });
}

function renderSearchResults(queryVal) {
  const dropdown = document.getElementById("nav-search-dropdown");
  if (!dropdown) return;
  
  const query = queryVal.trim().toLowerCase();
  if (!query) {
    dropdown.style.display = "none";
    return;
  }
  
  const user = getQuizVerseUser();
  const relevantSubjects = getPersonalizedCategories(user);
  
  const matches = relevantSubjects.filter(sub => (sub.name || "").toLowerCase().includes(query));
  
  dropdown.style.display = "block";
  if (matches.length === 0) {
    dropdown.innerHTML = `
      <div style="padding: 10px 16px; font-size: 0.88rem; color: var(--text-muted); text-align: center;">
        No subjects found.
      </div>
    `;
  } else {
    dropdown.innerHTML = matches.map(sub => `
      <div class="search-dropdown-item" data-subject="${escapeHtml(sub.name)}">
        <span>${sub.icon}</span>
        <span>${sub.name}</span>
      </div>
    `).join("");
  }
}

// ==========================================
// 11. HOME PAGE RENDERER
// ==========================================
function renderHomePage() {
  const user = getQuizVerseUser();
  if (!user) return;

  // Personalized greeting
  const heroTitle = document.querySelector(".hero-title");
  const heroDesc = document.querySelector(".hero-description");

  if (heroTitle) {
    heroTitle.innerHTML = `Welcome back, <span class="logo-accent">${escapeHtml(user.name)}</span>! 👋`;
  }

  if (heroDesc) {
    const goals = (user.goals || []).map(g => g.toLowerCase());
    const edu = (user.educationLevel || "").toLowerCase();
    let tagline = "Challenge yourself with interactive quizzes tailored to your academic profile.";

    if (edu === "school") {
      tagline = "Ready to strengthen your school concepts and ace your next examination?";
    } else if (goals.some(g => g.includes("placement"))) {
      tagline = "Let's sharpen your technical skills and get you placement-ready.";
    } else if (goals.some(g => g.includes("coding"))) {
      tagline = "Level up your programming and algorithmic thinking today.";
    } else if (goals.some(g => g.includes("exam"))) {
      tagline = "Let's get you exam-ready with focused practice quizzes.";
    }

    heroDesc.textContent = tagline;
  }

  // Inject "Recommended for You" section after features
  const featuresSection = document.getElementById("features");
  if (featuresSection) {
    // Remove if already exists (avoid duplicates on HMR/reload)
    const existing = document.getElementById("recommended-section");
    if (existing) existing.remove();

    const allCategories = getPersonalizedCategories(user);
    const initialCategories = allCategories.slice(0, 6);
    const additionalCategories = allCategories.slice(6);
    const courseKey = getCourseKey(user);
    const courseLabel = user.course || user.stream || user.classGroup || capitalize(user.educationLevel || "Personalized");

    const recSection = document.createElement("section");
    recSection.id = "recommended-section";
    recSection.className = "features-section";
    recSection.style.cssText = "border-top:1px solid var(--light-gray);";

    recSection.innerHTML = `
      <div class="container">
        <div class="section-title-box">
          <h2>Recommended for You</h2>
          <p>Curated for <strong>${escapeHtml(courseLabel)}</strong> students based on your learning profile.</p>
        </div>
        <div class="categories-page-grid">
          ${initialCategories.map(cat => renderCategoryCardHTML(cat)).join("")}
        </div>
        ${additionalCategories.length > 0 ? `
          <div id="additional-categories-wrapper" style="overflow: hidden; transition: max-height 0.4s ease-out; max-height: 0;">
            <div class="categories-page-grid" style="margin-top: 20px;">
              ${additionalCategories.map(cat => renderCategoryCardHTML(cat)).join("")}
            </div>
          </div>
          <div style="text-align:center;margin-top:32px;">
            <button id="toggle-categories-btn" class="btn btn-secondary" style="cursor: pointer; display: inline-flex; align-items: center; gap: 8px;">
              Explore All Categories &rarr;
            </button>
          </div>
        ` : `
          <div style="text-align:center;margin-top:32px;">
            <a href="categories.html" class="btn btn-secondary">Explore All Categories &rarr;</a>
          </div>
        `}
      </div>
    `;

    featuresSection.after(recSection);

    // Setup expand/collapse logic
    const toggleBtn = document.getElementById("toggle-categories-btn");
    const wrapper = document.getElementById("additional-categories-wrapper");
    if (toggleBtn && wrapper) {
      toggleBtn.addEventListener("click", () => {
        const isCollapsed = wrapper.style.maxHeight === "0px" || wrapper.style.maxHeight === "0" || !wrapper.style.maxHeight;
        if (isCollapsed) {
          wrapper.style.maxHeight = wrapper.scrollHeight + "px";
          toggleBtn.innerHTML = "Show Less &uarr;";
        } else {
          wrapper.style.maxHeight = "0px";
          toggleBtn.innerHTML = "Explore All Categories &rarr;";
        }
      });
    }
  }
}

// ==========================================
// 12. CATEGORIES PAGE RENDERER
// ==========================================
function renderCategoriesPage() {
  const container = document.querySelector(".categories-page-container");
  if (!container) return;

  const user = getQuizVerseUser();

  // Handle missing user or missing specialization details
  const hasSpecialization = user && (user.course || user.stream || user.classGroup || user.educationLevel);
  if (!user || !hasSpecialization) {
    container.innerHTML = `
      <div class="section-title-box">
        <h2>Categories</h2>
        <p>Explore subjects and test your knowledge.</p>
      </div>
      <div class="category-selection-card" style="padding: 48px; text-align: center; max-width: 540px; margin: 40px auto; border-radius: var(--border-radius); background: var(--card-bg); border: 1px solid var(--light-gray); box-shadow: var(--box-shadow);">
        <div style="font-size: 3.5rem; margin-bottom: 20px;">🎓</div>
        <h3 style="font-size: 1.4rem; font-weight: 700; margin-bottom: 12px; color: var(--text-color);">Learning Profile Incomplete</h3>
        <p style="color: var(--text-muted); font-size: 0.95rem; line-height: 1.6; margin-bottom: 30px;">
          Please complete your learning profile to see subjects relevant to you.
        </p>
        <button onclick="window.location.href='login.html?edit=true'" class="btn btn-primary" style="padding: 12px 30px;">
          Complete Setup
        </button>
      </div>
    `;
    return;
  }

  // Get subjects relevant to user specialization
  const categories = getPersonalizedCategories(user);
  const recommended = categories.slice(0, 6);
  const additional = categories.slice(6);

  // Remove static grid
  const staticGrid = container.querySelector(".categories-page-grid");
  if (staticGrid) staticGrid.remove();

  // Inject title-box update
  const titleBox = container.querySelector(".section-title-box");
  if (titleBox) {
    titleBox.querySelector("p").textContent = "Select a category to choose your difficulty level and start a quiz.";
  }

  // Insert dynamic sections
  const wrapper = document.createElement("div");
  wrapper.className = "categories-dynamic-wrapper";
  wrapper.innerHTML = `
    <div style="margin-bottom:48px;">
      <div style="display:flex;align-items:center;gap:10px;margin-bottom:20px;">
        <h3 style="font-size:1.35rem;font-weight:700;margin:0;">🎯 Recommended for You</h3>
        <span class="badge-profile-pill" style="font-size:0.8rem;padding:3px 12px;border-radius:12px;font-weight:600;">Based on Profile</span>
      </div>
      <div class="categories-page-grid">
        ${recommended.map(cat => renderCategoryCardHTML(cat)).join("")}
      </div>
    </div>
    
    ${additional.length > 0 ? `
      <div>
        <div style="display:flex;align-items:center;gap:10px;margin-bottom:20px;">
          <h3 style="font-size:1.35rem;font-weight:700;margin:0;">🌐 Additional Categories</h3>
          <span class="badge-profile-pill" style="font-size:0.8rem;padding:3px 12px;border-radius:12px;font-weight:600;">Explore More</span>
        </div>
        <div id="additional-categories-wrapper-page" style="overflow: hidden; transition: max-height 0.4s ease-out; max-height: 0;">
          <div class="categories-page-grid" style="margin-top: 10px;">
            ${additional.map(cat => renderCategoryCardHTML(cat)).join("")}
          </div>
        </div>
        <div style="text-align:center;margin-top:32px;">
          <button id="toggle-categories-page-btn" class="btn btn-secondary" style="cursor: pointer; display: inline-flex; align-items: center; gap: 8px;">
            Explore All Categories &rarr;
          </button>
        </div>
      </div>
    ` : ""}
  `;

  // Remove any previously appended wrapper to avoid duplicate elements
  const oldWrapper = container.querySelector(".categories-dynamic-wrapper");
  if (oldWrapper) oldWrapper.remove();

  if (titleBox) {
    titleBox.after(wrapper);
  } else {
    container.appendChild(wrapper);
  }

  // Setup expandable categories accordion toggle
  const toggleBtn = document.getElementById("toggle-categories-page-btn");
  const additionalWrapper = document.getElementById("additional-categories-wrapper-page");
  if (toggleBtn && additionalWrapper) {
    toggleBtn.addEventListener("click", () => {
      const isCollapsed = additionalWrapper.style.maxHeight === "0px" || additionalWrapper.style.maxHeight === "0" || !additionalWrapper.style.maxHeight;
      if (isCollapsed) {
        additionalWrapper.style.maxHeight = additionalWrapper.scrollHeight + "px";
        toggleBtn.innerHTML = "Show Less &uarr;";
      } else {
        additionalWrapper.style.maxHeight = "0px";
        toggleBtn.innerHTML = "Explore All Categories &rarr;";
      }
    });
  }
}

// ==========================================
// SUBJECT VISUAL MAPPING — Centralized image system
// ==========================================
/**
 * Maps every subject to its visual asset. Priorities:
 * 1. User-supplied logos in images/ (Python, Java, C++, Web Dev)
 * 2. Custom SVG illustrations in images/subjects/
 * 3. Graceful emoji fallback for unmapped subjects
 */
const SUBJECT_VISUALS = {
  // ---- Programming & CS (user-supplied logos + SVGs) ----
  "Programming":           { image: "images/subjects/programming.svg",           alt: "Programming code editor",         category: "programming" },
  "Python":                { image: "images/python.jpg",                         alt: "Python programming language logo", category: "programming" },
  "Data Structures":       { image: "images/subjects/data-structures.svg",       alt: "Binary tree data structure",       category: "programming" },
  "Algorithms":            { image: "images/subjects/algorithms.svg",            alt: "Algorithm flowchart",              category: "programming" },
  "Database Systems":      { image: "images/subjects/database-systems.svg",      alt: "Database system illustration",     category: "programming" },
  "Operating Systems":     { image: "images/subjects/operating-systems.svg",     alt: "Operating system layers",          category: "programming" },
  "Computer Networks":     { image: "images/subjects/computer-networks.svg",     alt: "Network topology diagram",         category: "programming" },
  "Web Development":       { image: "images/html css js.jpg",                    alt: "HTML CSS JavaScript logos",         category: "programming" },
  "Computer Architecture": { image: "images/subjects/computer-architecture.svg", alt: "CPU chip architecture",            category: "programming" },
  "Software Engineering":  { image: "images/subjects/software-engineering.svg",  alt: "Software development workflow",    category: "programming" },
  "Digital Electronics":   { image: "images/subjects/digital-electronics.svg",   alt: "Logic gates diagram",              category: "engineering" },
  "Cyber Security":        { image: "images/subjects/cyber-security.svg",        alt: "Security shield and lock",         category: "programming" },
  "Cloud Computing":       { image: "images/subjects/cloud-computing.svg",       alt: "Cloud infrastructure",             category: "programming" },
  "Computer Science Basics":{ image: "images/subjects/computer-science-basics.svg",alt: "Computer fundamentals",           category: "programming" },
  "Computer Basics":       { image: "images/subjects/computer-basics.svg",       alt: "Basic computer illustration",      category: "programming" },

  // ---- AI / ML / Data Science ----
  "Machine Learning":           { image: "images/subjects/machine-learning.svg",           alt: "Neural network diagram",              category: "ai-ml" },
  "Artificial Intelligence":    { image: "images/subjects/artificial-intelligence.svg",     alt: "AI brain with circuits",               category: "ai-ml" },
  "Deep Learning":              { image: "images/subjects/deep-learning.svg",              alt: "Deep neural network layers",           category: "ai-ml" },
  "Data Science":               { image: "images/subjects/data-science.svg",               alt: "Data visualization charts",            category: "ai-ml" },
  "Statistics":                 { image: "images/subjects/statistics.svg",                 alt: "Statistical distribution curve",       category: "science" },
  "Computer Vision":            { image: "images/subjects/computer-vision.svg",            alt: "Computer vision scanning",             category: "ai-ml" },
  "Natural Language Processing":{ image: "images/subjects/natural-language-processing.svg", alt: "Text analysis illustration",           category: "ai-ml" },

  // ---- Electronics / EEE ----
  "Analog Electronics":    { image: "images/subjects/analog-electronics.svg",    alt: "Analog circuit waveform",       category: "engineering" },
  "Signals & Systems":     { image: "images/subjects/signals-systems.svg",       alt: "Signal waveform analysis",      category: "engineering" },
  "Communication Systems": { image: "images/subjects/communication-systems.svg", alt: "Radio communication tower",     category: "engineering" },
  "Microprocessors":       { image: "images/subjects/microprocessors.svg",       alt: "Microprocessor chip",           category: "engineering" },
  "Control Systems":       { image: "images/subjects/control-systems.svg",       alt: "Control feedback loop",         category: "engineering" },
  "VLSI Design":           { image: "images/subjects/vlsi-design.svg",           alt: "VLSI integrated circuit",       category: "engineering" },
  "Electromagnetics":      { image: "images/subjects/electromagnetics.svg",      alt: "Electromagnetic wave",          category: "engineering" },
  "Electrical Circuits":   { image: "images/subjects/electrical-circuits.svg",   alt: "Electrical circuit diagram",    category: "engineering" },
  "Electrical Machines":   { image: "images/subjects/electrical-machines.svg",   alt: "Electric motor illustration",   category: "engineering" },
  "Power Systems":         { image: "images/subjects/power-systems.svg",         alt: "Power transmission tower",      category: "engineering" },
  "Power Electronics":     { image: "images/subjects/power-electronics.svg",     alt: "Power electronics circuit",     category: "engineering" },
  "Instrumentation":       { image: "images/subjects/instrumentation.svg",       alt: "Measurement instruments",       category: "engineering" },
  "Electronics":           { image: "images/subjects/electronics.svg",           alt: "Electronic circuit board",      category: "engineering" },

  // ---- Mechanical Engineering ----
  "Engineering Mechanics":    { image: "images/subjects/engineering-mechanics.svg",    alt: "Force vectors on structure",         category: "engineering" },
  "Thermodynamics":           { image: "images/subjects/thermodynamics.svg",           alt: "Heat engine thermodynamics",         category: "engineering" },
  "Fluid Mechanics":          { image: "images/subjects/fluid-mechanics.svg",          alt: "Fluid flow dynamics",                category: "engineering" },
  "Manufacturing Technology": { image: "images/subjects/manufacturing-technology.svg", alt: "Manufacturing machinery",             category: "engineering" },
  "Machine Design":           { image: "images/subjects/machine-design.svg",           alt: "Mechanical gear design",              category: "engineering" },
  "Material Science":         { image: "images/subjects/material-science.svg",         alt: "Crystal lattice structure",           category: "engineering" },
  "Heat Transfer":            { image: "images/subjects/heat-transfer.svg",            alt: "Heat transfer illustration",          category: "engineering" },
  "Kinematics":               { image: "images/subjects/kinematics.svg",               alt: "Mechanism linkage diagram",           category: "engineering" },
  "CAD/CAM":                  { image: "images/subjects/cad-cam.svg",                  alt: "CAD 3D wireframe design",             category: "engineering" },

  // ---- Civil Engineering ----
  "Structural Engineering":     { image: "images/subjects/structural-engineering.svg",     alt: "Truss bridge structure",        category: "engineering" },
  "Geotechnical Engineering":   { image: "images/subjects/geotechnical-engineering.svg",   alt: "Soil foundation layers",        category: "engineering" },
  "Surveying":                  { image: "images/subjects/surveying.svg",                  alt: "Land surveying equipment",      category: "engineering" },
  "Construction Management":    { image: "images/subjects/construction-management.svg",    alt: "Construction site with crane",  category: "engineering" },
  "Environmental Engineering":  { image: "images/subjects/environmental-engineering.svg",  alt: "Environmental engineering",     category: "engineering" },
  "Transportation Engineering": { image: "images/subjects/transportation-engineering.svg", alt: "Highway design engineering",    category: "engineering" },
  "Concrete Technology":        { image: "images/subjects/concrete-technology.svg",        alt: "Concrete testing cube",         category: "engineering" },
  "Soil Mechanics":             { image: "images/subjects/soil-mechanics.svg",             alt: "Soil layers analysis",          category: "engineering" },

  // ---- Commerce / Business ----
  "Business Studies":          { image: "images/subjects/business-studies.svg",          alt: "Business strategy briefcase",     category: "business" },
  "Accounting":                { image: "images/subjects/accounting.svg",                alt: "Accounting ledger book",          category: "business" },
  "Economics":                 { image: "images/subjects/economics.svg",                 alt: "Economics supply demand graph",   category: "business" },
  "Marketing Management":     { image: "images/subjects/marketing-management.svg",      alt: "Marketing target illustration",   category: "business" },
  "Human Resource Management": { image: "images/subjects/human-resource-management.svg", alt: "HR organization chart",           category: "business" },
  "Financial Management":     { image: "images/subjects/financial-management.svg",      alt: "Financial growth chart",           category: "business" },
  "Business Law":              { image: "images/subjects/business-law.svg",              alt: "Scales of justice",               category: "business" },
  "Operations Management":    { image: "images/subjects/operations-management.svg",     alt: "Operations workflow",              category: "business" },
  "Business Communication":   { image: "images/subjects/business-communication.svg",    alt: "Business communication",           category: "business" },
  "Entrepreneurship":          { image: "images/subjects/entrepreneurship.svg",          alt: "Startup rocket launch",           category: "business" },
  "Business Economics":        { image: "images/subjects/business-economics.svg",        alt: "Market economics chart",           category: "business" },
  "Taxation":                  { image: "images/subjects/taxation.svg",                  alt: "Tax calculation illustration",    category: "business" },
  "Auditing":                  { image: "images/subjects/auditing.svg",                  alt: "Financial audit review",           category: "business" },
  "Costing":                   { image: "images/subjects/costing.svg",                   alt: "Cost calculation abacus",          category: "business" },
  "Banking":                   { image: "images/subjects/banking.svg",                   alt: "Bank building illustration",       category: "business" },
  "Strategic Management":      { image: "images/subjects/strategic-management.svg",      alt: "Strategic chess pieces",           category: "business" },
  "Business Analytics":        { image: "images/subjects/business-analytics.svg",        alt: "Analytics dashboard charts",       category: "business" },
  "International Business":   { image: "images/subjects/international-business.svg",    alt: "Global trade illustration",        category: "business" },

  // ---- Science ----
  "Mathematics":          { image: "images/subjects/mathematics.svg",          alt: "Mathematical symbols and geometry",  category: "science" },
  "Advanced Mathematics": { image: "images/subjects/advanced-mathematics.svg", alt: "Advanced mathematical equations",    category: "science" },
  "Physics":              { image: "images/subjects/physics.svg",              alt: "Physics atom and forces",            category: "science" },
  "Chemistry":            { image: "images/subjects/chemistry.svg",            alt: "Chemistry molecules and beakers",    category: "science" },
  "Biology":              { image: "images/subjects/biology.svg",              alt: "Biology cell and DNA",               category: "science" },
  "Science":              { image: "images/subjects/science.svg",              alt: "Science microscope and flask",        category: "science" },
  "Astronomy":            { image: "images/subjects/astronomy.svg",            alt: "Planets and telescope",               category: "science" },
  "Geology":              { image: "images/subjects/geology.svg",              alt: "Earth layers cross-section",          category: "science" },
  "Environmental Science":{ image: "images/subjects/environmental-science.svg",alt: "Environment and sustainability",     category: "science" },

  // ---- Humanities & Social ----
  "English Language":    { image: "images/subjects/english-language.svg",    alt: "Books and writing quill",          category: "humanities" },
  "History":             { image: "images/subjects/history.svg",             alt: "Historical architecture scroll",   category: "humanities" },
  "Political Science":   { image: "images/subjects/political-science.svg",   alt: "Parliament building dome",         category: "humanities" },
  "Geography":           { image: "images/subjects/geography.svg",           alt: "Map with compass rose",            category: "humanities" },
  "Sociology":           { image: "images/subjects/sociology.svg",           alt: "Community and connections",         category: "humanities" },
  "Psychology":          { image: "images/subjects/psychology.svg",          alt: "Brain and cognition",              category: "humanities" },
  "Social Science":      { image: "images/subjects/social-science.svg",      alt: "Globe and society",                category: "humanities" },

  // ---- General / Competitive ----
  "General Knowledge": { image: "images/subjects/general-knowledge.svg", alt: "Knowledge lightbulb and globe",  category: "general" },
  "Logical Reasoning": { image: "images/subjects/logical-reasoning.svg", alt: "Puzzle pieces interlocking",     category: "general" },
  "Aptitude":          { image: "images/subjects/aptitude.svg",          alt: "Aptitude target with symbols",   category: "general" },
  "Current Affairs":   { image: "images/subjects/current-affairs.svg",   alt: "Newspaper and globe",            category: "general" },

  // ---- Research / PG ----
  "Advanced Algorithms":        { image: "images/subjects/advanced-algorithms.svg",        alt: "Complex graph algorithm",        category: "programming" },
  "Advanced Computer Networks":{ image: "images/subjects/advanced-computer-networks.svg", alt: "Advanced network mesh",           category: "programming" },
  "Research Methodology":       { image: "images/subjects/research-methodology.svg",       alt: "Research methodology tools",     category: "science" },
  "Data Mining":                { image: "images/subjects/data-mining.svg",                alt: "Data pattern mining",             category: "ai-ml" },
  "Advanced DBMS":              { image: "images/subjects/advanced-dbms.svg",              alt: "Distributed database systems",    category: "programming" },
  "Cryptography":               { image: "images/subjects/cryptography.svg",               alt: "Encryption key and lock",        category: "programming" },
  "IoT":                        { image: "images/subjects/iot.svg",                        alt: "Connected IoT devices",           category: "engineering" },
  "Bioinformatics":             { image: "images/subjects/bioinformatics.svg",             alt: "DNA with data analysis",          category: "science" },
  "Project Management":         { image: "images/subjects/project-management.svg",         alt: "Project timeline chart",          category: "business" }
};

/**
 * Returns the visual mapping for a subject.
 * Falls back to a generated placeholder using the emoji icon.
 */
function getSubjectVisual(subjectName) {
  return SUBJECT_VISUALS[subjectName] || null;
}

/**
 * Category color mapping for card image backgrounds.
 * Provides subtle coordinated backgrounds when showing logos/images.
 */
const CATEGORY_COLORS = {
  "programming": "var(--primary-subtle)",
  "ai-ml":       "var(--primary-subtle)",
  "engineering": "var(--surface-secondary)",
  "science":     "var(--success-bg)",
  "business":    "var(--warning-bg)",
  "humanities":  "var(--error-bg)",
  "general":     "var(--surface-secondary)"
};

function renderCategoryCardHTML(cat) {
  const visual = getSubjectVisual(cat.name);
  const catColor = visual ? (CATEGORY_COLORS[visual.category] || "var(--surface-secondary)") : "var(--surface-secondary)";

  const imageSection = visual
    ? `<div class="category-card-image" style="background:${catColor}">
        <img src="${visual.image}" alt="${visual.alt}" loading="lazy" onerror="this.outerHTML='&lt;div class=&quot;category-card-icon&quot;&gt;${cat.icon}&lt;/div&gt;'">
       </div>`
    : `<div class="category-card-image category-card-image--emoji" style="background:${catColor}">
        <div class="category-card-icon">${cat.icon}</div>
       </div>`;

  return `
    <a href="difficulty.html?category=${encodeURIComponent(cat.name)}" class="category-page-card">
      ${imageSection}
      <div class="category-card-body">
        <div class="category-card-icon category-card-icon--small">${cat.icon}</div>
        <h3>${escapeHtml(cat.name)}</h3>
        <p>${escapeHtml(cat.desc)}</p>
        <span class="quiz-count-badge">${cat.quizCount}</span><span class="card-open" aria-hidden="true">↗</span>
      </div>
    </a>
  `;
}

// ==========================================
// 13. DIFFICULTY PAGE — QUIZ ENGINE
// ==========================================
// ==========================================
// 12b. CLIENT-SIDE QUESTION ENGINE
// ==========================================
function loadSubjectQuestions(subject, callback) {
  const slug = slugify(subject);
  const scriptId = `questions-${slug}`;
  
  if (document.getElementById(scriptId)) {
    if (callback) callback();
    return;
  }
  
  const script = document.createElement("script");
  script.id = scriptId;
  script.src = `js/questions/${slug}.js`;
  script.onload = () => {
    if (callback) callback();
  };
  script.onerror = () => {
    console.warn(`Could not load questions file for ${subject}. Fallbacks will be used.`);
    if (callback) callback();
  };
  document.body.appendChild(script);
}

function shuffleArray(array) {
  const arr = [...array];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getQuestionsForQuiz(subject, difficulty) {
  const allSubjectQuestions = (window.QuizVerseQuestions && window.QuizVerseQuestions[subject]) || [];
  
  // Filter by difficulty
  const pool = allSubjectQuestions.filter(q => (q.difficulty || "").toLowerCase() === difficulty.toLowerCase());
  
  if (pool.length === 0) {
    // If empty pool, use generic fallback questions
    return generatePlaceholderQuestions(subject, difficulty);
  }
  
  // Get recently used question IDs from localStorage
  const storageKey = `recent_questions_${slugify(subject)}_${difficulty.toLowerCase()}`;
  let recentIds = [];
  try {
    const stored = localStorage.getItem(storageKey);
    recentIds = stored ? JSON.parse(stored) : [];
  } catch (e) {
    console.error("Error reading recent questions from localStorage:", e);
  }
  
  // Filter out recent questions if there are enough unused questions
  let available = pool.filter(q => !recentIds.includes(q.id));
  
  // If we don't have at least 10 unused questions, reset the recent list or take what's available
  if (available.length < 10) {
    recentIds = [];
    available = pool;
  }
  
  // Shuffle available questions
  const shuffledPool = shuffleArray(available);
  
  // Select exactly 10 questions (or all available if less than 10)
  const selected = shuffledPool.slice(0, Math.min(10, shuffledPool.length));
  
  // Ensure uniqueness of selected IDs (just a safety check)
  const ids = selected.map(q => q.id);
  const uniqueIds = new Set(ids);
  if (ids.length !== uniqueIds.size) {
    const seen = new Set();
    const uniqueSelected = [];
    for (const q of selected) {
      if (!seen.has(q.id)) {
        seen.add(q.id);
        uniqueSelected.push(q);
      }
    }
    selected.length = 0;
    selected.push(...uniqueSelected);
  }
  
  // Shuffle answer options for each selected question
  const finalQuestions = selected.map(q => {
    const options = [...q.options];
    const shuffledOptions = shuffleArray(options);
    
    return {
      ...q,
      options: shuffledOptions,
      correctIndex: shuffledOptions.indexOf(q.answer)
    };
  });
  
  // Save newly used IDs to localStorage
  const newRecentIds = [...recentIds, ...selected.map(q => q.id)];
  const cap = Math.max(10, pool.length - 10);
  if (newRecentIds.length > cap) {
    newRecentIds.splice(0, newRecentIds.length - cap);
  }
  
  try {
    localStorage.setItem(storageKey, JSON.stringify(newRecentIds));
  } catch (e) {
    console.error("Error writing recent questions to localStorage:", e);
  }
  
  return finalQuestions;
}

function renderDifficultyPage() {
  const titleEl = document.getElementById("detail-category-title");
  const iconEl = document.getElementById("detail-category-icon");
  const descEl = document.getElementById("detail-category-desc");
  if (!titleEl) return;

  const urlParams = new URLSearchParams(window.location.search);
  const categoryName = decodeURIComponent(urlParams.get("category") || "General Knowledge");
  const detail = getCategoryDetail(categoryName);

  if (titleEl) titleEl.textContent = `${categoryName} Quiz`;
  if (iconEl) iconEl.textContent = detail.icon;
  if (descEl) descEl.textContent = `You are about to start the ${categoryName} Quiz. Select your preferred difficulty level below.`;

  // Pre-load the questions file for this category
  loadSubjectQuestions(categoryName, () => {
    console.log(`Questions loaded for ${categoryName}`);
  });

  // Difficulty selection
  window.selectDifficulty = function(btn) {
    document.querySelectorAll(".difficulty-btn").forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
  };

  // Start Quiz — functional score generator
  const startBtn = document.querySelector(".btn-start-quiz");
  if (startBtn) {
    startBtn.textContent = "Start Quiz";
    startBtn.addEventListener("click", () => {
      const activeDiffBtn = document.querySelector(".difficulty-btn.active");
      const difficulty = activeDiffBtn ? activeDiffBtn.innerText.trim().replace(/^[^\s]+\s/, "") : "Easy";
      launchQuizModal(categoryName, difficulty);
    });
  }
}

/**
 * Launches an in-page quiz modal with 5 simulated questions.
 * Records the final score to the user profile on completion.
 */
function launchQuizModal(subject, difficulty) {
  const container = document.querySelector(".detail-container");
  if (!container) return;

  // Add the quiz-active class to toggle isolated scrolling and hide footer
  document.body.classList.add("quiz-active");

  // Get questions from global question bank (loaded dynamically)
  const questions = getQuestionsForQuiz(subject, difficulty);
  if (questions.length === 0) {
    alert("Could not load questions for this category/difficulty. Please try again or select another category.");
    return;
  }
  
  // Timer States
  const QUIZ_DURATIONS = {
    easy: 5 * 60,
    medium: 10 * 60,
    hard: 20 * 60
  };
  const diffKey = difficulty.toLowerCase();
  const QUIZ_TIME = QUIZ_DURATIONS[diffKey] || QUIZ_DURATIONS.easy;
  let timeRemaining = QUIZ_TIME;
  let timerInterval = null;
  let quizSubmitted = false;
  
  const userAnswers = [];
  let score = 0;

  // Make the container wide and spacious
  container.style.maxWidth = "1150px";
  container.style.transition = "max-width 0.3s ease";

  function startTimer() {
    if (timerInterval) clearInterval(timerInterval);
    timeRemaining = QUIZ_TIME;
    updateTimerUI();
    
    timerInterval = setInterval(() => {
      timeRemaining--;
      updateTimerUI();
      
      if (timeRemaining <= 0) {
        clearInterval(timerInterval);
        timerInterval = null;
        
        // Show validation box with time's up message
        const alertBox = document.getElementById("quiz-validation-alert");
        const alertMsg = document.getElementById("quiz-validation-alert-msg");
        if (alertBox && alertMsg) {
          alertMsg.textContent = "Time's up! Your quiz has been submitted automatically.";
          alertBox.style.display = "flex";
          alertBox.style.background = "#FEF3C7";
          alertBox.style.borderColor = "#F59E0B";
          alertBox.style.color = "#92400E";
          alertBox.scrollIntoView({ behavior: "smooth", block: "center" });
        }
        
        setTimeout(() => {
          window.submitQuiz(true);
        }, 1000);
      }
    }, 1000);
  }

  function stopTimer() {
    if (timerInterval) {
      clearInterval(timerInterval);
      timerInterval = null;
    }
  }

  function updateTimerUI() {
    const timerDisplay = document.getElementById("quiz-timer-display");
    if (!timerDisplay) return;
    
    const minutes = Math.floor(timeRemaining / 60);
    const seconds = timeRemaining % 60;
    const formattedMinutes = String(minutes).padStart(2, "0");
    const formattedSeconds = String(seconds).padStart(2, "0");
    timerDisplay.textContent = `${formattedMinutes}:${formattedSeconds}`;
    
    const timerContainer = document.getElementById("quiz-timer-container");
    if (timerContainer) {
      timerContainer.classList.remove("timer-warning", "timer-danger");
      if (timeRemaining <= 30) {
        timerContainer.classList.add("timer-danger");
      } else if (timeRemaining <= 120) {
        timerContainer.classList.add("timer-warning");
      }
    }
  }

  window.stopActiveQuizTimer = stopTimer;

  function renderQuizTakingScreen() {
    container.style.maxWidth = "1150px";
    container.innerHTML = `
      <a href="javascript:void(0)" onclick="restoreDifficultyPage()" class="back-btn">&larr; Back to Selection</a>
      
      <div class="category-selection-card" style="padding: 40px; text-align: left; max-width: 100%;">
        <div style="display:flex; justify-content:space-between; align-items:center; border-bottom: 2px solid var(--light-gray); padding-bottom: 20px; margin-bottom: 30px; flex-wrap: wrap; gap: 16px;">
          <div>
            <h2 style="font-size: 1.8rem; font-weight: 700; margin: 0; color: var(--text-color); display: flex; align-items: center; gap: 10px;">
              <span id="quiz-header-icon"></span> ${subject} Quiz
            </h2>
            <p style="font-size: 0.95rem; color: var(--text-muted); margin: 4px 0 0 0; font-weight: 500;">
              ${difficulty} Difficulty • Answer all ${questions.length} questions
            </p>
          </div>
          <div style="display: flex; align-items: center; gap: 12px; flex-wrap: wrap;">
            <div id="quiz-timer-container" class="quiz-timer-badge" style="font-size: 0.95rem; font-weight: 700; padding: 6px 16px; border-radius: 20px; display: flex; align-items: center; gap: 6px; transition: all 0.3s ease;">
              <span>⏱</span> <span id="quiz-timer-display">10:00</span>
            </div>
            <div class="quiz-questions-badge" style="font-size: 0.9rem; background: #EEF2FF; color: var(--primary-color); padding: 6px 16px; border-radius: 20px; font-weight: 600;">
              10 Questions
            </div>
          </div>
        </div>

        <form id="quiz-form" onsubmit="handleQuizSubmit(event)">
          <div style="display: flex; flex-direction: column; gap: 24px; margin-bottom: 30px;">
            ${questions.map((q, idx) => {
              const correctIdx = q.correctIndex !== undefined ? q.correctIndex : q.correct;
              return `
                <div id="question-card-${idx}" style="background: var(--surface-secondary); border: 1px solid var(--light-gray); border-radius: 14px; padding: 24px; transition: border-color 0.3s;">
                  <h4 style="font-size: 0.95rem; font-weight: 700; color: var(--primary-color); margin: 0 0 8px 0;">Question ${idx + 1}</h4>
                  <p style="font-size: 1.05rem; font-weight: 600; margin: 0 0 16px 0; color: var(--text-color); line-height: 1.5;">${escapeHtml(q.question)}</p>
                  
                  <div class="quiz-options-list" style="display: flex; flex-direction: column; gap: 10px;">
                    ${q.options.map((opt, i) => `
                      <label class="quiz-option-label">
                        <input type="radio" name="question_${idx}" value="${i}" style="width: 18px; height: 18px; accent-color: var(--primary-color); cursor: pointer;" onchange="selectOptionUI(this, ${idx}, ${i})">
                        <span>${String.fromCharCode(65 + i)}. ${escapeHtml(opt)}</span>
                      </label>
                    `).join("")}
                  </div>
                </div>
              `;
            }).join("")}
          </div>

          <div id="quiz-validation-alert" style="display:none; background:#FEE2E2; border:1px solid #FCA5A5; color:#991B1B; padding:12px 16px; border-radius:10px; font-size:0.9rem; font-weight:600; margin-bottom:20px; align-items:center; gap:8px;">
            <span>⚠️</span>
            <span id="quiz-validation-alert-msg"></span>
          </div>

          <div style="text-align: center;">
            <button type="submit" class="btn btn-primary" style="padding: 14px 40px; font-size: 1.1rem;">Submit Quiz</button>
          </div>
        </form>
      </div>
    `;

    // Set header icon dynamically
    const headerIcon = document.getElementById("quiz-header-icon");
    if (headerIcon) {
      headerIcon.textContent = getCategoryDetail(subject).icon;
    }
    
    // Start countdown timer automatically on screen load
    startTimer();
  }

  // Define global-facing functions for this quiz session
  window.selectOptionUI = function(input, questionIdx, optionIdx) {
    const labels = input.closest(".quiz-options-list").querySelectorAll(".quiz-option-label");
    labels.forEach((label, i) => {
      label.style.background = "";
      label.style.borderColor = "";
      label.style.color = "";
      if (i === optionIdx) {
        label.classList.add("selected");
      } else {
        label.classList.remove("selected");
      }
    });
  };

  window.showQuizValidationAlert = function(msg) {
    const alertBox = document.getElementById("quiz-validation-alert");
    const alertMsg = document.getElementById("quiz-validation-alert-msg");
    if (alertBox && alertMsg) {
      alertMsg.textContent = msg;
      alertBox.style.display = "flex";
      // Auto scroll to the alert box itself
      alertBox.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  };

  window.submitQuiz = function(isTimeout) {
    if (quizSubmitted) return;
    quizSubmitted = true;
    
    // Stop countdown immediately
    stopTimer();
    
    // Check for unanswered questions
    const unansweredIndices = [];
    questions.forEach((q, idx) => {
      const checked = document.querySelector(`input[name="question_${idx}"]:checked`);
      if (!checked) {
        unansweredIndices.push(idx);
        userAnswers[idx] = -1; // Unanswered questions marked incorrect
      } else {
        userAnswers[idx] = parseInt(checked.value, 10);
      }
    });

    if (unansweredIndices.length > 0 && !isTimeout) {
      // Revert submission block for manual submit validation fail
      quizSubmitted = false;
      
      showQuizValidationAlert(`Please answer all questions before submitting. (Missing: ${unansweredIndices.map(i => i + 1).join(", ")})`);
      
      const firstUnansweredCard = document.getElementById(`question-card-${unansweredIndices[0]}`);
      if (firstUnansweredCard) {
        firstUnansweredCard.scrollIntoView({ behavior: "smooth", block: "center" });
        // Blinks border red
        firstUnansweredCard.style.borderColor = "#DC2626";
        setTimeout(() => {
          firstUnansweredCard.style.borderColor = "#e2e5f0";
        }, 2000);
      }
      return;
    }

    // Calculate score
    score = 0;
    questions.forEach((q, idx) => {
      const correctIdx = q.correctIndex !== undefined ? q.correctIndex : q.correct;
      if (userAnswers[idx] === correctIdx) {
        score++;
      }
    });

    // Record the attempt
    const scorePercent = Math.round((score / questions.length) * 100);
    recordQuizAttempt(subject, difficulty, scorePercent);

    window.currentQuizScore = score; // Cache score in active session
    document.body.classList.remove("quiz-active"); // Restore standard body scrolling and footer

    // Render results
    renderResultsScreen(score);
  };

  window.handleQuizSubmit = function(event) {
    if (event) event.preventDefault();
    window.submitQuiz(false);
  };

  window.renderResultsScreen = function(scoreVal) {
    if (scoreVal === undefined) scoreVal = window.currentQuizScore || 0;
    const scorePercent = Math.round((scoreVal / questions.length) * 100);
    container.style.maxWidth = "520px";

    container.innerHTML = `
      <div class="category-selection-card" style="padding: 48px 32px; text-align: center; max-width: 100%;">
        <div style="font-size: 3.5rem; margin-bottom: 16px;">${scoreVal >= 7 ? "🎉" : scoreVal >= 4 ? "👍" : "📚"}</div>
        <h2 style="font-size: 1.6rem; font-weight: 700; margin-bottom: 8px; color: var(--text-color);">Quiz Completed!</h2>
        
        <div style="font-size: 4rem; font-weight: 800; color: var(--primary-color); margin: 24px 0 12px 0; line-height: 1;">
          ${scoreVal}/${questions.length}
        </div>
        
        <h3 style="font-size: 1.2rem; font-weight: 700; margin-bottom: 4px; color: var(--text-color);">${subject}</h3>
        <p style="color: var(--text-muted); font-size: 0.9rem; margin-bottom: 24px; text-transform: uppercase; letter-spacing: 1px; font-weight: 600;">
          ${difficulty} Difficulty
        </p>
        
        <div class="quiz-results-summary" style="background: var(--surface-secondary); padding: 16px; border-radius: 12px; margin-bottom: 32px; border: 1px solid var(--light-gray);">
          <p style="font-size: 0.95rem; color: var(--text-color); margin: 0;">
            <strong>${scoreVal}</strong> correct answers • <strong>${questions.length - scoreVal}</strong> incorrect
          </p>
          <p style="font-size: 0.8rem; color: var(--text-muted); margin-top: 4px; margin-bottom: 0;">
            Accuracy: ${scorePercent}%
          </p>
        </div>
        
        <div style="display: flex; flex-direction: column; gap: 12px;">
          <button onclick="showQuizReview()" class="btn btn-secondary" style="width:100%; padding: 12px;">👁️ Review Answers</button>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px;">
            <button onclick="retryQuiz()" class="btn btn-primary" style="padding: 12px;">Try Again</button>
            <a href="categories.html" class="btn btn-secondary" style="display: flex; align-items: center; justify-content: center; text-decoration: none; padding: 12px;">Categories</a>
          </div>
        </div>
      </div>
    `;
  };

  window.showQuizReview = function() {
    container.style.maxWidth = "800px";
    
    container.innerHTML = `
      <div class="category-selection-card" style="padding: 36px; text-align: left; max-width: 100%;">
        <h2 style="font-size:1.6rem;font-weight:700;margin-bottom:24px;text-align:center;color:var(--text-color);">Review Quiz Answers</h2>
        <div style="display:flex;flex-direction:column;gap:24px;margin-bottom:32px;">
          ${questions.map((q, idx) => {
            const chosen = userAnswers[idx];
            const correct = q.correctIndex !== undefined ? q.correctIndex : q.correct;
            const isCorrect = chosen === correct;
            return `
              <div style="border-bottom:1px solid var(--light-gray);padding-bottom:20px;">
                <h4 style="font-size:1rem;font-weight:600;margin-bottom:12px;color:var(--text-color);">
                  Q${idx + 1}. ${escapeHtml(q.question)}
                </h4>
                <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:12px;">
                  ${q.options.map((opt, i) => {
                    let badge = "";
                    let stateClass = "";
                    if (i === correct) {
                      badge = " (Correct)";
                      stateClass = "correct";
                    } else if (i === chosen) {
                      badge = " (Your Answer)";
                      stateClass = "chosen-incorrect";
                    }
                    
                    return `
                      <div class="review-option ${stateClass}" style="padding:10px 14px;border-radius:8px;font-size:0.9rem;font-weight:500;">
                        ${String.fromCharCode(65 + i)}. ${escapeHtml(opt)}${badge}
                      </div>
                    `;
                  }).join("")}
                </div>
                <p class="review-explanation" style="font-size:0.88rem;padding:12px;border-radius:8px;margin:0;">
                  <strong>Explanation:</strong> ${escapeHtml(q.explanation || "No explanation available.")}
                </p>
              </div>
            `;
          }).join("")}
        </div>
        <div style="text-align:center;">
          <button onclick="renderResultsScreen()" class="btn btn-primary" style="padding:12px 28px;">Back to Results</button>
        </div>
      </div>
    `;
  };

  window.retryQuiz = function() {
    launchQuizModal(subject, difficulty);
  };

  renderQuizTakingScreen();
}

/**
 * Generates placeholder quiz questions for any subject.
 * In production, swap this with an API call.
 */
function generatePlaceholderQuestions(subject, difficulty) {
  const pool = {
    "Accounting": [
      { question: "Which accounting principle states that revenues and expenses should be recorded in the period they occur?", options: ["Cash Basis Principle", "Accrual Principle", "Matching Principle", "Revenue Recognition Principle"], correct: 2 },
      { question: "A debit entry in accounts payable means:", options: ["An increase in liability", "A decrease in liability", "An increase in asset", "A decrease in asset"], correct: 1 },
      { question: "The accounting equation is:", options: ["Assets = Liabilities − Owner's Equity", "Assets = Liabilities + Owner's Equity", "Liabilities = Assets + Owner's Equity", "Equity = Assets + Liabilities"], correct: 1 },
      { question: "Depreciation is recorded to:", options: ["Increase asset value", "Spread asset cost over useful life", "Increase profit", "Reduce liability"], correct: 1 },
      { question: "Goodwill is a type of:", options: ["Tangible Asset", "Current Liability", "Intangible Asset", "Revenue"], correct: 2 }
    ],
    "Business Studies": [
      { question: "Which management function involves setting goals and deciding how to achieve them?", options: ["Organizing", "Planning", "Controlling", "Staffing"], correct: 1 },
      { question: "The 4 Ps of marketing are:", options: ["Price, Product, Place, Promotion", "People, Price, Process, Profit", "Product, Profit, Place, People", "Price, Profit, Plan, Promotion"], correct: 0 },
      { question: "Which type of organization has no legal identity separate from its owners?", options: ["Public Company", "Private Limited", "Sole Proprietorship", "Co-operative"], correct: 2 },
      { question: "MBO stands for:", options: ["Management by Operations", "Management by Objectives", "Marketing by Objectives", "Money by Operations"], correct: 1 },
      { question: "Which leadership style gives employees maximum freedom?", options: ["Autocratic", "Democratic", "Laissez-faire", "Transactional"], correct: 2 }
    ],
    "Economics": [
      { question: "Law of demand states that as price increases, demand:", options: ["Increases", "Remains same", "Decreases", "Fluctuates"], correct: 2 },
      { question: "GDP stands for:", options: ["Gross Domestic Product", "General Development Price", "Gross Dollar Profit", "General Domestic Profit"], correct: 0 },
      { question: "Which market has only one seller?", options: ["Oligopoly", "Monopoly", "Perfect Competition", "Duopoly"], correct: 1 },
      { question: "Inflation means:", options: ["Decrease in price level", "Increase in general price level", "Increase in GDP", "Decrease in employment"], correct: 1 },
      { question: "Fiscal policy is controlled by:", options: ["Central Bank", "Commercial Banks", "Government", "Private Sector"], correct: 2 }
    ],
    "Programming": [
      { question: "Which data structure operates on LIFO principle?", options: ["Queue", "Stack", "Array", "Tree"], correct: 1 },
      { question: "What does OOP stand for?", options: ["Object Oriented Programming", "Open Object Protocol", "Object Output Process", "Ordered Object Programming"], correct: 0 },
      { question: "A loop that never terminates is called:", options: ["Nested Loop", "For Loop", "Infinite Loop", "While Loop"], correct: 2 },
      { question: "Which symbol is used for single-line comments in Python?", options: ["//", "/* */", "#", "--"], correct: 2 },
      { question: "What is the time complexity of binary search?", options: ["O(n)", "O(n²)", "O(log n)", "O(1)"], correct: 2 }
    ],
    "Mathematics": [
      { question: "What is the derivative of sin(x)?", options: ["-cos(x)", "cos(x)", "tan(x)", "-sin(x)"], correct: 1 },
      { question: "The value of √(144) is:", options: ["11", "12", "13", "14"], correct: 1 },
      { question: "Which of the following is a prime number?", options: ["9", "15", "17", "21"], correct: 2 },
      { question: "The sum of angles in a triangle is:", options: ["90°", "180°", "270°", "360°"], correct: 1 },
      { question: "log₁₀(1000) = ?", options: ["2", "3", "4", "10"], correct: 1 }
    ]
  };

  // Return subject-specific questions or generic fallback
  const questions = pool[subject] || [
    { question: `What is a fundamental concept in ${subject}?`, options: ["Option A", "Option B", "Option C", "Option D"], correct: 0 },
    { question: `Which of the following is related to ${subject}?`, options: ["Concept X", "Concept Y", "Concept Z", "None"], correct: 1 },
    { question: `${subject} is primarily studied in which field?`, options: ["Arts", "Science", "Commerce", "All fields"], correct: 3 },
    { question: `A basic principle in ${subject} involves:`, options: ["Analysis", "Synthesis", "Application", "All of the above"], correct: 3 },
    { question: `Advanced topics in ${subject} include:`, options: ["Theory", "Practice", "Research", "All of the above"], correct: 3 }
  ];

  // Shuffle options slightly for higher difficulty (swap answers within question pool)
  return questions.slice(0, 5);
}

// ==========================================
// 14. PROFILE PAGE RENDERER
// ==========================================
function renderProfilePage() {
  const container = document.querySelector(".profile-container");
  if (!container) return;

  const user = getQuizVerseUser();
  if (!user) return;

  const courseKey = getCourseKey(user);
  const courseSubjects = COURSE_SUBJECTS_MAP[courseKey] || ["General Knowledge", "Logical Reasoning"];

  // ---- 14a. Avatar Rendering & Upload Controls ----
  const avatarCircle = document.getElementById("profile-avatar-circle");
  const btnAddAvatar = document.getElementById("btn-add-avatar");
  const btnRemoveAvatar = document.getElementById("btn-remove-avatar");
  const avatarFileInput = document.getElementById("avatar-file-input");

  if (avatarCircle) {
    if (user.profilePicture) {
      avatarCircle.src = user.profilePicture;
      if (btnRemoveAvatar) btnRemoveAvatar.style.display = "block";
      if (btnAddAvatar) btnAddAvatar.textContent = "🔄 Change Image";
    } else {
      avatarCircle.src = DEFAULT_AVATAR;
      if (btnRemoveAvatar) btnRemoveAvatar.style.display = "none";
      if (btnAddAvatar) btnAddAvatar.textContent = "📷 Add Image";
    }
    avatarCircle.onerror = function() {
      avatarCircle.src = DEFAULT_AVATAR;
    };
  }

  if (btnAddAvatar && avatarFileInput && !btnAddAvatar.dataset.listenerBound) {
    btnAddAvatar.dataset.listenerBound = "true";
    btnAddAvatar.addEventListener("click", () => {
      avatarFileInput.click();
    });

    avatarFileInput.addEventListener("change", (event) => {
      const file = event.target.files[0];
      if (!file) return;

      // Validate file type is image
      if (!file.type.startsWith("image/")) {
        alert("Please select a valid image file (PNG, JPEG, or WEBP).");
        avatarFileInput.value = "";
        return;
      }

      // Check size < 1.5MB to avoid localStorage capacity issues
      if (file.size > 1.5 * 1024 * 1024) {
        alert("Selected image is too large. Please select an image smaller than 1.5MB.");
        avatarFileInput.value = "";
        return;
      }

      const reader = new FileReader();
      reader.onload = function(e) {
        const dataUrl = e.target.result;
        
        const currentUser = getQuizVerseUser();
        if (currentUser) {
          currentUser.profilePicture = dataUrl;
          saveQuizVerseUser(currentUser);
          
          avatarCircle.src = dataUrl;
          if (btnRemoveAvatar) btnRemoveAvatar.style.display = "block";
          if (btnAddAvatar) btnAddAvatar.textContent = "🔄 Change Image";

          syncHeaderProfile();
        }
      };
      reader.readAsDataURL(file);
      avatarFileInput.value = "";
    });
  }

  if (btnRemoveAvatar && !btnRemoveAvatar.dataset.listenerBound) {
    btnRemoveAvatar.dataset.listenerBound = "true";
    btnRemoveAvatar.addEventListener("click", () => {
      if (confirm("Are you sure you want to remove your profile image?")) {
        const currentUser = getQuizVerseUser();
        if (currentUser) {
          currentUser.profilePicture = null;
          saveQuizVerseUser(currentUser);

          avatarCircle.src = DEFAULT_AVATAR;
          if (btnRemoveAvatar) btnRemoveAvatar.style.display = "none";
          if (btnAddAvatar) btnAddAvatar.textContent = "📷 Add Image";

          syncHeaderProfile();
        }
      }
    });
  }


  const nameEl = document.querySelector(".profile-name");
  const emailEl = document.querySelector(".profile-email");
  if (nameEl) nameEl.textContent = user.name;
  if (emailEl) emailEl.textContent = `${(user.name || "user").toLowerCase().replace(/\s+/g, ".")}@quizverse.edu`;

  // ---- 14b. Update Meta Grid (Education details) ----
  const metaGrid = document.querySelector(".profile-meta-grid");
  if (metaGrid) {
    let eduLine = capitalize(user.educationLevel || "Student");
    let programLine = "";

    if (user.educationLevel === "school") {
      programLine = [user.classGroup, user.stream, user.streamSub].filter(Boolean).join(" • ");
    } else {
      programLine = [user.course, user.year, user.semester].filter(Boolean).join(" • ");
    }

    metaGrid.innerHTML = `
      <div class="profile-meta-item">
        <span class="meta-label">Education:</span>
        <span class="meta-value">${escapeHtml(eduLine)}</span>
      </div>
      <div class="profile-meta-item">
        <span class="meta-label">Program / Class:</span>
        <span class="meta-value">${escapeHtml(programLine || "Not specified")}</span>
      </div>
      <div class="profile-meta-item">
        <span class="meta-label">Age:</span>
        <span class="meta-value">${user.age || "N/A"} years old</span>
      </div>
    `;
  }

  // ---- 14c. Edit + Reset Profile Buttons ----
  const editBtn = document.querySelector(".btn-edit-profile");
  if (editBtn) {
    editBtn.onclick = () => { window.location.href = "login.html?edit=true"; };

    if (!document.querySelector(".btn-logout-profile")) {
      const logoutBtn = document.createElement("button");
      logoutBtn.className = "btn btn-secondary btn-logout-profile";
      logoutBtn.style.cssText = "margin-left:12px;";
      logoutBtn.innerHTML = "⇥ Log Out";
      logoutBtn.onclick = () => {
        if (confirm("Are you sure you want to log out?")) {
          logoutQuizVerseUser();
        }
      };
      editBtn.after(logoutBtn);
    }
  }

  // ---- 14d. Learning Profile Section (inject before overall progress) ----
  const firstSection = container.querySelector(".profile-section");
  if (firstSection) {
    if (!document.getElementById("learning-profile-section")) {
      const skillMap = { beginner: "🌱 Beginner", intermediate: "⚡ Intermediate", advanced: "🚀 Advanced" };
      const skillLabel = skillMap[(user.skillLevel || "").toLowerCase()] || "⚡ Intermediate";

      const prefSection = document.createElement("div");
      prefSection.className = "profile-section";
      prefSection.id = "learning-profile-section";
      prefSection.innerHTML = `
        <h3 class="profile-section-title">Learning Profile &amp; Preferences</h3>
        <div style="background:var(--card-bg);border:1px solid var(--light-gray);border-radius:var(--border-radius);padding:24px;box-shadow:var(--box-shadow);">
          <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:24px;">
            <div>
              <h4 style="font-size:0.9rem;color:var(--text-muted);margin-bottom:10px;">Current Skill Level</h4>
              <span class="profile-pref-skill" style="display:inline-flex;align-items:center;gap:6px;background:#EEF2FF;color:var(--primary-color);font-weight:600;padding:8px 16px;border-radius:20px;font-size:0.9rem;">${skillLabel}</span>
            </div>
            <div>
              <h4 style="font-size:0.9rem;color:var(--text-muted);margin-bottom:10px;">Selected Goals</h4>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                ${(user.goals || []).length > 0
                  ? user.goals.map(g => `<span class="profile-pref-goal" style="background:#F1F5F9;color:var(--text-color);font-size:0.82rem;font-weight:500;padding:4px 12px;border-radius:12px;border:1px solid var(--light-gray);">${escapeHtml(g)}</span>`).join("")
                  : '<span style="color:var(--text-muted);font-size:0.85rem;">None specified</span>'}
              </div>
            </div>
            <div>
              <h4 style="font-size:0.9rem;color:var(--text-muted);margin-bottom:10px;">Curriculum Subjects</h4>
              <div style="display:flex;flex-wrap:wrap;gap:6px;">
                ${courseSubjects.slice(0, 6).map(i => `<span class="profile-pref-subject" style="background:#ECFEFF;color:#0891B2;font-size:0.82rem;font-weight:600;padding:4px 12px;border-radius:12px;border:1px solid #A5F3FC;">${escapeHtml(i)}</span>`).join("")}
                ${courseSubjects.length > 6 ? `<span style="color:var(--text-muted);font-size:0.82rem;font-weight:500;padding:4px 0;">+${courseSubjects.length - 6} more</span>` : ''}
              </div>
            </div>
          </div>
        </div>
      `;
      firstSection.before(prefSection);
    }
  }

  // ---- 14e. Overall Stats (dynamic, always from real data) ----
  const stats = user.stats || { completedQuizzes: 0, averageScore: 0, highestScore: 0, rank: "N/A" };
  const overallGrid = document.querySelector(".overall-stats-grid");
  if (overallGrid) {
    overallGrid.innerHTML = `
      <div class="profile-stat-card">
        <div class="profile-stat-icon">🏆</div>
        <h4 class="profile-stat-number">${stats.completedQuizzes}</h4>
        <p class="profile-stat-label">Completed Quizzes</p>
      </div>
      <div class="profile-stat-card">
        <div class="profile-stat-icon">🎯</div>
        <h4 class="profile-stat-number">${stats.completedQuizzes > 0 ? stats.averageScore + "%" : "0%"}</h4>
        <p class="profile-stat-label">Average Score</p>
      </div>
      <div class="profile-stat-card">
        <div class="profile-stat-icon">⭐</div>
        <h4 class="profile-stat-number">${stats.completedQuizzes > 0 ? stats.highestScore + "%" : "0%"}</h4>
        <p class="profile-stat-label">Highest Score</p>
      </div>
      <div class="profile-stat-card">
        <div class="profile-stat-icon">🏅</div>
        <h4 class="profile-stat-number">${stats.rank || "N/A"}</h4>
        <p class="profile-stat-label">Current Rank</p>
      </div>
    `;
  }

  // ---- 14f. Subject-Wise Progress (course-specific, real data, starts at 0%) ----
  const subjectGrid = document.querySelector(".subject-progress-grid");
  if (subjectGrid) {
    const subjectProgress = user.subjectProgress || {};

    subjectGrid.innerHTML = courseSubjects.map(sub => {
      const detail = getCategoryDetail(sub);
      const pct = subjectProgress[sub] !== undefined ? subjectProgress[sub] : 0;
      return `
        <div class="subject-progress-card">
          <div class="subject-card-header">
            <span class="subject-title">${detail.icon} ${escapeHtml(sub)}</span>
            <span class="subject-percent">${pct}%</span>
          </div>
          <div class="progress-bar-bg">
            <div class="progress-bar-fill" style="width:${pct}%;"></div>
          </div>
        </div>
      `;
    }).join("");
  }

  // ---- 14g. Recent Activity (real quiz history, empty state for new users) ----
  const activityGrid = document.querySelector(".recent-activity-grid");
  if (activityGrid) {
    const history = (user.quizHistory || []).slice(0, 6);
    if (history.length === 0) {
      activityGrid.innerHTML = `
        <div style="grid-column:1/-1;text-align:center;padding:40px 20px;color:var(--text-muted);">
          <div style="font-size:2.5rem;margin-bottom:12px;">📝</div>
          <p style="font-size:1rem;font-weight:500;">No quizzes attempted yet.</p>
          <p style="font-size:0.88rem;margin-top:4px;">Start a quiz from the <a href="categories.html" style="color:var(--primary-color);font-weight:600;">Categories</a> page!</p>
        </div>
      `;
    } else {
      const diffClass = { Easy: "badge-easy", Medium: "badge-medium", Hard: "badge-hard" };
      activityGrid.innerHTML = history.map(h => `
        <div class="activity-card">
          <div class="activity-header">
            <span class="activity-name">${getCategoryDetail(h.subject).icon} ${escapeHtml(h.subject)} Quiz</span>
            <span class="activity-difficulty ${diffClass[h.difficulty] || "badge-easy"}">${h.difficulty}</span>
          </div>
          <div class="activity-details">
            <p>Score: <strong>${h.score}%</strong></p>
            <p>Date: <span>${h.date}</span></p>
          </div>
        </div>
      `).join("");
    }
  }
}

// ==========================================
// 15. UTILITY FUNCTIONS
// ==========================================
function escapeHtml(str) {
  if (!str) return "";
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function capitalize(str) {
  if (!str) return "";
  return str.charAt(0).toUpperCase() + str.slice(1);
}

window.restoreDifficultyPage = function() {
  if (typeof window.stopActiveQuizTimer === "function") {
    window.stopActiveQuizTimer();
  }
  const container = document.querySelector(".detail-container");
  document.body.classList.remove("quiz-active");
  if (container && window.originalDifficultyHTML) {
    container.style.maxWidth = "680px";
    container.innerHTML = window.originalDifficultyHTML;
    renderDifficultyPage();
  }
};

// ==========================================
// 16. INITIALIZATION & RESPONSIVE CONTROLS
// ==========================================
function setupResponsiveControls() {
  // 1. Setup Hamburger Menu inside Navbar
  const navbar = document.querySelector(".navbar");
  const navMenu = document.querySelector(".nav-menu");
  const userControl = document.querySelector(".nav-user-control");
  
  if (navbar && navMenu && userControl) {
    let hamburger = document.querySelector(".nav-hamburger");
    if (!hamburger) {
      hamburger = document.createElement("button");
      hamburger.className = "nav-hamburger";
      hamburger.innerHTML = "☰";
      navbar.insertBefore(hamburger, navbar.firstChild);
      
      hamburger.addEventListener("click", (e) => {
        e.stopPropagation();
        navMenu.classList.toggle("active");
        hamburger.innerHTML = navMenu.classList.contains("active") ? "✕" : "☰";
      });
    }
    
    // Close mobile menu on clicking any navigation link
    const navLinks = document.querySelectorAll(".nav-link");
    navLinks.forEach(link => {
      link.addEventListener("click", () => {
        navMenu.classList.remove("active");
        if (hamburger) hamburger.innerHTML = "☰";
      });
    });
    
    // Close mobile menu on click outside
    document.addEventListener("click", (e) => {
      if (navMenu.classList.contains("active") && !navMenu.contains(e.target) && !hamburger.contains(e.target)) {
        navMenu.classList.remove("active");
        hamburger.innerHTML = "☰";
      }
    });
  }

  // 2. Setup Category Sidebar Drawer Toggle for Mobile/Tablet
  const sidebar = document.querySelector(".sidebar");
  if (sidebar) {
    // Backdrop overlay
    let backdrop = document.querySelector(".sidebar-backdrop");
    if (!backdrop) {
      backdrop = document.createElement("div");
      backdrop.className = "sidebar-backdrop";
      document.body.appendChild(backdrop);
      
      backdrop.addEventListener("click", () => {
        toggleSidebar(false);
      });
    }

    // Close button in sidebar header
    const sidebarHeader = document.querySelector(".sidebar-header");
    if (sidebarHeader && !sidebarHeader.querySelector(".sidebar-close-btn")) {
      const closeBtn = document.createElement("button");
      closeBtn.className = "sidebar-close-btn";
      closeBtn.innerHTML = "✕";
      sidebarHeader.appendChild(closeBtn);
      
      closeBtn.addEventListener("click", () => {
        toggleSidebar(false);
      });
    }

    // Sidebar Floating Action Button (FAB)
    let fab = document.querySelector(".sidebar-fab");
    if (!fab) {
      fab = document.createElement("button");
      fab.className = "sidebar-fab";
      fab.innerHTML = "📚";
      fab.setAttribute("title", "Open Quiz Subjects");
      document.body.appendChild(fab);
      
      fab.addEventListener("click", () => {
        const isOpen = document.body.classList.contains("sidebar-open");
        toggleSidebar(!isOpen);
      });
    }

    // Close sidebar on item click
    const sidebarItems = document.querySelectorAll(".sidebar-item");
    sidebarItems.forEach(item => {
      item.addEventListener("mousedown", () => toggleSidebar(false));
      item.addEventListener("click", () => toggleSidebar(false));
    });
  }
}

// Dynamic search container positioning is handled directly in CSS

function toggleSidebar(open) {
  const backdrop = document.querySelector(".sidebar-backdrop");
  if (open) {
    document.body.classList.add("sidebar-open");
    if (backdrop) {
      backdrop.style.display = "block";
      setTimeout(() => { backdrop.style.opacity = "1"; }, 10);
    }
  } else {
    document.body.classList.remove("sidebar-open");
    if (backdrop) {
      backdrop.style.opacity = "0";
      setTimeout(() => { backdrop.style.display = "none"; }, 300);
    }
  }
}

function reflowMobileHomepage() {
  const page = window.location.pathname.split("/").pop() || "index.html";
  if (page !== "index.html" && page !== "") return;

  const header = document.querySelector(".header");
  const navbar = document.querySelector(".navbar");
  const hero = document.querySelector(".hero");
  const featuresSection = document.querySelector(".features-section");
  const mainContent = document.querySelector(".main-content");
  
  if (!header || !navbar || !hero || !featuresSection || !mainContent) return;

  const searchContainer = document.querySelector(".nav-search-container");
  const heroContent = document.querySelector(".hero-content");
  const heroButtons = document.querySelector(".hero-buttons");
  const userControl = document.querySelector(".nav-user-control");

  if (window.innerWidth <= 768) {
    // 1. Create mobile search section if not exists
    let mobileSection = document.querySelector(".mobile-search-quiz-section");
    if (!mobileSection) {
      mobileSection = document.createElement("section");
      mobileSection.className = "mobile-search-quiz-section";
      
      // Insert immediately after .header
      header.parentNode.insertBefore(mobileSection, header.nextSibling);
    }

    // 2. Move search container and hero-buttons into mobile section
    if (searchContainer && searchContainer.parentNode !== mobileSection) {
      mobileSection.appendChild(searchContainer);
    }
    if (heroButtons && heroButtons.parentNode !== mobileSection) {
      mobileSection.appendChild(heroButtons);
    }

    // 3. Move .hero below .features-section
    if (hero.nextSibling !== featuresSection) {
      featuresSection.parentNode.insertBefore(hero, featuresSection.nextSibling);
    }
  } else {
    // 1. Restore search container to desktop position in navbar (before user control)
    if (searchContainer && userControl && searchContainer.parentNode !== navbar) {
      navbar.insertBefore(searchContainer, userControl);
    }

    // 2. Restore hero buttons back to hero content
    if (heroButtons && heroContent && heroButtons.parentNode !== heroContent) {
      heroContent.appendChild(heroButtons);
    }

    // 3. Restore .hero back to first child of main content (before features section)
    if (hero.nextSibling === featuresSection) {
      mainContent.insertBefore(hero, featuresSection);
    }

    // 4. Remove mobile section if exists
    const mobileSection = document.querySelector(".mobile-search-quiz-section");
    if (mobileSection) {
      mobileSection.remove();
    }
  }
}

if (typeof document !== "undefined") {
  document.addEventListener("DOMContentLoaded", () => {
    checkAuth();
    syncHeaderProfile();
    initThemeToggle();
    renderSidebar();

    const page = window.location.pathname.split("/").pop() || "index.html";
    if (page === "index.html" || page === "") {
      renderHomePage();
    } else if (page === "categories.html") {
      renderCategoriesPage();
    } else if (page === "difficulty.html") {
      const container = document.querySelector(".detail-container");
      if (container) {
        window.originalDifficultyHTML = container.innerHTML;
      }
      renderDifficultyPage();
    } else if (page === "profile.html") {
      renderProfilePage();
    }

    // Initialize responsive layout behaviors dynamically
    setupResponsiveControls();
    
    // Initialize mobile layout reflow dynamic triggers
    reflowMobileHomepage();
    window.addEventListener("resize", reflowMobileHomepage);
  });
}

// ==========================================
// 17. LIGHT / DARK THEME TOGGLE SYSTEM
// ==========================================
function initThemeToggle() {
  const currentTheme = localStorage.getItem("theme") || "light";
  
  if (currentTheme === "dark") {
    document.documentElement.classList.add("dark-mode");
  } else {
    document.documentElement.classList.remove("dark-mode");
  }

  // Find standard place to inject the toggle button
  const userControl = document.querySelector(".nav-user-control");
  const onboardingHeader = document.querySelector(".onboarding-header");

  if (userControl) {
    if (!document.querySelector(".theme-toggle-btn")) {
      const toggleBtn = createThemeToggleButton();
      userControl.insertBefore(toggleBtn, userControl.firstChild);
    }
  } else if (onboardingHeader) {
    if (!document.querySelector(".theme-toggle-btn")) {
      const toggleBtn = createThemeToggleButton();
      onboardingHeader.appendChild(toggleBtn);
    }
  }
}

function createThemeToggleButton() {
  const toggleBtn = document.createElement("button");
  toggleBtn.className = "theme-toggle-btn";
  
  const currentTheme = localStorage.getItem("theme") || "light";
  updateToggleBtnUI(toggleBtn, currentTheme);

  toggleBtn.addEventListener("click", () => {
    const isDark = document.documentElement.classList.contains("dark-mode");
    const newTheme = isDark ? "light" : "dark";
    
    if (newTheme === "dark") {
      document.documentElement.classList.add("dark-mode");
    } else {
      document.documentElement.classList.remove("dark-mode");
    }

    localStorage.setItem("theme", newTheme);

    // Sync all toggle buttons on the page (if there are multiple)
    document.querySelectorAll(".theme-toggle-btn").forEach(btn => {
      updateToggleBtnUI(btn, newTheme);
    });
  });

  return toggleBtn;
}

function updateToggleBtnUI(btn, theme) {
  if (theme === "dark") {
    btn.innerHTML = "☀️";
    btn.setAttribute("aria-label", "Switch to light mode");
    btn.setAttribute("title", "Switch to Light Mode");
  } else {
    btn.innerHTML = "🌙";
    btn.setAttribute("aria-label", "Switch to dark mode");
    btn.setAttribute("title", "Switch to Dark Mode");
  }
}
