// Kept independent of React/network code so the API contract can be tested.
export const choices = {
  gender: ["male", "female", "prefer_not_to_say"],
  occupation: ["student", "working_professional", "other"],
  sleep_schedule: ["early_bird", "night_owl", "flexible"],
  study_work_schedule: ["day", "evening", "night", "mixed"],
  smoking: ["non_smoker", "outside_only", "smoker"],
  drinking: ["never", "socially", "regularly"],
  guests_frequency: ["rarely", "sometimes", "often"],
  pref_roommate_gender: ["any", "male", "female"],
};
export const textLimits = {
  first_name: 120,
  last_name: 120,
  phone: 20,
  university: 150,
  bio: 1000,
  preferred_city: 100,
  preferred_area: 150,
  pref_notes: 1000,
};
export const ranges = {
  budget_min: [0, 99999999.99],
  budget_max: [0, 99999999.99],
  rooms_needed: [1, 20],
  cleanliness_level: [1, 5],
  pref_age_min: [16, 120],
  pref_age_max: [16, 120],
  pref_min_cleanliness: [1, 5],
};
const bools = [
  "has_pets",
  "looking_for_roommate",
  "pref_smoking_ok",
  "pref_pets_ok",
];
export const labelValue = (value) => String(value ?? "").replaceAll("_", " ");
export function hobbyList(value) {
  if (Array.isArray(value)) return value;
  try {
    const parsed = JSON.parse(value || "[]");
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}
export function toForm(profile = {}) {
  const form = {};
  for (const key of [
    ...Object.keys(textLimits),
    ...Object.keys(choices),
    ...Object.keys(ranges),
    "date_of_birth",
    "move_in_date",
  ])
    form[key] = profile[key] ?? "";
  for (const key of bools)
    form[key] =
      profile[key] == null
        ? ""
        : profile[key] === true || profile[key] === 1 || profile[key] === "1"
          ? "true"
          : "false";
  form.looking_for_roommate ||= "false";
  form.pref_roommate_gender ||= "any";
  form.hobbies = hobbyList(profile.hobbies).join(", ");
  return form;
}
export function toPayload(form) {
  const data = {};
  for (const [key, max] of Object.entries(textLimits)) {
    const value = (form[key] ?? "").trim();
    if (key === "first_name" || key === "last_name") {
      if (value.length < 2 || value.length > max)
        throw new Error("First and last names must each be 2–120 characters.");
    } else if (value.length > max)
      throw new Error(`${labelValue(key)} is too long.`);
    data[key] = value || null;
  }
  if (data.phone && !/^[0-9+() -]{7,20}$/.test(data.phone))
    throw new Error("Enter a phone number with 7–20 valid characters.");
  for (const [key, values] of Object.entries(choices)) {
    const value = form[key] || null;
    if (value !== null && !values.includes(value))
      throw new Error(`Choose a valid ${labelValue(key)}.`);
    data[key] = value;
  }
  for (const [key, [min, max]] of Object.entries(ranges)) {
    const raw = form[key];
    const value = raw === "" || raw == null ? null : Number(raw);
    if (
      value !== null &&
      (!Number.isFinite(value) ||
        value < min ||
        value > max ||
        (!key.startsWith("budget_") && !Number.isInteger(value)))
    )
      throw new Error(`Check ${labelValue(key)} (${min}–${max}).`);
    data[key] = value;
  }
  for (const [low, high, name] of [
    ["budget_min", "budget_max", "Budget"],
    ["pref_age_min", "pref_age_max", "Age"],
  ]) {
    if (data[low] !== null && data[high] !== null && data[low] > data[high])
      throw new Error(`${name} minimum must not exceed maximum.`);
  }
  for (const key of bools) {
    if (!["", "true", "false"].includes(form[key]))
      throw new Error(`Choose a valid ${labelValue(key)}.`);
    data[key] = form[key] === "" ? null : form[key] === "true";
  }
  for (const key of ["date_of_birth", "move_in_date"]) {
    const value = form[key] || null;
    if (
      value &&
      (!/^\d{4}-\d{2}-\d{2}$/.test(value) ||
        Number.isNaN(Date.parse(value)) ||
        new Date(value).toISOString().slice(0, 10) !== value)
    )
      throw new Error("Enter valid calendar dates.");
    if (
      key === "date_of_birth" &&
      value &&
      value >= new Date().toISOString().slice(0, 10)
    )
      throw new Error("Date of birth must be in the past.");
    data[key] = value;
  }
  data.hobbies = form.hobbies
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (data.hobbies.length > 20 || data.hobbies.some((s) => s.length > 40))
    throw new Error("Enter up to 20 hobbies, each at most 40 characters.");
  return data;
}
