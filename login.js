/**
 * QuizVerse — Login & Onboarding Flow Logic
 * Handles 3-step onboarding, dynamic field rendering,
 * course-aware subject chips, validation, and localStorage saving.
 */

let currentStep = 1;

// Profile draft — built up across steps
let profileData = {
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
  // Always initialize clean stats & history for new users
  quizHistory: [],
  subjectProgress: {},
  stats: {
    completedQuizzes: 0,
    averageScore: 0,
    highestScore: 0,
    rank: "N/A"
  },
  personalizedCategories: []
};

document.addEventListener("DOMContentLoaded", () => {
  initCardSelections();
  checkEditMode();
  updateStepperUI();

  document.getElementById("btn-continue").addEventListener("click", handleNextStep);
  document.getElementById("btn-back").addEventListener("click", handlePreviousStep);
});

// ==========================================
// 1. EDIT MODE — Pre-fill existing profile
// ==========================================
function checkEditMode() {
  const urlParams = new URLSearchParams(window.location.search);
  const isEditMode = urlParams.get("edit") === "true";
  const existingUser = getQuizVerseUser();

  if (isEditMode && existingUser) {
    // Merge existing data into draft (preserve quiz history & stats)
    profileData = {
      ...profileData,
      ...existingUser,
      // Never lose these on edit
      quizHistory: existingUser.quizHistory || [],
      subjectProgress: existingUser.subjectProgress || {},
      stats: existingUser.stats || { completedQuizzes: 0, averageScore: 0, highestScore: 0, rank: "N/A" }
    };

    const titleEl = document.querySelector(".step-header h1");
    const subtitleEl = document.querySelector(".step-header p");
    if (titleEl) titleEl.textContent = "Edit Your Profile";
    if (subtitleEl) subtitleEl.textContent = "Update your learning preferences and interests.";

    // Pre-fill Step 1 text fields
    const nameField = document.getElementById("user-name");
    const ageField = document.getElementById("user-age");
    if (nameField) nameField.value = profileData.name || "";
    if (ageField) ageField.value = profileData.age || "";

    // Pre-select education level card
    if (profileData.educationLevel) {
      const card = document.querySelector(`#edu-level-cards .option-card[data-value="${profileData.educationLevel}"]`);
      if (card) {
        card.classList.add("selected");
        renderDynamicEduFields(profileData.educationLevel);
        setTimeout(prefillDynamicFields, 0); // Let DOM render first
      }
    }

    // Pre-select skill level
    if (profileData.skillLevel) {
      const skillCard = document.querySelector(`#skill-level-cards .option-card[data-value="${profileData.skillLevel}"]`);
      if (skillCard) skillCard.classList.add("selected");
    }

    // Pre-select goals
    if (Array.isArray(profileData.goals)) {
      document.querySelectorAll("#learning-goals-chips .chip-item").forEach(chip => {
        if (profileData.goals.includes(chip.getAttribute("data-value"))) {
          chip.classList.add("selected");
        }
      });
    }
  }
}

function prefillDynamicFields() {
  const edu = profileData.educationLevel;
  if (edu === "school") {
    const classSelect = document.getElementById("school-class");
    if (classSelect && profileData.classGroup) {
      classSelect.value = profileData.classGroup;
      handleSchoolClassChange();
      setTimeout(() => {
        const streamSelect = document.getElementById("school-stream");
        if (streamSelect && profileData.stream) {
          streamSelect.value = profileData.stream;
          handleSchoolStreamChange();
          setTimeout(() => {
            const subSelect = document.getElementById("school-stream-sub");
            if (subSelect && profileData.streamSub) subSelect.value = profileData.streamSub;
          }, 0);
        }
      }, 0);
    }
  } else if (["undergraduate", "postgraduate", "diploma"].includes(edu)) {
    const courseSelect = document.getElementById("ug-course");
    if (courseSelect && profileData.course) courseSelect.value = profileData.course;
    const yearSelect = document.getElementById("ug-year");
    if (yearSelect && profileData.year) yearSelect.value = profileData.year;
    const semSelect = document.getElementById("ug-sem");
    if (semSelect && profileData.semester) semSelect.value = profileData.semester;
  } else if (edu === "other") {
    const otherInput = document.getElementById("other-edu-input");
    if (otherInput && profileData.otherEducation) otherInput.value = profileData.otherEducation;
  }
}

