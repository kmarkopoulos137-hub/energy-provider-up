import React, { useState, useEffect } from 'react';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LabelList
} from 'recharts';
import './DashboardPage.css';

const CHART_CYAN = '#0891b2';
const CHART_GREEN = '#059669';
const GRID = 'rgba(255,255,255,0.08)';
const TICK = { fill: '#93a0b8', fontSize: 12, fontFamily: 'Inter, sans-serif' };

const tooltipStyle = {
  background: '#0e1526',
  border: '1px solid rgba(255,255,255,0.16)',
  borderRadius: 9,
  color: '#e7edf7',
  fontFamily: 'Inter, sans-serif',
  fontSize: 13
};

function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetch('http://localhost:5000/api/dashboard')
      .then(res => {
        if (!res.ok) throw new Error('Σφάλμα φόρτωσης δεδομένων');
        return res.json();
      })
      .then(data => { setStats(data); setLoading(false); })
      .catch(err => { setError(err.message); setLoading(false); });
  }, []);

  const renderStars = (rating) => {
    const full = Math.floor(rating || 0);
    return '★'.repeat(full) + '☆'.repeat(5 - full);
  };

  if (loading) {
    return (
      <div className="dashboard-container page">
        <div className="skeleton" style={{ height: 110, marginBottom: '1.2rem' }} />
        <div className="skeleton" style={{ height: 260, marginBottom: '1.2rem' }} />
        <div className="skeleton" style={{ height: 260 }} />
      </div>
    );
  }
  if (error) return <div className="dashboard-container page"><div className="alert alert-error">{error}</div></div>;
  if (!stats) return null;

  const chartData = stats.perProvider.map(row => ({
    name: row.providerName,
    rating: row.avgRating,
    reviews: row.reviewCount
  }));

  return (
    <div className="dashboard-container page">
      <h1 className="page-title">Dash<span className="accent">board</span></h1>

      {/* Summary Counts */}
      <section className="dashboard-section glass">
        <h2>Συνολικά Στοιχεία</h2>
        <div className="stat-cards">
          <div className="stat-card">
            <div className="stat-number">{stats.counts.providers}</div>
            <div className="stat-label">Πάροχοι</div>
          </div>
          <div className="stat-card">
            <div className="stat-number">{stats.counts.programs}</div>
            <div className="stat-label">Προγράμματα</div>
          </div>
          <div className="stat-card">
            <div className="stat-number">{stats.counts.reviews}</div>
            <div className="stat-label">Αξιολογήσεις</div>
          </div>
        </div>
      </section>

      {/* Highlights */}
      <section className="dashboard-section glass">
        <h2>Highlights</h2>
        <div className="highlight-cards">
          {stats.cheapestProgram && (
            <div className="highlight-card glass-hover">
              <div className="highlight-icon">💰</div>
              <div className="highlight-title">Φθηνότερο Πρόγραμμα</div>
              <div className="highlight-value">{stats.cheapestProgram.providerName}</div>
              <div className="highlight-sub">
                {stats.cheapestProgram.pricePerKWh} €/kWh — {stats.cheapestProgram.consumptionRange} kWh
              </div>
            </div>
          )}
          {stats.mostReviewedProvider && (
            <div className="highlight-card glass-hover">
              <div className="highlight-icon">⭐</div>
              <div className="highlight-title">Δημοφιλέστερος Πάροχος</div>
              <div className="highlight-value">{stats.mostReviewedProvider.providerName}</div>
              <div className="highlight-sub">{stats.mostReviewedProvider.reviewCount} αξιολογήσεις</div>
            </div>
          )}
        </div>
      </section>

      {/* Charts */}
      {chartData.length > 0 && (
        <section className="dashboard-section glass">
          <h2>Μέση Βαθμολογία ανά Πάροχο</h2>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={chartData} margin={{ top: 20, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="name" tick={TICK} axisLine={{ stroke: GRID }} tickLine={false} />
              <YAxis domain={[0, 5]} tick={TICK} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                formatter={(v) => [v, 'Μέση βαθμολογία']}
              />
              <Bar dataKey="rating" fill={CHART_CYAN} barSize={34} radius={[4, 4, 0, 0]}>
                <LabelList dataKey="rating" position="top" fill="#e7edf7" fontSize={12} fontFamily="Inter, sans-serif" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </section>
      )}

      {chartData.length > 0 && (
        <section className="dashboard-section glass">
          <h2>Αριθμός Αξιολογήσεων ανά Πάροχο</h2>
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={chartData} margin={{ top: 20, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="name" tick={TICK} axisLine={{ stroke: GRID }} tickLine={false} />
              <YAxis allowDecimals={false} tick={TICK} axisLine={false} tickLine={false} />
              <Tooltip
                contentStyle={tooltipStyle}
                cursor={{ fill: 'rgba(255,255,255,0.05)' }}
                formatter={(v) => [v, 'Αξιολογήσεις']}
              />
              <Bar dataKey="reviews" fill={CHART_GREEN} barSize={34} radius={[4, 4, 0, 0]}>
                <LabelList dataKey="reviews" position="top" fill="#e7edf7" fontSize={12} fontFamily="Inter, sans-serif" />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </section>
      )}

      {/* Per-Provider Table */}
      <section className="dashboard-section glass">
        <h2>Αξιολογήσεις ανά Πάροχο</h2>
        {stats.perProvider.length === 0 ? (
          <p className="muted">Δεν υπάρχουν αξιολογήσεις ακόμα.</p>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table className="dashboard-table table-dark">
              <thead>
                <tr>
                  <th>Πάροχος</th>
                  <th>Τύπος Τάσης</th>
                  <th>Μέση Βαθμολογία</th>
                  <th>Αριθμός Αξιολογήσεων</th>
                </tr>
              </thead>
              <tbody>
                {stats.perProvider.map((row, i) => (
                  <tr key={i}>
                    <td>{row.providerName}</td>
                    <td>{row.voltageType === 'low' ? 'Χαμηλή' : 'Μέση'}</td>
                    <td>
                      <span className="stars">{renderStars(row.avgRating)}</span> ({row.avgRating})
                    </td>
                    <td>{row.reviewCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default DashboardPage;
