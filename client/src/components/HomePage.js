// client/src/components/HomePage.js
import React from 'react';
import { Link } from 'react-router-dom';
import RecommendationForm from './RecommendationForm';
import ReviewForm from './ReviewForm';
import { useAuth } from '../context/AuthContext';
import './HomePage.css';

function HomePage() {
  const { user } = useAuth();

  return (
    <div className="home-container">
      <header className="home-hero">
        <h1>
          Βρες το ιδανικό <span className="hero-accent">πρόγραμμα ρεύματος</span>
        </h1>
        <p>
          Σύγκρινε παρόχους με πραγματικό ετήσιο κόστος, αξιολογήσεις χρηστών
          και κριτήρια που ορίζεις εσύ.
        </p>
        {!user && (
          <p className="hero-cta">
            <Link to="/register" className="button">Φτιάξε προφίλ</Link>
            <span className="faint" style={{ marginLeft: '0.8rem' }}>
              για εξατομικευμένες προτάσεις ✨
            </span>
          </p>
        )}
      </header>

      <main className="home-content">
        <section className="form-section glass">
          <RecommendationForm />
        </section>
        <section className="form-section glass">
          <ReviewForm />
        </section>
      </main>

      <footer className="home-footer">
        <p>&copy; 2025 Energy App. All rights reserved.</p>
      </footer>
    </div>
  );
}

export default HomePage;
