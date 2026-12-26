import { useEffect, useRef, useState } from 'react';
import { api } from '../api/client.js';
import { frequencyText } from '../lib/format.js';
import styles from './TaskCard.module.css';

const MAX_VALUE = 100_000;
const SAVE_DELAY = 600; // ms after the last change before saving

/**
 * One task on the Today page. Changes save automatically: toggles right away, numbers and
 * notes shortly after you stop typing.
 */
export default function TaskCard({ task, locked, onSaved }) {
  const [value, setValue] = useState(task.log?.value ?? 0);
  const [note, setNote] = useState(task.log?.proofNote ?? '');
  const [state, setState] = useState('idle'); // idle | saving | saved | error
  const [error, setError] = useState('');

  const timer = useRef(null);
  const pending = useRef(null); // latest unsaved { value, note }
  const requestId = useRef(0);

  async function save(next) {
    clearTimeout(timer.current);
    timer.current = null;
    pending.current = null;
    const id = ++requestId.current;
    setState('saving');
    try {
      const res = await api(`/logs/${task.id}`, {
        method: 'PUT',
        body: { value: next.value, proofNote: next.note.trim() || null },
      });
      if (id !== requestId.current) return; // a newer save is on its way
      onSaved(task.id, res.log, res.completed);
      setState('saved');
      setError('');
    } catch (err) {
      if (id !== requestId.current) return;
      setState('error');
      setError(err.message);
    }
  }

  function scheduleSave(next) {
    pending.current = next;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => save(pending.current), SAVE_DELAY);
  }

  // Leaving the page with a change still waiting: send it anyway.
  useEffect(
    () => () => {
      if (!pending.current) return;
      clearTimeout(timer.current);
      const { value: v, note: n } = pending.current;
      api(`/logs/${task.id}`, { method: 'PUT', body: { value: v, proofNote: n.trim() || null } })
        // The page is gone, so there's nowhere to show this error.
        .catch(() => {});
    },
    [task.id],
  );

  function changeValue(next) {
    const clean = Number.isFinite(next) ? Math.max(0, Math.min(MAX_VALUE, Math.round(next))) : 0;
    setValue(clean);
    scheduleSave({ value: clean, note });
  }

  function toggle() {
    const next = value >= 1 ? 0 : 1;
    setValue(next);
    save({ value: next, note });
  }

  function changeNote(text) {
    setNote(text);
    scheduleSave({ value, note: text });
  }

  function flush() {
    if (pending.current) save(pending.current);
  }

  const step = task.type === 'duration' ? 5 : 1;
  const unit = task.type === 'duration' ? 'min' : task.unit;
  const percent =
    task.type === 'binary'
      ? value >= 1
        ? 100
        : 0
      : Math.min(100, (value / task.targetValue) * 100);
  const reachedTarget = percent >= 100;
  const needsNote = task.requiresNote && reachedTarget && !note.trim();

  return (
    <article
      className={`${styles.card} ${task.completed ? styles.done : ''}`}
      style={{ '--category': task.category?.color ?? 'var(--sand)' }}
    >
      <div className={styles.top}>
        <div>
          <h3 className={styles.title}>{task.title}</h3>
          <p className={styles.meta}>
            <span className={styles.category}>{task.category?.name}</span>
            {task.weekly
              ? ` · ${task.weekly.done} of ${task.weekly.target} this week`
              : ` · ${frequencyText(task)}`}
            {!task.isRequired && ' · optional'}
          </p>
        </div>
        {task.completed && (
          <span className={styles.check} aria-label="Completed">
            ✓
          </span>
        )}
      </div>

      {task.type === 'binary' ? (
        <button
          type="button"
          className={`btn ${value >= 1 ? 'btn-primary' : 'btn-quiet'} ${styles.toggle}`}
          aria-pressed={value >= 1}
          onClick={toggle}
          disabled={locked}
        >
          {value >= 1 ? 'Done! 🌸' : 'Mark as done'}
        </button>
      ) : (
        <div className={styles.amount}>
          <button
            type="button"
            className="btn btn-quiet icon-btn"
            aria-label={`Less ${unit}`}
            onClick={() => changeValue(value - step)}
            disabled={locked || value <= 0}
          >
            −
          </button>
          <input
            className={`input ${styles.number}`}
            type="number"
            inputMode="numeric"
            min="0"
            aria-label={`${task.title} (${unit})`}
            value={value}
            onChange={(e) => changeValue(e.target.valueAsNumber)}
            onBlur={flush}
            disabled={locked}
          />
          <button
            type="button"
            className="btn btn-quiet icon-btn"
            aria-label={`More ${unit}`}
            onClick={() => changeValue(value + step)}
            disabled={locked}
          >
            +
          </button>
          <span className={styles.target}>
            / {task.targetValue} {unit}
          </span>
        </div>
      )}

      {task.type !== 'binary' && (
        <div className={styles.bar} aria-hidden="true">
          <div className={styles.fill} style={{ width: `${percent}%` }} />
        </div>
      )}

      {task.requiresNote && (
        <div className={styles.note}>
          <label className="label" htmlFor={`note-${task.id}`}>
            Proof note <span className="hint">(needed for this task to count)</span>
          </label>
          <textarea
            id={`note-${task.id}`}
            className="input"
            rows={2}
            maxLength={1000}
            placeholder="What did you do?"
            value={note}
            onChange={(e) => changeNote(e.target.value)}
            onBlur={flush}
            disabled={locked}
          />
        </div>
      )}

      <p className={styles.status} aria-live="polite">
        {state === 'error' && <span className="error">{error}</span>}
        {state !== 'error' && needsNote && 'Add a note to count it.'}
        {state === 'saving' && !needsNote && 'Saving…'}
        {state === 'saved' && !needsNote && 'Saved'}
      </p>
    </article>
  );
}
