import { Link, useLoaderData } from 'react-router';
import { useNoIndex } from '../app/head';
import { GalleryCard } from '../components/GalleryCard';
import { Icon } from '../components/Icon';
import { PageFrame } from '../components/PageFrame';
import type { Piece } from '../pieces/types';

export type CollectionKind = 'gallery' | 'archive' | 'lab';

export interface CollectionData {
  readonly pieces: readonly Piece[];
  readonly collection: CollectionKind;
}

const COPY: Record<CollectionKind, { title: string; intro?: string; empty: string }> = {
  gallery: {
    title: 'Gallery',
    empty: 'Nothing is published yet. The first piece is on its way.',
  },
  archive: {
    title: 'Archive',
    intro: 'Every piece in the catalogue, including work still in the lab.',
    empty: 'Nothing is in the catalogue yet.',
  },
  lab: {
    title: 'Lab',
    intro: 'Unfinished pieces, kept out of the Gallery and random entry.',
    empty: 'Nothing is in the lab yet.',
  },
};

export function CollectionPage() {
  const { pieces, collection } = useLoaderData<CollectionData>();
  const copy = COPY[collection];
  useNoIndex(collection === 'lab');

  return (
    <PageFrame
      title={copy.title}
      compact
      intro={copy.intro}
      action={
        pieces.length > 0 && (
          <Link to="/" className="hg-button gap-2xs">
            <Icon name="shuffle" className="size-5" />
            Random
          </Link>
        )
      }
    >
      {pieces.length === 0 ? (
        <p className="mt-s text-muted">{copy.empty}</p>
      ) : (
        <ul className="hg-archive">
          {pieces.map((piece, index) => (
            <GalleryCard key={piece.slug} piece={piece} eager={index === 0} />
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
