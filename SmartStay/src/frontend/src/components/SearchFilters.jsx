import { useState } from 'react';
import { validateFilters, PROPERTY_TYPES } from '../utils/validation';
import { ErrorMessage } from './Feedback';
export default function SearchFilters({ filters, onApply, onClear }) {
  const [draft, setDraft] = useState(filters);
  const [error, setError] = useState('');
  function change(e) {
    setDraft({ ...draft, [e.target.name]: e.target.value });
  }
  function toggle(key, value) {
    const all = (draft[key] || '').split(',').filter(Boolean);
    setDraft({
      ...draft,
      [key]: (all.includes(value) ? all.filter((x) => x !== value) : [...all, value]).join(','),
    });
  }
  return (
    <form
      className="filters"
      onSubmit={(e) => {
        e.preventDefault();
        const error = validateFilters(draft);
        setError(error);
        if (!error) onApply(draft);
      }}
    >
      <h2>Filters</h2>
      <label>
        Location
        <input
          name="location"
          value={draft.location || ''}
          onChange={change}
          placeholder="Denton, TX"
        />
      </label>
      <fieldset>
        <legend>Rent Range</legend>
        <div className="range-inputs">
          <label>
            Min ($)
            <input
              type="number"
              name="minRent"
              min="0"
              value={draft.minRent || ''}
              onChange={change}
            />
          </label>
          <label>
            Max ($)
            <input
              type="number"
              name="maxRent"
              min="0"
              value={draft.maxRent || ''}
              onChange={change}
            />
          </label>
        </div>
      </fieldset>
      <fieldset>
        <legend>Property Type</legend>
        {PROPERTY_TYPES.map((type) => (
          <label className="check-row" key={type}>
            <input
              type="checkbox"
              checked={(draft.propertyType || '').split(',').includes(type)}
              onChange={() => toggle('propertyType', type)}
            />
            {type}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend>Bedrooms</legend>
        <div className="bedroom-options">
          {['1', '2', '3', '4+'].map((n) => (
            <label className="check-row" key={n}>
              <input
                type="checkbox"
                checked={(draft.bedrooms || '').split(',').includes(n)}
                onChange={() => toggle('bedrooms', n)}
              />
              {n}
            </label>
          ))}
        </div>
      </fieldset>
      <label>
        Availability
        <select name="availability" value={draft.availability || ''} onChange={change}>
          <option value="">All</option>
          <option value="AVAILABLE">Available</option>
          <option value="UNAVAILABLE">Unavailable</option>
        </select>
      </label>
      <ErrorMessage message={error} />
      <button className="button full">Search</button>
      <button
        type="button"
        className="button secondary full"
        onClick={() => {
          setError('');
          onClear();
        }}
      >
        Clear Filters
      </button>
    </form>
  );
}
