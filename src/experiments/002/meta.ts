import type { ExperimentMeta } from '../types';

export const meta = {
  id: '002',
  slug: '002',
  title: 'Golden',
  summary:
    'The Georgia HAUNGO.net lockup leans toward the pointer and turns metallic gold, then stretches when you drag a letter.',
  status: 'published',
  date: '2026-12-16',
  capabilities: { intro: true, audio: false },
  controls: { fg: '#e9e5dd', bg: '#0c0d0f' },
} satisfies ExperimentMeta;
