const SUBJECT_VISUALS = {
  // ---- Programming & CS (user-supplied logos + SVGs) ----
  Programming: {
    image: "images/subjects/programming.svg",
    alt: "Programming code editor",
    category: "programming",
  },
  Python: {
    image: "images/python.jpg",
    alt: "Python programming language logo",
    category: "programming",
  },
  "Data Structures": {
    image: "images/subjects/data-structures.svg",
    alt: "Binary tree data structure",
    category: "programming",
  },
  Algorithms: {
    image: "images/subjects/algorithms.svg",
    alt: "Algorithm flowchart",
    category: "programming",
  },
  "Database Systems": {
    image: "images/subjects/database-systems.svg",
    alt: "Database system illustration",
    category: "programming",
  },
  "Operating Systems": {
    image: "images/subjects/operating-systems.svg",
    alt: "Operating system layers",
    category: "programming",
  },
  "Computer Networks": {
    image: "images/subjects/computer-networks.svg",
    alt: "Network topology diagram",
    category: "programming",
  },
  "Web Development": {
    image: "images/html css js.jpg",
    alt: "HTML CSS JavaScript logos",
    category: "programming",
  },
  "Computer Architecture": {
    image: "images/subjects/computer-architecture.svg",
    alt: "CPU chip architecture",
    category: "programming",
  },
  "Software Engineering": {
    image: "images/subjects/software-engineering.svg",
    alt: "Software development workflow",
    category: "programming",
  },
  "Digital Electronics": {
    image: "images/subjects/digital-electronics.svg",
    alt: "Logic gates diagram",
    category: "engineering",
  },
  "Cyber Security": {
    image: "images/subjects/cyber-security.svg",
    alt: "Security shield and lock",
    category: "programming",
  },
  "Cloud Computing": {
    image: "images/subjects/cloud-computing.svg",
    alt: "Cloud infrastructure",
    category: "programming",
  },
  "Computer Science Basics": {
    image: "images/subjects/computer-science-basics.svg",
    alt: "Computer fundamentals",
    category: "programming",
  },
  "Computer Basics": {
    image: "images/subjects/computer-basics.svg",
    alt: "Basic computer illustration",
    category: "programming",
  },

  // ---- AI / ML / Data Science ----
  "Machine Learning": {
    image: "images/subjects/machine-learning.svg",
    alt: "Neural network diagram",
    category: "ai-ml",
  },
  "Artificial Intelligence": {
    image: "images/subjects/artificial-intelligence.svg",
    alt: "AI brain with circuits",
    category: "ai-ml",
  },
  "Deep Learning": {
    image: "images/subjects/deep-learning.svg",
    alt: "Deep neural network layers",
    category: "ai-ml",
  },
  "Data Science": {
    image: "images/subjects/data-science.svg",
    alt: "Data visualization charts",
    category: "ai-ml",
  },
  Statistics: {
    image: "images/subjects/statistics.svg",
    alt: "Statistical distribution curve",
    category: "science",
  },
  "Computer Vision": {
    image: "images/subjects/computer-vision.svg",
    alt: "Computer vision scanning",
    category: "ai-ml",
  },
  "Natural Language Processing": {
    image: "images/subjects/natural-language-processing.svg",
    alt: "Text analysis illustration",
    category: "ai-ml",
  },

  // ---- Electronics / EEE ----
  "Analog Electronics": {
    image: "images/subjects/analog-electronics.svg",
    alt: "Analog circuit waveform",
    category: "engineering",
  },
  "Signals & Systems": {
    image: "images/subjects/signals-systems.svg",
    alt: "Signal waveform analysis",
    category: "engineering",
  },
  "Communication Systems": {
    image: "images/subjects/communication-systems.svg",
    alt: "Radio communication tower",
    category: "engineering",
  },
  Microprocessors: {
    image: "images/subjects/microprocessors.svg",
    alt: "Microprocessor chip",
    category: "engineering",
  },
  "Control Systems": {
    image: "images/subjects/control-systems.svg",
    alt: "Control feedback loop",
    category: "engineering",
  },
  "VLSI Design": {
    image: "images/subjects/vlsi-design.svg",
    alt: "VLSI integrated circuit",
    category: "engineering",
  },
  Electromagnetics: {
    image: "images/subjects/electromagnetics.svg",
    alt: "Electromagnetic wave",
    category: "engineering",
  },
  "Electrical Circuits": {
    image: "images/subjects/electrical-circuits.svg",
    alt: "Electrical circuit diagram",
    category: "engineering",
  },
  "Electrical Machines": {
    image: "images/subjects/electrical-machines.svg",
    alt: "Electric motor illustration",
    category: "engineering",
  },
  "Power Systems": {
    image: "images/subjects/power-systems.svg",
    alt: "Power transmission tower",
    category: "engineering",
  },
  "Power Electronics": {
    image: "images/subjects/power-electronics.svg",
    alt: "Power electronics circuit",
    category: "engineering",
  },
  Instrumentation: {
    image: "images/subjects/instrumentation.svg",
    alt: "Measurement instruments",
    category: "engineering",
  },
  Electronics: {
    image: "images/subjects/electronics.svg",
    alt: "Electronic circuit board",
    category: "engineering",
  },

  // ---- Mechanical Engineering ----
  "Engineering Mechanics": {
    image: "images/subjects/engineering-mechanics.svg",
    alt: "Force vectors on structure",
    category: "engineering",
  },
  Thermodynamics: {
    image: "images/subjects/thermodynamics.svg",
    alt: "Heat engine thermodynamics",
    category: "engineering",
  },
  "Fluid Mechanics": {
    image: "images/subjects/fluid-mechanics.svg",
    alt: "Fluid flow dynamics",
    category: "engineering",
  },
  "Manufacturing Technology": {
    image: "images/subjects/manufacturing-technology.svg",
    alt: "Manufacturing machinery",
    category: "engineering",
  },
  "Machine Design": {
    image: "images/subjects/machine-design.svg",
    alt: "Mechanical gear design",
    category: "engineering",
  },
  "Material Science": {
    image: "images/subjects/material-science.svg",
    alt: "Crystal lattice structure",
    category: "engineering",
  },
  "Heat Transfer": {
    image: "images/subjects/heat-transfer.svg",
    alt: "Heat transfer illustration",
    category: "engineering",
  },
  Kinematics: {
    image: "images/subjects/kinematics.svg",
    alt: "Mechanism linkage diagram",
    category: "engineering",
  },
  "CAD/CAM": {
    image: "images/subjects/cad-cam.svg",
    alt: "CAD 3D wireframe design",
    category: "engineering",
  },

  // ---- Civil Engineering ----
  "Structural Engineering": {
    image: "images/subjects/structural-engineering.svg",
    alt: "Truss bridge structure",
    category: "engineering",
  },
  "Geotechnical Engineering": {
    image: "images/subjects/geotechnical-engineering.svg",
    alt: "Soil foundation layers",
    category: "engineering",
  },
  Surveying: {
    image: "images/subjects/surveying.svg",
    alt: "Land surveying equipment",
    category: "engineering",
  },
  "Construction Management": {
    image: "images/subjects/construction-management.svg",
    alt: "Construction site with crane",
    category: "engineering",
  },
  "Environmental Engineering": {
    image: "images/subjects/environmental-engineering.svg",
    alt: "Environmental engineering",
    category: "engineering",
  },
  "Transportation Engineering": {
    image: "images/subjects/transportation-engineering.svg",
    alt: "Highway design engineering",
    category: "engineering",
  },
  "Concrete Technology": {
    image: "images/subjects/concrete-technology.svg",
    alt: "Concrete testing cube",
    category: "engineering",
  },
  "Soil Mechanics": {
    image: "images/subjects/soil-mechanics.svg",
    alt: "Soil layers analysis",
    category: "engineering",
  },

  // ---- Commerce / Business ----
  "Business Studies": {
    image: "images/subjects/business-studies.svg",
    alt: "Business strategy briefcase",
    category: "business",
  },
  Accounting: {
    image: "images/subjects/accounting.svg",
    alt: "Accounting ledger book",
    category: "business",
  },
  Economics: {
    image: "images/subjects/economics.svg",
    alt: "Economics supply demand graph",
    category: "business",
  },
  "Marketing Management": {
    image: "images/subjects/marketing-management.svg",
    alt: "Marketing target illustration",
    category: "business",
  },
  "Human Resource Management": {
    image: "images/subjects/human-resource-management.svg",
    alt: "HR organization chart",
    category: "business",
  },
  "Financial Management": {
    image: "images/subjects/financial-management.svg",
    alt: "Financial growth chart",
    category: "business",
  },
  "Business Law": {
    image: "images/subjects/business-law.svg",
    alt: "Scales of justice",
    category: "business",
  },
  "Operations Management": {
    image: "images/subjects/operations-management.svg",
    alt: "Operations workflow",
    category: "business",
  },
  "Business Communication": {
    image: "images/subjects/business-communication.svg",
    alt: "Business communication",
    category: "business",
  },
  Entrepreneurship: {
    image: "images/subjects/entrepreneurship.svg",
    alt: "Startup rocket launch",
    category: "business",
  },
  "Business Economics": {
    image: "images/subjects/business-economics.svg",
    alt: "Market economics chart",
    category: "business",
  },
  Taxation: {
    image: "images/subjects/taxation.svg",
    alt: "Tax calculation illustration",
    category: "business",
  },
  Auditing: {
    image: "images/subjects/auditing.svg",
    alt: "Financial audit review",
    category: "business",
  },
  Costing: {
    image: "images/subjects/costing.svg",
    alt: "Cost calculation abacus",
    category: "business",
  },
  Banking: {
    image: "images/subjects/banking.svg",
    alt: "Bank building illustration",
    category: "business",
  },
  "Strategic Management": {
    image: "images/subjects/strategic-management.svg",
    alt: "Strategic chess pieces",
    category: "business",
  },
  "Business Analytics": {
    image: "images/subjects/business-analytics.svg",
    alt: "Analytics dashboard charts",
    category: "business",
  },
  "International Business": {
    image: "images/subjects/international-business.svg",
    alt: "Global trade illustration",
    category: "business",
  },

  // ---- Science ----
  Mathematics: {
    image: "images/subjects/mathematics.svg",
    alt: "Mathematical symbols and geometry",
    category: "science",
  },
  "Advanced Mathematics": {
    image: "images/subjects/advanced-mathematics.svg",
    alt: "Advanced mathematical equations",
    category: "science",
  },
  Physics: {
    image: "images/subjects/physics.svg",
    alt: "Physics atom and forces",
    category: "science",
  },
  Chemistry: {
    image: "images/subjects/chemistry.svg",
    alt: "Chemistry molecules and beakers",
    category: "science",
  },
  Biology: {
    image: "images/subjects/biology.svg",
    alt: "Biology cell and DNA",
    category: "science",
  },
  Science: {
    image: "images/subjects/science.svg",
    alt: "Science microscope and flask",
    category: "science",
  },
  Astronomy: {
    image: "images/subjects/astronomy.svg",
    alt: "Planets and telescope",
    category: "science",
  },
  Geology: {
    image: "images/subjects/geology.svg",
    alt: "Earth layers cross-section",
    category: "science",
  },
  "Environmental Science": {
    image: "images/subjects/environmental-science.svg",
    alt: "Environment and sustainability",
    category: "science",
  },

  // ---- Humanities & Social ----
  "English Language": {
    image: "images/subjects/english-language.svg",
    alt: "Books and writing quill",
    category: "humanities",
  },
  History: {
    image: "images/subjects/history.svg",
    alt: "Historical architecture scroll",
    category: "humanities",
  },
  "Political Science": {
    image: "images/subjects/political-science.svg",
    alt: "Parliament building dome",
    category: "humanities",
  },
  Geography: {
    image: "images/subjects/geography.svg",
    alt: "Map with compass rose",
    category: "humanities",
  },
  Sociology: {
    image: "images/subjects/sociology.svg",
    alt: "Community and connections",
    category: "humanities",
  },
  Psychology: {
    image: "images/subjects/psychology.svg",
    alt: "Brain and cognition",
    category: "humanities",
  },
  "Social Science": {
    image: "images/subjects/social-science.svg",
    alt: "Globe and society",
    category: "humanities",
  },

  // ---- General / Competitive ----
  "General Knowledge": {
    image: "images/subjects/general-knowledge.svg",
    alt: "Knowledge lightbulb and globe",
    category: "general",
  },
  "Logical Reasoning": {
    image: "images/subjects/logical-reasoning.svg",
    alt: "Puzzle pieces interlocking",
    category: "general",
  },
  Aptitude: {
    image: "images/subjects/aptitude.svg",
    alt: "Aptitude target with symbols",
    category: "general",
  },
  "Current Affairs": {
    image: "images/subjects/current-affairs.svg",
    alt: "Newspaper and globe",
    category: "general",
  },

  // ---- Research / PG ----
  "Advanced Algorithms": {
    image: "images/subjects/advanced-algorithms.svg",
    alt: "Complex graph algorithm",
    category: "programming",
  },
  "Advanced Computer Networks": {
    image: "images/subjects/advanced-computer-networks.svg",
    alt: "Advanced network mesh",
    category: "programming",
  },
  "Research Methodology": {
    image: "images/subjects/research-methodology.svg",
    alt: "Research methodology tools",
    category: "science",
  },
  "Data Mining": {
    image: "images/subjects/data-mining.svg",
    alt: "Data pattern mining",
    category: "ai-ml",
  },
  "Advanced DBMS": {
    image: "images/subjects/advanced-dbms.svg",
    alt: "Distributed database systems",
    category: "programming",
  },
  Cryptography: {
    image: "images/subjects/cryptography.svg",
    alt: "Encryption key and lock",
    category: "programming",
  },
  IoT: { image: "images/subjects/iot.svg", alt: "Connected IoT devices", category: "engineering" },
  Bioinformatics: {
    image: "images/subjects/bioinformatics.svg",
    alt: "DNA with data analysis",
    category: "science",
  },
  "Project Management": {
    image: "images/subjects/project-management.svg",
    alt: "Project timeline chart",
    category: "business",
  },
};

const CATEGORY_COLORS = {
  programming: "var(--primary-subtle)",
  "ai-ml": "var(--primary-subtle)",
  engineering: "var(--surface-secondary)",
  science: "var(--success-bg)",
  business: "var(--warning-bg)",
  humanities: "var(--error-bg)",
  general: "var(--surface-secondary)",
};

export { SUBJECT_VISUALS, CATEGORY_COLORS };
