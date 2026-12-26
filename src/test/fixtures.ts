import type { Experiment, ExperimentComponent, ExperimentMeta } from '../experiments/types';

export const fixtureMeta: ExperimentMeta = {
  id: '100',
  slug: 'fixture',
  title: 'Fixture',
  summary: 'A world for tests.',
  status: 'published',
  date: '2026-12-01',
  capabilities: { intro: false, audio: false },
  controls: { fg: '#e9e5dd', bg: '#0c0d0f' },
};

const Blank: ExperimentComponent = () => null;

/** Builds an experiment whose module and info resolve immediately unless overridden. */
export function makeExperiment(
  overrides: Partial<Experiment> & Pick<Experiment, 'slug'>,
  Component: ExperimentComponent = Blank,
): Experiment {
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
