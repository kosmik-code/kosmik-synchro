// Builds index.html, the single page people use: the bookmarklet made
// from exporter/nikke-export.user.js plus the formatter in web/.
// Run: node tools/build.mjs

import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (path) => readFileSync(join(root, path), 'utf8');

// Drop full-line comments and blank lines, then join into one line so the
// bookmark survives browsers that strip newlines. The source uses explicit
// semicolons and only block comments after code, so this is safe.
const bookmarklet = read('exporter/nikke-export.user.js')
  .split(/\r?\n/)
  .filter((line) => !/^\s*\/\//.test(line) && line.trim() !== '')
  .map((line) => line.trim())
  .join(' ');
new Function(bookmarklet); // throws if the one-line version doesn't parse

const script = ['formatter', 'sample', 'i18n', 'page'].map((name) => read(`web/${name}.js`)).join('\n').replace(/^export /gm, '');

const parts = {
  __ICON__: 'data:image/svg+xml,' + encodeURIComponent(read('assets/icon.svg')),
  __BOOKMARKLET__: 'javascript:' + encodeURIComponent(bookmarklet),
  __UI_JS__: read('web/kosmik-ui.js'),
  __CSS__: read('web/kosmik-ui.css') + read('web/style.css'),
  __SCRIPT__: script,
};
if (/<\/(script|style)/i.test(parts.__UI_JS__ + parts.__CSS__ + script)) throw new Error('web/ scripts and styles must not contain a closing tag');
const html = read('web/page.html').replace(/__(ICON|BOOKMARKLET|UI_JS|CSS|SCRIPT)__/g, (key) => parts[key]);
writeFileSync(join(root, 'index.html'), html);
console.log(`Wrote index.html (${Math.round(html.length / 1024)} KB)`);
