import { useState } from 'react';
import { api } from '../api/client.js';
import styles from './CategoryManager.module.css';

const PALETTE = ['#A8D8EA', '#FFE5A5', '#C7E9B0', '#FFC9A9', '#F6C6D6', '#D9C8F0'];

function ColorPicker({ value, onChange, label }) {
  return (
    <div className={styles.swatches} role="radiogroup" aria-label={label}>
      {PALETTE.map((color) => (
        <button
          key={color}
          type="button"
          role="radio"
          aria-checked={value.toUpperCase() === color}
          aria-label={color}
          className={styles.swatch}
          style={{ background: color }}
          onClick={() => onChange(color)}
        />
      ))}
    </div>
  );
}

function CategoryRow({ category, onChanged, onError }) {
  const [name, setName] = useState(category.name);

  async function update(changes) {
    try {
      onChanged(await api(`/categories/${category.id}`, { method: 'PATCH', body: changes }));
    } catch (err) {
      onError(err.message);
      setName(category.name);
    }
  }

  async function remove() {
    if (!window.confirm(`Delete the "${category.name}" category?`)) return;
    try {
      await api(`/categories/${category.id}`, { method: 'DELETE' });
      onChanged(null, category.id);
    } catch (err) {
      onError(err.message);
    }
  }

  return (
    <li className={styles.row} style={{ '--color': category.color }}>
      <span className={styles.dot} aria-hidden="true" />
      <input
        className={`input ${styles.name}`}
        aria-label="Category name"
        maxLength={40}
        value={name}
        onChange={(e) => setName(e.target.value)}
        onBlur={() => name.trim() !== category.name && update({ name })}
      />
      <ColorPicker
        label={`Color for ${category.name}`}
        value={category.color}
        onChange={(color) => update({ color })}
      />
      <button type="button" className="btn btn-quiet btn-small" onClick={remove}>
        Delete
      </button>
    </li>
  );
}

export default function CategoryManager({ categories, onChange }) {
  const [name, setName] = useState('');
  const [color, setColor] = useState(PALETTE[3]);
  const [error, setError] = useState('');

  function changed(updated, removedId) {
    setError('');
    onChange(
      removedId
        ? categories.filter((c) => c.id !== removedId)
        : categories.map((c) => (c.id === updated.id ? updated : c)),
    );
  }

  async function add(event) {
    event.preventDefault();
    try {
      const created = await api('/categories', { method: 'POST', body: { name, color } });
      onChange([...categories, created]);
      setName('');
      setError('');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <section className="card">
      <h2 className={styles.heading}>Categories</h2>
      <ul className={styles.list}>
        {categories.map((category) => (
          <CategoryRow
            key={category.id}
            category={category}
            onChanged={changed}
            onError={setError}
          />
        ))}
      </ul>

      <form className={styles.add} onSubmit={add}>
        <input
          className={`input ${styles.name}`}
          aria-label="New category name"
          placeholder="New category"
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <ColorPicker label="Color for the new category" value={color} onChange={setColor} />
        <button type="submit" className="btn btn-small" disabled={!name.trim()}>
          Add
        </button>
      </form>

      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}
