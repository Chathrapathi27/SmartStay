import { IS_DEMO, request } from "./api";
import { toForm, toPayload } from "./roommateModel";
const demoKey = (user) => `smartstay-roommate-profile-${user.id}`;
const samples = [
  {
    user_id: "sample-1",
    first_name: "Alex",
    last_name: "Morgan",
    preferred_city: "Denton",
    occupation: "student",
    bio: "Looking for a calm home near campus. I enjoy cooking and reading.",
    cleanliness_level: 4,
    sleep_schedule: "early_bird",
    smoking: "non_smoker",
    has_pets: 0,
    hobbies: ["cooking", "reading"],
  },
  {
    user_id: "sample-2",
    first_name: "Sam",
    last_name: "Lee",
    preferred_city: "Dallas",
    occupation: "working_professional",
    bio: "Working weekdays and exploring local parks on weekends.",
    cleanliness_level: 5,
    sleep_schedule: "flexible",
    smoking: "non_smoker",
    has_pets: 1,
    hobbies: ["hiking", "music"],
  },
];
export const roommateApi = {
  get: async (auth) => {
    if (!IS_DEMO) return request("/profile/me", { token: auth.token });
    return (
      JSON.parse(localStorage.getItem(demoKey(auth.user)) || "null") || {
        first_name: "Demo",
        last_name: "Owner",
      }
    );
  },
  save: async (data, auth) => {
    if (!IS_DEMO)
      return request("/profile/me", {
        method: "PUT",
        body: data,
        token: auth.token,
      });
    // Exercise the same data normalization on demo reloads as on live responses.
    const profile = toPayload(toForm(data));
    localStorage.setItem(demoKey(auth.user), JSON.stringify(profile));
    return profile;
  },
  list: async ({ city = "", page = 1 }, auth) => {
    if (!IS_DEMO)
      return request("/profile/roommates", {
        token: auth.token,
        params: { city, page },
      });
    return {
      items:
        page === 1
          ? samples.filter(
              (p) =>
                !city ||
                p.preferred_city.toLowerCase() === city.trim().toLowerCase(),
            )
          : [],
      page,
      hasMore: false,
    };
  },
  matches: async ({ limit = 20, min_score = 0 } = {}, auth) => {
    if (IS_DEMO) {
      return {
        items: [],
        count: 0,
        considered: 0,
      };
    }

    return request("/profile/roommates/matches", {
      token: auth.token,
      params: { limit, min_score },
    });
  },
};
