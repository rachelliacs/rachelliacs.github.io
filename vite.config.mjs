import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';
import autoprefixer from 'autoprefixer';

const src = resolve(import.meta.dirname, 'src');
const partials = resolve(src, 'partials');

/** Replaces `{{> partials/foo.html }}` in HTML with that file's contents (paths are relative to `src`) */
const htmlPartials = () => {
  const include = (html) =>
    html.replace(/\{\{>\s*(\S+?)\s*\}\}/g, (_, file) => include(readFileSync(resolve(src, file), 'utf8')));

  return {
    name: 'html-partials',
    transformIndexHtml: { order: 'pre', handler: include },
    /** Reload the page when a partial changes */
    configureServer(server) {
      server.watcher.add(partials);
      server.watcher.on('change', (file) => {
        if (resolve(file).startsWith(partials)) server.ws.send({ type: 'full-reload' });
      });
    },
  };
};

export default defineConfig({
  root: src,
  plugins: [htmlPartials()],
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
