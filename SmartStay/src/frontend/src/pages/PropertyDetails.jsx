import { useLoad } from "../hooks/useLoad";
import { useCallback } from "react";
import { useRef, useState } from "react";
import { Link, useParams, useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { properties } from "../services/api";
import { money } from "../utils/validation";
import { PropertyImage } from "../components/PropertyCard";
import { ErrorMessage, Loading } from "../components/Feedback";
import { messageApi } from "../services/messageApi";
import Icon from "../components/Icons";
export default function PropertyDetails() {
  const { id } = useParams();
  return <Details key={id} id={id} />;
}
function Details({ id }) {
  const auth = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const result = useLoad(
    useCallback(async () => {
      const [property, media] = await Promise.all([
        properties.get(id),
        properties.media(id),
      ]);

      return {
        ...property,
        media,
      };
    }, [id]),
  );
  const [selected, setSelected] = useState(0);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [startingConversation, setStartingConversation] = useState(false);
  const dialog = useRef(null);
  async function remove() {
    setDeleting(true);
    setError("");
    try {
      await properties.remove(id, auth);
      navigate("/owner", { replace: true });
    } catch (e) {
      setError(e.message);
      dialog.current?.close();
    } finally {
      setDeleting(false);
    }
  }

  async function startConversation() {
    if (!auth.token || !auth.user) {
      navigate("/login");
      return;
    }

    setStartingConversation(true);
    setError("");

    try {
      const result = await messageApi.createConversation(
        {
          conversationType: "property",
          propertyId: id,
        },
        auth.token,
      );

      const conversationId =
        result.conversation?.conversation_id ?? result.conversationId;

      if (!conversationId) {
        throw new Error(
          "Conversation was created, but its ID was not returned.",
        );
      }

      navigate("/messages", {
        state: { conversationId },
      });
    } catch (e) {
      setError(e.message || "Unable to start a conversation.");
    } finally {
      setStartingConversation(false);
    }
  }

  if (result.loading) return <Loading />;
  if (result.error)
    return (
      <div className="page">
        <ErrorMessage message={result.error} />
        <Link to="/search">Back to explore</Link>
      </div>
    );
  const p = result.data;
  const status = (p.listingStatus ?? p.availability ?? "").toUpperCase();

  const isAvailable = status === "AVAILABLE";
  const media = p.media?.[selected];
  return (
    <div className="page">
      <Link className="back-link" to="/search">
        ← Back to Search
      </Link>
      {location.state?.saved && (
        <div className="notice success" role="status">
          Your listing has been saved.
        </div>
      )}
      <div className="detail-heading">
        <div>
          <span className="eyebrow">PROPERTY DETAILS</span>
          <h1>{p.title}</h1>
          <p className="location">
            <Icon name="pin" />
            {p.location ||
              [p.city, p.state].filter(Boolean).join(", ") ||
              p.addressLine1 ||
              p.address_line1 ||
              "Location not provided"}
          </p>
        </div>
        <span className={"badge static " + (isAvailable ? "" : "muted")}>
          {isAvailable ? "Available now" : "Currently unavailable"}
        </span>
      </div>
      <div className="detail-layout">
        <div>
          <div className="gallery-main">
            {media?.type.startsWith("video/") ? (
              <video
                key={media.id}
                src={media.url}
                controls
                aria-label={media.name}
              />
            ) : media ? (
              <img src={media.url} alt={media.name || p.title} />
            ) : (
              <PropertyImage property={p} />
            )}
          </div>
          {p.media?.length > 1 && (
            <div className="gallery-thumbs">
              {p.media.map((m, i) => (
                <button
                  key={m.id}
                  aria-label={"View " + m.name}
                  aria-pressed={selected === i}
                  onClick={() => setSelected(i)}
                >
                  {m.type.startsWith("video/") ? (
                    <span>▶ Video</span>
                  ) : (
                    <img src={m.url} alt="" />
                  )}
                </button>
              ))}
            </div>
          )}
          <div className="detail-facts">
            <span>{p.rooms} Bedrooms</span>
            <span>{p.bathrooms ?? "—"} Bathrooms</span>
            <span>{p.propertyType || "Property"}</span>
            <span>
              {p.area ? `${p.area.toLocaleString()} sq ft` : "Area not listed"}
            </span>
          </div>
          <section className="detail-section">
            <h2>Description</h2>
            <p className="description">{p.description}</p>
          </section>
          <section className="detail-section">
            <h2>Amenities</h2>
            <div className="amenities">
              {p.amenities?.length ? (
                p.amenities.map((a) => (
                  <span key={a}>
                    <Icon name="check" size={16} />
                    {a}
                  </span>
                ))
              ) : (
                <p>No amenities listed.</p>
              )}
            </div>
          </section>
        </div>
        <aside className="detail-summary">
          <span className="eyebrow">MONTHLY RENT</span>
          <div className="detail-price">
            {money(p.rent)}
            <span> / month</span>
          </div>
          <hr />
          <div className="summary-row">
            <span>Total rooms</span>
            <strong>{p.rooms}</strong>
          </div>
          <div className="summary-row">
            <span>Available rooms</span>
            <strong>{p.availableRooms}</strong>
          </div>
          <div className="summary-row">
            <span>Listing status</span>
            <strong>{isAvailable ? "Available" : "Unavailable"}</strong>
          </div>

          {auth.user?.role === "TENANT" ? (
            <>
              <button
                className="button full"
                onClick={startConversation}
                disabled={startingConversation}
              >
                {startingConversation
                  ? "Opening conversation…"
                  : "Message Owner"}
              </button>
              <p className="summary-note">
                Have questions about this property? Contact the owner directly.
              </p>
            </>
          ) : !auth.user ? (
            <div className="login-prompt">
              <h3>Interested in this property?</h3>
              <p className="summary-note">
                Log in or create an account to contact the property owner and
                explore additional housing services.
              </p>
              <Link className="button full" to="/login">
                Log In
              </Link>
              <Link className="button secondary full" to="/register">
                Register
              </Link>
            </div>
          ) : (
            <p className="summary-note">
              Explore the details and find the space that fits your life.
            </p>
          )}

          <ErrorMessage message={error} />
          {auth.user && (
            <Link
              className="button secondary full"
              to={`/reports?propertyId=${encodeURIComponent(id)}`}
            >
              Report this listing
            </Link>
          )}
        </aside>
      </div>
      <dialog
        ref={dialog}
        onCancel={(e) => {
          if (deleting) e.preventDefault();
        }}
      >
        <h2>Delete this listing?</h2>
        <p>
          “{p.title}” will be removed from your dashboard and search results.
          This cannot be undone.
        </p>
        <div className="form-actions">
          <button
            className="button secondary"
            disabled={deleting}
            onClick={() => dialog.current.close()}
          >
            Keep listing
          </button>
          <button
            className="button destructive"
            disabled={deleting}
            onClick={remove}
          >
            {deleting ? "Deleting…" : "Delete listing"}
          </button>
        </div>
      </dialog>
    </div>
  );
}
