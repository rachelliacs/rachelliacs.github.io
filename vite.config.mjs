import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import autoprefixer from 'autoprefixer';

export default defineConfig({
  root: resolve(import.meta.dirname, 'src'),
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
