import type { ExperimentMeta } from '../types';

export const meta = {
  id: '007',
  slug: '007',
  title: 'The Legend of HaunGo.net',
  summary:
    'A golden-hour valley opens behind the legend title, and three broken crystals can be stopped face-forward to reveal a chest.',
  status: 'lab',
  date: '2026-12-26',
  capabilities: { intro: true, audio: false },
  controls: { fg: '#f6e7c1', bg: '#0b1416' },
} satisfies ExperimentMeta;
