import { useEffect, useId, useRef } from 'react';
import type { PieceProps } from '../types';
import wordmarkUrl from './assets/wordmark.svg?url';
import { mountSkyClock, type ClockState } from './controller.mjs';
import styles from './scene.module.css';

/** 009 NYE 27: a celestial clock set in the O of 2O27. */
export default function Piece({ reducedMotion }: PieceProps) {
  const root = useRef<HTMLDivElement>(null);
  const saved = useRef<ClockState | undefined>(undefined);
  const id = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const aura = `${id}-aura`;
  const gloryLight = `${id}-glory`;

  useEffect(() => {
    if (!root.current) return;
    const clock = mountSkyClock(root.current, styles, {
      reducedMotion,
      initialState: saved.current,
    });
    return () => {
      saved.current = clock.getState();
      clock.dispose();
    };
  }, [reducedMotion]);

  return (
    <div
      ref={root}
      className={styles.scene}
      data-role="stage"
      data-reduced-motion={reducedMotion}
      data-awaiting-start="true"
    >
      <div className={styles['glory-wash']} aria-hidden="true"></div>
      <canvas
        data-role="fireworks"
        className={styles['firework-canvas']}
        aria-hidden="true"
      ></canvas>
      <section className={styles.piece} aria-label="2O27">
        <div className={styles.year}>
          <span className={`${styles.digit} ${styles.first}`} aria-hidden="true">
            2
          </span>
          <div
            className={styles.dial}
            data-role="dial"
            // The dial is a composite clock: arrows scrub time, Enter/Space plays.
            // eslint-disable-next-line jsx-a11y-x/no-noninteractive-tabindex -- keyboard widget
            tabIndex={0}
            role="group"
            aria-label="2O27 sky clock. Click to start the year. Drag the Sun through the year, or the Moon through the month."
          >
            <svg viewBox="0 0 240 240" role="group" aria-label="Celestial clock in the O of 2O27">
              <desc>
                Earth-centered angular projection of the Sun, Moon, five classical planets, selected
                catalogue stars and twelve tropical signs. The cross and concentric spheres are
                symbolic.
              </desc>
              <defs>
                <radialGradient id={aura}>
                  <stop offset="0" stopColor="#d7bd75" stopOpacity=".24" />
                  <stop offset="1" stopColor="#d7bd75" stopOpacity="0" />
                </radialGradient>
                <radialGradient id={gloryLight}>
                  <stop offset="0" stopColor="#fff8d9" stopOpacity=".95" />
                  <stop offset=".22" stopColor="#ffdc87" stopOpacity=".50" />
                  <stop offset=".65" stopColor="#e3ad4d" stopOpacity=".12" />
                  <stop offset="1" stopColor="#d7bd75" stopOpacity="0" />
                </radialGradient>
              </defs>
              <g data-role="waters-beyond">
                <circle className={styles.waters} cx="120" cy="120" r="117" />
              </g>
              <g data-role="firmament">
                <circle className={styles.rim} cx="120" cy="120" r="112" />
              </g>
              <g data-role="fixed-stars">
                <circle className={styles.inner} cx="120" cy="120" r="105" />
                <circle className={styles.zodiacBand} cx="120" cy="120" r="97" />
                <circle className={styles.inner} cx="120" cy="120" r="89" />
              </g>
              <g data-role="seasons" aria-label="Four solar seasons"></g>
              <g data-role="greater-light-orbit">
                <circle className={styles.sunOrbit} cx="120" cy="120" r="60" />
              </g>
              <g data-role="lesser-light-orbit">
                <circle className={styles.moonOrbit} cx="120" cy="120" r="32" />
              </g>
              <g data-role="planetOrbits"></g>
              <g data-role="gloryPulse" aria-hidden="true" pointerEvents="none">
                <circle
                  className={styles['glory-halo']}
                  cx="120"
                  cy="120"
                  r="76"
                  fill={`url(#${gloryLight})`}
                />
                <path className={styles['glory-rays']} data-role="gloryRays" />
                <circle className={styles['glory-wave']} cx="120" cy="120" r="50" />
                <circle
                  className={`${styles['glory-wave']} ${styles['wave-two']}`}
                  cx="120"
                  cy="120"
                  r="50"
                />
                <circle
                  className={`${styles['glory-wave']} ${styles['wave-three']}`}
                  cx="120"
                  cy="120"
                  r="50"
                />
              </g>
              <g data-role="earthly-realm">
                <circle className={styles.earthRealm} cx="120" cy="120" r="19" />
              </g>
              <g data-role="aspectGeometry" className={styles.aspectLines} aria-hidden="true">
                <path data-role="aspectLine" />
                <path data-role="aspectArc" className={styles.aspectArc} />
              </g>
              <g data-role="wheel" aria-label="Twelve zodiac signs"></g>
              <path
                data-role="timePointer"
                className={styles.indicator}
                pointerEvents="none"
                d="M120 4 116 14 124 14Z"
              />
              <g data-role="planets" aria-label="Five classical planets"></g>
              <g data-role="starMarks" aria-label="Selected catalogue stars"></g>
              <g
                data-role="sun"
                className={styles.planet}
                role="button"
                tabIndex={0}
                data-body="Sun"
                aria-label="Sun. Drag to move through the year."
              >
                <circle className={styles.moonHit} r="13" />
                <circle r="14" fill={`url(#${aura})`} />
                <circle className={styles.sunCore} r="8.3" />
                <path
                  className={styles.sunRays}
                  d="M0 -11V-14 M0 11V14 M-11 0H-14 M11 0H14 M-7.8 -7.8L-10 -10 M7.8 7.8L10 10 M7.8 -7.8L10 -10 M-7.8 7.8L-10 10"
                />
              </g>
              <g
                data-role="moon"
                className={styles.planet}
                role="button"
                data-body="Moon"
                aria-label="Moon. Drag to move through the month."
                tabIndex={0}
              >
                <circle className={styles.moonHit} r="18" />
                <circle className={styles.moonHalo} r="11.7" />
                <circle className={styles.moondark} r="8.3" />
                <path data-role="litMoon" className={styles.moonlit} d="" />
              </g>
              <g
                data-role="christian-cross"
                role="button"
                tabIndex={0}
                aria-label="Preview Christmas glory pulse"
              >
                <title>Preview Christmas glory pulse</title>
                <circle r="18" cx="120" cy="120" fill="transparent" pointerEvents="all" />
                <path
                  className={styles['sacred-cross']}
                  d="M117 106 H123 V115 H131 V121 H123 V134 H117 V121 H109 V115 H117 Z"
                />
              </g>
            </svg>
          </div>
          <span
            className={`${styles.digit} ${styles.tens}`}
            data-role="yearTens"
            aria-hidden="true"
          >
            2
          </span>
          <span
            className={`${styles.digit} ${styles.last}`}
            data-role="yearOnes"
            role="button"
            tabIndex={0}
            aria-pressed="false"
            aria-label="7, start the year"
          >
            7
          </span>
        </div>
        <div className={styles.wordmarkSlot}>
          <img src={wordmarkUrl} alt="HaunGo.net" />
        </div>
        <p className={styles.when} data-role="when"></p>
        <p className={styles.cue} data-role="cue">
          Click to start the year.
        </p>
      </section>
    </div>
  );
}
