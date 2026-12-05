// Быстрая проверка игрового цикла без отрисовки: автопилот возит пассажиров.
import { launch, open, frames } from './lib.mjs';
const SEC = +(process.env.SEC || 600), CHUNK = 60;
const b = await launch();
const page = await open(b, { w: 640, h: 360 });
try {
  await page.waitForFunction(() => window.__dbg && window.__dbg.G.state === 'menu', null, { timeout: 180000 });
  await page.evaluate(() => { const d = window.__dbg; d.S.set.seenHelp = true; d.H.play(); d.G.auto = true; d.orders.next = 0.1; if (window.__pre) window.__pre(d); });
  if (process.env.PRE) await page.evaluate(process.env.PRE);
  for (let t = 0; t < SEC; t += CHUNK) { const log = await page.evaluate(([c, ev]) => window.__dbg.sim(c, 1 / 30, ev), [CHUNK, +(process.env.EVERY || 0)]); if (log.length) console.log(log.join('\n')); }
  console.log('итог:', JSON.stringify(await page.evaluate(() => ({ money: window.__dbg.S.money, stats: window.__dbg.S.stats }))));
} catch (e) { console.log('ОШИБКА ' + e.message); }
const errs = page.logs.filter(l => !l.includes('GPU stall'));
if (errs.length) console.log('--- консоль ---\n' + errs.slice(0, 12).join('\n'));
await b.close();
