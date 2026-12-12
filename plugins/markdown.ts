import { marked } from 'marked';
import type { Plugin } from 'vite';

/** Compiles `*.md` imports to an HTML string at build time, so no parser ships to the browser. */
export function markdown(): Plugin {
  return {
    name: 'haungo:markdown',
    enforce: 'pre',
    transform(source, id) {
      if (!id.split('?')[0]?.endsWith('.md')) return null;
      const html = marked.parse(source, { async: false });
      return { code: `export default ${JSON.stringify(html)};`, map: null };
    },
  };
}
