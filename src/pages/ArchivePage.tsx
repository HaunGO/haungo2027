import { Link, useLoaderData } from 'react-router';
import { formatDate } from '../components/InfoDialog';
import { PageFrame } from '../components/PageFrame';
import type { Experiment } from '../experiments/types';

export interface ArchiveData {
  readonly experiments: readonly Experiment[];
}

export function ArchivePage() {
  const { experiments } = useLoaderData<ArchiveData>();

  return (
    <PageFrame title="Archive" intro="Every published world, in catalogue order.">
      {experiments.length === 0 ? (
        <p className="mt-l text-muted">Nothing is published yet. The first world is on its way.</p>
      ) : (
        <ul className="mt-l grid gap-x-m gap-y-l sm:grid-cols-2 lg:grid-cols-3">
          {experiments.map((experiment, index) => (
            <li key={experiment.slug} className="hg-card">
              <div className="overflow-hidden rounded-xl border border-line bg-raised">
                {experiment.preview ? (
                  <img
                    src={experiment.preview}
                    alt=""
                    width={1200}
                    height={630}
                    loading={index === 0 ? 'eager' : 'lazy'}
                    fetchPriority={index === 0 ? 'high' : 'auto'}
                    decoding="async"
                    className="hg-card__image aspect-[1200/630] w-full object-cover"
                  />
                ) : (
                  <div className="grid aspect-[1200/630] place-items-center font-display text-title text-muted">
                    {experiment.title}
                  </div>
                )}
              </div>
              <p className="mt-s font-mono text-small text-muted">
                {experiment.id} ·{' '}
                <time dateTime={experiment.date}>{formatDate(experiment.date)}</time>
              </p>
              <h2 className="mt-2xs font-display text-title text-ink">
                <Link to={`/${experiment.slug}`} className="hg-card__link">
                  {experiment.title}
                </Link>
              </h2>
              <p className="mt-2xs max-w-[36rem] text-muted">{experiment.summary}</p>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-xl text-small text-muted">
        More about the project on the{' '}
        <Link to="/about" className="hg-inline-link">
          About
        </Link>{' '}
        page; the shared interface is documented in the{' '}
        <Link to="/styleguide" className="hg-inline-link">
          styleguide
        </Link>
        .
      </p>
    </PageFrame>
  );
}
