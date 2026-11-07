import React from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/useAuth';
import { IS_DEMO } from '../services/api';
import Icon from './Icons';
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
      <div className="brand-band">
        <Link className="brand" to="/">
          <span className="brand-mark">
            <Icon name="home" size={25} />
          </span>
          <span>
            SmartStay<small>Find a place that feels like home.</small>
          </span>
        </Link>
      </div>
      <header className="header">
        <Link className="brand compact" to="/">
          <Icon name="home" />
          SmartStay
        </Link>
        <nav aria-label="Main navigation">
          <NavLink to="/" end>
            Home
          </NavLink>
          <NavLink to="/search">Search</NavLink>
          {auth.user && (
            <>
              {auth.user.role === "OWNER" && (
                <NavLink to="/owner">My Listings</NavLink>
              )}
              <NavLink to="/roommates">Roommates</NavLink>
              <NavLink to="/messages">Messages</NavLink>
              <NavLink to="/profile">Profile</NavLink>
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
        <small>Team Innovators · Phase 1</small>
      </footer>
    </>
  );
}
