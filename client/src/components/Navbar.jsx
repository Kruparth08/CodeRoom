import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Code2, LogIn, LogOut, Menu, User, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="site-navbar">
      <div className="site-navbar-inner">
        <Link to="/" className="navbar-brand" onClick={() => setMobileOpen(false)}>
          <span className="brand-icon-box">
            <Code2 size={16} color="#FFFFFF" />
          </span>
          <span className="brand-text">
            Code<span className="brand-accent">Room</span>
          </span>
        </Link>

        <nav className="navbar-links" aria-label="Primary">
          <Link
            to="/"
            className={location.pathname === '/' ? 'nav-link-active' : ''}
          >
            Home
          </Link>
          <Link
            to="/create"
            className={location.pathname === '/create' ? 'nav-link-active' : ''}
          >
            Create Room
          </Link>
          <Link
            to="/join"
            className={location.pathname === '/join' ? 'nav-link-active' : ''}
          >
            Join Room
          </Link>
          <Link
            to="/history"
            className={location.pathname === '/history' ? 'nav-link-active' : ''}
          >
            History
          </Link>
        </nav>

        <div className="navbar-actions">
          {user ? (
            <>
              <span className="user-badge" title={user.email}>
                <User size={13} />
                <span>{user.name}</span>
              </span>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={logout}
              >
                <LogOut size={14} />
                <span>Sign Out</span>
              </button>
            </>
          ) : (
            <Link to="/auth" className="btn btn-primary btn-sm">
              <LogIn size={14} />
              <span>Sign In</span>
            </Link>
          )}

          <button
            type="button"
            className="btn btn-icon navbar-menu-btn"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="navbar-mobile-drawer" aria-label="Mobile Navigation">
          <Link to="/" onClick={() => setMobileOpen(false)}>Home</Link>
          <Link to="/create" onClick={() => setMobileOpen(false)}>Create Room</Link>
          <Link to="/join" onClick={() => setMobileOpen(false)}>Join Room</Link>
          <Link to="/history" onClick={() => setMobileOpen(false)}>History</Link>
        </nav>
      )}
    </header>
  );
}
