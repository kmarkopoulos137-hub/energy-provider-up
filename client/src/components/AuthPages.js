import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function AuthShell({ title, subtitle, children }) {
  return (
    <div className="page" style={{ maxWidth: 440 }}>
      <h1 className="page-title">
        <span className="accent">{title}</span>
      </h1>
      <p className="muted" style={{ textAlign: 'center', marginTop: '-1rem', marginBottom: '1.5rem' }}>
        {subtitle}
      </p>
      <div className="glass">{children}</div>
    </div>
  );
}

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      await login(email, password);
      navigate('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Σύνδεση" subtitle="Καλώς ήρθες πίσω — οι προτάσεις σου σε περιμένουν.">
      <form onSubmit={submit}>
        <div className="form-group">
          <label>Email</label>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoFocus />
        </div>
        <div className="form-group">
          <label>Κωδικός</label>
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} required />
        </div>
        <button className="button" style={{ width: '100%' }} disabled={busy}>
          {busy ? 'Σύνδεση…' : 'Σύνδεση'}
        </button>
      </form>
      {error && <div className="alert alert-error">{error}</div>}
      <p className="muted" style={{ marginTop: '1.2rem', textAlign: 'center' }}>
        Δεν έχεις λογαριασμό; <Link to="/register">Κάνε εγγραφή</Link>
      </p>
    </AuthShell>
  );
}

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError(''); setBusy(true);
    try {
      await register(name, email, password);
      navigate('/profile');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Εγγραφή" subtitle="Φτιάξε προφίλ για εξατομικευμένες προτάσεις & αγαπημένα.">
      <form onSubmit={submit}>
        <div className="form-group">
          <label>Όνομα</label>
          <input type="text" value={name} onChange={e => setName(e.target.value)} required autoFocus />
        </div>
        <div className="form-group">
          <label>Email</label>
          <input type="email" value={email} onChange={e => setEmail(e.target.value)} required />
        </div>
        <div className="form-group">
          <label>Κωδικός (min 6 χαρακτήρες)</label>
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={6} required />
        </div>
        <button className="button" style={{ width: '100%' }} disabled={busy}>
          {busy ? 'Δημιουργία…' : 'Δημιουργία λογαριασμού'}
        </button>
      </form>
      {error && <div className="alert alert-error">{error}</div>}
      <p className="muted" style={{ marginTop: '1.2rem', textAlign: 'center' }}>
        Έχεις ήδη λογαριασμό; <Link to="/login">Σύνδεση</Link>
      </p>
    </AuthShell>
  );
}
