import React, { useState, useEffect } from 'react';

const MAX_COMPARE = 3;

function ComparePage() {
  const [programs, setPrograms] = useState([]);
  const [selected, setSelected] = useState([]);
  const [consumption, setConsumption] = useState(300);
  const [consumptionPeriod, setConsumptionPeriod] = useState('monthly');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('http://localhost:5000/api/programs')
      .then(res => { if (!res.ok) throw new Error('Σφάλμα φόρτωσης προγραμμάτων'); return res.json(); })
      .then(data => { setPrograms(data); setLoading(false); })
      .catch(err => { setError(err.message); setLoading(false); });
  }, []);

  const toggle = (id) => {
    setSelected(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id);
      if (prev.length >= MAX_COMPARE) return prev;
      return [...prev, id];
    });
  };

  const annualKWh = consumptionPeriod === 'annual' ? Number(consumption || 0) : Number(consumption || 0) * 12;
  // Ίδια φόρμουλα με το backend: ενέργεια + πάγιο×12 + λοιπές χρεώσεις
  const annualCost = (p) => (annualKWh * p.pricePerKWh) + ((p.monthlyFee || 0) * 12) + (p.otherAnnualCharges || 0);

  const chosen = programs.filter(p => selected.includes(p._id));
  const cheapestId = chosen.length > 1
    ? chosen.reduce((a, b) => (annualCost(a) <= annualCost(b) ? a : b))._id
    : null;

  const renderStars = (r) => '★'.repeat(Math.floor(r || 0)) + '☆'.repeat(5 - Math.floor(r || 0));

  return (
    <div className="page">
      <h1 className="page-title">Σύγκριση <span className="accent">Προγραμμάτων</span></h1>
      <p className="muted" style={{ textAlign: 'center', marginTop: '-1rem' }}>
        Διάλεξε έως {MAX_COMPARE} προγράμματα και δες τα δίπλα-δίπλα με το εκτιμώμενο ετήσιο κόστος.
      </p>

      <div className="glass" style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '1rem' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Κατανάλωση (kWh)</label>
            <input type="number" min="0" value={consumption} onChange={e => setConsumption(e.target.value)} />
          </div>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label>Περίοδος</label>
            <select value={consumptionPeriod} onChange={e => setConsumptionPeriod(e.target.value)}>
              <option value="monthly">Μηνιαία</option>
              <option value="annual">Ετήσια</option>
            </select>
          </div>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {loading && <div className="skeleton" style={{ height: 200 }} />}

      {!loading && (
        <>
          {/* Λίστα επιλογής */}
          <div className="glass" style={{ marginBottom: '1.5rem' }}>
            <h2 style={{ marginTop: 0 }}>Διαθέσιμα προγράμματα <span className="faint">({selected.length}/{MAX_COMPARE} επιλεγμένα)</span></h2>
            <div style={{ overflowX: 'auto' }}>
              <table className="table-dark">
                <thead>
                  <tr><th></th><th>Πάροχος</th><th>Κατηγορία</th><th>Τάση</th><th>Τιμή/kWh</th><th>Πάγιο/μήνα</th></tr>
                </thead>
                <tbody>
                  {programs.map(p => (
                    <tr key={p._id} style={{ cursor: 'pointer' }} onClick={() => toggle(p._id)}>
                      <td>
                        <input
                          type="checkbox"
                          checked={selected.includes(p._id)}
                          onChange={() => toggle(p._id)}
                          onClick={e => e.stopPropagation()}
                          disabled={!selected.includes(p._id) && selected.length >= MAX_COMPARE}
                        />
                      </td>
                      <td>{p.providerId?.name || '—'}</td>
                      <td>{p.consumptionRange} kWh</td>
                      <td>{p.voltageType === 'low' ? 'Χαμηλή' : 'Μέση'}</td>
                      <td>{p.pricePerKWh} €</td>
                      <td>{p.monthlyFee || 0} €</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Πίνακας σύγκρισης */}
          {chosen.length >= 2 && (
            <div className="glass">
              <h2 style={{ marginTop: 0 }}>Σύγκριση</h2>
              <div style={{ overflowX: 'auto' }}>
                <table className="table-dark">
                  <thead>
                    <tr>
                      <th>Χαρακτηριστικό</th>
                      {chosen.map(p => (
                        <th key={p._id}>
                          {p.providerId?.name}
                          {p._id === cheapestId && <> <span className="badge badge-boost">φθηνότερο</span></>}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td className="muted">Εκτιμώμενο ετήσιο κόστος</td>
                      {chosen.map(p => (
                        <td key={p._id} style={{ fontWeight: 700, color: p._id === cheapestId ? 'var(--accent-2)' : 'var(--text)' }}>
                          {annualCost(p).toFixed(2)} €
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="muted">Τιμή ανά kWh</td>
                      {chosen.map(p => <td key={p._id}>{p.pricePerKWh} €</td>)}
                    </tr>
                    <tr>
                      <td className="muted">Πάγιο / μήνα</td>
                      {chosen.map(p => <td key={p._id}>{p.monthlyFee || 0} €</td>)}
                    </tr>
                    <tr>
                      <td className="muted">Λοιπές ετήσιες χρεώσεις</td>
                      {chosen.map(p => <td key={p._id}>{p.otherAnnualCharges || 0} €</td>)}
                    </tr>
                    <tr>
                      <td className="muted">Κατηγορία κατανάλωσης</td>
                      {chosen.map(p => <td key={p._id}>{p.consumptionRange} kWh/μήνα</td>)}
                    </tr>
                    <tr>
                      <td className="muted">Τύπος τάσης</td>
                      {chosen.map(p => <td key={p._id}>{p.voltageType === 'low' ? 'Χαμηλή' : 'Μέση'}</td>)}
                    </tr>
                    <tr>
                      <td className="muted">Αξιολόγηση παρόχου</td>
                      {chosen.map(p => (
                        <td key={p._id}>
                          <span className="stars">{renderStars(p.providerId?.averageRating)}</span>{' '}
                          ({(p.providerId?.averageRating || 0).toFixed(2)})
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
              <p className="faint" style={{ marginBottom: 0 }}>
                * Υπολογισμός για {annualKWh} kWh/έτος — ενεργειακή χρέωση + πάγιο ×12 + λοιπές χρεώσεις.
              </p>
            </div>
          )}
          {chosen.length === 1 && <p className="muted" style={{ textAlign: 'center' }}>Διάλεξε τουλάχιστον ένα ακόμα πρόγραμμα για σύγκριση.</p>}
        </>
      )}
    </div>
  );
}

export default ComparePage;
