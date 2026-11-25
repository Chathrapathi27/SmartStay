import React from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import { IS_DEMO } from "../services/api";
export default function Layout() {
  const auth = useAuth();
  const location = useLocation();
  React.useEffect(() => {
    window.scrollTo(0, 0);
  }, [location.pathname]);
  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>

      <header className="header">
        <Link
          className="brand compact nav-brand"
          to="/"
          aria-label="SmartStay home"
        >
          <img
            src="/images/smartstay-logo.png"
            alt=""
            className="nav-house-icon"
          />

          <span className="nav-brand-text">
            <span className="nav-brand-name">
              Smart<span>Stay</span>
            </span>
            <small>FIND • BOOK • STAY</small>
          </span>
        </Link>
        <nav aria-label="Main navigation">
          <NavLink to="/" end>
            Home
          </NavLink>
          <NavLink to="/search">Search</NavLink>
          {auth.user?.role === "TENANT" && (
            <NavLink to="/favorites" className="nav-favorites">
              <span>Favorites</span>
            </NavLink>
          )}
          {auth.user && (
            <>
              {auth.user.role === "OWNER" && (
                <NavLink to="/owner">My Listings</NavLink>
              )}
              {auth.user.role === "ADMIN" && (
                <NavLink to="/admin">Admin</NavLink>
              )}
              {auth.user.role !== "ADMIN" && (
                <NavLink to="/roommates">Roommates</NavLink>
              )}
              {auth.user.role !== "ADMIN" && (
                <NavLink to="/messages">Messages</NavLink>
              )}
              <NavLink to="/profile">Profile</NavLink>
              <NavLink to="/reports">Support</NavLink>
            </>
          )}
        </nav>
        <div className="account">
          {auth.user ? (
            <>
              <span className="avatar" aria-hidden="true">
                {auth.user.name?.charAt(0)}
              </span>
              <button className="text-button" onClick={auth.signOut}>
                Sign out
              </button>
            </>
          ) : (
            <>
              <Link className="text-button" to="/login">
                Login
              </Link>
              <Link className="button secondary small" to="/register">
                Register
              </Link>
            </>
          )}
        </div>
      </header>
      {IS_DEMO && (
        <div className="demo-bar">
          <span>
            <strong>UI demo</strong> · Sample properties and local browser
            storage.
          </span>
          {!auth.user && (
            <button onClick={auth.demoSignIn}>Try owner view →</button>
          )}
        </div>
      )}
      <main id="main" tabIndex="-1">
        <Outlet />
      </main>
      <footer>
        <Link className="brand compact" to="/">
          SmartStay
        </Link>
        <span>Find a place that feels like home.</span>
      </footer>
    </>
  );
}
