import type { ExperimentMeta } from '../types';

export const meta = {
  id: '001',
  slug: '001',
  title: 'Melt',
  summary: 'The Georgia HAUNGO.net lockup melts under the pointer, from a light edge to a heavy goo.',
  status: 'published',
  date: '2026-12-18',
  capabilities: { intro: true, audio: false },
  controls: { fg: '#e9e5dd', bg: '#0c0d0f' },
} satisfies ExperimentMeta;
