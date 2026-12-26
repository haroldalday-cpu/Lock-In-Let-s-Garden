import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import Loading from '../components/Loading.jsx';
import styles from './Settings.module.css';

const DEADLINES = ['00:00', '00:30', '01:00', '01:30', '02:00', '03:00', '04:00', '05:00'];

function deadlineLabel(time) {
  return time === '00:00' ? 'Midnight (normal)' : `${time} the next morning`;
}

export default function Settings() {
  const [form, setForm] = useState(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api('/settings')
      .then((s) =>
        setForm({
          graceTokensPerWeek: s.graceTokensPerWeek,
          dayDeadline: s.dayDeadline.slice(0, 5),
        }),
      )
      .catch((err) => setError(err.message));
  }, []);

  if (error && !form) return <p className="error card">{error}</p>;
  if (!form) return <Loading />;

  async function save(event) {
    event.preventDefault();
    setBusy(true);
    setMessage('');
    setError('');
    try {
      await api('/settings', {
        method: 'PATCH',
        body: {
          graceTokensPerWeek: Number(form.graceTokensPerWeek),
          dayDeadline: form.dayDeadline,
        },
      });
      setMessage('Settings saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1>Settings</h1>

      <form className="card" onSubmit={save}>
        <div className="field">
          <label className="label" htmlFor="grace">
            Rain clouds (grace tokens) per week
          </label>
          <input
            id="grace"
            className={`input ${styles.small}`}
            type="number"
            min="0"
            max="7"
            value={form.graceTokensPerWeek}
            onChange={(e) => setForm({ ...form, graceTokensPerWeek: e.target.value })}
          />
          <p className="hint">
            A missed day uses one automatically, so it doesn&apos;t break your streak. They reset
            every Monday.
          </p>
        </div>

        <div className="field">
          <label className="label" htmlFor="deadline">
            My day ends at
          </label>
          <select
            id="deadline"
            className={`input ${styles.medium}`}
            value={form.dayDeadline}
            onChange={(e) => setForm({ ...form, dayDeadline: e.target.value })}
          >
            {DEADLINES.map((time) => (
              <option key={time} value={time}>
                {deadlineLabel(time)}
              </option>
            ))}
          </select>
          <p className="hint">
            For late nights: with 02:00, logging at 1 AM still counts for the day before. Times are
            Manila time.
          </p>
        </div>

        {message && <p role="status">{message}</p>}
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Saving…' : 'Save settings'}
        </button>
      </form>

      <section className={`card ${styles.rules}`}>
        <h2>House rules</h2>
        <ul>
          <li>Only today can be logged. Past days are locked once they end.</li>
          <li>A day is complete when every required task is done.</li>
          <li>Task edits and removals start next Monday.</li>
          <li>Days with nothing required are rest days: they don&apos;t affect your streak.</li>
        </ul>
      </section>
    </>
  );
}
