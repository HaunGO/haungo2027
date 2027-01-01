import type { Piece, PieceComponent, PieceMeta } from '../pieces/types';

export const fixtureMeta: PieceMeta = {
  id: '100',
  slug: 'fixture',
  title: 'Fixture',
  summary: 'A piece for tests.',
  status: 'published',
  date: '2026-12-01',
  capabilities: { intro: false, audio: false },
  controls: { fg: '#e9e5dd', bg: '#0c0d0f' },
};

const Blank: PieceComponent = () => null;

/** Builds a piece whose module and info resolve immediately unless overridden. */
export function makePiece(
  overrides: Partial<Piece> & Pick<Piece, 'slug'>,
  Component: PieceComponent = Blank,
): Piece {
  return {
    ...fixtureMeta,
    title: overrides.slug,
    preview: undefined,
    previewSm: undefined,
    load: () => Promise.resolve({ default: Component }),
    loadInfo: () => Promise.resolve(`<p>Notes on ${overrides.slug}.</p>`),
    ...overrides,
  };
}
