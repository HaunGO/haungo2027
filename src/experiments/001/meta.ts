import type { ExperimentMeta } from '../types';

export const meta = {
  id: '001',
  slug: '001',
  title: 'Goo',
  summary:
    'The Georgia HAUNGO.net lockup in thick, warm goo: poke it, pull it, smear it, and it oozes back into shape.',
  status: 'published',
  date: '2026-12-18',
  capabilities: { intro: true, audio: false },
  controls: { fg: '#e9e5dd', bg: '#0c0d0f' },
} satisfies ExperimentMeta;
