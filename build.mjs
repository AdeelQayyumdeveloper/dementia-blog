// Rebuilds every page from /data and /content. Run: node build.mjs
import { readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { renderSite } from './lib/render.mjs';

const at = p => new URL(p, import.meta.url);
const json = f => JSON.parse(readFileSync(at(`data/${f}.json`), 'utf8'));
const content = Object.fromEntries(readdirSync(at('content/')).filter(f => f.endsWith('.html')).map(f => [f.slice(0, -5), readFileSync(at(`content/${f}`), 'utf8')]));
const pages = renderSite({ site: json('site'), posts: json('posts'), doctors: json('doctors'), content });
for (const f of readdirSync(at('posts/'))) if (!pages[`posts/${f}`]) rmSync(at(`posts/${f}`));
for (const [path, html] of Object.entries(pages)) writeFileSync(at(path), html);
console.log(`Built ${Object.keys(pages).length} pages`);
