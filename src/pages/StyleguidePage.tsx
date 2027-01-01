import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Link, type To } from 'react-router';
import { holdPreloader, PRELOADER_DELAY_MS, releasePreloader } from '../app/preloader';
import { useReducedMotion } from '../app/preferences';
import { GalleryCard } from '../components/GalleryCard';
import { ControlRail } from '../components/ControlRail';
import { ErrorState } from '../components/ErrorState';
import { Icon, ICON_NAMES } from '../components/Icon';
import { IconButton, type ForcedState } from '../components/IconButton';
import { InfoDialog } from '../components/InfoDialog';
import { PageFrame } from '../components/PageFrame';
import { registry } from '../pieces';
import { hexContrast } from '../utils/contrast';

const SECTIONS = [
  { id: 'identity', title: 'Identity' },
  { id: 'color', title: 'Color' },
  { id: 'type', title: 'Typography' },
  { id: 'spacing', title: 'Spacing' },
  { id: 'motion', title: 'Motion' },
  { id: 'icons', title: 'Icons' },
  { id: 'controls', title: 'Controls' },
  { id: 'loading', title: 'Loading' },
  { id: 'errors', title: 'Errors and dialogs' },
  { id: 'access', title: 'Accessibility' },
] as const;

type SectionId = (typeof SECTIONS)[number]['id'];

const NAME_VARIANTS = ['HaunGo', 'HAUNGO', 'HaunGO', 'haungo', 'HaunGo.net'] as const;

const ICON_LABELS = {
  previous: 'previous',
  next: 'next',
  shuffle: 'random',
  replay: 'replay',
  'sound-on': 'sound-on',
  'sound-off': 'sound-off',
  fullscreen: 'fullscreen',
  'fullscreen-exit': 'fullscreen-exit',
  archive: 'gallery',
  info: 'info',
  close: 'close',
} as const;

const COLOR_TOKENS = [
  { name: 'paper', role: 'Page background' },
  { name: 'raised', role: 'Cards and dialogs' },
  { name: 'line', role: 'Borders and rules' },
  { name: 'muted', role: 'Secondary text' },
  { name: 'ink', role: 'Primary text and icons' },
] as const;

const TYPE_STEPS = [
  {
    token: '--text-display',
    family: 'Display, Georgia',
    className: 'font-display text-display',
    sample: 'HaunGo',
  },
  {
    token: '--text-title',
    family: 'Display, Georgia',
    className: 'font-display text-title',
    sample: 'One name, many pieces',
  },
  {
    token: '--text-body',
    family: 'Sans, system UI',
    className: 'text-body',
    sample: 'Every piece reinterprets the same name through typography, art, interaction or code.',
  },
  {
    token: '--text-small',
    family: 'Sans, system UI',
    className: 'text-small',
    sample: 'Captions, metadata and the dock',
  },
  {
    token: '--text-small',
    family: 'Mono, system monospace',
    className: 'font-mono text-small',
    sample: '000 · 001 · 002 · 2026-12-11',
  },
] as const;

const SPACING_STEPS = ['2xs', 'xs', 's', 'm', 'l', 'xl'] as const;

const MOTION_TOKENS = [
  { name: '--duration-fast', use: 'Hover and press feedback' },
  { name: '--duration-crossfade', use: 'Page changes, where View Transitions are supported' },
  { name: '--duration-slow', use: 'The dialog entrance' },
  { name: '--ease-out', use: 'Every shell transition' },
] as const;

const KEYBOARD_MAP = [
  { term: 'Tab, Shift+Tab', detail: 'Move between controls, including Previous and Next' },
  { term: 'Enter, Space', detail: 'Activate a control' },
  { term: '← →', detail: 'Previous or next piece, unless focus is inside the artwork' },
  { term: 'Esc', detail: 'Close the info view and return focus to its link' },
] as const;

const FORCED_STATES: readonly ForcedState[] = ['hover', 'focus', 'active'];

const SPECIMEN_LINK = '#controls';

const GsapMotionLab = lazy(() => import('../styleguide/GsapMotionLab'));

