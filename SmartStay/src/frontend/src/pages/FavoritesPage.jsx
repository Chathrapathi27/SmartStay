import { useCallback, useState } from "react";
import { Link } from "react-router-dom";
import { favorites } from "../services/api";
import { normalizeSearchProperty } from "../services/searchAdapter";
import { useAuth } from "../context/useAuth";
import { useLoad } from "../hooks/useLoad";
import { ErrorMessage, Loading } from "../components/Feedback";
import PropertyCard from "../components/PropertyCard";

export default function FavoritesPage() {
  const { token, user, isAuthenticated } = useAuth();
  const [removingIds, setRemovingIds] = useState([]);

  const result = useLoad(
    useCallback(async () => {
      if (!isAuthenticated || !token || user?.role !== "TENANT") {
        throw new Error("Sign in as a tenant to view your favorites.");
      }

      const rows = await favorites.list({ token });

      if (!Array.isArray(rows)) {
        throw new Error("Unexpected favorites response.");
      }

      return rows.map(normalizeSearchProperty);
    }, [isAuthenticated, token, user?.role]),
  );

  async function removeFavorite(propertyId) {
    const id = String(propertyId);

    if (removingIds.includes(id)) return;

    setRemovingIds((current) => [...current, id]);

    try {
      await favorites.remove(id, { token });
      result.reload();
    } catch (error) {
      console.error("Failed to remove favorite:", error);
      alert("Could not remove this favorite. Please try again.");
    } finally {
      setRemovingIds((current) => current.filter((item) => item !== id));
    }
  }

  if (!isAuthenticated || user?.role !== "TENANT") {
    return (
      <div className="page">
        <h1>My Favorites</h1>
        <p>Please sign in with a tenant account to view saved properties.</p>
        <Link className="button" to="/login">
          Sign In
        </Link>
      </div>
    );
  }

  return (
    <div className="page">
      <div className="section-heading">
        <div>
          <h1>My Favorites</h1>
          <p>Properties you have saved for later.</p>
        </div>
        <Link to="/search" className="button secondary">
          Browse Properties
        </Link>
      </div>

      {result.loading ? (
        <Loading />
      ) : result.error ? (
        <>
          <ErrorMessage message={result.error} />
          <button className="button secondary" onClick={result.reload}>
            Retry
          </button>
        </>
      ) : result.data.length === 0 ? (
        <div className="empty-state">
          <h2>No favorites yet</h2>
          <p>When you save a property, it will appear here.</p>
          <Link to="/search" className="button">
            Explore Properties
          </Link>
        </div>
      ) : (
        <>
          <p className="muted">{result.data.length} saved properties</p>
          <div className="property-grid">
            {result.data.map((property) => (
              <div key={property.id} className="favorite-property">
                <PropertyCard
                  property={property}
                  isFavorite
                  favoriteBusy={removingIds.includes(property.id)}
                  onFavoriteToggle={removeFavorite}
                />
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
