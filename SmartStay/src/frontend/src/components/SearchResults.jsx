import { Link } from "react-router-dom";
import { PropertyImage, StatusBadge, FavoriteButton } from "./PropertyCard";
import { money } from "../utils/validation";
import Icon from "./Icons";
import { EmptyState } from "./Feedback";
import { useAuth } from "../context/useAuth";

export default function SearchResults({
  properties,
  favoriteIds = [],
  onFavoriteToggle,
  favoriteBusyIds = [],
}) {
  const { isAuthenticated, user } = useAuth();

  const canUseFavorites = isAuthenticated === true && user?.role === "TENANT";

  return properties.length ? (
    <div className="search-results">
      {properties.map((p) => (
        <article className="search-card" key={p.id}>
          <div className="search-image-wrapper">
            {canUseFavorites && (
              <FavoriteButton
                isFavorite={favoriteIds.includes(String(p.id))}
                onToggle={() => onFavoriteToggle?.(p.id)}
                busy={favoriteBusyIds.includes(String(p.id))}
              />
            )}

            <Link className="search-image" to={"/properties/" + p.id}>
              <PropertyImage property={p} />
            </Link>
          </div>

          <div>
            <h3>
              <Link to={"/properties/" + p.id}>{p.title}</Link>
            </h3>

            <strong className="rent">
              {money(p.rent)}
              <small>/month</small>
            </strong>

            <p className="location">
              <Icon name="pin" size={14} />
              {p.location}
            </p>

            <p className="room-info">
              {p.rooms} Beds · {p.bathrooms ?? "—"} Baths · {p.propertyType}
            </p>

            <StatusBadge status={p.availability} />
          </div>

          <Link
            className="result-open"
            to={"/properties/" + p.id}
            aria-label={"Open " + p.title}
          >
            <Icon name="arrow" />
          </Link>
        </article>
      ))}
    </div>
  ) : (
    <EmptyState title="No matching properties">
      <p>Try a different location or a wider rent range.</p>
    </EmptyState>
  );
}
