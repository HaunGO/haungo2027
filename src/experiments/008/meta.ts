import type { ExperimentMeta } from '../types';

export const meta = {
  id: '008',
  slug: '008',
  title: 'NASA',
  summary:
    'A blue planet insignia carries HAUNGO.NET in heavy white letters, with a red vector, a white orbit, and stars that glimmer under the pointer.',
  status: 'lab',
  date: '2026-12-27',
  capabilities: { intro: false, audio: false },
  controls: { fg: '#ffffff', bg: '#02040a' },
} satisfies ExperimentMeta;
