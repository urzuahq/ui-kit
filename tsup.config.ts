import { defineConfig } from 'tsup';

export default defineConfig([
  {
    entry: { 'ui-kit': 'src/index.ts' },
    format: ['esm'],
    target: 'es2022',
    platform: 'browser',
    sourcemap: true,
    clean: false,
    dts: true,
    treeshake: true,
    splitting: false,
    outDir: 'dist',
  },
  {
    entry: { 'ui-kit': 'src/ui-kit.css' },
    outDir: 'dist',
    clean: false,
    dts: false,
  },
]);
