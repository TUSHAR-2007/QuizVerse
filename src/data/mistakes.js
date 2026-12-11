import { getQuizVerseUser, saveQuizVerseUser } from "./profile";

function getMistakesMap(user) {
  if (!user || !user.mistakes || typeof user.mistakes !== "object" || Array.isArray(user.mistakes)) {
    return {};
  }
  return user.mistakes;
}

export function recordMistakes(questions, answers) {
  try {
    const user = getQuizVerseUser();
    if (!user || !Array.isArray(questions) || !Array.isArray(answers)) return;

    const mistakes = { ...getMistakesMap(user) };

    questions.forEach((q, i) => {
      const id = q.id || q.question;
      if (!id) return;

      const chosenIndex = answers[i];
      const correctIndex = q.correctIndex ?? q.correct;
      const isCorrect = chosenIndex !== -1 && chosenIndex === correctIndex;

      if (isCorrect) {
        if (mistakes[id]) {
          delete mistakes[id];
        }
        return;
      }

      const prev = mistakes[id];
      const options = Array.isArray(q.options) ? [...q.options] : [];
      const answer = q.answer ?? options[correctIndex] ?? "";
      const yourAnswer =
        chosenIndex === -1 || chosenIndex == null ? "Not answered" : (options[chosenIndex] ?? "Not answered");

      mistakes[id] = {
        id,
        subject: q.subject || "",
        difficulty: q.difficulty || "",
        question: q.question,
        options,
        answer,
        yourAnswer,
        explanation: q.explanation || "",
        wrongCount: (prev?.wrongCount || 0) + 1,
        lastWrong: new Date().toISOString(),
      };
    });

    user.mistakes = mistakes;
    saveQuizVerseUser(user);
  } catch (e) {
    console.error("Error recording mistakes:", e);
  }
}

export function getMistakes() {
  try {
    const user = getQuizVerseUser();
    const mistakes = getMistakesMap(user);
    return Object.values(mistakes).sort(
      (a, b) => (Date.parse(b.lastWrong) || 0) - (Date.parse(a.lastWrong) || 0),
    );
  } catch (e) {
    console.error("Error reading mistakes:", e);
    return [];
  }
}

export function getWeakSubjects() {
  try {
    const user = getQuizVerseUser();
    if (!user || !user.subjectProgress || typeof user.subjectProgress !== "object") {
      return [];
    }

    const mistakes = Object.values(getMistakesMap(user));
    const mistakeCounts = {};
    for (const mistake of mistakes) {
      if (mistake.subject) {
        mistakeCounts[mistake.subject] = (mistakeCounts[mistake.subject] || 0) + 1;
      }
    }

    return Object.entries(user.subjectProgress)
      .filter(([, average]) => typeof average === "number" && average < 60)
      .map(([subject, average]) => ({
        subject,
        average,
        mistakeCount: mistakeCounts[subject] || 0,
      }))
      .sort((a, b) => a.average - b.average);
  } catch (e) {
    console.error("Error computing weak subjects:", e);
    return [];
  }
}

export function clearMistakes() {
  try {
    const user = getQuizVerseUser();
    if (!user) return;
    user.mistakes = {};
    saveQuizVerseUser(user);
  } catch (e) {
    console.error("Error clearing mistakes:", e);
  }
}
