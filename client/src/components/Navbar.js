import React, { useState } from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './Navbar.css';

function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  const close = () => setOpen(false);

  const handleLogout = () => {
    logout();
    close();
    navigate('/');
  };

  return (
    <nav className="navbar">
      <div className="navbar-inner">
        <NavLink to="/" className="brand" onClick={close}>
          <span className="brand-bolt">⚡</span> Energy<span className="brand-accent">App</span>
        </NavLink>

        <button className="nav-burger" onClick={() => setOpen(o => !o)} aria-label="Menu">☰</button>

        <div className={`nav-links ${open ? 'open' : ''}`}>
          <NavLink to="/" end onClick={close}>Αρχική</NavLink>
          <NavLink to="/dashboard" onClick={close}>Dashboard</NavLink>
          <NavLink to="/history" onClick={close}>Ιστορικό</NavLink>
          <NavLink to="/compare" onClick={close}>Σύγκριση</NavLink>
          {user?.isAdmin && <NavLink to="/update" onClick={close}>Πάροχοι</NavLink>}
          {user?.isAdmin && <NavLink to="/admin" onClick={close}>Admin</NavLink>}

          <span className="nav-spacer" />

          {user ? (
            <>
              <NavLink to="/profile" className="nav-user" onClick={close}>
                <span className="nav-avatar">{user.name?.[0]?.toUpperCase() || '?'}</span>
                {user.name}
              </NavLink>
              <button className="btn-ghost nav-logout" onClick={handleLogout}>Έξοδος</button>
            </>
          ) : (
            <>
              <NavLink to="/login" onClick={close}>Σύνδεση</NavLink>
              <NavLink to="/register" className="nav-cta" onClick={close}>Εγγραφή</NavLink>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
