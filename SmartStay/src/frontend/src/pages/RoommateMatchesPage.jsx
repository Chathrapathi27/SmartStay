import { useCallback, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { useLoad } from "../hooks/useLoad";
import { hobbyList, labelValue } from "../services/roommateModel";
import { EmptyState, ErrorMessage, Loading } from "../components/Feedback";
import { messageApi } from "../services/messageApi";
import { getRoommateMatches } from "../services/tenantApi";
import "./Roommates.css";
import "./RoommateMatches.css";

// Ranked roommate matches (tenants only). Reuses the card styles from Roommates.css.
export default function RoommateMatchesPage() {
  const { user, token } = useAuth();
  const navigate = useNavigate();
  const [minScore, setMinScore] = useState(0);
  const [startingUserId, setStartingUserId] = useState(null);
  const [messageError, setMessageError] = useState("");

  const isTenant = user?.role === "TENANT";
  const loaded = useLoad(
    useCallback(
      () => (isTenant ? getRoommateMatches({ minScore }) : Promise.resolve(null)),
      [isTenant, minScore],
    ),
  );

  async function startConversation(participantId) {
    setStartingUserId(String(participantId));
    setMessageError("");
    try {
      const result = await messageApi.createConversation(
        { conversationType: "roommate", participantId },
        token,
      );
      const conversationId = result.conversation?.conversation_id ?? result.conversationId;
      if (!conversationId) throw new Error("Conversation ID was not returned.");
      navigate("/messages", { state: { conversationId } });
    } catch (error) {
      setMessageError(error.message || "Unable to start roommate conversation.");
    } finally {
      setStartingUserId(null);
    }
  }

  if (!isTenant) {
    return (
      <div className="page">
        <EmptyState title="Matches are for tenant accounts">
          <Link className="button" to="/roommates">Browse roommates</Link>
        </EmptyState>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="page-heading">
        <div>
          <h1>Best roommate matches</h1>
          <p>People ranked by how well their lifestyle fits yours.</p>
        </div>
        <Link className="button secondary" to="/roommates">Browse everyone</Link>
      </div>

      <label className="match-filter">
        Minimum match: {minScore}%
        <input
          type="range" min="0" max="100" step="10" value={minScore}
          onChange={(e) => setMinScore(Number(e.target.value))}
        />
      </label>

      {messageError && <ErrorMessage message={messageError} />}
      {loaded.loading ? (
        <Loading />
      ) : loaded.error ? (
        <>
          <ErrorMessage message={loaded.error} />
          <Link className="button secondary" to="/profile">Update my profile</Link>{" "}
          <button className="button secondary" onClick={loaded.reload}>Try again</button>
        </>
      ) : !loaded.data.items.length ? (
        <EmptyState title="No matches at this score">
          <p>Lower the minimum or update your preferences in your profile.</p>
        </EmptyState>
      ) : (
        <>
          <p role="status">
            Showing {loaded.data.count} of {loaded.data.considered} people in your area
          </p>
          <div className="roommate-grid">
            {loaded.data.items.map((m) => {
              const shared = new Set(m.shared_hobbies ?? []);
              return (
                <article className="form-card roommate-card" key={m.user_id}>
                  <div className="roommate-person">
                    <span className="avatar" aria-hidden="true">{m.first_name?.charAt(0)}</span>
                    <div>
                      <h2>{m.first_name} {m.last_name}{m.age ? `, ${m.age}` : ""}</h2>
                      <p>
                        {[m.preferred_area, m.preferred_city].filter(Boolean).join(", ") || "Location not specified"}
                      </p>
                    </div>
                    <span className="match-score" title="Match score">{m.match_score}%</span>
                  </div>
                  <p className="roommate-bio">{m.bio || "This person hasn’t added a bio yet."}</p>
                  <p>{[labelValue(m.occupation), m.university].filter(Boolean).join(" · ")}</p>
                  {m.match_reasons?.length > 0 && (
                    <ul className="match-reasons">
                      {m.match_reasons.map((r) => <li key={r}>{r}</li>)}
                    </ul>
                  )}
                  <div className="roommate-hobbies">
                    {hobbyList(m.hobbies).map((hobby, i) => (
                      <span className={`badge${shared.has(hobby) ? " shared" : ""}`} key={`${hobby}-${i}`}>
                        {hobby}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="button full"
                    onClick={() => startConversation(m.user_id)}
                    disabled={startingUserId !== null}
                  >
                    {startingUserId === String(m.user_id) ? "Opening conversation…" : "Message"}
                  </button>
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
