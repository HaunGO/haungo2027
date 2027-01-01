import { Link } from 'react-router';
import type { Piece } from '../pieces/types';

export interface GalleryCardProps {
  piece: Pick<Piece, 'id' | 'slug' | 'title' | 'preview' | 'previewSm' | 'status'>;
  /** First card on the page: load the preview immediately. */
  eager?: boolean | undefined;
  headingLevel?: 'h2' | 'h3' | undefined;
  forcedState?: 'hover' | 'focus' | undefined;
}

/**
 * Shared collection thumbnail: an interaction still, with the catalogue number and title below.
 * The whole card is one link named with the number and the title.
 */
export function GalleryCard({
  piece,
  eager = false,
  headingLevel = 'h2',
  forcedState,
}: GalleryCardProps) {
  const Heading = headingLevel;
  const lab = piece.status === 'lab';
  const srcSet =
    piece.preview && piece.previewSm
      ? `${piece.previewSm} 640w, ${piece.preview} 1200w`
      : undefined;

  return (
    <li className="hg-card" data-force-state={forcedState}>
      <Link to={`/${piece.slug}`} className="hg-card__link" data-force-state={forcedState}>
        <div className="hg-card__frame">
          {piece.preview ? (
            <img
              src={piece.preview}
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
            <div
              aria-hidden="true"
              className="grid aspect-[1200/630] place-items-center font-display text-small text-muted"
            >
              {piece.title}
            </div>
          )}
        </div>
        <div className="hg-card__caption">
          <span className="font-mono text-muted">{piece.id}</span>
          {lab && (
            <>
              {' '}
              <span className="font-mono text-muted">lab</span>
            </>
          )}{' '}
          <Heading className="font-display text-ink">{piece.title}</Heading>
        </div>
      </Link>
    </li>
  );
}
