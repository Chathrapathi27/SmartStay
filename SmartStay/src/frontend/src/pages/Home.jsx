import { useLoad } from '../hooks/useLoad';
import { useCallback } from 'react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { properties } from '../services/api';
import { ErrorMessage, Loading, EmptyState } from '../components/Feedback';
import PropertyList from '../components/PropertyList';
import Icon from '../components/Icons';
export default function Home() {
  const [location, setLocation] = useState('');
  const navigate = useNavigate();
  const result = useLoad(useCallback(() => properties.search({}), []));
  return (
    <div className="home page">
      <section className="home-hero">
        <div className="hero-overlay">
          <span className="eyebrow">YOUR SPACE. YOUR NEXT CHAPTER.</span>
          <h1>
            Find Your
            <br />
            Next Home
          </h1>
          <p>
            Browse housing listings for students and professionals.
            <br />
            Find housing that fits your life.
          </p>
          <form
            className="hero-search"
            onSubmit={(e) => {
              e.preventDefault();
              navigate("/search?" + new URLSearchParams({ location }));
            }}
          >
            <input
              aria-label="Search by location"
              placeholder="Search by location…"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
            <button aria-label="Search properties" className="button">
              <Icon name="search" />
            </button>
          </form>
        </div>
      </section>
      <div className="categories">
        {[
          ["Apartment", "Apartments", "grid"],
          ["Room", "Rooms", "bed"],
          ["Shared Housing", "Shared Housing", "home"],
          ["House", "Houses", "home"],
        ].map(([value, label, icon]) => (
          <Link
            key={value}
            to={"/search?" + new URLSearchParams({ propertyType: value })}
          >
            <Icon name={icon} />
            <span>{label}</span>
          </Link>
        ))}
      </div>
      <div className="section-heading">
        <h2>Latest Property Posts</h2>
        <Link to="/search" className="text-button">
          View All →
        </Link>
      </div>
      {result.loading ? (
        <Loading />
      ) : result.error ? (
        <>
          <ErrorMessage message={result.error} />
          <button className="button secondary" onClick={result.reload}>
            Try again
          </button>
        </>
      ) : result.data.length ? (
        <PropertyList
          properties={result.data.slice(0, 8)}
          showFavorite={false}
        />
      ) : (
        <EmptyState title="No properties posted yet">
          <p>Check back when owners add their first listings.</p>
        </EmptyState>
      )}
    </div>
  );
}
