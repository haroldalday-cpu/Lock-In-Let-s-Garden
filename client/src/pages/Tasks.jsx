import { useEffect, useState } from 'react';
import { api } from '../api/client.js';
import CategoryManager from '../components/CategoryManager.jsx';
import Loading from '../components/Loading.jsx';
import TaskForm from '../components/TaskForm.jsx';
import { frequencyText, shortDate, targetText } from '../lib/format.js';
import styles from './Tasks.module.css';

function statusBadge(task) {
  if (task.status === 'upcoming') return `Starts ${shortDate(task.activeFrom)}`;
  if (task.status === 'ending') return `Ends ${shortDate(task.archivedOn)}`;
  return null;
}

export default function Tasks() {
  const [data, setData] = useState(null); // { today, effectiveFrom, tasks }
  const [categories, setCategories] = useState([]);
  const [editing, setEditing] = useState(null); // null | 'new' | task id
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  async function load() {
    const [taskData, cats] = await Promise.all([api('/tasks'), api('/categories')]);
    setData(taskData);
    setCategories(cats);
  }

  useEffect(() => {
    Promise.all([api('/tasks'), api('/categories')])
      .then(([taskData, cats]) => {
        setData(taskData);
        setCategories(cats);
      })
      .catch((err) => setError(err.message));
  }, []);

  if (error && !data) return <p className="error card">{error}</p>;
  if (!data) return <Loading />;

  async function create(values) {
    await api('/tasks', { method: 'POST', body: values });
    setEditing(null);
    setMessage('Task added. It counts from today.');
    await load();
  }

  async function update(task, values) {
    const res = await api(`/tasks/${task.id}`, { method: 'PATCH', body: values });
    setEditing(null);
    setMessage(
      res.effectiveFrom
        ? `Saved. The new version starts ${shortDate(res.effectiveFrom)}.`
        : 'Saved.',
    );
    await load();
  }

  async function remove(task) {
    const question =
      task.status === 'active'
        ? `Remove "${task.title}"? It keeps counting until ${shortDate(data.effectiveFrom)}, then stops. (A task added today with no progress is removed right away.)`
        : `Remove "${task.title}"?`;
    if (!window.confirm(question)) return;
    try {
      const res = await api(`/tasks/${task.id}`, { method: 'DELETE' });
      setMessage(res.deleted ? 'Task removed.' : `Task ends on ${shortDate(res.archivedOn)}.`);
      setError('');
      await load();
    } catch (err) {
      setError(err.message);
    }
  }

  const categoryById = new Map(categories.map((c) => [c.id, c]));
  const groups = categories
    .map((category) => ({
      category,
      tasks: data.tasks.filter((t) => t.categoryId === category.id),
    }))
    .filter((group) => group.tasks.length > 0);

  return (
    <>
      <div className={styles.header}>
        <div>
          <h1>Your tasks</h1>
          <p className="hint">
            Edits and removals take effect next week ({shortDate(data.effectiveFrom)}), so you
            can&apos;t make today easier.
          </p>
        </div>
        {editing !== 'new' && (
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setEditing('new')}
            disabled={categories.length === 0}
          >
            + New task
          </button>
        )}
      </div>

      {message && (
        <p className={`card ${styles.message}`} role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {editing === 'new' && (
        <TaskForm
          categories={categories}
          effectiveFrom={data.effectiveFrom}
          onSubmit={create}
          onCancel={() => setEditing(null)}
        />
      )}

      {groups.length === 0 && editing !== 'new' && (
        <p className="card hint">No tasks yet. Add your first one to start growing.</p>
      )}

      {groups.map(({ category, tasks }) => (
        <section key={category.id} className={styles.group}>
          <h2 className={styles.groupTitle} style={{ '--color': category.color }}>
            {category.name}
          </h2>
          {tasks.map((task) =>
            editing === task.id ? (
              <TaskForm
                key={task.id}
                task={task}
                categories={categories}
                effectiveFrom={data.effectiveFrom}
                onSubmit={(values) => update(task, values)}
                onCancel={() => setEditing(null)}
              />
            ) : (
              <article
                key={task.id}
                className={styles.task}
                style={{ '--color': categoryById.get(task.categoryId)?.color }}
              >
                <div className={styles.taskMain}>
                  <h3 className={styles.taskTitle}>
                    {task.title}{' '}
                    {statusBadge(task) && <span className="badge">{statusBadge(task)}</span>}
                  </h3>
                  <p className={styles.taskMeta}>
                    {targetText(task)} · {frequencyText(task)}
                    {!task.isRequired && ' · optional'}
                    {task.requiresNote && ' · needs a note'}
                  </p>
                </div>
                <div className={styles.taskActions}>
                  {task.status !== 'ending' && (
                    <button
                      type="button"
                      className="btn btn-quiet btn-small"
                      onClick={() => {
                        setMessage('');
                        setEditing(task.id);
                      }}
                    >
                      Edit
                    </button>
                  )}
                  {task.status !== 'ending' && (
                    <button
                      type="button"
                      className="btn btn-danger btn-small"
                      onClick={() => remove(task)}
                    >
                      Remove
                    </button>
                  )}
                </div>
              </article>
            ),
          )}
        </section>
      ))}

      <CategoryManager categories={categories} onChange={setCategories} />
    </>
  );
}
