import { Link } from 'react-router';
import type { Experiment } from '../experiments/types';

export interface ArchiveCardProps {
  experiment: Pick<Experiment, 'id' | 'slug' | 'title' | 'preview' | 'previewSm'>;
  /** First card on the archive: load the preview immediately. */
  eager?: boolean | undefined;
  headingLevel?: 'h2' | 'h3' | undefined;
  forcedState?: 'hover' | 'focus' | undefined;
}

/**
 * Shared archive thumbnail: the logo still, with the catalogue number and title on one line below.
 * The date and summary live in each world's information view.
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
            sizes={srcSet ? '(min-width: 40rem) 15rem, 45vw' : undefined}
            alt=""
            width={1200}
            height={630}
            loading={eager ? 'eager' : 'lazy'}
            fetchPriority={eager ? 'high' : 'auto'}
            decoding="async"
            className="hg-card__image aspect-[1200/630] w-full object-cover"
          />
        ) : (
          <div className="grid aspect-[1200/630] place-items-center font-display text-small text-muted">
            {experiment.title}
          </div>
        )}
      </div>
      <div className="hg-card__caption">
        <span className="font-mono text-muted" aria-hidden="true">
          {experiment.id}
        </span>
        <Heading className="font-display text-ink">
          <Link
            to={`/${experiment.slug}`}
            className="hg-card__link"
            aria-label={name}
            data-force-state={forcedState}
          >
            {experiment.title}
          </Link>
        </Heading>
      </div>
    </li>
  );
}
