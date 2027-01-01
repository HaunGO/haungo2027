import { Link } from 'react-router';
import type { Piece } from '../pieces/types';

export interface GalleryCardProps {
  piece: Pick<Piece, 'id' | 'slug' | 'title' | 'preview' | 'previewSm'>;
  /** First card on the Gallery: load the preview immediately. */
  eager?: boolean | undefined;
  headingLevel?: 'h2' | 'h3' | undefined;
  forcedState?: 'hover' | 'focus' | undefined;
}

/**
 * Shared Gallery thumbnail: the wordmark still, with the catalogue number and title on one line below.
 * The date and summary live in each piece's info view.
 */
export function GalleryCard({
  piece,
  eager = false,
  headingLevel = 'h2',
  forcedState,
}: GalleryCardProps) {
  const Heading = headingLevel;
  const name = `${piece.id} ${piece.title}`;
  const srcSet =
    piece.preview && piece.previewSm
      ? `${piece.previewSm} 640w, ${piece.preview} 1200w`
      : undefined;

  return (
    <li className="hg-card" data-force-state={forcedState}>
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
          <div className="grid aspect-[1200/630] place-items-center font-display text-small text-muted">
            {piece.title}
          </div>
        )}
      </div>
      <div className="hg-card__caption">
        <span className="font-mono text-muted" aria-hidden="true">
          {piece.id}
        </span>
        <Heading className="font-display text-ink">
          <Link
            to={`/${piece.slug}`}
            className="hg-card__link"
            aria-label={name}
            data-force-state={forcedState}
          >
            {piece.title}
          </Link>
        </Heading>
      </div>
    </li>
  );
}