// ==========================================
// 2. CARD & CHIP SELECTION SETUP
// ==========================================
function initCardSelections() {
  // Education Level — single select
  document.querySelectorAll("#edu-level-cards .option-card").forEach(card => {
    card.addEventListener("click", () => {
      document.querySelectorAll("#edu-level-cards .option-card").forEach(c => c.classList.remove("selected"));
      card.classList.add("selected");
      profileData.educationLevel = card.getAttribute("data-value");
      // Reset course-dependent fields when education changes
      profileData.classGroup = "";
      profileData.stream = "";
      profileData.streamSub = "";
      profileData.course = "";
      profileData.year = "";
      profileData.semester = "";
      renderDynamicEduFields(profileData.educationLevel);
      hideAlert();
    });
  });

  // Skill Level — single select
  document.querySelectorAll("#skill-level-cards .option-card").forEach(card => {
    card.addEventListener("click", () => {
      document.querySelectorAll("#skill-level-cards .option-card").forEach(c => c.classList.remove("selected"));
      card.classList.add("selected");
      profileData.skillLevel = card.getAttribute("data-value");
      hideAlert();
    });
  });

  // Learning Goals — multi select
  document.querySelectorAll("#learning-goals-chips .chip-item").forEach(chip => {
    chip.addEventListener("click", () => {
      chip.classList.toggle("selected");
      const val = chip.getAttribute("data-value");
      if (chip.classList.contains("selected")) {
        if (!profileData.goals.includes(val)) profileData.goals.push(val);
      } else {
        profileData.goals = profileData.goals.filter(g => g !== val);
      }
      hideAlert();
    });
  });
}

// ==========================================
// 3. DYNAMIC EDUCATION FIELD RENDERER
// ==========================================
function renderDynamicEduFields(eduLevel) {
  const container = document.getElementById("dynamic-edu-fields");
  if (!container) return;
  container.innerHTML = "";

  if (eduLevel === "school") {
    container.innerHTML = `
      <div class="form-group">
        <label class="form-label" for="school-class">Which class are you currently in? <span style="color:#DC2626">*</span></label>
        <select id="school-class" class="form-select" onchange="handleSchoolClassChange()">
          <option value="">Select your class</option>
          <option value="Class 1–5">Class 1–5 (Primary)</option>
          <option value="Class 6–8">Class 6–8 (Middle School)</option>
          <option value="Class 9–10">Class 9–10 (Secondary)</option>
          <option value="Class 11–12">Class 11–12 (Senior Secondary)</option>
        </select>
      </div>
      <div id="stream-container"></div>
    `;
  } else if (eduLevel === "undergraduate" || eduLevel === "diploma") {
    container.innerHTML = `
      <div class="form-group">
        <label class="form-label" for="ug-course">What's your course / program? <span style="color:#DC2626">*</span></label>
        <select id="ug-course" class="form-select">
          <option value="">Select your course</option>
          <option value="Computer Science / CSE">Computer Science / CSE</option>
          <option value="AI / Machine Learning">AI / Machine Learning</option>
          <option value="Information Technology">Information Technology</option>
          <option value="Electronics / ECE">Electronics / ECE</option>
          <option value="Mechanical Engineering">Mechanical Engineering</option>
          <option value="Civil Engineering">Civil Engineering</option>
          <option value="Electrical Engineering">Electrical Engineering</option>
          <option value="BCA">BCA (Bachelor of Computer Applications)</option>
          <option value="BSc">BSc (Science)</option>
          <option value="BBA">BBA (Business Administration)</option>
          <option value="Commerce">B.Com / Commerce</option>
          <option value="Other">Other</option>
        </select>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;">
        <div class="form-group">
          <label class="form-label" for="ug-year">Which year? <span style="color:#DC2626">*</span></label>
          <select id="ug-year" class="form-select">
            <option value="">Select year</option>
            <option value="1st Year">1st Year</option>
            <option value="2nd Year">2nd Year</option>
            <option value="3rd Year">3rd Year</option>
            <option value="4th Year">4th Year</option>
          </select>
        </div>
        <div class="form-group">
          <label class="form-label" for="ug-sem">Semester <span style="font-weight:400;color:var(--text-muted)">(Optional)</span></label>
          <select id="ug-sem" class="form-select">
            <option value="">Select semester</option>
            <option value="Semester 1">Semester 1</option>
            <option value="Semester 2">Semester 2</option>
            <option value="Semester 3">Semester 3</option>
            <option value="Semester 4">Semester 4</option>
            <option value="Semester 5">Semester 5</option>
            <option value="Semester 6">Semester 6</option>
            <option value="Semester 7">Semester 7</option>
            <option value="Semester 8">Semester 8</option>
          </select>
        </div>
      </div>
    `;
  } else if (eduLevel === "postgraduate") {
    container.innerHTML = `
      <div class="form-group">
        <label class="form-label" for="ug-course">What's your course / program? <span style="color:#DC2626">*</span></label>
        <select id="ug-course" class="form-select">
          <option value="">Select program</option>
          <option value="M.Tech">M.Tech / M.E.</option>
          <option value="MCA">MCA</option>
          <option value="MBA">MBA</option>
          <option value="MSc">MSc</option>
          <option value="Other">Other PG Course</option>
        </select>
      </div>
      <div class="form-group">
        <label class="form-label" for="ug-year">Current Year <span style="color:#DC2626">*</span></label>
        <select id="ug-year" class="form-select">
          <option value="">Select year</option>
          <option value="1st Year">1st Year</option>
          <option value="2nd Year">2nd Year</option>
        </select>
      </div>
    `;
  } else if (eduLevel === "other") {
    container.innerHTML = `
      <div class="form-group">
        <label class="form-label" for="other-edu-input">Tell us what you're currently studying <span style="color:#DC2626">*</span></label>
        <input type="text" id="other-edu-input" class="form-input" placeholder="e.g. Self-taught developer, Competitive exam prep">
      </div>
    `;
  }
}

