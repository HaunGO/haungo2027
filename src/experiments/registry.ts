import { hexContrast } from '../utils/contrast';
import type { Experiment, ExperimentMeta, ExperimentModule } from './types';

/** Top-level routes an experiment slug must never shadow. */
export const RESERVED_SLUGS: readonly string[] = [
  'about',
  'api',
  'archive',
  'assets',
  'contact',
  'info',
  'lab',
  'styleguide',
];

export const MIN_CONTROLS_CONTRAST = 4.5;

const ID_PATTERN = /^\d{3}$/;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** `import.meta.glob` results keyed by path, e.g. `./origin/meta.ts`. */
export interface ExperimentSources {
  readonly meta: Record<string, ExperimentMeta>;
  readonly component: Record<string, () => Promise<ExperimentModule>>;
  readonly info: Record<string, () => Promise<string>>;
  readonly preview: Record<string, string>;
  readonly previewSm: Record<string, string>;
}

export interface Registry {
  /** Every registered experiment, in catalogue order. */
  readonly all: readonly Experiment[];
  /** Published experiments, in catalogue order. */
  readonly published: readonly Experiment[];
  readonly get: (slug: string) => Experiment | undefined;
}

function folderOf(path: string): string {
  return path.split('/').at(-2) ?? path;
}

function byFolder<T>(record: Record<string, T>): Map<string, T> {
  return new Map(Object.entries(record).map(([path, value]) => [folderOf(path), value]));
}

/** Pairs each folder's files into an experiment and reports anything missing. */
export function collectExperiments(sources: ExperimentSources): {
  experiments: Experiment[];
  problems: string[];
} {
  const metas = byFolder(sources.meta);
  const components = byFolder(sources.component);
  const infos = byFolder(sources.info);
  const previews = byFolder(sources.preview);
  const previewSms = byFolder(sources.previewSm);
  const experiments: Experiment[] = [];
  const problems: string[] = [];

  for (const folder of components.keys()) {
    if (!metas.has(folder)) problems.push(`${folder}: index.tsx has no meta.ts`);
  }

  for (const [folder, meta] of metas) {
    const load = components.get(folder);
    const loadInfo = infos.get(folder);
    if (!load || !loadInfo) {
      if (!load) problems.push(`${folder}: missing index.tsx`);
      if (!loadInfo) problems.push(`${folder}: missing info.md`);
      continue;
    }
    if (meta.slug !== folder) {
      problems.push(`${folder}: slug "${meta.slug}" must equal the folder name`);
    }
    const preview = previews.get(folder);
    const previewSm = previewSms.get(folder);
    if (meta.status === 'published' && !preview) {
      problems.push(`${folder}: published experiments need a preview.jpg (npm run previews)`);
    }
    experiments.push({ ...meta, preview, previewSm, load, loadInfo });
  }

  return { experiments, problems };
}

function isIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

/** Checks metadata rules that types alone cannot express. */
export function validateExperiments(experiments: readonly ExperimentMeta[]): string[] {
  const problems: string[] = [];
  const ids = new Map<string, string>();
  const slugs = new Set<string>();

  for (const experiment of experiments) {
    const { id, slug, title, summary, date, controls } = experiment;
    const label = slug || id || '(unnamed)';

    if (!ID_PATTERN.test(id)) problems.push(`${label}: id "${id}" must be three digits`);
    const owner = ids.get(id);
    if (owner !== undefined) problems.push(`${label}: id ${id} is already used by ${owner}`);
    ids.set(id, label);

    if (!SLUG_PATTERN.test(slug)) {
      problems.push(`${label}: slug must be lowercase words joined by hyphens`);
    }
    if (RESERVED_SLUGS.includes(slug)) problems.push(`${label}: slug "${slug}" is reserved`);
    if (slugs.has(slug)) problems.push(`${label}: slug is already used`);
    slugs.add(slug);

    if (!title.trim()) problems.push(`${label}: title is empty`);
    if (!summary.trim()) problems.push(`${label}: summary is empty`);
    if (!isIsoDate(date)) problems.push(`${label}: date "${date}" must be YYYY-MM-DD`);

    const ratio = hexContrast(controls.fg, controls.bg);
    if (ratio === undefined) {
      problems.push(`${label}: controls colors must be hex values`);
    } else if (ratio < MIN_CONTROLS_CONTRAST) {
      problems.push(
        `${label}: controls contrast is ${ratio.toFixed(2)}:1; it needs ${MIN_CONTROLS_CONTRAST}:1`,
      );
    }
  }

  return problems;
}

export function createRegistry(experiments: readonly Experiment[]): Registry {
  const all = [...experiments].sort((a, b) => a.id.localeCompare(b.id));
  const published = all.filter((experiment) => experiment.status === 'published');
  const bySlug = new Map(all.map((experiment) => [experiment.slug, experiment]));
  return { all, published, get: (slug) => bySlug.get(slug) };
}
