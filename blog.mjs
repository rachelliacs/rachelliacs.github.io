import { readdirSync, readFileSync } from 'node:fs';
import { marked } from 'marked';
import { normalizePath } from 'vite';

/**
 * Turns every src/blog/*.md file into a page at /blog/<file name>.html
 * and lists them on the home page, newest first.
 * Files that start with _ are skipped. Files with "draft: true" only show on your computer, never on the live site.
 */
export const blog = (src) => {
  const dir = normalizePath(src) + '/blog/';
  let showDrafts = false;

  const escape = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const readPost = (file) => {
    const match = readFileSync(dir + file, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/);
    if (!match) throw new Error('src/blog/' + file + ' must start with a --- block');

    const info = {};
    for (const line of match[1].split(/\r?\n/)) {
      const colon = line.indexOf(':');
      if (colon > 0) info[line.slice(0, colon).trim()] = line.slice(colon + 1).trim();
    }
    for (const key of ['title', 'date', 'summary']) {
      if (!info[key]) throw new Error('src/blog/' + file + ' needs a ' + key);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(info.date) || Number.isNaN(Date.parse(info.date))) {
      throw new Error('src/blog/' + file + ' needs a date like 2027-01-31');
    }

    return {
      slug: file.replace(/\.md$/, ''),
      title: escape(info.title),
      summary: escape(info.summary),
      author: escape(info.author || 'Rachellia Citra Suryaningsih'),
      language: escape(info.language || 'en'),
      sortDate: info.date,
      date: new Date(info.date).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }),
      draft: info.draft === 'true',
      body: marked.parse(match[2]),
    };
  };

  const getPosts = () =>
    readdirSync(dir)
      .filter((file) => file.endsWith('.md') && !file.startsWith('_'))
      .map(readPost)
      .filter((post) => showDrafts || !post.draft)
      .sort((a, b) => b.sortDate.localeCompare(a.sortDate));

  const renderPage = (post) =>
    readFileSync(dir + '_template.html', 'utf8').replace(/\{\{(title|date|summary|author|language|body)\}\}/g, (_, key) => post[key]);

  const renderList = () =>
    getPosts()
      .map(
        (post) => `<div class="item post-card">
              <a href="/blog/${post.slug}.html" class="card-box card-text">
                <p>${post.date}</p>
                <h4>${post.title}${post.draft ? ' (draft)' : ''}</h4>
                <p>${post.summary}</p>
                <p class="strong">Read Article</p>
              </a>
            </div>`,
      )
      .join('\n            ') || '<p>My first article is coming soon.</p>';

  const findPost = (path) => getPosts().find((post) => path === dir + post.slug + '.html');

  return {
    name: 'blog',

    config(_, { command }) {
      showDrafts = command === 'serve';
      const pages = getPosts().map((post) => dir + post.slug + '.html');
      return { build: { rolldownOptions: { input: [normalizePath(src) + '/index.html', ...pages] } } };
    },

    // npm run build: article pages have no .html file on disk, so provide them here
    resolveId(id) {
      if (findPost(normalizePath(id))) return normalizePath(id);
    },
    load(id) {
      const post = findPost(id);
      if (post) return renderPage(post);
    },

    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replace('<!-- posts -->', renderList),
    },

    // npm start: serve the article pages and reload when an article changes
    configureServer(server) {
      server.watcher.on('all', (_, file) => {
        if (normalizePath(file).startsWith(dir)) server.ws.send({ type: 'full-reload' });
      });
      server.middlewares.use(async (req, res, next) => {
        try {
          const name = decodeURIComponent(req.url.split('?')[0]).match(/^\/blog\/([^/]+?)(?:\.html)?$/)?.[1];
          const post = name && findPost(dir + name + '.html');
          if (!post) return next();
          res.setHeader('Content-Type', 'text/html');
          res.end(await server.transformIndexHtml(req.url, renderPage(post)));
        } catch (error) {
          next(error);
        }
      });
    },
  };
};
