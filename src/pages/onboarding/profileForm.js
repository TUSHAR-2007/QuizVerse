import { getPersonalizedCategories } from "../../data/curriculum";
import {
  DEFAULT_PROFILE_STATS,
  getQuizVerseUser,
  mergeProfileWithLocalData,
  saveQuizVerseUser,
} from "../../data/profile";
import { upsertUserProfile } from "../../lib/profileService";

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
  interests: [],
  quizHistory: [],
  subjectProgress: {},
  stats: { ...DEFAULT_PROFILE_STATS },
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

function normalizeDraftAge(value) {
  if (value === "" || value === null || value === undefined) {
    return null;
  }
  if (typeof value === "string" && !value.trim()) {
    return null;
  }
  return Number(value);
}

export async function saveProfile(draft, userId) {
  const normalizedUserId = typeof userId === "string" && userId.trim() ? userId.trim() : "";
  if (!normalizedUserId) {
    return {
      data: null,
      error: new Error("Authenticated user ID is required to save your profile."),
    };
  }

  const existingLocalBeforeSave = getQuizVerseUser(normalizedUserId);
  const interests =
    Array.isArray(draft.interests) && draft.interests.length
      ? draft.interests
      : Array.isArray(existingLocalBeforeSave?.interests)
        ? existingLocalBeforeSave.interests
        : [];
  const nextDraft = {
    ...draft,
    name: draft.name.trim(),
    age: normalizeDraftAge(draft.age),
    interests,
    personalizedCategories: getPersonalizedCategories({ ...draft, interests }).map(
      (subject) => subject.name,
    ),
  };

  const { data: savedRemoteProfile, error } = await upsertUserProfile(normalizedUserId, nextDraft);
  if (error || !savedRemoteProfile) {
    return {
      data: null,
      error: error || new Error("Could not save your profile to Supabase."),
    };
  }

  const latestLocalUser = getQuizVerseUser(normalizedUserId);
  const mergedProfile = mergeProfileWithLocalData(
    savedRemoteProfile,
    latestLocalUser ?? draft,
  );

  try {
    saveQuizVerseUser(mergedProfile, normalizedUserId);
  } catch (storageError) {
    console.error("Could not cache saved profile in localStorage:", storageError);
  }

  return {
    data: mergedProfile,
    error: null,
  };
}
