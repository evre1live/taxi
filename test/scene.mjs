// Снимки по сценарию: node test/scene.mjs <файл сценария> [префикс]
// Сценарий экспортирует { w, h, touch, steps: [[имя, js, кадров]] }; в js доступен d = window.__dbg.
import { launch, open, frames, root } from './lib.mjs';
import { join, resolve } from 'node:path';
const sc = (await import(resolve(process.argv[2]))).default, pre = process.argv[3] || '';
const b = await launch();
const page = await open(b, { w: sc.w || 1672, h: sc.h || 941, touch: !!sc.touch, dpr: sc.dpr || 1 });
await page.waitForFunction(() => window.__dbg && window.__dbg.G.state === 'menu', null, { timeout: 180000 });
for (const [name, js, n] of sc.steps) {
  try {
    if (js) { const r = await page.evaluate(`(async () => { const d = window.__dbg; ${js} })()`); if (r !== undefined && r !== null) console.log(name + ':', typeof r === 'string' ? r : JSON.stringify(r)); }
    await frames(page, n || 3);
    if (name && !name.startsWith('_')) await page.screenshot({ path: join(root, 'shots', pre + name + '.png') });
  } catch (e) { console.log('ОШИБКА в шаге ' + name + ': ' + e.message.split('\n')[0]); }
}
const errs = page.logs.filter(l => !l.includes('GPU stall')); if (errs.length) console.log('--- консоль ---\n' + errs.slice(0, 12).join('\n'));
await b.close();
