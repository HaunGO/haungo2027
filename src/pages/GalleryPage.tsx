import { Link, useLoaderData } from 'react-router';
import { GalleryCard } from '../components/GalleryCard';
import { Icon } from '../components/Icon';
import { PageFrame } from '../components/PageFrame';
import type { Piece } from '../pieces/types';

export interface GalleryData {
  readonly pieces: readonly Piece[];
}

export function GalleryPage() {
  const { pieces } = useLoaderData<GalleryData>();

  return (
    <PageFrame
      title="Gallery"
      compact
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
        <p className="mt-s text-muted">Nothing is published yet. The first piece is on its way.</p>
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
