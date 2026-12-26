import { useState } from 'react';
import { WEEKDAY_NAMES, WEEKDAY_ORDER, shortDate } from '../lib/format.js';
import styles from './TaskForm.module.css';

const TYPES = [
  { value: 'binary', label: 'Done / not done' },
  { value: 'quantity', label: 'Amount' },
  { value: 'duration', label: 'Time' },
];
const FREQUENCIES = [
  { value: 'daily', label: 'Every day' },
  { value: 'weekdays', label: 'Specific days' },
  { value: 'times_per_week', label: 'X times a week' },
];

function initialState(task, categories) {
  return {
    title: task?.title ?? '',
    categoryId: task?.categoryId ?? categories[0]?.id ?? '',
    type: task?.type ?? 'binary',
    targetValue: task?.targetValue ?? '',
    unit: task?.type === 'quantity' ? (task.unit ?? '') : '',
    frequency: task?.frequency ?? 'daily',
    weekdays: task?.weekdays ?? [1, 2, 3, 4, 5],
    timesPerWeek: task?.timesPerWeek ?? 3,
    isRequired: task?.isRequired ?? true,
    requiresNote: task?.requiresNote ?? false,
  };
}

/**
 * Create or edit a task. `effectiveFrom` is the Monday when edits to a running task apply.
 */
export default function TaskForm({ task, categories, effectiveFrom, onSubmit, onCancel }) {
  const [form, setForm] = useState(() => initialState(task, categories));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));
  const toggleDay = (day) =>
    set(
      'weekdays',
      form.weekdays.includes(day)
        ? form.weekdays.filter((d) => d !== day)
        : [...form.weekdays, day],
    );

  async function submit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await onSubmit({
        title: form.title,
        categoryId: Number(form.categoryId),
        type: form.type,
        targetValue: form.type === 'binary' ? null : Number(form.targetValue),
        unit: form.type === 'quantity' ? form.unit : null,
        frequency: form.frequency,
        weekdays: form.frequency === 'weekdays' ? form.weekdays : null,
        timesPerWeek: form.frequency === 'times_per_week' ? Number(form.timesPerWeek) : null,
        isRequired: form.isRequired,
        requiresNote: form.requiresNote,
      });
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  const running = task && task.status === 'active';
  const id = (name) => `task-${task?.id ?? 'new'}-${name}`;

  return (
    <form className={`card ${styles.form}`} onSubmit={submit}>
      <h2 className={styles.heading}>{task ? 'Edit task' : 'New task'}</h2>

      {running && (
        <p className={styles.notice}>
          🗓️ Changes start on <strong>{shortDate(effectiveFrom)}</strong>, so this week stays as it
          is. Renaming applies right away.
        </p>
      )}

      <div className="field">
        <label className="label" htmlFor={id('title')}>
          Task
        </label>
        <input
          id={id('title')}
          className="input"
          maxLength={100}
          placeholder="e.g. Read, Push-ups, Practice guitar"
          value={form.title}
          onChange={(e) => set('title', e.target.value)}
          required
        />
      </div>

      <div className="field">
        <label className="label" htmlFor={id('category')}>
          Category
        </label>
        <select
          id={id('category')}
          className="input"
          value={form.categoryId}
          onChange={(e) => set('categoryId', e.target.value)}
        >
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <fieldset className={`field ${styles.fieldset}`}>
        <legend className="label">How is it measured?</legend>
        <div className="chips">
          {TYPES.map((t) => (
            <button
              key={t.value}
              type="button"
              className="chip"
              aria-pressed={form.type === t.value}
              onClick={() => set('type', t.value)}
            >
              {t.label}
            </button>
          ))}
        </div>
      </fieldset>

      {form.type !== 'binary' && (
        <div className={styles.row}>
          <div className="field">
            <label className="label" htmlFor={id('target')}>
              {form.type === 'duration' ? 'Minutes' : 'Target'}
            </label>
            <input
              id={id('target')}
              className="input"
              type="number"
              inputMode="numeric"
              min="1"
              max="100000"
              value={form.targetValue}
              onChange={(e) => set('targetValue', e.target.value)}
              required
            />
          </div>
          {form.type === 'quantity' && (
            <div className="field">
              <label className="label" htmlFor={id('unit')}>
                Unit
              </label>
              <input
                id={id('unit')}
                className="input"
                maxLength={20}
                placeholder="pages, reps, glasses…"
                value={form.unit}
                onChange={(e) => set('unit', e.target.value)}
                required
              />
            </div>
          )}
        </div>
      )}

      <fieldset className={`field ${styles.fieldset}`}>
        <legend className="label">How often?</legend>
        <div className="chips">
          {FREQUENCIES.map((f) => (
            <button
              key={f.value}
              type="button"
              className="chip"
              aria-pressed={form.frequency === f.value}
              onClick={() => set('frequency', f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </fieldset>

      {form.frequency === 'weekdays' && (
        <fieldset className={`field ${styles.fieldset}`}>
          <legend className="label">Which days?</legend>
          <div className="chips">
            {WEEKDAY_ORDER.map((day) => (
              <button
                key={day}
                type="button"
                className="chip"
                aria-pressed={form.weekdays.includes(day)}
                onClick={() => toggleDay(day)}
              >
                {WEEKDAY_NAMES[day]}
              </button>
            ))}
          </div>
        </fieldset>
      )}

      {form.frequency === 'times_per_week' && (
        <div className="field">
          <label className="label" htmlFor={id('times')}>
            Times per week
          </label>
          <input
            id={id('times')}
            className={`input ${styles.small}`}
            type="number"
            min="1"
            max="7"
            value={form.timesPerWeek}
            onChange={(e) => set('timesPerWeek', e.target.value)}
            required
          />
          <p className="hint">
            Weekly tasks show progress but don&apos;t affect daily streaks yet.
          </p>
        </div>
      )}

      <label className={styles.check}>
        <input
          type="checkbox"
          checked={form.isRequired}
          onChange={(e) => set('isRequired', e.target.checked)}
        />
        Required: missing it breaks the day
      </label>
      <label className={styles.check}>
        <input
          type="checkbox"
          checked={form.requiresNote}
          onChange={(e) => set('requiresNote', e.target.checked)}
        />
        Needs a proof note to count
      </label>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      <div className={styles.actions}>
        <button type="button" className="btn btn-quiet" onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Saving…' : task ? 'Save changes' : 'Add task'}
        </button>
      </div>
    </form>
  );
}
