import React, { useState, useEffect, useCallback } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function ProfilePage() {
  const { user, loading, authFetch, refreshUser } = useAuth();

  const [consumption, setConsumption] = useState('');
  const [consumptionPeriod, setConsumptionPeriod] = useState('monthly');
  const [voltageType, setVoltageType] = useState('low');
  const [costWeight, setCostWeight] = useState(0.6);
  const [saveMsg, setSaveMsg] = useState('');

  const [favorites, setFavorites] = useState([]);
  const [history, setHistory] = useState([]);
  const [histTotal, setHistTotal] = useState(0);

  // Γέμισμα φόρμας από το προφίλ
  useEffect(() => {
    if (user?.preferences) {
      const p = user.preferences;
      setConsumption(p.consumption ?? '');
      setConsumptionPeriod(p.consumptionPeriod || 'monthly');
      setVoltageType(p.voltageType || 'low');
      setCostWeight(p.costWeight ?? 0.6);
    }
  }, [user]);

  const loadFavorites = useCallback(async () => {
    try {
      const res = await authFetch('/api/favorites');
      if (res.ok) setFavorites(await res.json());
    } catch { /* ignore */ }
  }, [authFetch]);

  const loadHistory = useCallback(async () => {
    try {
      const res = await authFetch('/api/auth/me/history?limit=8');
      if (res.ok) {
        const data = await res.json();
        setHistory(data.data);
        setHistTotal(data.total);
      }
    } catch { /* ignore */ }
  }, [authFetch]);

  useEffect(() => {
    if (user) { loadFavorites(); loadHistory(); }
  }, [user, loadFavorites, loadHistory]);

  if (loading) return <div className="page"><div className="skeleton" style={{ height: 200 }} /></div>;
  if (!user) return <Navigate to="/login" replace />;

  const savePrefs = async (e) => {
    e.preventDefault();
    setSaveMsg('');
    try {
      const res = await authFetch('/api/auth/me/preferences', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          consumption: consumption === '' ? null : Number(consumption),
          consumptionPeriod, voltageType, costWeight: Number(costWeight)
        })
      });
      if (!res.ok) throw new Error((await res.json()).error || 'Αποτυχία αποθήκευσης');
      await refreshUser();
      setSaveMsg('ok');
    } catch (err) {
      setSaveMsg(err.message);
    }
  };

  const removeFavorite = async (programId) => {
    await authFetch(`/api/favorites/${programId}`, { method: 'DELETE' });
    loadFavorites();
  };

  const fmtDate = (iso) => new Date(iso).toLocaleString('el-GR', { dateStyle: 'short', timeStyle: 'short' });

  return (
    <div className="page">
      <h1 className="page-title">Γεια σου, <span className="accent">{user.name}</span> 👋</h1>

      {/* Προτιμήσεις */}
      <div className="glass" style={{ marginBottom: '1.5rem' }}>
        <h2 style={{ marginTop: 0 }}>Οι προτιμήσεις μου</h2>
        <p className="muted" style={{ marginTop: '-0.5rem' }}>
          Αποθηκεύονται στο προφίλ σου και προσυμπληρώνουν αυτόματα τη φόρμα αναζήτησης.
        </p>
        <form onSubmit={savePrefs}>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
            <div className="form-group">
              <label>Κατανάλωση (kWh)</label>
              <input type="number" min="0" value={consumption} onChange={e => setConsumption(e.target.value)} placeholder="π.χ. 300" />
            </div>
            <div className="form-group">
              <label>Περίοδος</label>
              <select value={consumptionPeriod} onChange={e => setConsumptionPeriod(e.target.value)}>
                <option value="monthly">Μηνιαία</option>
                <option value="annual">Ετήσια</option>
              </select>
            </div>
            <div className="form-group">
              <label>Τύπος Τάσης</label>
              <select value={voltageType} onChange={e => setVoltageType(e.target.value)}>
                <option value="low">Χαμηλή</option>
                <option value="medium">Μέση</option>
              </select>
            </div>
          </div>
          <div className="form-group">
            <label>
              Βάρος Κόστους {Math.round(costWeight * 100)}% · Βάρος Βαθμολογίας {Math.round((1 - costWeight) * 100)}%
            </label>
            <input type="range" min="0" max="1" step="0.05" value={costWeight} onChange={e => setCostWeight(parseFloat(e.target.value))} />
          </div>
          <button className="button">Αποθήκευση προτιμήσεων</button>
        </form>
        {saveMsg === 'ok' && <div className="alert alert-success">Οι προτιμήσεις αποθηκεύτηκαν ✔</div>}
        {saveMsg && saveMsg !== 'ok' && <div className="alert alert-error">{saveMsg}</div>}
      </div>

      {/* Αγαπημένα */}
      <div className="glass" style={{ marginBottom: '1.5rem' }}>
        <h2 style={{ marginTop: 0 }}>⭐ Αγαπημένα προγράμματα</h2>
        {favorites.length === 0 ? (
          <p className="muted">Δεν έχεις αγαπημένα ακόμα — πάτησε το ☆ σε ένα αποτέλεσμα αναζήτησης.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table-dark">
              <thead>
                <tr><th>Πάροχος</th><th>Κατηγορία</th><th>Τιμή/kWh</th><th>Πάγιο/μήνα</th><th></th></tr>
              </thead>
              <tbody>
                {favorites.map(f => (
                  <tr key={f._id}>
                    <td>{f.providerId?.name || '—'}</td>
                    <td>{f.consumptionRange} kWh</td>
                    <td>{f.pricePerKWh} €</td>
                    <td>{f.monthlyFee || 0} €</td>
                    <td><button className="btn-danger" onClick={() => removeFavorite(f._id)}>Αφαίρεση</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Προσωπικό ιστορικό */}
      <div className="glass">
        <h2 style={{ marginTop: 0 }}>🕓 Οι αναζητήσεις μου <span className="faint">({histTotal} συνολικά)</span></h2>
        {history.length === 0 ? (
          <p className="muted">Καμία αναζήτηση ακόμα — οι συνδεδεμένες αναζητήσεις σου θα εμφανίζονται εδώ.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="table-dark">
              <thead>
                <tr><th>Ημερομηνία</th><th>Κατανάλωση</th><th>Τάση</th><th>Βάρη (κόστος/βαθμ.)</th><th>Κορυφαίο αποτέλεσμα</th></tr>
              </thead>
              <tbody>
                {history.map(h => {
                  const top = h.results?.[0];
                  return (
                    <tr key={h._id}>
                      <td>{fmtDate(h.createdAt)}</td>
                      <td>{h.consumption} kWh ({h.consumptionPeriod === 'monthly' ? 'μην.' : 'ετ.'})</td>
                      <td>{h.voltageType === 'low' ? 'Χαμηλή' : 'Μέση'}</td>
                      <td>{Math.round(h.costWeight * 100)}% / {Math.round(h.ratingWeight * 100)}%</td>
                      <td>{top ? `${top.providerId?.name || '—'} (${top.pricePerKWh} €/kWh)` : '—'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

export default ProfilePage;
