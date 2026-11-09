import "./Favorites.css";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Loading } from "../components/Feedback";
import FavoriteButton from "../components/FavoriteButton";
import { useFavorites } from "../context/useFavorites";
import { getFavorites } from "../services/tenantApi";

const money = (value) =>
  Number(value).toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export default function FavoritesPage() {
  const { isTenant } = useFavorites();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isTenant) return;
    let active = true;
    getFavorites()
      .then((rows) => active && setItems(rows))
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [isTenant]);

  if (!isTenant) {
    return (
      <main className="page narrow empty">
        <h1>Saved homes</h1>
        <p>Saved homes are available to tenant accounts.</p>
        <Link className="button" to="/search">Browse homes</Link>
      </main>
    );
  }
  if (loading) return <Loading />;

  return (
    <main className="page">
      <div className="page-heading">
        <h1>Saved homes</h1>
      </div>
      {error && <p className="notice error" role="alert">{error}</p>}
      {!error && items.length === 0 && (
        <div className="empty">
          <p>You haven't saved any homes yet. Tap the heart on a listing to keep it here.</p>
          <Link className="button" to="/search">Browse homes</Link>
        </div>
      )}
      <div className="property-grid saved-grid">
        {items.map((p) => (
          <article className="property-card" key={p.property_id}>
            <div className="card-body">
              <div className="saved-top">
                <span className={`badge ${p.listing_status === "unavailable" ? "unavailable" : ""}`}>
                  {p.listing_status === "unavailable" ? "Unavailable" : "Available"}
                </span>
                <FavoriteButton
                  propertyId={p.property_id}
                  onChange={(id, nowSaved) => !nowSaved && setItems((prev) => prev.filter((x) => x.property_id !== id))}
                />
              </div>
              <h3><Link to={`/properties/${p.property_id}`}>{p.title}</Link></h3>
              <p className="card-price">{money(p.monthly_rent)} <span>/ month</span></p>
              <p className="location">{p.address_line1}, {p.city}, {p.state}</p>
              <div className="card-bottom">
                <span>{p.available_rooms}/{p.total_rooms} rooms free</span>
                <span>{p.bathrooms} bath</span>
                <span>{p.furnished ? "Furnished" : "Unfurnished"}</span>
              </div>
              <small>Saved {new Date(p.saved_at).toLocaleDateString()}</small>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
