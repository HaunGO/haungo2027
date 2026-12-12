import styles from './origin.module.css';

/** A faithful port of the static page that was haungo.net when the rebirth began. */
export default function Origin() {
  return (
    <div className={styles.world}>
      <div className={styles.lockup} role="img" aria-label="HaunGo.net">
        HAUNGO<span className={styles.tld}>.net</span>
      </div>
    </div>
  );
}