const SAMPLE_INFO = `
<h3>Story</h3>
<p>Each piece's notes are written in Markdown beside its code and compiled at build time.</p>
<h3>Technique</h3>
<ul><li>Styles scoped to the piece with CSS Modules</li><li>No runtime dependencies</li></ul>
<h3>Credits</h3>
<p>Designed and built by Brandon Haun.</p>`;

function noop() {
  // Specimen buttons show appearance only.
}

/** Reads tokens from the live stylesheet once, so the specimen never drifts from the CSS. */
function useTokens(names: readonly string[]): Readonly<Record<string, string>> {
  const [values] = useState(() => {
    const style = getComputedStyle(document.documentElement);
    return Object.fromEntries(names.map((name) => [name, style.getPropertyValue(name).trim()]));
  });
  return values;
}

/** Undoes minification for reading: `.16s` becomes `160 ms`, `.25rem` becomes `0.25rem`. */
function formatToken(value: string | undefined): string {
  if (!value) return '–';
  const time = /^([\d.]+)(m?s)$/.exec(value);
  if (time) {
    const amount = Number(time[1]);
    return `${String(time[2] === 's' ? Math.round(amount * 1000) : amount)} ms`;
  }
  return value.replace(/(^|[\s(,])\./g, (_, lead: string) => `${lead}0.`);
}

function TermList({ items }: { items: readonly { term: string; detail: ReactNode }[] }) {
  return (
    <dl className="grid max-w-[44rem] gap-s sm:grid-cols-[12rem_1fr] sm:gap-xs">
      {items.map(({ term, detail }) => (
        <div key={term} className="sm:contents">
          <dt className="font-mono text-small text-muted">{term}</dt>
          <dd className="text-ink">{detail}</dd>
        </div>
      ))}
    </dl>
  );
}

function formatRatio(ratio: number | undefined): string {
  return ratio === undefined ? '–' : `${ratio.toFixed(1)}:1`;
}

function Section({ id, children }: { id: SectionId; children: ReactNode }) {
  const index = SECTIONS.findIndex((section) => section.id === id);
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="hg-specimen-section">
      <p className="font-mono text-small text-muted">{String(index + 1).padStart(2, '0')}</p>
      <h2 id={`${id}-title`} className="mt-2xs font-display text-title text-ink">
        {SECTIONS[index]?.title}
      </h2>
      <div className="mt-m">{children}</div>
    </section>
  );
}

function Label({ children }: { children: ReactNode }) {
  return <p className="mt-xs font-mono text-small text-muted">{children}</p>;
}

