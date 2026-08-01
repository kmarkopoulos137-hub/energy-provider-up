import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function ReviewForm() {
  const { user, authFetch } = useAuth();
  const [providers, setProviders] = useState([]);
  const [providerId, setProviderId] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    const fetchProviders = async () => {
      try {
        const res = await fetch('http://localhost:5000/api/providers');
        if (!res.ok) throw new Error('Αποτυχία φόρτωσης παρόχων');
        setProviders(await res.json());
      } catch (err) {
        setMessage('Σφάλμα: ' + err.message);
      }
    };
    fetchProviders();
  }, []);

  const submitReview = async (e) => {
    e.preventDefault();
    setMessage('');
    if (!providerId) {
      setMessage('Σφάλμα: επίλεξε πάροχο');
      return;
    }
    try {
      const res = await authFetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ providerId, rating, comment, userName: user.name })
      });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Αποτυχία υποβολής αξιολόγησης');
      }
      await res.json();
      setMessage('Η αξιολόγηση υποβλήθηκε επιτυχώς!');
      setProviderId('');
      setRating(5);
      setComment('');
    } catch (err) {
      setMessage(`Σφάλμα: ${err.message}`);
    }
  };

  const renderStars = (r) => '★'.repeat(Math.floor(r)) + '☆'.repeat(5 - Math.floor(r));

  // Μόνο συνδεδεμένοι χρήστες μπορούν να αφήσουν αξιολόγηση
  if (!user) {
    return (
      <div style={{ marginTop: '2rem', textAlign: 'center' }}>
        <h2>Άφησε Αξιολόγηση</h2>
        <p className="muted">Πρέπει να είσαι συνδεδεμένος για να αξιολογήσεις έναν πάροχο.</p>
        <Link to="/login" className="button" style={{ display: 'inline-block', marginTop: '0.5rem' }}>Σύνδεση</Link>
        <p className="faint" style={{ marginTop: '0.8rem' }}>
          Δεν έχεις λογαριασμό; <Link to="/register">Κάνε εγγραφή</Link>
        </p>
      </div>
    );
  }

  return (
    <div style={{ marginTop: '2rem' }}>
      <h2>Άφησε Αξιολόγηση</h2>
      <p className="faint">Αξιολογείς ως <strong style={{ color: 'var(--text)' }}>{user.name}</strong>.</p>
      <form onSubmit={submitReview}>
        <div className="form-group">
          <label>Επιλογή Παρόχου:</label>
          <select value={providerId} onChange={(e) => setProviderId(e.target.value)}>
            <option value="">-- Επίλεξε πάροχο --</option>
            {providers.map(provider => (
              <option key={provider._id} value={provider._id}>
                {provider.name} ({provider.voltageType})
              </option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label>Βαθμολογία (1-5):</label>
          <input
            type="number"
            min={1}
            max={5}
            value={rating}
            onChange={(e) => setRating(Math.min(5, Math.max(1, Number(e.target.value))))}
          />
          <span className="stars" style={{ marginLeft: '10px' }}>{renderStars(rating)}</span>
        </div>
        <div className="form-group">
          <label>Σχόλιο:</label>
          <textarea value={comment} onChange={(e) => setComment(e.target.value)} rows={3} maxLength={1000} />
        </div>
        <button type="submit" className="button">Υποβολή</button>
      </form>
      {message && (
        <div className={`alert ${message.startsWith('Σφάλμα') ? 'alert-error' : 'alert-success'}`}>
          {message}
        </div>
      )}
    </div>
  );
}

export default ReviewForm;
