import type { ExperimentMeta } from '../types';

export const meta = {
  id: '999',
  slug: 'template',
  title: 'Untitled',
  summary: 'One sentence about this world.',
  status: 'lab',
  date: '2026-01-01',
  capabilities: { intro: false, audio: false },
  controls: { fg: '#e9e5dd', bg: '#0c0d0f' },
} satisfies ExperimentMeta;
