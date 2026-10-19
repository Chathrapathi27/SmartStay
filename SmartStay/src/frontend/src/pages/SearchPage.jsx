import { useLoad } from '../hooks/useLoad';
import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { properties } from '../services/api';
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
  function apply(f) {
    setParams(Object.fromEntries(Object.entries(f).filter(([, v]) => v !== '')));
  }
  return (
    <div className="page search-layout">
      <aside>
        <SearchFilters key={key} filters={filters} onApply={apply} onClear={() => setParams({})} />
      </aside>
      <section>
        <div className="section-heading results-heading">
          <h1>
            Search Results <span>({result.data?.length || 0})</span>
          </h1>
          <label className="sort-label">
            Sort by
            <select
              value={filters.sort || 'newest'}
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
          <SearchResults properties={result.data} />
        )}
      </section>
    </div>
  );
}
