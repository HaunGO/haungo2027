import type { ExperimentProps } from '../types';
import { Lockup } from './Lockup';
import styles from './experiment.module.css';

/** Magnetic gold Georgia lockup for 002 Golden. */
export default function Experiment({ reducedMotion }: ExperimentProps) {
  return (
    <div className={styles.world} data-stage>
      <Lockup reducedMotion={reducedMotion} />
    </div>
  );
}
