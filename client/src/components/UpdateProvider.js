import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './UpdateProvider.css';

const API = 'http://localhost:5000';

function UpdateProvider() {
  const { user, loading, authFetch } = useAuth();
  const isAdmin = !!user?.isAdmin;

  const [providers, setProviders] = useState([]);
  const [providerId, setProviderId] = useState('');
  const [name, setName] = useState('');
  const [voltageType, setVoltageType] = useState('');
  const [message, setMessage] = useState(null); // {type, text}

  useEffect(() => {
    const fetchProviders = async () => {
      try {
        const res = await fetch(`${API}/api/providers`);
        if (!res.ok) throw new Error('Αποτυχία φόρτωσης παρόχων');
        setProviders(await res.json());
      } catch (err) {
        setMessage({ type: 'error', text: err.message });
      }
    };
    fetchProviders();
  }, []);

  const handleUpdate = async (e) => {
    e.preventDefault();
    setMessage(null);

    if (!providerId) {
      setMessage({ type: 'error', text: 'Επίλεξε πάροχο προς ενημέρωση' });
      return;
    }
    // Στέλνονται μόνο τα πεδία που άλλαξε ο χρήστης
    const body = {};
    if (name.trim()) body.name = name.trim();
    if (voltageType) body.voltageType = voltageType;
    if (Object.keys(body).length === 0) {
      setMessage({ type: 'error', text: 'Συμπλήρωσε τουλάχιστον ένα πεδίο (όνομα ή τάση)' });
      return;
    }

    try {
      const res = await authFetch(`/api/providers/${providerId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      if (!res.ok) {
        const errorData = await res.json();
        throw new Error(errorData.error || 'Η ενημέρωση απέτυχε');
      }
      const data = await res.json();
      setMessage({ type: 'success', text: 'Ο πάροχος ενημερώθηκε επιτυχώς!' });
      setProviders(providers.map(p => (p._id === providerId ? data : p)));
      setName('');
      setVoltageType('');
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    }
  };

  if (loading) return <div className="update-container"><div className="skeleton" style={{ height: 180 }} /></div>;

  // Πύλη διαχειριστή
  if (!isAdmin) {
    return (
      <div className="update-container">
        <h2>Ενημέρωση Παρόχου</h2>
        <p className="muted" style={{ textAlign: 'center' }}>
          Η ενημέρωση στοιχείων παρόχου επιτρέπεται μόνο σε λογαριασμούς διαχειριστή.
        </p>
        {user ? (
          <p className="faint" style={{ textAlign: 'center' }}>Ο λογαριασμός σου δεν έχει δικαιώματα διαχειριστή.</p>
        ) : (
          <div style={{ textAlign: 'center' }}>
            <Link to="/login" className="update-button" style={{ display: 'inline-block', textDecoration: 'none' }}>Σύνδεση</Link>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="update-container">
      <h2>Ενημέρωση Παρόχου</h2>
      <form onSubmit={handleUpdate}>
        <div className="form-group">
          <label htmlFor="providerId">Επιλογή Παρόχου</label>
          <select id="providerId" value={providerId} onChange={(e) => setProviderId(e.target.value)}>
            <option value="">-- Επίλεξε πάροχο --</option>
            {providers.map(provider => (
              <option key={provider._id} value={provider._id}>
                {provider.name} ({provider.voltageType})
              </option>
            ))}
          </select>
        </div>
        <div className="form-group">
          <label htmlFor="providerName">Νέο Όνομα (προαιρετικό)</label>
          <input
            type="text"
            id="providerName"
            placeholder="Άφησέ το κενό για να μην αλλάξει"
            value={name}
            maxLength={100}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="form-group">
          <label htmlFor="voltageType">Τύπος Τάσης (προαιρετικό)</label>
          <select id="voltageType" value={voltageType} onChange={(e) => setVoltageType(e.target.value)}>
            <option value="">Χωρίς αλλαγή</option>
            <option value="low">Χαμηλή</option>
            <option value="medium">Μέση</option>
          </select>
        </div>
        <button type="submit" className="update-button">Ενημέρωση Παρόχου</button>
      </form>
      {message && <p className={`alert alert-${message.type}`}>{message.text}</p>}
    </div>
  );
}

export default UpdateProvider;
