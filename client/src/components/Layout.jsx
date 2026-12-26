import { NavLink, Outlet } from 'react-router';
import { api } from '../api/client.js';
import styles from './Layout.module.css';

const LINKS = [
  { to: '/', label: 'Today', icon: '☀️', end: true },
  { to: '/tasks', label: 'Tasks', icon: '📝' },
  { to: '/history', label: 'History', icon: '📅' },
  { to: '/settings', label: 'Settings', icon: '⚙️' },
];

export default function Layout({ onLogout }) {
  async function logout() {
    try {
      await api('/auth/logout', { method: 'POST' });
    } finally {
      onLogout();
    }
  }

  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <span className={styles.brand}>
          <span aria-hidden="true">🌼</span> Lock-In, Let&apos;s Garden
        </span>
        <button type="button" className="btn btn-quiet btn-small" onClick={logout}>
          Log out
        </button>
      </header>

      <nav className={styles.nav} aria-label="Main">
        {LINKS.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            end={link.end}
            className={({ isActive }) => `${styles.link} ${isActive ? styles.active : ''}`}
          >
            <span aria-hidden="true">{link.icon}</span> {link.label}
          </NavLink>
        ))}
      </nav>

      <main className={styles.main}>
        <Outlet />
      </main>
    </div>
  );
}
