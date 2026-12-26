import { collectExperiments, createRegistry, validateExperiments } from './registry';
import type { ExperimentMeta, ExperimentModule } from './types';

const { experiments, problems } = collectExperiments({
  meta: import.meta.glob<ExperimentMeta>(['./*/meta.ts', '!./_*/**'], {
    eager: true,
    import: 'meta',
  }),
  component: import.meta.glob<ExperimentModule>(['./*/index.tsx', '!./_*/**']),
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

/** Problems in the experiment folders. Unit tests require this to be empty. */
export const registryProblems: readonly string[] = [
  ...problems,
  ...validateExperiments(experiments),
];

if (import.meta.env.DEV && registryProblems.length > 0) {
  console.error(`Experiment registry problems:\n- ${registryProblems.join('\n- ')}`);
}

/** Origin stays in the tree, but it is off the live catalogue while the world is broken. */
const HIDDEN_SLUGS = new Set(['origin']);

export const registry = createRegistry(
  experiments.filter((experiment) => !HIDDEN_SLUGS.has(experiment.slug)),
);
