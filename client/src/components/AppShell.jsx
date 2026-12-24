import { useState } from 'react';
import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext.jsx';
import Brand from './Brand.jsx';

function ReadingsIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M8 6h11M8 12h11M8 18h11" />
      <circle cx="4" cy="6" r="1.2" />
      <circle cx="4" cy="12" r="1.2" />
      <circle cx="4" cy="18" r="1.2" />
    </svg>
  );
}

function ReportsIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path d="M4 19V5M4 19h16" />
      <path d="m7.5 14 3.2-4 3.1 2.6L19 7.5" />
    </svg>
  );
}

export default function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [loggingOut, setLoggingOut] = useState(false);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
      navigate('/login', { replace: true });
    } finally {
      setLoggingOut(false);
    }
  }

  const initial = user?.name?.trim().charAt(0).toUpperCase() || 'S';

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <Brand to="/readings" compact />

          <nav className="app-nav" aria-label="Main navigation">
            <NavLink
              to="/readings"
              className={({ isActive }) => `app-nav-link${isActive ? ' is-active' : ''}`}
            >
              <ReadingsIcon />
              <span>Readings</span>
            </NavLink>
            <NavLink
              to="/reports"
              className={({ isActive }) => `app-nav-link${isActive ? ' is-active' : ''}`}
            >
              <ReportsIcon />
              <span>Reports</span>
            </NavLink>
          </nav>

          <div className="app-account">
            <div className="avatar" aria-hidden="true">
              {initial}
            </div>
            <div className="account-copy">
              <span className="account-name">{user?.name}</span>
              <span className="account-email">{user?.email}</span>
            </div>
            <button
              type="button"
              className="btn btn-ghost btn-small"
              onClick={handleLogout}
              disabled={loggingOut}
            >
              {loggingOut ? 'Logging out…' : 'Log out'}
            </button>
          </div>
        </div>
      </header>

      <main className="app-main">
        <Outlet />
      </main>

      <footer className="app-footer">
        <span>Sweety</span>
        <span aria-hidden="true">·</span>
        <span>A small daily check-in for your blood glucose.</span>
      </footer>
    </div>
  );
}
