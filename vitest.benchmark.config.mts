import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    benchmark: {
      enabled: true,
      include: ['dist/esm/benchmark/test/benchmark/**/*.bench.js'],
    },
    environment: 'node',
    experimental: {
      nodeLoader: false,
      viteModuleRunner: false,
    },
    fileParallelism: false,
    testTimeout: 15_000,
  },
});
