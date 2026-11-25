import { useLoad } from '../hooks/useLoad';
import { useCallback } from 'react';
import { useRef, useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { properties } from '../services/api';
import { ErrorMessage, Loading, EmptyState } from '../components/Feedback';
import { PropertyImage, StatusBadge } from '../components/PropertyCard';
import Icon from '../components/Icons';
import { money } from '../utils/validation';
export default function OwnerDashboard() {
  const auth = useAuth();
  const result = useLoad(useCallback(() => properties.mine({ user: auth.user, token: auth.token }), [auth.user, auth.token]));
  const [selected, setSelected] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const dialog = useRef(null);
  async function remove() {
    setBusy(true);
    setError('');
    try {
      await properties.remove(selected.id, auth);
      dialog.current.close();
      setSelected(null);
      result.reload();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="page owner-layout">
      <OwnerSidebar />
      <section>
        <div className="page-heading">
          <div>
            <h1>Owner Dashboard</h1>
            <p>Manage your property listings</p>
          </div>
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
          <>
            <div className="stats">
              <div>
                <strong>{result.data.length}</strong>
                <span>Total Listings</span>
              </div>
              <div>
                <strong>
                  {
                    result.data.filter(
                      (p) =>
                        (p.listingStatus ?? p.availability)?.toUpperCase() ===
                        "AVAILABLE",
                    ).length
                  }
                </strong>
                <span>Available</span>
              </div>
              <div>
                {
                  result.data.filter(
                    (p) =>
                      (p.listingStatus ?? p.availability)?.toUpperCase() ===
                      "UNAVAILABLE",
                  ).length
                }
                <span>Unavailable</span>
              </div>
            </div>
            <div className="dashboard-actions">
              <Link className="button" to="/owner/properties/new">
                <Icon name="plus" size={17} />
                Create New Post
              </Link>
            </div>
            <h2 id="listings">My Property Listings</h2>
            {result.data.length ? (
              <div className="owner-list">
                {result.data.map((p) => (
                  <article className="owner-row" key={p.id}>
                    <Link className="owner-image" to={"/properties/" + p.id}>
                      <PropertyImage property={p} />
                    </Link>
                    <div className="owner-row-info">
                      <h3>
                        <Link to={"/properties/" + p.id}>{p.title}</Link>
                      </h3>
                      <strong>
                        {money(p.rent)}
                        <small>/month</small>
                      </strong>
                      <p className="location">
                        <Icon name="pin" size={13} />
                        {p.location}
                      </p>
                    </div>
                    <div className="owner-row-actions">
                      {(p.listingStatus ?? p.availability)?.toLowerCase() === 'removed_by_admin' ? <span className="badge unavailable">Removed by admin</span> : <StatusBadge status={p.listingStatus ?? p.availability} />}
                      {(p.listingStatus ?? p.availability)?.toLowerCase() === 'removed_by_admin' ? <small>Contact support to request a review.</small> :
                      <div>
                        <Link
                          className="button secondary small"
                          to={"/owner/properties/" + p.id + "/edit"}
                        >
                          Edit
                        </Link>
                        <button
                          className="button danger-outline small"
                          onClick={() => {
                            setSelected(p);
                            setError("");
                            dialog.current.showModal();
                          }}
                        >
                          Delete
                        </button>
                      </div>}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState title="Create your first property post">
                <p>Your listings will appear here.</p>
              </EmptyState>
            )}
          </>
        )}
        <dialog
          ref={dialog}
          aria-labelledby="delete-title"
          onCancel={(e) => {
            if (busy) e.preventDefault();
          }}
        >
          <h2 id="delete-title">Delete this property?</h2>
          <p>
            Remove “{selected?.title}” from your listings and search results?
            This cannot be undone.
          </p>
          <ErrorMessage message={error} />
          <div className="form-actions">
            <button
              className="button secondary"
              disabled={busy}
              onClick={() => dialog.current.close()}
            >
              Cancel
            </button>
            <button
              className="button destructive"
              disabled={busy}
              onClick={remove}
            >
              {busy ? "Deleting…" : "Delete property"}
            </button>
          </div>
        </dialog>
      </section>
    </div>
  );
}

function OwnerSidebar() {
  return (
    <aside className="owner-sidebar" aria-label="Owner navigation">
      <NavLink to="/owner" end>
        <Icon name="grid" size={18} />
        Dashboard
      </NavLink>
      <NavLink to="/owner#listings">
        <Icon name="home" size={18} />
        My Listings
      </NavLink>
      <NavLink to="/owner/properties/new">
        <Icon name="plus" size={18} />
        Create New Post
      </NavLink>
      <NavLink to="/profile">
        <Icon name="home" size={18} />
        Profile
      </NavLink>
    </aside>
  );
}
