import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { api } from '../api/client.js';
import Loading from '../components/Loading.jsx';
import TaskCard from '../components/TaskCard.jsx';
import { longDate } from '../lib/format.js';
import styles from './Today.module.css';

const YESTERDAY_TEXT = {
  complete: 'Yesterday was a full day. Nice work! 🌷',
  grace: 'Yesterday was covered by a rain cloud ☁️ (grace token).',
  failed: 'Yesterday slipped by. Today is a fresh start 🌱',
  rest: 'Yesterday was a rest day.',
};

/** Recomputes summary and streak after one task's log changes (no reload needed). */
function applySave(data, taskId, log, completed) {
  const tasks = data.tasks.map((task) => {
    if (task.id !== taskId) return task;
    const weekly = task.weekly && {
      ...task.weekly,
      done: task.weekly.done + Number(completed) - Number(task.completed),
    };
    return { ...task, log, completed, weekly };
  });

  const required = tasks.filter((t) => t.isRequired && t.frequency !== 'times_per_week');
  const requiredDone = required.filter((t) => t.completed).length;
  const complete = required.length > 0 && requiredDone === required.length;
  const { beforeToday } = data.streak;
  const current = beforeToday.current + (complete ? 1 : 0);

  return {
    ...data,
    tasks,
    summary: { required: required.length, requiredDone, complete },
    streak: { ...data.streak, current, best: Math.max(beforeToday.best, current) },
  };
}

export default function Today() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    api('/today')
      .then(setData)
      .catch((err) => setError(err.message));
  }, []);

  if (error) return <p className="error card">{error}</p>;
  if (!data) return <Loading />;

  const handleSaved = (taskId, log, completed) =>
    setData((prev) => applySave(prev, taskId, log, completed));

  const daily = data.tasks.filter((t) => t.frequency !== 'times_per_week');
  const required = daily.filter((t) => t.isRequired);
  const optional = daily.filter((t) => !t.isRequired);
  const weekly = data.tasks.filter((t) => t.frequency === 'times_per_week');
  const { summary, streak } = data;
  const percent = summary.required ? (summary.requiredDone / summary.required) * 100 : 0;

  const section = (title, tasks, hint) =>
    tasks.length > 0 && (
      <section className={styles.section}>
        <h2 className={styles.heading}>{title}</h2>
        {hint && <p className="hint">{hint}</p>}
        {tasks.map((task) => (
          <TaskCard key={task.id} task={task} locked={data.locked} onSaved={handleSaved} />
        ))}
      </section>
    );

  return (
    <>
      <section className={`card ${styles.hero}`}>
        <div>
          <p className={styles.kicker}>Today</p>
          <h1 className={styles.date}>{longDate(data.date)}</h1>
          {data.yesterday && <p className="hint">{YESTERDAY_TEXT[data.yesterday.status]}</p>}
        </div>

        <div className={styles.stats}>
          <div className={styles.stat}>
            <span className={styles.statValue}>{streak.current}</span>
            <span className={styles.statLabel}>day streak 🔥</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statValue}>{streak.best}</span>
            <span className={styles.statLabel}>best</span>
          </div>
        </div>

        {summary.required > 0 && (
          <div className={styles.progress}>
            <div className={styles.progressText}>
              <strong>
                {summary.requiredDone} of {summary.required}
              </strong>{' '}
              required tasks done
              {summary.complete && <span className={styles.yay}> · day complete! 🌼</span>}
            </div>
            <div className={styles.bar} aria-hidden="true">
              <div className={styles.fill} style={{ width: `${percent}%` }} />
            </div>
          </div>
        )}
      </section>

      {data.locked && (
        <p className="card hint">
          This day is already closed, so it can&apos;t be changed any more.
        </p>
      )}

      {data.tasks.length === 0 ? (
        <div className={`card ${styles.empty}`}>
          <p className={styles.emptyIcon} aria-hidden="true">
            🪴
          </p>
          <p>Nothing scheduled for today.</p>
          <Link className="btn btn-primary" to="/tasks">
            Plan some tasks
          </Link>
        </div>
      ) : (
        <>
          {section('To do today', required)}
          {section('This week', weekly, 'Do these a few times a week, on any days you like.')}
          {section('Optional', optional, "Bonus tasks: they don't affect your streak.")}
        </>
      )}
    </>
  );
}
