// Builds the first-visit 3D page: public/intro.html plus hashed files in public/intro/.
// Run when something in scripts/intro/src changes: npx esbuild must be available (it is not a dependency of the site).
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const SRC = join(HERE, 'src');
const OUT = join(ROOT, 'public', 'intro');
const read = (f, enc) => readFileSync(join(SRC, f), enc);
mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) rmSync(join(OUT, f));
const put = (name, ext, data) => {
  const file = `${name}-${createHash('sha256').update(data).digest('hex').slice(0, 8)}.${ext}`;
  writeFileSync(join(OUT, file), data);
  return `/intro/${file}`;
};

const text = (id, s) => `{const t=document.createElement('script');t.type='text/plain';t.id=${JSON.stringify(id)};t.textContent=${JSON.stringify(s)};document.body.appendChild(t)}`;
const logo = read('logo.svg', 'utf8').replace(/\s*xmlns:c2pa="[^"]*"/, '').replace(/<metadata[\s\S]*?<\/metadata>/, '');
const parts = readdirSync(SRC).filter((f) => /^[1-9]-.*\.js$/.test(f)).sort().map((f) => read(f, 'utf8'));
// District borders for the map screen: BBS/OCHA, CC BY-IGO, data.humdata.org/dataset/cod-ab-bgd (simplified)
const code = [`import * as THREE from './three-entry.js';`, text('logo-svg', logo), text('bd-map', read('bdmap.txt', 'utf8')), ...parts].join('\n');
const js = await build({ stdin: { contents: code, resolveDir: SRC, loader: 'js' }, bundle: true, minify: true, format: 'iife', target: 'es2022', charset: 'utf8', legalComments: 'inline', write: false, nodePaths: [join(ROOT, 'node_modules')] });
const notes = '/* three.js, MIT License, (c) three.js authors. District borders: BBS/OCHA, CC BY-IGO. */\n';

const fonts = [500, 800].map((w) => `@font-face{font-family:'Anek Bangla';font-weight:${w};font-display:swap;src:url(${put(`anek-${w}`, 'woff2', read(`anek-${w}.woff2`))}) format('woff2')}`);
let html = read('index.html', 'utf8');
for (const [k, v] of Object.entries({
  FONTS: ['/* Anek Bangla, SIL Open Font License 1.1, (c) The Anek Project Authors */', ...fonts].join('\n'),
  POSTER_TALL: put('poster-tall', 'webp', read('poster-tall.webp')),
  POSTER_WIDE: put('poster-wide', 'webp', read('poster-wide.webp')),
  JS: put('van', 'js', notes + js.outputFiles[0].text),
})) {
  if (!html.includes(`/*${k}*/`)) throw new Error(`no place for ${k}`);
  html = html.replace(`/*${k}*/`, () => v);
}
writeFileSync(join(ROOT, 'public', 'intro.html'), html);
