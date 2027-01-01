import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import autoprefixer from 'autoprefixer';
import { blog } from './blog.mjs';

const src = resolve(import.meta.dirname, 'src');

export default defineConfig({
  root: src,
  plugins: [blog(src)],
  build: {
    outDir: resolve(import.meta.dirname, 'dist'),
    emptyOutDir: true,
  },
  css: {
    postcss: { plugins: [autoprefixer()] },
    preprocessorOptions: {
      /** Bootstrap 5 still uses `@import`, so hide the deprecation noise */
      scss: { quietDeps: true, silenceDeprecations: ['import'] },
    },
  },
  server: { port: 3000 },
});
