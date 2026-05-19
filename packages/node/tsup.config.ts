import { defineConfig } from 'tsup'

// Dual ESM + CJS bundle with .d.ts. Targets Node 18+ (where global `fetch`
// is available, eliminating the need for axios / node-fetch). NO source
// maps in the published package — they'd let anyone reverse-engineer SDK
// internals from a consumer's bundle. Consumer error reporting that needs
// source maps will see only minified frames pointing into our `dist/`.
export default defineConfig([
  {
    entry: ['src/index.ts'],
    format: 'esm',
    outDir: 'dist/esm',
    target: 'node18',
    sourcemap: false,
    clean: true,
    splitting: false,
    minify: false,
  },
  {
    entry: ['src/index.ts'],
    format: 'cjs',
    outDir: 'dist/cjs',
    target: 'node18',
    outExtension: () => ({ js: '.cjs' }),
    sourcemap: false,
    splitting: false,
    minify: false,
  },
  {
    // Type declarations only — emitted to dist/types/. package.json's
    // `types` field + the `types` condition in `exports` both point here.
    entry: ['src/index.ts'],
    format: 'esm',
    outDir: 'dist/types',
    dts: { only: true },
    sourcemap: false,
    splitting: false,
    minify: false,
  },
])
