import type { ExperimentProps } from '../types';
import { Lockup } from './Lockup';
import styles from './experiment.module.css';

/** Drag-and-fuse Georgia lockup for 002 Untitled. */
export default function Experiment({ reducedMotion }: ExperimentProps) {
  return (
    <div className={styles.world}>
      <Lockup reducedMotion={reducedMotion} />
    </div>
  );
}
