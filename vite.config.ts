import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';
import { markdown } from './plugins/markdown.ts';

const experimentModule = /\/src\/experiments\/([a-z0-9-]+)\/(index\.tsx|info\.md)$/;

export default defineConfig({
  plugins: [markdown(), react(), tailwindcss()],
  build: {
    rolldownOptions: {
      output: {
        chunkFileNames(chunk) {
          const match = chunk.facadeModuleId?.match(experimentModule);
          if (match) {
            const kind = match[2] === 'info.md' ? 'info' : 'experiment';
            return `assets/${kind}-${match[1] ?? 'unknown'}-[hash].js`;
          }
          return 'assets/[name]-[hash].js';
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
    restoreMocks: true,
  },
});