window.handleSchoolClassChange = function() {
  const classVal = document.getElementById("school-class")?.value || "";
  profileData.classGroup = classVal;
  profileData.stream = "";
  profileData.streamSub = "";

  const streamContainer = document.getElementById("stream-container");
  if (!streamContainer) return;

  if (classVal === "Class 11–12") {
    streamContainer.innerHTML = `
      <div class="form-group">
        <label class="form-label" for="school-stream">What's your stream? <span style="color:#DC2626">*</span></label>
        <select id="school-stream" class="form-select" onchange="handleSchoolStreamChange()">
          <option value="">Select stream</option>
          <option value="Science">Science</option>
          <option value="Commerce">Commerce</option>
          <option value="Humanities / Arts">Humanities / Arts</option>
          <option value="Other">Other</option>
        </select>
      </div>
      <div id="sub-stream-container"></div>
    `;
  } else {
    streamContainer.innerHTML = "";
  }
};

window.handleSchoolStreamChange = function() {
  const streamVal = document.getElementById("school-stream")?.value || "";
  profileData.stream = streamVal;
  profileData.streamSub = "";

  const subContainer = document.getElementById("sub-stream-container");
  if (!subContainer) return;

  if (streamVal === "Science") {
    subContainer.innerHTML = `
      <div class="form-group">
        <label class="form-label" for="school-stream-sub">Subject Group <span style="font-weight:400;color:var(--text-muted)">(Optional)</span></label>
        <select id="school-stream-sub" class="form-select">
          <option value="">Select group</option>
          <option value="PCM">PCM (Physics, Chemistry, Maths)</option>
          <option value="PCB">PCB (Physics, Chemistry, Biology)</option>
          <option value="PCMB">PCMB (Physics, Chemistry, Maths, Bio)</option>
          <option value="Other">Other</option>
        </select>
      </div>
    `;
  } else {
    subContainer.innerHTML = "";
  }
};



// ==========================================
// 5. STEP NAVIGATION & STEPPER UI
// ==========================================
function updateStepperUI() {
  document.getElementById("stepper-status-text").textContent = `Step ${currentStep} of 2`;

  for (let i = 1; i <= 2; i++) {
    const node = document.getElementById(`step-node-${i}`);
    const line = document.getElementById(`step-line-${i}`);
    if (node) {
      node.classList.remove("active", "completed");
      if (i === currentStep) node.classList.add("active");
      else if (i < currentStep) node.classList.add("completed");
    }
    if (line) {
      line.classList.remove("active");
      if (i < currentStep) line.classList.add("active");
    }
  }

  for (let i = 1; i <= 2; i++) {
    const el = document.getElementById(`step-${i}-content`);
    if (el) el.style.display = i === currentStep ? "block" : "none";
  }

  const btnBack = document.getElementById("btn-back");
  const btnContinue = document.getElementById("btn-continue");
  if (btnBack) btnBack.style.visibility = currentStep === 1 ? "hidden" : "visible";
  if (btnContinue) btnContinue.innerHTML = currentStep === 2 ? "Start Learning 🚀" : "Continue &rarr;";

  hideAlert();
}

