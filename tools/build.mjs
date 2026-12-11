// Сборка игры: src/ → public/ (index.html, app.js, fonts.css)
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'public');
mkdirSync(out, { recursive: true });
const dev = process.argv.includes('--dev');

// --- шрифты: woff2 из @fontsource → data: URI (страница не зависит от внешних серверов)
const FONTS = [
  ['Fira Sans', 'fira-sans', [[500, 'normal'], [600, 'normal'], [700, 'normal'], [800, 'normal'], [700, 'italic'], [800, 'italic']]],
  ['Oswald', 'oswald', [[600, 'normal'], [700, 'normal']]],
  ['Pacifico', 'pacifico', [[400, 'normal']]],
];
const RANGES = {
  cyrillic: 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116',
  latin: 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD',
};
let css = '';
for (const [family, pkg, faces] of FONTS) {
  for (const [w, st] of faces) {
    for (const sub of ['cyrillic', 'latin']) {
      const f = join(root, 'node_modules/@fontsource', pkg, 'files', `${pkg}-${sub}-${w}-${st}.woff2`);
      if (!existsSync(f)) { console.warn('нет шрифта', f); continue; }
      const b64 = readFileSync(f).toString('base64');
      css += `@font-face{font-family:'${family}';font-style:${st};font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${b64}) format('woff2');unicode-range:${RANGES[sub]}}\n`;
    }
  }
}
writeFileSync(join(out, 'fonts.css'), css);

const stamp = new Date().toISOString().slice(0, 16).replace('T', ' ');
await build({
  entryPoints: [join(root, 'src/js/main.js')],
  bundle: true,
  format: 'iife',
  target: 'es2020',
  minify: !dev,
  sourcemap: dev ? 'inline' : false,
  outfile: join(out, 'app.js'),
  define: { __BUILD__: JSON.stringify(stamp) },
  logLevel: 'info',
});

let html = readFileSync(join(root, 'src/index.html'), 'utf8');
const style = readFileSync(join(root, 'src/style.css'), 'utf8');
// номер сборки для ссылок app.js?v=… и fonts.css?v=… (этап 12.1): по содержимому — хранилище в телефоне не отдаст старую версию
const hash = (b) => createHash('sha1').update(b).digest('hex').slice(0, 10);
const buildId = hash(Buffer.concat([readFileSync(join(out, 'app.js')), Buffer.from(css), Buffer.from(style), Buffer.from(html)]));
html = html.replace('/*STYLE*/', style).replace(/__BUILD__/g, stamp).replace(/__BUILD_ID__/g, buildId);
writeFileSync(join(out, 'index.html'), html);

// модели машин из Tripo: сетки и текстуры (готовит tools/cars.py)
const md = join(root, 'assets/models');
if (existsSync(md)) { mkdirSync(join(out, 'models'), { recursive: true }); for (const f of readdirSync(md)) if (/\.(mesh\.json|webp)$/.test(f) || f === 'mocap.json') copyFileSync(join(md, f), join(out, 'models', f)); }

// звук из ElevenLabs: дорожка коротких звуков, петли и музыка (готовит tools/audio.py)
const ad = join(root, 'assets/audio');
if (existsSync(ad)) { mkdirSync(join(out, 'audio'), { recursive: true }); for (const f of readdirSync(ad)) if (/\.mp3$/.test(f)) copyFileSync(join(ad, f), join(out, 'audio', f)); }
if (existsSync(join(ad, 'manifest.json')) && JSON.parse(readFileSync(join(ad, 'manifest.json'), 'utf8')).fake) console.warn('  ВНИМАНИЕ: в assets/audio — заглушки вместо записей. Публиковать такую сборку нельзя.');

// кадры комиксов (этап 13): картинки из GPT Image, нарезанные tools/comics.py
const cd = join(root, 'assets/comics');
if (existsSync(cd)) { mkdirSync(join(out, 'comics'), { recursive: true }); for (const f of readdirSync(cd)) if (/\.webp$/.test(f)) copyFileSync(join(cd, f), join(out, 'comics', f)); }

// статические файлы (если есть)
const st = join(root, 'src/static');
if (existsSync(st)) for (const f of readdirSync(st)) copyFileSync(join(st, f), join(out, f));
// хранилище файлов игры в телефоне (sw.js, этап 12.1): номер сборки и отпечатки моделей и звуков (музыка — мимо, она играет по частям)
{
  const files = {};
  for (const d of ['models', 'audio', 'comics']) { const dd = join(out, d); if (existsSync(dd)) for (const f of readdirSync(dd).sort()) if (!/^music-/.test(f) && /\.(json|webp|mp3|png)$/.test(f)) files[d + '/' + f] = hash(readFileSync(join(dd, f))); }
  const sw = readFileSync(join(root, 'src/sw.js'), 'utf8').replace(/__BUILD_ID__/g, buildId).replace('__FILES__', JSON.stringify(files));
  writeFileSync(join(out, 'sw.js'), sw);
}
console.log('Готово:', out);
