import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    projects: [
      'packages/*',
      'apps/*',
      'tools/audio',
      'tools/report-reader',
      'tools/report-server',
      'tools/wordbank',
    ],
  },
});
