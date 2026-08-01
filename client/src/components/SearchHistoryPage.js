import React, { useState, useEffect, useCallback } from 'react';

function SearchHistoryPage() {
  const [history, setHistory] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const LIMIT = 10;

  const fetchHistory = useCallback((p) => {
    setLoading(true);
    fetch(`http://localhost:5000/api/search-history?limit=${LIMIT}&page=${p}`)
      .then(res => {
        if (!res.ok) throw new Error('Σφάλμα φόρτωσης ιστορικού');
        return res.json();
      })
      .then(data => {
        setHistory(data.data);
        setTotal(data.total);
        setLoading(false);
      })
      .catch(err => { setError(err.message); setLoading(false); });
  }, []);

  useEffect(() => { fetchHistory(page); }, [page, fetchHistory]);

  const totalPages = Math.ceil(total / LIMIT);

  const formatDate = (iso) => {
    const d = new Date(iso);
    return d.toLocaleString('el-GR', { dateStyle: 'short', timeStyle: 'short' });
  };

  return (
    <div className="page">
      <h1 className="page-title">Ιστορικό <span className="accent">Αναζητήσεων</span></h1>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="skeleton" style={{ height: 300 }} />
      ) : history.length === 0 ? (
        <p className="muted" style={{ textAlign: 'center' }}>Δεν υπάρχουν αναζητήσεις ακόμα.</p>
      ) : (
        <div className="glass">
          <p className="muted" style={{ marginTop: 0 }}>
            Συνολικές αναζητήσεις: <strong style={{ color: 'var(--text)' }}>{total}</strong>
          </p>
          <div style={{ overflowX: 'auto' }}>
            <table className="table-dark">
              <thead>
                <tr>
                  <th>Ημερομηνία</th>
                  <th>Κατανάλωση</th>
                  <th>Περίοδος</th>
                  <th>Τάση</th>
                  <th>Βάρος Κόστους</th>
                  <th>Βάρος Βαθμ.</th>
                  <th>Κορυφαίο Αποτέλεσμα</th>
                </tr>
              </thead>
              <tbody>
                {history.map((entry) => {
                  const top = entry.results?.[0];
                  return (
                    <tr key={entry._id}>
                      <td>{formatDate(entry.createdAt)}</td>
                      <td>{entry.consumption} kWh</td>
                      <td>{entry.consumptionPeriod === 'monthly' ? 'Μηνιαία' : 'Ετήσια'}</td>
                      <td>{entry.voltageType === 'low' ? 'Χαμηλή' : 'Μέση'}</td>
                      <td>{Math.round(entry.costWeight * 100)}%</td>
                      <td>{Math.round(entry.ratingWeight * 100)}%</td>
                      <td>
                        {top
                          ? `${top.providerId?.name || '—'} (${top.pricePerKWh} €/kWh)`
                          : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {totalPages > 1 && (
            <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '1rem', marginTop: '1.5rem' }}>
              <button
                className="btn-ghost"
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
              >
                ← Προηγούμενη
              </button>
              <span className="muted">Σελίδα {page} / {totalPages}</span>
              <button
                className="btn-ghost"
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
              >
                Επόμενη →
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default SearchHistoryPage;