function ColorSwatches() {
  const values = useTokens(COLOR_TOKENS.map(({ name }) => `--color-${name}`));
  const paper = values['--color-paper'] ?? '';
  const raised = values['--color-raised'] ?? '';

  return (
    <ul className="grid gap-s sm:grid-cols-2 lg:grid-cols-5">
      {COLOR_TOKENS.map(({ name, role }) => {
        const value = values[`--color-${name}`] ?? '';
        return (
          <li key={name}>
            <div
              className="h-24 rounded-xl border border-line"
              style={{ background: `var(--color-${name})` }}
            />
            <p className="mt-xs text-ink">{role}</p>
            <p className="font-mono text-small text-muted">
              --color-{name} {value}
            </p>
            {name !== 'paper' && name !== 'raised' && (
              <p className="font-mono text-small text-muted">
                {formatRatio(hexContrast(value, paper))} on paper ·{' '}
                {formatRatio(hexContrast(value, raised))} on raised
              </p>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function SpacingScale() {
  const values = useTokens(SPACING_STEPS.map((step) => `--spacing-${step}`));

  return (
    <ul className="grid gap-xs">
      {SPACING_STEPS.map((step) => (
        <li key={step} className="flex items-center gap-s">
          <span className="w-28 font-mono text-small text-muted">--spacing-{step}</span>
          <span
            className="block h-4 rounded-sm bg-ink"
            style={{ inlineSize: `var(--spacing-${step})` }}
          />
          <span className="font-mono text-small text-muted">
            {formatToken(values[`--spacing-${step}`])}
          </span>
        </li>
      ))}
    </ul>
  );
}

function MotionTokens() {
  const values = useTokens(MOTION_TOKENS.map(({ name }) => name));

  return (
    <TermList
      items={MOTION_TOKENS.map(({ name, use }) => ({
        term: name,
        detail: (
          <>
            {use} · <span className="font-mono text-small">{formatToken(values[name])}</span>
          </>
        ),
      }))}
    />
  );
}

function MotionDemo() {
  const reducedMotion = useReducedMotion();
  const [moved, setMoved] = useState(false);

  return (
    <div>
      <div className="hg-motion-track" data-moved={moved}>
        <span className="hg-motion-dot" />
      </div>
      <div className="mt-s flex flex-wrap items-center gap-s">
        <button
          type="button"
          className="hg-button"
          aria-pressed={moved}
          onClick={() => {
            setMoved((value) => !value);
          }}
        >
          Move the dot
        </button>
        <p className="text-small text-muted">
          {reducedMotion
            ? 'Reduced motion is on, so the dot jumps instead of gliding.'
            : 'With reduced motion on, the dot jumps instead of gliding.'}
        </p>
      </div>
    </div>
  );
}

interface PieceLook {
  /** The stage behind the dock. */
  stage: string;
  colors: { fg: string; bg: string };
}

const DARK_PIECE: PieceLook = { stage: '#0c0d0f', colors: { fg: '#e9e5dd', bg: '#1d2025' } };
const LIGHT_PIECE: PieceLook = { stage: '#cfc8bb', colors: { fg: '#0c0d0f', bg: '#f4f1ea' } };

function RailSpecimen({
  label,
  piece,
  forcedState,
  at,
}: {
  label: string;
  piece: PieceLook;
  forcedState?: ForcedState;
  at?: 'start' | 'end';
}) {
  const previousTo: To | undefined = at === 'start' ? undefined : SPECIMEN_LINK;
  const nextTo: To | undefined = at === 'end' ? undefined : SPECIMEN_LINK;
  const [soundOn, setSoundOn] = useState(false);
  const [fullscreenOn, setFullscreenOn] = useState(false);

  return (
    <figure>
      <div className="hg-specimen-frame" style={{ background: piece.stage }}>
        <ControlRail
          label={`${label} specimen`}
          number="000"
          title="Start"
          infoTo={SPECIMEN_LINK}
          archiveTo={SPECIMEN_LINK}
          previousTo={previousTo}
          nextTo={nextTo}
          previousLabel={at === 'start' ? 'Previous' : 'Previous: 000 Start'}
          nextLabel={at === 'end' ? 'Next' : 'Next: 001 Goo'}
          onShuffle={noop}
          onReplay={noop}
          sound={{
            on: soundOn,
            onToggle: () => {
              setSoundOn((value) => !value);
            },
          }}
          fullscreen={{
            on: fullscreenOn,
            onToggle: () => {
              setFullscreenOn((value) => !value);
            },
          }}
          colors={piece.colors}
          forcedState={forcedState}
        />
      </div>
      <figcaption>
        <Label>{label}</Label>
      </figcaption>
    </figure>
  );
}

function PreloaderDemo() {
  const [running, setRunning] = useState(false);

  useEffect(() => {
    if (!running) return;
    holdPreloader();
    const timer = window.setTimeout(() => {
      releasePreloader();
      setRunning(false);
    }, 2400);
    return () => {
      window.clearTimeout(timer);
      releasePreloader();
    };
  }, [running]);

  return (
    <button
      type="button"
      className="hg-button"
      disabled={running}
      onClick={() => {
        setRunning(true);
      }}
    >
      {running ? 'Waiting…' : 'Simulate a slow load'}
    </button>
  );
}

function DialogDemo() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        className="hg-button"
        aria-haspopup="dialog"
        onClick={() => {
          setOpen(true);
        }}
      >
        Open the info view
      </button>
      {open && (
        <InfoDialog
          number="000"
          title="Specimen"
          date="2026-12-11"
          summary="How a piece's info view reads: inspiration, technique and credits."
          html={SAMPLE_INFO}
          onClose={() => {
            setOpen(false);
          }}
        />
      )}
    </>
  );
}

export function StyleguidePage() {
  return (
    <PageFrame
      title="Styleguide"
      intro="The shared interface of HaunGo.net, shown with the components the site actually uses. Every piece is free to depart from it."
    >
      <nav aria-label="Sections" className="mt-l">
        <ol className="flex flex-wrap gap-x-s text-small">
          {SECTIONS.map(({ id, title }, index) => (
            <li key={id}>
              <a href={`#${id}`} className="hg-inline-link inline-flex min-h-11 items-center">
                <span className="font-mono text-muted">{String(index + 1).padStart(2, '0')}</span>{' '}
                {title}
              </a>
            </li>
          ))}
        </ol>
      </nav>

      <Section id="identity">
        <p className="max-w-[40rem] text-muted">
          One identity, many interpretations. Every capitalization is valid and the .net is
          optional. Each piece sets its own type; the shell itself uses Georgia for display and the
          system sans for text. The numbered pieces share the same Georgia wordmark, opening with{' '}
          <Link to="/000" className="hg-inline-link">
            000 Start
          </Link>
          .
        </p>
        <ul className="mt-m grid gap-s sm:grid-cols-2 lg:grid-cols-3">
          {NAME_VARIANTS.map((variant) => (
            <li key={variant} className="rounded-xl border border-line px-m py-l">
              <p className="font-display text-title text-ink">{variant}</p>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="color">
        <p className="mb-m max-w-[40rem] text-muted">
          The shell stays near-monochrome so the artwork carries the color. Values and contrast
          ratios below are read from the live CSS variables.
        </p>
        <ColorSwatches />
        <p className="mt-m max-w-[40rem] text-small text-muted">
          Each piece also sets the colors of its dock. The registry rejects any pair below 4.5:1
          before the site builds.
        </p>
      </Section>

      <Section id="type">
        <ul className="grid gap-l">
          {TYPE_STEPS.map((step) => (
            <li key={`${step.token}-${step.family}`}>
              <p className={`${step.className} text-ink`}>{step.sample}</p>
              <Label>
                {step.token} · {step.family}
              </Label>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="spacing">
        <SpacingScale />
      </Section>

      <Section id="motion">
        <MotionTokens />
        <div className="mt-m">
          <h3 className="font-display text-[1.125rem] text-ink">Shell motion</h3>
          <div className="mt-s">
            <MotionDemo />
          </div>
        </div>
        <div className="mt-l">
          <h3 className="font-display text-[1.125rem] text-ink">GSAP motion lab</h3>
          <Suspense fallback={<p className="mt-s text-small text-muted">Loading GSAP specimen…</p>}>
            <GsapMotionLab />
          </Suspense>
        </div>
      </Section>

      <Section id="icons">
        <ul className="grid grid-cols-3 gap-s sm:grid-cols-6">
          {ICON_NAMES.map((name) => (
            <li
              key={name}
              className="flex flex-col items-center gap-xs rounded-xl border border-line p-s"
            >
              <Icon name={name} className="text-ink" />
              <span className="font-mono text-small text-muted">{ICON_LABELS[name]}</span>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="controls">
        <p className="max-w-[40rem] text-muted">
          The dock sits over every piece. Previous and Next stay visible: they disable at the first
          and last pieces, and otherwise stay in the tab order and name their destination. Other
          controls that do not apply are hidden. The dock wraps onto two rows on narrow screens.
          Sound and Fullscreen toggle here so you can try their pressed states.
        </p>
        <div className="mt-m grid gap-m">
          <RailSpecimen label="Dock" piece={DARK_PIECE} />
          <RailSpecimen label="Dock restyled by a light piece" piece={LIGHT_PIECE} />
          <RailSpecimen label="Dock at the first piece" piece={DARK_PIECE} at="start" />
          <RailSpecimen label="Dock at the last piece" piece={DARK_PIECE} at="end" />
          {FORCED_STATES.map((state) => (
            <RailSpecimen
              key={state}
              label={`Dock, ${state} state`}
              piece={DARK_PIECE}
              forcedState={state}
            />
          ))}
        </div>

        <h3 className="mt-l font-display text-[1.125rem] text-ink">Icon buttons</h3>
        <ul className="mt-s flex flex-wrap gap-m">
          <li>
            <IconButton icon="replay" label="Replay" onClick={noop} />
            <Label>default</Label>
          </li>
          {FORCED_STATES.map((state) => (
            <li key={state}>
              <IconButton
                icon="replay"
                label={`Replay, ${state} state`}
                onClick={noop}
                forcedState={state}
              />
              <Label>{state}</Label>
            </li>
          ))}
          <li>
            <IconButton icon="sound-on" label="Sound" onClick={noop} pressed />
            <Label>pressed</Label>
          </li>
          <li>
            <IconButton icon="replay" label="Replay, disabled" onClick={noop} disabled />
            <Label>disabled</Label>
          </li>
        </ul>

        <h3 className="mt-l font-display text-[1.125rem] text-ink">Buttons</h3>
        <ul className="mt-s flex flex-wrap gap-m">
          <li>
            <button type="button" className="hg-button" onClick={noop}>
              Default
            </button>
          </li>
          {FORCED_STATES.map((state) => (
            <li key={state}>
              <button type="button" className="hg-button" data-force-state={state} onClick={noop}>
                {state[0]?.toUpperCase()}
                {state.slice(1)}
              </button>
            </li>
          ))}
          <li>
            <button type="button" className="hg-button" disabled>
              Disabled
            </button>
          </li>
        </ul>

        <h3 className="mt-l font-display text-[1.125rem] text-ink">Gallery cards</h3>
        <p className="mt-s max-w-[40rem] text-muted">
          Each published piece is one card: the wordmark, with the catalogue number and title on one
          line below. The whole card is a single link named with the number and the title.
        </p>
        <ul className="hg-archive">
          {registry.published[0] && <GalleryCard piece={registry.published[0]} headingLevel="h3" />}
          {registry.published[0] && (
            <GalleryCard piece={registry.published[0]} headingLevel="h3" forcedState="hover" />
          )}
          {registry.published[0] && (
            <GalleryCard piece={registry.published[0]} headingLevel="h3" forcedState="focus" />
          )}
          <GalleryCard
            piece={{
              id: '000',
              slug: '001',
              title: 'Missing preview',
              preview: undefined,
              previewSm: undefined,
            }}
            headingLevel="h3"
          />
        </ul>
        <Label>default · hover · focus · missing preview</Label>
      </Section>

      <Section id="loading">
        <p className="max-w-[40rem] text-muted">
          The preloader appears only after {PRELOADER_DELAY_MS} ms of real waiting, so fast loads
          never see it, and fades out the moment content is ready. This button runs the real
          controller for a little over two seconds.
        </p>
        <div className="mt-m">
          <PreloaderDemo />
        </div>
      </Section>

      <Section id="errors">
        <div className="rounded-xl border border-line p-m">
          <ErrorState
            headingLevel="h3"
            title="This piece stopped unexpectedly"
            message="Something inside this piece failed. Restart it, or move on to another piece."
          >
            <button type="button" className="hg-button" onClick={noop}>
              Restart
            </button>
            <button type="button" className="hg-button" onClick={noop}>
              Browse the Gallery
            </button>
          </ErrorState>
        </div>
        <div className="mt-m">
          <DialogDemo />
        </div>
      </Section>

      <Section id="access">
        <TermList items={KEYBOARD_MAP} />
        <ul className="mt-m grid max-w-[44rem] list-disc gap-xs ps-m text-muted">
          <li>
            Every page starts with a skip link to the main content. Every focusable element shows a
            two-tone ring, white outside and black inside, so it stays visible over any piece.
          </li>
          <li>Controls are at least 44 by 44 pixels, above the 24 pixel minimum in WCAG 2.2.</li>
          <li>
            Moving between pieces from the dock keeps focus on the dock and announces the new
            piece&rsquo;s name; other page changes move focus to the new heading.
          </li>
          <li>
            The site follows your device&rsquo;s reduced-motion setting, and every piece receives it
            as a prop.
          </li>
          <li>Sound is off by default and remembered only for the current visit.</li>
        </ul>
      </Section>
    </PageFrame>
  );
}
