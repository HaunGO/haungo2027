import { Link, useLoaderData } from 'react-router';
import { ArchiveCard } from '../components/ArchiveCard';
import { Icon } from '../components/Icon';
import { PageFrame } from '../components/PageFrame';
import type { Experiment } from '../experiments/types';

export interface ArchiveData {
  readonly experiments: readonly Experiment[];
}

export function ArchivePage() {
  const { experiments } = useLoaderData<ArchiveData>();

  return (
    <PageFrame
      title="Gallery"
      compact
      action={
        experiments.length > 0 && (
          <Link to="/" className="hg-button gap-2xs">
            <Icon name="shuffle" className="size-5" />
            Random
          </Link>
        )
      }
    >
      {experiments.length === 0 ? (
        <p className="mt-s text-muted">Nothing is published yet. The first world is on its way.</p>
      ) : (
        <ul className="hg-archive">
          {experiments.map((experiment, index) => (
            <ArchiveCard key={experiment.slug} experiment={experiment} eager={index === 0} />
          ))}
        </ul>
      )}
      <p className="mt-m text-small text-muted">
        <Link to="/styleguide" className="hg-inline-link">
          Styleguide
        </Link>
      </p>
    </PageFrame>
  );
}
