import { useEffect, useState, ViewTransition } from 'react';
import { Outlet, useLoaderData, useLocation, useNavigate } from 'react-router';
import { ControlRail } from '../components/ControlRail';
import { InfoDialog } from '../components/InfoDialog';
import { CONTENT_ID, SkipLink } from '../components/SkipLink';
import { pickRandom, type ControlState } from '../pieces/selection';
import type { Piece, PieceComponent } from '../pieces/types';
import { useFullscreen } from './fullscreen';
import { useDocumentTitle, useNoIndex, useThemeColor } from './head';
import { rememberLastSeen, setSoundOn, useReducedMotion, useSoundOn } from './preferences';
import { StageBoundary } from './StageBoundary';

export interface PieceData {
  readonly piece: Piece;
  readonly Component: PieceComponent;
  readonly controls: ControlState;
}

export interface InfoData {
  readonly piece: Piece;
  readonly html: string;
}

const STAGE_ID = 'hg-stage';

/** ← and → step through the catalogue, except while focus is inside the stage or a field. */
function useArrowKeys(previous: string | undefined, next: string | undefined): void {
  const navigate = useNavigate();
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
      const target = event.target instanceof Element ? event.target : null;
      if (target?.closest(`#${STAGE_ID}, dialog, input, textarea, select, [contenteditable]`)) {
        return;
      }
      const slug =
        event.key === 'ArrowLeft' ? previous : event.key === 'ArrowRight' ? next : undefined;
      if (slug === undefined) return;
      event.preventDefault();
      void navigate(`/${slug}`);
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [navigate, previous, next]);
}

export function PieceRoute() {
  const { piece, Component, controls } = useLoaderData<PieceData>();
  const navigate = useNavigate();
  const soundOn = useSoundOn();
  const reducedMotion = useReducedMotion();
  const fullscreen = useFullscreen();
  const [replay, setReplay] = useState({ slug: piece.slug, count: 0 });
  const replayCount = replay.slug === piece.slug ? replay.count : 0;
  const restart = () => {
    setReplay({ slug: piece.slug, count: replayCount + 1 });
  };

  useDocumentTitle(`${piece.id} ${piece.title}`);
  useThemeColor(piece.controls.bg);
  useNoIndex(piece.status === 'lab');
  useArrowKeys(controls.previous?.slug, controls.next?.slug);
  useEffect(() => {
    rememberLastSeen(piece.slug);
  }, [piece.slug]);

  const shuffle = () => {
    const target = pickRandom(controls.shufflePool);
    if (target) void navigate(`/${target.slug}`);
  };

  const previous = controls.previous;
  const next = controls.next;

  return (
    <>
      <SkipLink />
      {/* Crossfades only when the piece changes; re-renders and Replay never start one. */}
      <ViewTransition key={piece.slug} update="none">
        <main id={CONTENT_ID} tabIndex={-1}>
          <h1 className="sr-only" tabIndex={-1} data-route-focus>
            {piece.id} {piece.title}
          </h1>
          <div id={STAGE_ID} className="hg-stage" style={{ backgroundColor: piece.controls.bg }}>
            <StageBoundary key={replayCount} onRestart={restart}>
              <Component soundOn={soundOn} reducedMotion={reducedMotion} />
            </StageBoundary>
          </div>
        </main>
      </ViewTransition>
      <ControlRail
        number={piece.id}
        title={piece.title}
        infoTo={`/${piece.slug}/info`}
        archiveTo="/archive"
        previousTo={previous ? `/${previous.slug}` : undefined}
        nextTo={next ? `/${next.slug}` : undefined}
        previousLabel={previous ? `Previous: ${previous.id} ${previous.title}` : 'Previous'}
        nextLabel={next ? `Next: ${next.id} ${next.title}` : 'Next'}
        onShuffle={controls.shufflePool.length > 0 ? shuffle : undefined}
        onReplay={controls.replay ? restart : undefined}
        sound={
          controls.sound
            ? {
                on: soundOn,
                onToggle: () => {
                  setSoundOn(!soundOn);
                },
              }
            : undefined
        }
        fullscreen={
          fullscreen.supported ? { on: fullscreen.active, onToggle: fullscreen.toggle } : undefined
        }
        colors={piece.controls}
      />
      <Outlet />
    </>
  );
}

function openedFromStage(state: unknown): boolean {
  return typeof state === 'object' && state !== null && 'fromStage' in state && !!state.fromStage;
}

/** `/:slug/info`: the info dialog over the running piece. */
export function InfoRoute() {
  const { piece, html } = useLoaderData<InfoData>();
  const navigate = useNavigate();
  const location = useLocation();
  const fromStage = openedFromStage(location.state);

  const close = () => {
    if (fromStage) void navigate(-1);
    else void navigate(`/${piece.slug}`, { replace: true });
    document.querySelector<HTMLElement>('[data-info-trigger]')?.focus();
  };

  return (
    <InfoDialog
      number={piece.id}
      title={piece.title}
      date={piece.date}
      summary={piece.summary}
      html={html}
      onClose={close}
    />
  );
}
