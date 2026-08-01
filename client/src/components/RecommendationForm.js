import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';

function RecommendationForm() {
  const { user, authFetch } = useAuth();

  const [consumption, setConsumption] = useState('');
  const [consumptionPeriod, setConsumptionPeriod] = useState('monthly');
  const [voltageType, setVoltageType] = useState('low');
  const [costWeight, setCostWeight] = useState(0.6);
  const [method, setMethod] = useState('weighted');
  const [recommendations, setRecommendations] = useState([]);
  const [info, setInfo] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [prefilled, setPrefilled] = useState(false);
  const [favIds, setFavIds] = useState(new Set());

  // Auto-prefill από το προφίλ του συνδεδεμένου χρήστη (μία φορά)
  useEffect(() => {
    if (user?.preferences && !prefilled) {
      const p = user.preferences;
      if (p.consumption != null) setConsumption(String(p.consumption));
      if (p.consumptionPeriod) setConsumptionPeriod(p.consumptionPeriod);
      if (p.voltageType) setVoltageType(p.voltageType);
      if (p.costWeight != null) setCostWeight(p.costWeight);
      setPrefilled(true);
    }
    if (user?.favorites) {
      setFavIds(new Set(user.favorites.map(f => (typeof f === 'string' ? f : f._id))));
    }
  }, [user, prefilled]);

  const handleCostWeightChange = (val) => {
    setCostWeight(parseFloat(val));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfo('');
    setRecommendations([]);
    setBusy(true);

    try {
      const ratingWeight = parseFloat((1 - costWeight).toFixed(2));
      const qs = `consumption=${consumption}&consumptionPeriod=${consumptionPeriod}&voltageType=${voltageType}&costWeight=${costWeight}&ratingWeight=${ratingWeight}`;

      let data;
      if (method === 'topsis') {
        // Πολυκριτηριακή μέθοδος TOPSIS (διαθέσιμη και σε guests)
        const res = user
          ? await authFetch(`/api/recommendation/topsis?${qs}`)
          : await fetch(`http://localhost:5000/api/recommendation/topsis?${qs}`);
        if (!res.ok) {
          const body = await res.json();
          throw new Error(body.error || 'Δεν βρέθηκαν αποτελέσματα');
        }
        data = await res.json();
      } else if (method === 'collaborative') {
        // Συνεργατικό φιλτράρισμα k-NN (μόνο συνδεδεμένοι)
        const res = await authFetch(`/api/recommendation/collaborative?${qs}`);
        if (!res.ok) {
          const body = await res.json();
          throw new Error(body.error || 'Δεν βρέθηκαν αποτελέσματα');
        }
        const body = await res.json();
        if (body.coldStart) {
          setInfo(body.message);
          data = [];
        } else {
          setInfo(`Βασισμένο σε ${body.neighborsUsed} χρήστες με παρόμοιες προτιμήσεις.`);
          data = body.results;
        }
      } else if (user) {
        // Εξατομικευμένες προτάσεις για συνδεδεμένους χρήστες
        const res = await authFetch(`/api/recommendation/personalized?${qs}`);
        if (!res.ok) {
          const body = await res.json();
          throw new Error(body.error || 'Δεν βρέθηκαν αποτελέσματα');
        }
        data = (await res.json()).results;
      } else {
        // Guest: ακριβώς η ίδια ροή με πριν
        const res = await fetch(`http://localhost:5000/api/recommendation?${qs}`);
        if (!res.ok) {
          const body = await res.json();
          throw new Error(body.error || 'Δεν βρέθηκαν αποτελέσματα');
        }
        data = await res.json();
      }
      setRecommendations(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const toggleFavorite = async (programId) => {
    if (!user) return;
    const isFav = favIds.has(programId);
    const res = await authFetch(`/api/favorites/${programId}`, { method: isFav ? 'DELETE' : 'POST' });
    if (res.ok) {
      setFavIds(prev => {
        const next = new Set(prev);
        if (isFav) next.delete(programId); else next.add(programId);
        return next;
      });
    }
  };

  const renderStars = (rating) => {
    const full = Math.floor(rating || 0);
    return '★'.repeat(full) + '☆'.repeat(5 - full);
  };

  const rankLabel = ['🥇', '🥈', '🥉'];

  return (
    <div>
      <h2>Βρες Πρόγραμμα</h2>
      {user && prefilled && user.preferences?.consumption != null && (
        <p className="faint">✨ Η φόρμα προσυμπληρώθηκε από τις προτιμήσεις του προφίλ σου.</p>
      )}
      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label>Κατανάλωση (kWh):</label>
          <input
            type="number"
            value={consumption}
            onChange={(e) => setConsumption(e.target.value)}
            placeholder="π.χ. 300"
            min="0"
            required
          />
        </div>
        <div className="form-group">
          <label>Περίοδος Κατανάλωσης:</label>
          <select value={consumptionPeriod} onChange={(e) => setConsumptionPeriod(e.target.value)}>
            <option value="monthly">Μηνιαία</option>
            <option value="annual">Ετήσια</option>
          </select>
        </div>
        <div className="form-group">
          <label>Τύπος Τάσης:</label>
          <select value={voltageType} onChange={(e) => setVoltageType(e.target.value)}>
            <option value="low">Χαμηλή</option>
            <option value="medium">Μέση</option>
          </select>
        </div>
        <div className="form-group">
          <label>Μέθοδος Σύστασης:</label>
          <select value={method} onChange={(e) => setMethod(e.target.value)}>
            <option value="weighted">Σταθμισμένο άθροισμα (προεπιλογή)</option>
            <option value="topsis">TOPSIS (πολυκριτηριακή)</option>
            {user && <option value="collaborative">Συνεργατική (χρήστες σαν εσένα)</option>}
          </select>
        </div>
        <div className="form-group">
          <label>
            Βάρος Κόστους: <strong>{Math.round(costWeight * 100)}%</strong>
            &nbsp;|&nbsp;
            Βάρος Βαθμολογίας: <strong>{Math.round((1 - costWeight) * 100)}%</strong>
          </label>
          <input
            type="range"
            min="0"
            max="1"
            step="0.05"
            value={costWeight}
            onChange={(e) => handleCostWeightChange(e.target.value)}
          />
          <div style={{ display: 'flex', justifyContent: 'space-between' }} className="faint">
            <span>Μόνο Βαθμολογία</span>
            <span>Μόνο Κόστος</span>
          </div>
        </div>
        <button type="submit" className="button" disabled={busy}>
          {busy ? 'Αναζήτηση…' : 'Αναζήτηση'}
        </button>
      </form>

      {error && <div className="alert alert-error">{error}</div>}
      {info && <div className="alert alert-success">{info}</div>}

      {busy && (
        <div style={{ marginTop: '1.5rem' }}>
          <div className="skeleton" style={{ height: 110, marginBottom: '0.8rem' }} />
          <div className="skeleton" style={{ height: 110 }} />
        </div>
      )}

      {recommendations.length > 0 && (
        <div style={{ marginTop: '1.5rem' }}>
          <h3>Αποτελέσματα {user && <span className="badge badge-boost">εξατομικευμένα</span>}</h3>
          {recommendations.map((rec, index) => (
            <div className={`card glass-hover rank-${index + 1}`} key={rec._id}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <h4 style={{ marginTop: 0 }}>
                  {rankLabel[index] || `#${index + 1}`} {rec.providerId?.name}
                  {rec.popularWithSimilarUsers && (
                    <> <span className="badge badge-popular">δημοφιλές σε παρόμοιους χρήστες</span></>
                  )}
                </h4>
                {user && (
                  <button
                    onClick={() => toggleFavorite(rec._id)}
                    title={favIds.has(rec._id) ? 'Αφαίρεση από αγαπημένα' : 'Προσθήκη στα αγαπημένα'}
                    style={{
                      background: 'none', border: 'none', cursor: 'pointer',
                      fontSize: '1.5rem', color: favIds.has(rec._id) ? 'var(--star)' : 'var(--text-faint)',
                      lineHeight: 1
                    }}
                  >
                    {favIds.has(rec._id) ? '★' : '☆'}
                  </button>
                )}
              </div>
              <p><strong>Τιμή/kWh:</strong> {rec.pricePerKWh} €</p>
              <p>
                <strong>Εκτιμώμενο Ετήσιο Κόστος:</strong>{' '}
                <span style={{ color: 'var(--accent-2)', fontWeight: 'bold', fontSize: '1.05rem' }}>
                  {rec.annualCost} €
                </span>
              </p>
              <p>
                <strong>Αξιολόγηση Παρόχου:</strong>{' '}
                <span className="stars">{renderStars(rec.providerId?.averageRating)}</span>{' '}
                ({(rec.providerId?.averageRating || 0).toFixed(2)})
              </p>
              <p><strong>Κατηγορία Κατανάλωσης:</strong> {rec.consumptionRange} kWh/μήνα</p>
              {rec.predictedRating != null && (
                <p>
                  <strong>Προβλεπόμενη βαθμολογία για εσένα:</strong>{' '}
                  <span style={{ color: 'var(--accent)', fontWeight: 'bold' }}>{rec.predictedRating} / 5</span>
                </p>
              )}
              <p className="faint">
                Σκορ σύνθεσης: {rec.score}
                {rec.personalBoost > 0 && <> · <span className="badge badge-boost">+{rec.personalBoost} personal boost</span></>}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default RecommendationForm;
