import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useRef } from 'react';
import { Link } from 'react-router';
import { useReducedMotion } from '../app/preferences';

const SHORT = "HG'27";

export function HgWordmark() {
  const reducedMotion = useReducedMotion();
  const rootRef = useRef<HTMLAnchorElement>(null);
  const clipRef = useRef<HTMLSpanElement>(null);
  const shortRef = useRef<HTMLSpanElement>(null);
  const longRef = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      const clip = clipRef.current;
      const short = shortRef.current;
      const long = longRef.current;
      if (!root || !clip || !short || !long) return;

      if (reducedMotion) {
        gsap.set(clip, { clearProps: 'width' });
        gsap.set(short, { display: 'none' });
        gsap.set(long, { position: 'relative', opacity: 1, clearProps: 'left,top' });
        return;
      }

      gsap.set(long, { position: 'absolute', left: 0, top: 0, opacity: 0, whiteSpace: 'nowrap' });
      gsap.set(short, { position: 'relative', opacity: 1, whiteSpace: 'nowrap' });

      const collapsed = short.offsetWidth;
      const expanded = long.offsetWidth;
      gsap.set(clip, {
        width: collapsed,
        overflow: 'hidden',
        display: 'inline-block',
        verticalAlign: 'bottom',
      });

      const timeline = gsap
        .timeline({ paused: true, defaults: { ease: 'power3.out' } })
        .to(clip, { width: expanded, duration: 0.42 }, 0)
        .to(short, { opacity: 0, duration: 0.18 }, 0.08)
        .to(long, { opacity: 1, duration: 0.22 }, 0.12);

      const expand = () => {
        timeline.play();
      };
      const collapse = () => {
        timeline.reverse();
      };
      const onFocusOut = (event: FocusEvent) => {
        if (root.contains(event.relatedTarget as Node)) return;
        collapse();
      };

      root.addEventListener('pointerenter', expand);
      root.addEventListener('pointerleave', collapse);
      root.addEventListener('focusin', expand);
      root.addEventListener('focusout', onFocusOut);

      return () => {
        root.removeEventListener('pointerenter', expand);
        root.removeEventListener('pointerleave', collapse);
        root.removeEventListener('focusin', expand);
        root.removeEventListener('focusout', onFocusOut);
        timeline.kill();
      };
    },
    { scope: rootRef, dependencies: [reducedMotion] },
  );

  return (
    <Link ref={rootRef} to="/" className="hg-wordmark">
      <span className="sr-only">HaunGo.net home</span>
      <span ref={clipRef} className="hg-wordmark__clip" aria-hidden="true">
        <span ref={shortRef} className="hg-wordmark__short" aria-hidden="true">
          {SHORT}
        </span>
        <span ref={longRef} className="hg-wordmark__long" aria-hidden="true">
          <span className="hg-wordmark__name">HAUNGO</span>
          <span className="hg-wordmark__tld">.net</span>{' '}
          <span className="hg-wordmark__year">2027</span>
        </span>
      </span>
    </Link>
  );
}
