import { Link } from 'react-router';
import { formatDate } from './InfoDialog';
import type { Experiment } from '../experiments/types';

export interface ArchiveCardProps {
  experiment: Pick<
    Experiment,
    'id' | 'slug' | 'title' | 'summary' | 'date' | 'preview' | 'previewSm'
  >;
  /** First card on the archive: load the preview immediately. */
  eager?: boolean | undefined;
  headingLevel?: 'h2' | 'h3' | undefined;
  forcedState?: 'hover' | 'focus' | undefined;
}

/**
 * Shared archive thumbnail: logo still, catalogue number on the frame, title underneath.
 * Phones show only those; the date and summary join from `sm` up.
 */
export function ArchiveCard({
  experiment,
  eager = false,
  headingLevel = 'h2',
  forcedState,
}: ArchiveCardProps) {
  const Heading = headingLevel;
  const name = `${experiment.id} ${experiment.title}`;
  const srcSet =
    experiment.preview && experiment.previewSm
      ? `${experiment.previewSm} 640w, ${experiment.preview} 1200w`
      : undefined;

  return (
    <li className="hg-card" data-force-state={forcedState}>
      <div className="hg-card__frame">
        {experiment.preview ? (
          <img
            src={experiment.preview}
            srcSet={srcSet}
            sizes={srcSet ? '(min-width: 64rem) 22rem, 45vw' : undefined}
            alt=""
            width={1200}
            height={630}
            loading={eager ? 'eager' : 'lazy'}
            fetchPriority={eager ? 'high' : 'auto'}
            decoding="async"
            className="hg-card__image aspect-[1200/630] w-full object-cover"
          />
        ) : (
          <div className="grid aspect-[1200/630] place-items-center font-display text-title text-muted">
            {experiment.title}
          </div>
        )}
        <span className="hg-card__id" aria-hidden="true">
          {experiment.id}
        </span>
      </div>
      <p className="mt-s font-mono text-small text-muted max-sm:hidden">
        {experiment.id} · <time dateTime={experiment.date}>{formatDate(experiment.date)}</time>
      </p>
      <Heading className="mt-2xs font-display text-title text-ink max-sm:mt-xs max-sm:text-body max-sm:leading-tight">
        <Link
          to={`/${experiment.slug}`}
          className="hg-card__link"
          aria-label={name}
          data-force-state={forcedState}
        >
          {experiment.title}
        </Link>
      </Heading>
      <p className="mt-2xs max-w-[36rem] text-muted max-sm:hidden">{experiment.summary}</p>
    </li>
  );
}
