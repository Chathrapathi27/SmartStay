// Pure functions (no database access) that decide whether two profiles are compatible
// and how well they match. Profile objects use the column names of the `profiles` table;
// date_of_birth and move_in_date are 'YYYY-MM-DD' strings, hobbies is an array.
//
// Score (max 100): budget 20 | lifestyle 40 (sleep 6, daily schedule 4, cleanliness 10,
// smoking 8, drinking 6, guests 6) | move-in date 10 | hobbies 15 | background 10 | area 5.
// A missing value on either side gives neutral (about half) points instead of 0.

const DAY_MS = 24 * 60 * 60 * 1000;

const isNil = (v) => v === null || v === undefined;
const isFalse = (v) => v === 0 || v === false;
const norm = (s) => (typeof s === "string" ? s.trim().toLowerCase() : null);

function ageFromDob(dob, today = new Date()) {
  if (!dob) return null;
  const d = new Date(`${dob}T00:00:00Z`);
  if (isNaN(d.getTime())) return null;
  let age = today.getUTCFullYear() - d.getUTCFullYear();
  const beforeBirthday =
    today.getUTCMonth() < d.getUTCMonth() ||
    (today.getUTCMonth() === d.getUTCMonth() && today.getUTCDate() < d.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

function hobbyList(value) {
  let list = value;
  if (typeof list === "string") {
    try { list = JSON.parse(list); } catch { list = []; }
  }
  return Array.isArray(list) ? list.filter((h) => typeof h === "string" && h.trim()) : [];
}

// Does `seeker` accept `candidate` as a roommate? (the seeker's stated preferences)
function accepts(seeker, candidate, today) {
  const genderPref = seeker.pref_roommate_gender || "any";
  if (genderPref !== "any" && candidate.gender !== genderPref) return false;

  const candAge = ageFromDob(candidate.date_of_birth, today);
  if (candAge !== null) {
    if (!isNil(seeker.pref_age_min) && candAge < seeker.pref_age_min) return false;
    if (!isNil(seeker.pref_age_max) && candAge > seeker.pref_age_max) return false;
  }

  if (isFalse(seeker.pref_smoking_ok) && candidate.smoking === "smoker") return false;
  if (isFalse(seeker.pref_pets_ok) && candidate.has_pets === 1) return false;

  if (
    !isNil(seeker.pref_min_cleanliness) &&
    !isNil(candidate.cleanliness_level) &&
    candidate.cleanliness_level < seeker.pref_min_cleanliness
  ) return false;

  return true;
}

// Hard rules must hold in BOTH directions.
function isCompatible(a, b, today = new Date()) {
  return accepts(a, b, today) && accepts(b, a, today);
}

function ordinalPoints(order, a, b, max) {
  if (isNil(a) || isNil(b)) return max / 2;
  const diff = Math.abs(order.indexOf(a) - order.indexOf(b));
  if (diff === 0) return max;
  if (diff === 1) return max / 2;
  return 0;
}

function scoreMatch(a, b, today = new Date()) {
  const reasons = [];
  let score = 0;

  // Budget (20)
  const hasBudget = (p) => !isNil(p.budget_min) || !isNil(p.budget_max);
  if (!hasBudget(a) || !hasBudget(b)) {
    score += 10;
  } else {
    const lo = Math.max(Number(a.budget_min ?? 0), Number(b.budget_min ?? 0));
    const hi = Math.min(Number(a.budget_max ?? Infinity), Number(b.budget_max ?? Infinity));
    if (lo <= hi) { score += 20; reasons.push("Budgets overlap"); }
  }

  // Sleep schedule (6)
  if (isNil(a.sleep_schedule) || isNil(b.sleep_schedule)) score += 3;
  else if (a.sleep_schedule === b.sleep_schedule) { score += 6; reasons.push("Same sleep schedule"); }
  else if (a.sleep_schedule === "flexible" || b.sleep_schedule === "flexible") score += 4;

  // Study / work schedule (4)
  if (isNil(a.study_work_schedule) || isNil(b.study_work_schedule)) score += 2;
  else if (a.study_work_schedule === b.study_work_schedule) score += 4;
  else if (a.study_work_schedule === "mixed" || b.study_work_schedule === "mixed") score += 3;

  // Cleanliness (10)
  if (isNil(a.cleanliness_level) || isNil(b.cleanliness_level)) score += 5;
  else {
    const diff = Math.abs(a.cleanliness_level - b.cleanliness_level);
    score += Math.max(0, 10 - 2.5 * diff);
    if (diff <= 1) reasons.push("Similar cleanliness habits");
  }

  // Smoking (8)
  if (isNil(a.smoking) || isNil(b.smoking)) score += 4;
  else if (a.smoking === b.smoking) { score += 8; reasons.push("Same smoking habits"); }
  else if (a.smoking === "outside_only" || b.smoking === "outside_only") score += 4;

  // Drinking (6) and guests (6)
  score += ordinalPoints(["never", "socially", "regularly"], a.drinking, b.drinking, 6);
  score += ordinalPoints(["rarely", "sometimes", "often"], a.guests_frequency, b.guests_frequency, 6);

  // Move-in date (10)
  if (!a.move_in_date || !b.move_in_date) score += 5;
  else {
    const days = Math.abs(new Date(a.move_in_date) - new Date(b.move_in_date)) / DAY_MS;
    if (days <= 30) { score += 10; reasons.push("Similar move-in dates"); }
    else if (days <= 60) score += 6;
    else if (days <= 90) score += 3;
  }

  // Hobbies (15) - Jaccard similarity
  const hobbiesA = hobbyList(a.hobbies);
  const hobbiesB = hobbyList(b.hobbies);
  const setA = new Set(hobbiesA.map((h) => h.trim().toLowerCase()));
  const sharedHobbies = hobbiesB.filter((h) => setA.has(h.trim().toLowerCase()));
  if (hobbiesA.length && hobbiesB.length) {
    const union = new Set([...setA, ...hobbiesB.map((h) => h.trim().toLowerCase())]);
    score += (15 * new Set(sharedHobbies.map((h) => h.trim().toLowerCase())).size) / union.size;
  }
  if (sharedHobbies.length) reasons.push(`Shared hobbies: ${sharedHobbies.join(", ")}`);

  // Background (10)
  if (norm(a.university) && norm(a.university) === norm(b.university)) {
    score += 6; reasons.push("Same university");
  }
  if (a.occupation && a.occupation === b.occupation) score += 4;

  // Area (5)
  if (norm(a.preferred_area) && norm(a.preferred_area) === norm(b.preferred_area)) {
    score += 5; reasons.push("Same preferred area");
  }

  return { score: Math.round(Math.min(score, 100)), reasons, sharedHobbies };
}

module.exports = { ageFromDob, isCompatible, scoreMatch };