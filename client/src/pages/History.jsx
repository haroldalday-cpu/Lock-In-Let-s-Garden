import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import Loading from '../components/Loading.jsx';
import { addDays, monthName, shortDate, weekStart } from '../lib/format.js';
import styles from './History.module.css';

const WEEKS = 13;
const LABELS = {
  complete: { text: 'Complete', icon: '🌼' },
  grace: { text: 'Grace (rain cloud)', icon: '☁️' },
  failed: { text: 'Missed', icon: '🥀' },
  rest: { text: 'Rest day', icon: '·' },
};

export default function History() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api(`/history`)
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="error card">{error}</p>;
  if (!data) return <Loading />;

  const byDate = new Map(data.days.map((d) => [d.date, d]));
  const counts = { complete: 0, grace: 0, failed: 0, rest: 0 };
  for (const day of data.days) counts[day.status] += 1;

  // Grid: one row per week (Monday first), ending with the current week.
  const firstMonday = addDays(weekStart(data.today), -7 * (WEEKS - 1));
  const weeks = Array.from({ length: WEEKS }, (_, w) =>
    Array.from({ length: 7 }, (_, d) => addDays(firstMonday, w * 7 + d)),
  );

  return (
    <>
      <h1>History</h1>

      <section className={styles.stats}>
        <div className={`card ${styles.stat}`}>
          <span className={styles.value}>{data.streak.current}</span>
          <span>current streak</span>
        </div>
        <div className={`card ${styles.stat}`}>
          <span className={styles.value}>{data.streak.best}</span>
          <span>best streak</span>
        </div>
        <div className={`card ${styles.stat}`}>
          <span className={styles.value}>{counts.complete}</span>
          <span>full days</span>
        </div>
        <div className={`card ${styles.stat}`}>
          <span className={styles.value}>{counts.grace}</span>
          <span>rain clouds</span>
        </div>
      </section>

      <section className="card">
        <h2 className={styles.heading}>Last {WEEKS} weeks</h2>
        <div className={styles.calendar} role="grid" aria-label="Day results">
          <div className={styles.weekRow} role="row">
            <span className={styles.month} />
            {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
              <span key={i} className={styles.dayHead} role="columnheader">
                {d}
              </span>
            ))}
          </div>
          {weeks.map((days) => (
            <div key={days[0]} className={styles.weekRow} role="row">
              <span className={styles.month}>
                {days.some((d) => d.endsWith('-01')) || days[0] === firstMonday
                  ? monthName(days.find((d) => d.endsWith('-01')) ?? days[0])
                  : ''}
              </span>
              {days.map((date) => {
                const record = byDate.get(date);
                const isToday = date === data.today;
                const future = date > data.today;
                const label = record
                  ? `${shortDate(date)}: ${LABELS[record.status].text}, ${record.score}%`
                  : `${shortDate(date)}${isToday ? ': today' : ''}`;
                return (
                  <span
                    key={date}
                    role="gridcell"
                    title={label}
                    aria-label={label}
                    className={[
                      styles.cell,
                      record && styles[record.status],
                      isToday && styles.today,
                      future && styles.future,
                    ]
                      .filter(Boolean)
                      .join(' ')}
                  >
                    {record && record.status !== 'rest' ? LABELS[record.status].icon : ''}
                  </span>
                );
              })}
            </div>
          ))}
        </div>

        <ul className={styles.legend}>
          {Object.entries(LABELS).map(([status, { text }]) => (
            <li key={status}>
              <span className={`${styles.cell} ${styles[status]}`} aria-hidden="true" /> {text}
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
