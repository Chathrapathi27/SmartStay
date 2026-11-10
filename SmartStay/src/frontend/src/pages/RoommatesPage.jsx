import { useCallback, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useLoad } from "../hooks/useLoad";
import { roommateApi } from "../services/roommateApi";
import { hobbyList, labelValue } from "../services/roommateModel";
import { EmptyState, ErrorMessage, Loading } from "../components/Feedback";
import { messageApi } from "../services/messageApi";
import "./Roommates.css";

export default function RoommatesPage() {
  const { user, token } = useAuth();
  const navigate = useNavigate();

  const [startingUserId, setStartingUserId] = useState(null);
  const [messageError, setMessageError] = useState("");
  const [city, setCity] = useState("");
  const [filters, setFilters] = useState({ city: "", page: 1 });
  const loaded = useLoad(
    useCallback(
      () => roommateApi.list(filters, { user, token }),
      [filters, user, token],
    ),
  );

  async function startRoommateConversation(participantId) {
    if (!token || !user) {
      navigate("/login");
      return;
    }

    setStartingUserId(String(participantId));
    setMessageError("");

    try {
      const result = await messageApi.createConversation(
        {
          conversationType: "roommate",
          participantId,
        },
        token,
      );

      const conversationId =
        result.conversation?.conversation_id ?? result.conversationId;

      if (!conversationId) {
        throw new Error("Conversation ID was not returned.");
      }

      navigate("/messages", {
        state: { conversationId },
      });
    } catch (error) {
      setMessageError(
        error.message || "Unable to start roommate conversation.",
      );
    } finally {
      setStartingUserId(null);
    }
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">FIND YOUR PEOPLE</span>
          <h1>Potential roommates</h1>
          <p>Explore people who are looking for a roommate.</p>
        </div>
        <Link className="button secondary" to="/profile">
          Edit my profile
        </Link>
      </div>
      <form
        className="form-card roommate-search"
        onSubmit={(e) => {
          e.preventDefault();
          setFilters({ city: city.trim(), page: 1 });
        }}
      >
        <label>
          Preferred city
          <input
            name="city"
            maxLength="100"
            placeholder="e.g. Denton"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
        </label>
        <button className="button">Search</button>
        <button
          type="button"
          className="text-button"
          onClick={() => {
            setCity("");
            setFilters({ city: "", page: 1 });
          }}
        >
          Clear
        </button>
      </form>
      {messageError && <ErrorMessage message={messageError} />}
      {loaded.loading ? (
        <Loading />
      ) : loaded.error ? (
        <>
          <ErrorMessage message={loaded.error} />
          <button className="button secondary" onClick={loaded.reload}>
            Try again
          </button>
        </>
      ) : (
        <>
          <p role="status">
            {loaded.data.items.length} profile
            {loaded.data.items.length === 1 ? "" : "s"} on page {filters.page}
          </p>
          {!loaded.data.items.length ? (
            <EmptyState title="No roommates found">
              <p>
                Try another city, clear your search, or check back when more
                people opt in.
              </p>
            </EmptyState>
          ) : (
            <div className="roommate-grid">
              {loaded.data.items.map((profile) => (
                <article
                  className="form-card roommate-card"
                  key={profile.user_id}
                >
                  <div className="roommate-person">
                    <span className="avatar" aria-hidden="true">
                      {profile.first_name?.charAt(0)}
                    </span>
                    <div>
                      <h2>
                        {profile.first_name} {profile.last_name}
                      </h2>
                      <p>
                        {[profile.preferred_area, profile.preferred_city]
                          .filter(Boolean)
                          .join(", ") || "Location not specified"}
                      </p>
                    </div>
                  </div>
                  <p className="roommate-bio">
                    {profile.bio || "This person hasn’t added a bio yet."}
                  </p>
                  <dl>
                    {[
                      ["Occupation", labelValue(profile.occupation)],
                      ["University", profile.university],
                      ["Sleep schedule", labelValue(profile.sleep_schedule)],
                      ["Work / study", labelValue(profile.study_work_schedule)],
                      [
                        "Cleanliness",
                        profile.cleanliness_level
                          ? `${profile.cleanliness_level}/5`
                          : "",
                      ],
                      ["Smoking", labelValue(profile.smoking)],
                      [
                        "Pets",
                        profile.has_pets == null
                          ? ""
                          : Number(profile.has_pets)
                            ? "Has pets"
                            : "No pets",
                      ],
                    ].map(([label, value]) => (
                      <div key={label}>
                        <dt>{label}</dt>
                        <dd>{value || "Not specified"}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="roommate-hobbies">
                    {hobbyList(profile.hobbies).map((hobby, index) => (
                      <span className="badge" key={`${hobby}-${index}`}>
                        {hobby}
                      </span>
                    ))}
                  </div>
                  {user?.role === "TENANT" &&
                    String(user.id) !== String(profile.user_id) && (
                      <button
                        type="button"
                        className="button full"
                        onClick={() =>
                          startRoommateConversation(profile.user_id)
                        }
                        disabled={startingUserId !== null}
                      >
                        {startingUserId === String(profile.user_id)
                          ? "Opening conversation…"
                          : "Message"}
                      </button>
                    )}
                </article>
              ))}
            </div>
          )}
          <nav
            className="roommate-pagination"
            aria-label="Roommate result pages"
          >
            <button
              className="button secondary"
              disabled={filters.page === 1}
              onClick={() => setFilters((f) => ({ ...f, page: f.page - 1 }))}
            >
              Previous
            </button>
            <span>Page {filters.page}</span>
            <button
              className="button secondary"
              disabled={!loaded.data.hasMore}
              onClick={() => setFilters((f) => ({ ...f, page: f.page + 1 }))}
            >
              Next
            </button>
          </nav>
        </>
      )}
    </div>
  );
}
