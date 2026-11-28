import { Link } from "react-router-dom";
import Icon from "./Icons";
import { money } from "../utils/validation";
import { Heart } from "lucide-react";
import { useAuth } from "../context/useAuth";

export function PropertyImage({ property }) {
  const media = property.media?.find((m) => m.type.startsWith("image/"));

  return (
    <img
      src={media?.url || "/images/placeholder.svg"}
      alt={media?.name || "Property photo not provided"}
      loading="lazy"
      onError={(e) => {
        e.currentTarget.onerror = null;
        e.currentTarget.src = "/images/placeholder.svg";
      }}
    />
  );
}

export function StatusBadge({ status }) {
  const isAvailable = status?.toUpperCase() === "AVAILABLE";

  return (
    <span className={"badge " + (isAvailable ? "available" : "unavailable")}>
      {isAvailable ? "Available" : "Unavailable"}
    </span>
  );
}

export function FavoriteButton({ isFavorite = false, onToggle, busy = false }) {
  return (
    <button
      type="button"
      className={`favorite-button ${isFavorite ? "is-favorite" : ""}`}
      onClick={onToggle}
      disabled={busy}
      aria-label={isFavorite ? "Remove from favorites" : "Add to favorites"}
      aria-pressed={isFavorite}
    >
      <Heart size={20} fill={isFavorite ? "currentColor" : "none"} />
    </button>
  );
}

export default function PropertyCard({
  property,
  isFavorite = false,
  onFavoriteToggle,
  favoriteBusy = false,
  showFavorite = true,
}) {
  const auth = useAuth();

  return (
    <article className="property-card">
      <Link className="card-image" to={"/properties/" + property.id}>
        <PropertyImage property={property} />
        <StatusBadge status={property.listingStatus ?? property.availability} />
      </Link>

      {/* Show favorites only to logged-in users */}
      {auth?.isAuthenticated === true && showFavorite && (
        <FavoriteButton
          isFavorite={isFavorite}
          onToggle={() => onFavoriteToggle?.(property.id)}
          busy={favoriteBusy}
        />
      )}

      <div className="card-body">
        <h3>
          <Link to={"/properties/" + property.id}>{property.title}</Link>
        </h3>

        <div className="card-price">
          {money(property.rent)}
          <span>/month</span>
        </div>

        <p className="location">
          <Icon name="pin" size={14} />
          {property.location}
        </p>

        <div className="card-bottom">
          <span>
            <Icon name="bed" size={15} />
            {property.rooms} Beds
          </span>

          <span>{property.bathrooms ?? "—"} Baths</span>

          <Link
            aria-label={"View " + property.title}
            to={"/properties/" + property.id}
          >
            <Icon name="arrow" size={16} />
          </Link>
        </div>
      </div>
    </article>
  );
}
