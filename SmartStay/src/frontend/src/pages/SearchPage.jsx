import { useLoad } from '../hooks/useLoad';
import { useCallback, useEffect, useMemo, useState } from "react";
import { useSearchParams } from 'react-router-dom';
import { properties, favorites } from "../services/api";
import { useAuth } from "../context/useAuth";
import { validateFilters } from '../utils/validation';
import { ErrorMessage, Loading } from '../components/Feedback';
import SearchFilters from '../components/SearchFilters';
import SearchResults from '../components/SearchResults';
const keys = ['location', 'minRent', 'maxRent', 'availability', 'propertyType', 'bedrooms', 'sort'];
export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const key = params.toString();
  const filters = useMemo(() => {
    const query = new URLSearchParams(key);
    return Object.fromEntries(keys.map(k => [k, query.get(k) || '']));
  }, [key]);
  const result = useLoad(useCallback(() => {
    const error = validateFilters(filters);
    if (error) throw new Error(error);
    return properties.search(filters);
  }, [filters]));
    const { token, user, isAuthenticated } = useAuth();

    const [favoriteIds, setFavoriteIds] = useState([]);
  const [favoriteBusyIds, setFavoriteBusyIds] = useState([]);
  
  useEffect(() => {
    if (!isAuthenticated || !token || user?.role !== "TENANT") {
      setFavoriteIds([]);
      return;
    }

    let cancelled = false;

    favorites
      .ids({ token })
      .then((ids) => {
        if (!cancelled) {
          setFavoriteIds(ids.map(String));
        }
      })
      .catch((error) => {
        console.error("Failed to load favorites:", error);
      });

    return () => {
      cancelled = true;
    };
  }, [isAuthenticated, token, user?.role]);
    async function toggleFavorite(propertyId) {
      const id = String(propertyId);

      if (favoriteBusyIds.includes(id)) return;

      setFavoriteBusyIds((current) => [...current, id]);

      try {
        if (favoriteIds.includes(id)) {
          await favorites.remove(id, { token });
          setFavoriteIds((current) => current.filter((item) => item !== id));
        } else {
          await favorites.add(id, { token });
          setFavoriteIds((current) => [...current, id]);
        }
      } catch (error) {
        console.error("Failed to update favorite:", error);
        alert("Could not update favorites. Please try again.");
      } finally {
        setFavoriteBusyIds((current) => current.filter((item) => item !== id));
      }
    }

  function apply(f) {
    setParams(Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '')));
  }
  return (
    <div className="page search-layout">
      <aside>
        <SearchFilters
          key={key}
          filters={filters}
          onApply={apply}
          onClear={() => setParams({})}
        />
      </aside>
      <section>
        <div className="section-heading results-heading">
          <h1>
            Search Results <span>({result.data?.length || 0})</span>
          </h1>
          <label className="sort-label">
            Sort by
            <select
              value={filters.sort || "newest"}
              onChange={(e) => apply({ ...filters, sort: e.target.value })}
            >
              <option value="newest">Newest</option>
              <option value="rent-low">Rent: Low to High</option>
              <option value="rent-high">Rent: High to Low</option>
            </select>
          </label>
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
        ) : (
          <SearchResults
            properties={result.data}
            favoriteIds={favoriteIds}
            onFavoriteToggle={toggleFavorite}
            favoriteBusyIds={favoriteBusyIds}
          />
        )}
      </section>
    </div>
  );
}
