import { defineConfig } from 'tsup';

export default defineConfig([
  {
    entry: { cli: 'src/cli/index.ts' },
    format: ['esm'],
    target: 'node20',
    platform: 'node',
    clean: true,
    banner: { js: '#!/usr/bin/env node' },
  },
  {
    // The status line runs on every refresh: one self-contained file, node builtins only.
    entry: { statusline: 'src/statusline/main.ts' },
    format: ['esm'],
    outExtension: () => ({ js: '.mjs' }),
    target: 'node20',
    platform: 'node',
    noExternal: [/.*/],
    clean: false,
  },
]);
