// Листы с видами моделей (машины и здания): node test/models.mjs [id …] [--night] [--views 0,1,6] [--paint ff8fa0] [--size 900x700] → shots/models/<id>.png
import { build } from 'esbuild';
import { createServer } from 'node:http';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { launch, root } from './lib.mjs';

const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : null; };
const o0 = {};
const ids0 = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && ['--views', '--paint', '--tag', '--size', '--poses', '--cut', '--cutx'].includes(args[i - 1])));
const man = JSON.parse(await readFile(join(root, 'assets/models/manifest.json'), 'utf8'));
const ids = ids0.length ? ids0 : Object.keys(man.models);
const js = (await build({ entryPoints: [join(root, 'test/view/main.js')], bundle: true, format: 'iife', write: false, logLevel: 'warning' })).outputFiles[0].text;
const srv = createServer(async (req, res) => {
  const p = new URL(req.url, 'http://x').pathname;
  try {
    if (p === '/') { res.writeHead(200, { 'content-type': 'text/html' }); res.end('<!doctype html><body style="margin:0;background:#222"><canvas id="c"></canvas><script src="/view.js"></script>'); }
    else if (p === '/view.js') { res.writeHead(200, { 'content-type': 'text/javascript' }); res.end(js); }
    else if (p.startsWith('/models/') && !p.includes('..')) { const d = await readFile(join(root, 'assets', p)); res.writeHead(200, { 'content-type': p.endsWith('.webp') ? 'image/webp' : 'application/json' }); res.end(d); }
    else { res.writeHead(404); res.end(); }
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(r => srv.listen(0, '127.0.0.1', r));
const url = `http://127.0.0.1:${srv.address().port}/`;
const browser = await launch();
const page = await (await browser.newContext({ viewport: { width: 1920, height: 900 } })).newPage();
if (flag('size')) { const [w, h] = flag('size').split('x').map(Number); o0.w = w; o0.h = h; }
page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') console.log('[' + m.type() + ']', m.text()); });
page.on('pageerror', e => console.log('[pageerror]', e.message));
await page.goto(url);
await mkdir(join(root, 'shots/models'), { recursive: true });
const o = { ...o0, night: args.includes('--night'), double: args.includes('--double'), clean: args.includes('--clean'), grid: args.includes('--grid') };
if (flag('views')) o.views = flag('views').split(',').map(Number);
if (flag('paint')) o.paint = parseInt(flag('paint'), 16);
if (flag('cut')) o.cut = +flag('cut'); if (flag('cutx')) o.cutx = +flag('cutx');
if (args.includes('--glass')) o.glass = true; if (args.includes('--glassmark')) o.glass = 'mark';
if (flag('poses')) o.poses = JSON.parse(flag('poses')); // люди: [[клип, секунда, поворот°, лежит], …]
for (const id of ids) {
  const r = await page.evaluate(([id, o]) => window.viewModel(id, o), [id, o]);
  const data = await page.evaluate(() => document.getElementById('c').toDataURL('image/png'));
  const f = join(root, 'shots/models', id + (flag('tag') ? '-' + flag('tag') : '') + '.png');
  await writeFile(f, Buffer.from(data.split(',')[1], 'base64'));
  console.log(id, r, '→', f);
}
await browser.close(); srv.close();
