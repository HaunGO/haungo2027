import type { ExperimentProps } from '../types';
import { Lockup } from './Lockup';
import styles from './experiment.module.css';

/** Pointer melt of the Georgia lockup for 001 Melt. */
export default function Experiment({ reducedMotion }: ExperimentProps) {
  return (
    <div className={styles.world}>
      <Lockup reducedMotion={reducedMotion} />
    </div>
  );
}
