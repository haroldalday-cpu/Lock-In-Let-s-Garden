import { useEffect, useState } from 'react';
import styles from './Loading.module.css';

/**
 * The free Render server sleeps when idle and can take up to a minute to wake,
 * so after a few seconds this explains the wait instead of looking stuck.
 */
export default function Loading({ fullPage = false }) {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), 3000);
    return () => clearTimeout(timer);
  }, []);

  return (
    <div className={fullPage ? styles.fullPage : styles.inline} role="status">
      <span className={styles.sprout} aria-hidden="true">
        🌱
      </span>
      <p>{slow ? 'Waking up the garden… this can take up to a minute.' : 'Loading…'}</p>
    </div>
  );
}
