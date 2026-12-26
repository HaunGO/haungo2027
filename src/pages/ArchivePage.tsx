import { Link, useLoaderData } from 'react-router';
import { ArchiveCard } from '../components/ArchiveCard';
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
            <ArchiveCard key={experiment.slug} experiment={experiment} eager={index === 0} />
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
