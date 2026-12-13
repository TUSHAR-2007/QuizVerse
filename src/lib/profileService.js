import { DEFAULT_PROFILE_STATS, mergeProfileWithLocalData } from "../data/profile";
import { supabase } from "./supabaseClient";

const ALLOWED_EDUCATION_LEVELS = new Set([
  "",
  "school",
  "undergraduate",
  "postgraduate",
  "diploma",
  "other",
]);

const ALLOWED_SKILL_LEVELS = new Set(["", "beginner", "intermediate", "advanced"]);

function normalizeUserId(userId) {
  return typeof userId === "string" && userId.trim() ? userId.trim() : "";
}

function normalizeString(value) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeStringArray(value) {
  if (!Array.isArray(value)) return [];
  return Array.from(
    new Set(value.filter((item) => typeof item === "string").map((item) => item.trim()).filter(Boolean)),
  );
}

function normalizeAge(value) {
  if (value === "" || value === null || value === undefined) {
    return null;
  }
  if (typeof value === "string" && !value.trim()) {
    return null;
  }
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 5 || parsed > 99) {
    throw new Error("Age must be a whole number between 5 and 99.");
  }
  return parsed;
}

/**
 * Maps a frontend profile object to a normalized `public.profiles` row payload.
 * Excludes `created_at`, `updated_at`, and `avatar_url`.
 */
export function mapAppProfileToDbRow(profile, userId) {
  const id = normalizeUserId(userId);
  if (!id) {
    throw new Error("Authenticated user ID is required to map profile.");
  }

  const displayName = normalizeString(profile?.name);
  if (!displayName) {
    throw new Error("Display name is required and cannot be empty.");
  }

  const educationLevel = normalizeString(profile?.educationLevel).toLowerCase();
  if (!ALLOWED_EDUCATION_LEVELS.has(educationLevel)) {
    throw new Error(`Unsupported education level: "${educationLevel}".`);
  }

  const skillLevel = normalizeString(profile?.skillLevel).toLowerCase();
  if (!ALLOWED_SKILL_LEVELS.has(skillLevel)) {
    throw new Error(`Unsupported skill level: "${skillLevel}".`);
  }

  return {
    id,
    display_name: displayName,
    age: normalizeAge(profile?.age),
    education_level: educationLevel,
    class_group: normalizeString(profile?.classGroup),
    stream: normalizeString(profile?.stream),
    stream_sub: normalizeString(profile?.streamSub),
    course: normalizeString(profile?.course),
    year: normalizeString(profile?.year),
    semester: normalizeString(profile?.semester),
    other_education: normalizeString(profile?.otherEducation),
    skill_level: skillLevel,
    goals: normalizeStringArray(profile?.goals),
    interests: normalizeStringArray(profile?.interests),
    personalized_categories: normalizeStringArray(profile?.personalizedCategories),
  };
}

/**
 * Maps a `public.profiles` database row back to the frontend profile shape.
 * Leaves local-only fields (`profilePicture`, quiz history, stats, mistakes) unmapped.
 */
export function mapDbRowToAppProfile(row) {
  if (!row || typeof row !== "object") {
    return null;
  }

  return {
    name: normalizeString(row.display_name),
    age: typeof row.age === "number" && Number.isInteger(row.age) ? row.age : "",
    educationLevel: normalizeString(row.education_level),
    classGroup: normalizeString(row.class_group),
    stream: normalizeString(row.stream),
    streamSub: normalizeString(row.stream_sub),
    course: normalizeString(row.course),
    year: normalizeString(row.year),
    semester: normalizeString(row.semester),
    otherEducation: normalizeString(row.other_education),
    skillLevel: normalizeString(row.skill_level),
    goals: normalizeStringArray(row.goals),
    interests: normalizeStringArray(row.interests),
    personalizedCategories: normalizeStringArray(row.personalized_categories),
  };
}

/**
 * Fetches the authenticated user's profile from `public.profiles`.
 * Distinguishes a missing row (`exists: false, error: null`) from query/network errors.
 */
export async function fetchUserProfile(userId) {
  const normalizedUserId = normalizeUserId(userId);
  if (!normalizedUserId) {
    return {
      data: null,
      exists: false,
      error: new Error("Cannot fetch profile without an authenticated user ID."),
    };
  }

  if (!supabase) {
    return {
      data: null,
      exists: false,
      error: new Error("Profile service is currently unavailable. Please configure Supabase."),
    };
  }

  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", normalizedUserId)
    .maybeSingle();

  if (error) {
    return {
      data: null,
      exists: false,
      error: new Error(error.message || "Could not load your profile from Supabase."),
    };
  }

  if (!data) {
    return {
      data: null,
      exists: false,
      error: null,
    };
  }

  return {
    data: mapDbRowToAppProfile(data),
    exists: true,
    error: null,
  };
}

/**
 * Inserts or updates the authenticated user's profile in `public.profiles` by `id`.
 */
export async function upsertUserProfile(userId, profile) {
  const normalizedUserId = normalizeUserId(userId);
  if (!normalizedUserId) {
    return {
      data: null,
      error: new Error("Cannot save profile without an authenticated user ID."),
    };
  }

  if (!supabase) {
    return {
      data: null,
      error: new Error("Profile service is currently unavailable. Please configure Supabase."),
    };
  }

  let payload;
  try {
    payload = mapAppProfileToDbRow(profile, normalizedUserId);
  } catch (validationError) {
    return {
      data: null,
      error:
        validationError instanceof Error
          ? validationError
          : new Error("Profile data failed validation."),
    };
  }

  const { data, error } = await supabase
    .from("profiles")
    .upsert(payload, { onConflict: "id" })
    .select("*")
    .single();

  if (error) {
    return {
      data: null,
      error: new Error(error.message || "Could not save your profile to Supabase."),
    };
  }

  return {
    data: mapDbRowToAppProfile(data),
    error: null,
  };
}

export { DEFAULT_PROFILE_STATS, mergeProfileWithLocalData };
