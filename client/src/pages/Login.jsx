import { useState } from 'react';
import { api } from '../api/client.js';
import styles from './Login.module.css';

export default function Login({ onLogin }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/auth/login', { method: 'POST', body: { password } });
      onLogin();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <div className={styles.page}>
      <form className={`card ${styles.card}`} onSubmit={submit}>
        <div className={styles.sprout} aria-hidden="true">
          🌱
        </div>
        <h1>Lock-In, Let&apos;s Garden</h1>
        <p className="hint">Welcome back. Your garden missed you.</p>

        <div className="field">
          <label className="label" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            className="input"
            type="password"
            autoComplete="current-password"
            autoFocus
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <button className="btn btn-primary" type="submit" disabled={busy || !password}>
          {busy ? 'Opening the gate…' : 'Log in'}
        </button>
      </form>
    </div>
  );
}
