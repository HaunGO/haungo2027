import { describe, expect, it } from 'vitest';
import { fixtureMeta, makeExperiment } from '../test/fixtures';
import { registry, registryProblems } from '.';
import {
  collectExperiments,
  createRegistry,
  RESERVED_SLUGS,
  validateExperiments,
  type ExperimentSources,
} from './registry';
import type { ExperimentMeta, ExperimentModule } from './types';

const load = () => Promise.resolve({ default: () => null } satisfies ExperimentModule);
const loadInfo = () => Promise.resolve('<p>Notes.</p>');

function sources(overrides: Partial<ExperimentSources> = {}): ExperimentSources {
  return {
    meta: { './alpha/meta.ts': { ...fixtureMeta, slug: 'alpha' } },
    component: { './alpha/index.tsx': load },
    info: { './alpha/info.md': loadInfo },
    preview: { './alpha/preview.jpg': '/assets/alpha.jpg' },
    previewSm: { './alpha/preview-sm.jpg': '/assets/alpha-sm.jpg' },
    ...overrides,
  };
}

describe('experiment folders', () => {
  it('have no registry problems', () => {
    expect(registryProblems).toEqual([]);
  });

  it('never register the template', () => {
    expect(registry.get('template')).toBeUndefined();
    expect(registry.all.map((experiment) => experiment.slug)).not.toContain('_template');
  });

  it('puts the pointer melt at 001 and the stretchy lockup at 002', () => {
    expect(
      registry.all.map((experiment) => [experiment.id, experiment.slug, experiment.title]),
    ).toEqual([
      ['000', '000', 'Start'],
      ['001', '001', 'Goo'],
      ['002', '002', 'Golden'],
      ['003', '003', 'Pixel'],
      ['004', '004', 'Spark'],
      ['005', '005', 'Rocking Red'],
      ['006', '006', 'Gilded Wordmark'],
      ['007', '007', 'The Legend of HaunGo.net'],
      ['008', '008', 'NASA'],
    ]);
  });

  it('keeps Origin in the tree and off the live catalogue', () => {
    expect(registry.get('origin')).toBeUndefined();
    expect(registry.all.map((experiment) => experiment.slug)).not.toContain('origin');
    expect(registry.published.map((experiment) => experiment.slug)).toEqual([
      '000',
      '001',
      '002',
      '003',
      '004',
      '005',
      '006',
    ]);
  });
});

describe('collectExperiments', () => {
  it('pairs each folder’s files into one experiment', () => {
    const { experiments, problems } = collectExperiments(sources());
    expect(problems).toEqual([]);
    expect(experiments).toHaveLength(1);
    expect(experiments[0]).toMatchObject({
      slug: 'alpha',
      preview: '/assets/alpha.jpg',
      previewSm: '/assets/alpha-sm.jpg',
    });
    expect(experiments[0]?.load).toBe(load);
  });

  it('skips folders missing index.tsx or info.md', () => {
    const { experiments, problems } = collectExperiments(sources({ component: {}, info: {} }));
    expect(experiments).toEqual([]);
    expect(problems).toEqual(['alpha: missing index.tsx', 'alpha: missing info.md']);
  });

  it('reports an index.tsx without meta.ts', () => {
    const { problems } = collectExperiments(
      sources({ component: { './alpha/index.tsx': load, './beta/index.tsx': load } }),
    );
    expect(problems).toEqual(['beta: index.tsx has no meta.ts']);
  });

  it('requires the slug to equal the folder name', () => {
    const { problems } = collectExperiments(
      sources({ meta: { './alpha/meta.ts': { ...fixtureMeta, slug: 'alfa' } } }),
    );
    expect(problems).toEqual(['alpha: slug "alfa" must equal the folder name']);
  });

  it('requires a preview only once published', () => {
    const published = collectExperiments(sources({ preview: {} }));
    expect(published.problems).toEqual([
      'alpha: published experiments need a preview.jpg (npm run previews)',
    ]);

    const lab = collectExperiments(
      sources({
        preview: {},
        meta: { './alpha/meta.ts': { ...fixtureMeta, slug: 'alpha', status: 'lab' } },
      }),
    );
    expect(lab.problems).toEqual([]);
    expect(lab.experiments[0]?.preview).toBeUndefined();
  });
});

describe('validateExperiments', () => {
  const valid = (overrides: Partial<ExperimentMeta> = {}): ExperimentMeta => ({
    ...fixtureMeta,
    ...overrides,
  });

  it('accepts valid metadata', () => {
    expect(validateExperiments([valid(), valid({ id: '101', slug: 'second-world' })])).toEqual([]);
  });

  it.each([
    [{ id: '7' }, 'fixture: id "7" must be three digits'],
    [{ slug: 'Two Words' }, 'Two Words: slug must be lowercase words joined by hyphens'],
    [{ title: ' ' }, 'fixture: title is empty'],
    [{ summary: '' }, 'fixture: summary is empty'],
    [{ date: '2026-13-01' }, 'fixture: date "2026-13-01" must be YYYY-MM-DD'],
    [{ date: '12/11/2026' }, 'fixture: date "12/11/2026" must be YYYY-MM-DD'],
    [{ controls: { fg: 'white', bg: '#000' } }, 'fixture: controls colors must be hex values'],
    [
      { controls: { fg: '#777777', bg: '#0c0d0f' } },
      'fixture: controls contrast is 4.34:1; it needs 4.5:1',
    ],
  ])('rejects %j', (overrides, problem) => {
    expect(validateExperiments([valid(overrides)])).toEqual([problem]);
  });

  it('rejects duplicate ids and slugs', () => {
    expect(validateExperiments([valid(), valid({ slug: 'other' }), valid({ id: '102' })])).toEqual([
      'other: id 100 is already used by fixture',
      'fixture: slug is already used',
    ]);
  });

  it.each(RESERVED_SLUGS)('rejects the reserved slug %s', (slug) => {
    expect(validateExperiments([valid({ slug })])).toEqual([`${slug}: slug "${slug}" is reserved`]);
  });
});

describe('createRegistry', () => {
  const lab = makeExperiment({ id: '002', slug: 'lab-piece', status: 'lab' });
  const second = makeExperiment({ id: '003', slug: 'second' });
  const first = makeExperiment({ id: '001', slug: 'first' });
  const result = createRegistry([second, lab, first]);

  it('orders experiments by catalogue number', () => {
    expect(result.all.map((experiment) => experiment.slug)).toEqual([
      'first',
      'lab-piece',
      'second',
    ]);
  });

  it('lists only published experiments as published', () => {
    expect(result.published).toEqual([first, second]);
  });

  it('looks experiments up by slug, including lab pieces', () => {
    expect(result.get('lab-piece')).toBe(lab);
    expect(result.get('missing')).toBeUndefined();
  });
});
