import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const API = 'http://localhost:5000';

function AdminPage() {
  const { user, loading, authFetch } = useAuth();
  const isAdmin = !!user?.isAdmin;

  const [providers, setProviders] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [msg, setMsg] = useState(null); // {type, text}

  // Φόρμα νέου προγράμματος
  const [providerId, setProviderId] = useState('');
  const [consumptionRange, setConsumptionRange] = useState('0-500');
  const [pricePerKWh, setPricePerKWh] = useState('');
  const [voltageType, setVoltageType] = useState('low');
  const [monthlyFee, setMonthlyFee] = useState('0');
  const [otherAnnualCharges, setOtherAnnualCharges] = useState('0');

  // Φόρμα νέου παρόχου
  const [newProviderName, setNewProviderName] = useState('');
  const [newProviderVoltage, setNewProviderVoltage] = useState('low');

  const load = useCallback(async () => {
    try {
      const [provRes, progRes] = await Promise.all([
        fetch(`${API}/api/providers`),
        fetch(`${API}/api/programs`)
      ]);
      if (provRes.ok) setProviders(await provRes.json());
      if (progRes.ok) setPrograms(await progRes.json());
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { load(); }, [load]);

  const createProvider = async (e) => {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await authFetch('/api/providers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: newProviderName, voltageType: newProviderVoltage })
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Αποτυχία δημιουργίας παρόχου');
      setNewProviderName('');
      setMsg({ type: 'success', text: 'Ο πάροχος δημιουργήθηκε ✔' });
      load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  const createProgram = async (e) => {
    e.preventDefault();
    setMsg(null);
    try {
      const res = await authFetch('/api/programs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          providerId,
          consumptionRange,
          pricePerKWh: Number(pricePerKWh),
          voltageType,
          monthlyFee: Number(monthlyFee) || 0,
          otherAnnualCharges: Number(otherAnnualCharges) || 0
        })
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Αποτυχία δημιουργίας προγράμματος');
      setPricePerKWh('');
      setMsg({ type: 'success', text: 'Το πρόγραμμα δημιουργήθηκε ✔' });
      load();
    } catch (err) {
      setMsg({ type: 'error', text: err.message });
    }
  };

  if (loading) return <div className="page"><div className="skeleton" style={{ height: 200 }} /></div>;

  // Πύλη διαχειριστή: πρόσβαση μόνο σε συνδεδεμένους admin
  if (!isAdmin) {
    return (
      <div className="page" style={{ maxWidth: 480 }}>
        <h1 className="page-title">Admin <span className="accent">Panel</span></h1>
        <div className="glass" style={{ textAlign: 'center' }}>
          <p className="muted">Η περιοχή διαχείρισης είναι διαθέσιμη μόνο σε λογαριασμούς διαχειριστή.</p>
          {user ? (
            <p className="faint">Ο λογαριασμός σου ({user.email}) δεν έχει δικαιώματα διαχειριστή.</p>
          ) : (
            <Link to="/login" className="button" style={{ marginTop: '0.5rem' }}>Σύνδεση</Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="page">
      <h1 className="page-title">Admin <span className="accent">Panel</span></h1>
      <div className="glass" style={{ marginBottom: '1.5rem', display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
        <span className="badge badge-boost">ADMIN MODE</span>
        <span className="muted">Συνδεδεμένος ως {user.name} ({user.email}).</span>
      </div>

      {msg && <div className={`alert alert-${msg.type}`} style={{ marginBottom: '1.5rem' }}>{msg.text}</div>}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))', gap: '1.5rem', marginBottom: '1.5rem' }}>
        {/* Νέος πάροχος */}
        <div className="glass">
          <h2 style={{ marginTop: 0 }}>Νέος Πάροχος</h2>
          <form onSubmit={createProvider}>
            <div className="form-group">
              <label>Όνομα</label>
              <input value={newProviderName} onChange={e => setNewProviderName(e.target.value)} required maxLength={100} placeholder="π.χ. Protergia" />
            </div>
            <div className="form-group">
              <label>Τύπος Τάσης</label>
              <select value={newProviderVoltage} onChange={e => setNewProviderVoltage(e.target.value)}>
                <option value="low">Χαμηλή</option>
                <option value="medium">Μέση</option>
              </select>
            </div>
            <button className="button">Δημιουργία παρόχου</button>
          </form>
        </div>

        {/* Νέο πρόγραμμα */}
        <div className="glass">
          <h2 style={{ marginTop: 0 }}>Νέο Πρόγραμμα</h2>
          <form onSubmit={createProgram}>
            <div className="form-group">
              <label>Πάροχος</label>
              <select value={providerId} onChange={e => setProviderId(e.target.value)} required>
                <option value="">-- Επίλεξε --</option>
                {providers.map(p => (
                  <option key={p._id} value={p._id}>{p.name} ({p.voltageType})</option>
                ))}
              </select>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 1rem' }}>
              <div className="form-group">
                <label>Κατηγορία</label>
                <select value={consumptionRange} onChange={e => setConsumptionRange(e.target.value)}>
                  <option value="0-500">0-500</option>
                  <option value="500-1000">500-1000</option>
                  <option value="1000+">1000+</option>
                </select>
              </div>
              <div className="form-group">
                <label>Τάση</label>
                <select value={voltageType} onChange={e => setVoltageType(e.target.value)}>
                  <option value="low">Χαμηλή</option>
                  <option value="medium">Μέση</option>
                </select>
              </div>
              <div className="form-group">
                <label>Τιμή €/kWh</label>
                <input type="number" step="0.001" min="0" value={pricePerKWh} onChange={e => setPricePerKWh(e.target.value)} required placeholder="0.065" />
              </div>
              <div className="form-group">
                <label>Πάγιο €/μήνα</label>
                <input type="number" step="0.1" min="0" value={monthlyFee} onChange={e => setMonthlyFee(e.target.value)} />
              </div>
              <div className="form-group" style={{ gridColumn: '1 / -1' }}>
                <label>Λοιπές ετήσιες χρεώσεις €</label>
                <input type="number" step="0.1" min="0" value={otherAnnualCharges} onChange={e => setOtherAnnualCharges(e.target.value)} />
              </div>
            </div>
            <button className="button">Δημιουργία προγράμματος</button>
          </form>
        </div>
      </div>

      {/* Λίστα προγραμμάτων */}
      <div className="glass">
        <h2 style={{ marginTop: 0 }}>Όλα τα προγράμματα <span className="faint">({programs.length})</span></h2>
        <div style={{ overflowX: 'auto' }}>
          <table className="table-dark">
            <thead>
              <tr><th>Πάροχος</th><th>Κατηγορία</th><th>Τάση</th><th>Τιμή/kWh</th><th>Πάγιο/μήνα</th><th>Λοιπές/έτος</th></tr>
            </thead>
            <tbody>
              {programs.map(p => (
                <tr key={p._id}>
                  <td>{p.providerId?.name || '—'}</td>
                  <td>{p.consumptionRange} kWh</td>
                  <td>{p.voltageType === 'low' ? 'Χαμηλή' : 'Μέση'}</td>
                  <td>{p.pricePerKWh} €</td>
                  <td>{p.monthlyFee || 0} €</td>
                  <td>{p.otherAnnualCharges || 0} €</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

export default AdminPage;
