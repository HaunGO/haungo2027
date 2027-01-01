import { collectPieces, createRegistry, validatePieces } from './registry';
import type { PieceMeta, PieceModule } from './types';

const { pieces, problems } = collectPieces({
  meta: import.meta.glob<PieceMeta>(['./*/meta.ts', '!./_*/**'], {
    eager: true,
    import: 'meta',
  }),
  component: import.meta.glob<PieceModule>(['./*/index.tsx', '!./_*/**']),
  info: import.meta.glob<string>(['./*/info.md', '!./_*/**'], { import: 'default' }),
  preview: import.meta.glob<string>(['./*/preview.jpg', '!./_*/**'], {
    eager: true,
    import: 'default',
    query: '?url',
  }),
  previewSm: import.meta.glob<string>(['./*/preview-sm.jpg', '!./_*/**'], {
    eager: true,
    import: 'default',
    query: '?url',
  }),
});

/** Origin stays in the tree, but it is off the live catalogue. */
const HIDDEN_SLUGS = new Set(['origin']);

const visible = pieces.filter((piece) => !HIDDEN_SLUGS.has(piece.slug));

/** Problems in the piece folders. Unit tests require this to be empty. */
export const registryProblems: readonly string[] = [...problems, ...validatePieces(visible)];

if (import.meta.env.DEV && registryProblems.length > 0) {
  console.error(`Piece registry problems:\n- ${registryProblems.join('\n- ')}`);
}

export const registry = createRegistry(visible);