function handleNextStep() {
  if (!validateStep(currentStep)) return;
  if (currentStep < 2) {
    currentStep++;
    updateStepperUI();
  } else {
    saveAndRedirect();
  }
}

function handlePreviousStep() {
  if (currentStep > 1) { currentStep--; updateStepperUI(); }
}

// ==========================================
// 6. VALIDATION
// ==========================================
function validateStep(step) {
  if (step === 1) {
    const name = document.getElementById("user-name").value.trim();
    const age = parseInt(document.getElementById("user-age").value.trim(), 10);

    if (!name) { showAlert("Please enter your name."); return false; }
    if (!age || isNaN(age) || age < 5 || age > 99) { showAlert("Please enter a valid age (5–99)."); return false; }
    if (!profileData.educationLevel) { showAlert("Please select your education level."); return false; }

    profileData.name = name;
    profileData.age = age;

    const edu = profileData.educationLevel;
    if (edu === "school") {
      const classVal = document.getElementById("school-class")?.value;
      if (!classVal) { showAlert("Please select which class you are in."); return false; }
      profileData.classGroup = classVal;
      if (classVal === "Class 11–12") {
        const streamVal = document.getElementById("school-stream")?.value;
        if (!streamVal) { showAlert("Please select your stream."); return false; }
        profileData.stream = streamVal;
        profileData.streamSub = document.getElementById("school-stream-sub")?.value || "";
      }
    } else if (["undergraduate", "diploma", "postgraduate"].includes(edu)) {
      const course = document.getElementById("ug-course")?.value;
      const year = document.getElementById("ug-year")?.value;
      if (!course) { showAlert("Please select your course / program."); return false; }
      if (!year) { showAlert("Please select your current year."); return false; }
      profileData.course = course;
      profileData.year = year;
      profileData.semester = document.getElementById("ug-sem")?.value || "";
    } else if (edu === "other") {
      const other = document.getElementById("other-edu-input")?.value.trim();
      if (!other) { showAlert("Please describe what you are studying."); return false; }
      profileData.otherEducation = other;
    }
  } else if (step === 2) {
    if (!profileData.skillLevel) { showAlert("Please select your current skill level."); return false; }
    if (profileData.goals.length === 0) { showAlert("Please select at least one learning goal."); return false; }
  }
  return true;
}

// ==========================================
// 7. SAVE & REDIRECT
// ==========================================
function saveAndRedirect() {
  // Compute personalized category names for reference
  const categories = getPersonalizedCategories(profileData);
  profileData.personalizedCategories = categories.map(c => c.name);

  // Initialize fresh stats if this is a brand-new profile (no existing stats)
  const existingUser = getQuizVerseUser();
  const isNewUser = !existingUser || !existingUser.quizHistory;
  if (isNewUser) {
    profileData.quizHistory = [];
    profileData.subjectProgress = {};
    profileData.stats = { completedQuizzes: 0, averageScore: 0, highestScore: 0, rank: "N/A" };
  } else {
    // Preserve existing quiz data on edit
    profileData.quizHistory = existingUser.quizHistory || [];
    profileData.subjectProgress = existingUser.subjectProgress || {};
    profileData.stats = existingUser.stats || { completedQuizzes: 0, averageScore: 0, highestScore: 0, rank: "N/A" };
  }

  saveQuizVerseUser(profileData);
  localStorage.setItem("quizVerseLoggedIn", "true");
  window.location.href = "index.html";
}

// ==========================================
// 8. ALERT HELPERS
// ==========================================
function showAlert(msg) {
  const box = document.getElementById("validation-alert");
  const msgEl = document.getElementById("validation-alert-msg");
  if (box && msgEl) { msgEl.textContent = msg; box.classList.add("visible"); }
}

function hideAlert() {
  const box = document.getElementById("validation-alert");
  if (box) box.classList.remove("visible");
}
