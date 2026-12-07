// Быстрая проверка игрового цикла без отрисовки: автопилот возит пассажиров.
import { launch, open, frames } from './lib.mjs';
const SEC = +(process.env.SEC || 600), CHUNK = 60;
const b = await launch();
const page = await open(b, { w: 640, h: 360 });
try {
  await page.waitForFunction(() => window.__dbg && window.__dbg.G.state === 'menu', null, { timeout: 180000 });
  await page.evaluate(() => { const d = window.__dbg; d.S.set.seenHelp = true; d.H.play(); d.G.auto = true; d.orders.next = 0.1; if (window.__pre) window.__pre(d); });
  if (process.env.PRE) await page.evaluate(process.env.PRE);
  for (let t = 0; t < SEC; t += CHUNK) { const log = await page.evaluate(([c, ev]) => window.__dbg.sim(c, 1 / 30, ev), [CHUNK, +(process.env.EVERY || 0)]); if (log.length) console.log(log.join('\n'));
    // машина встала — показываем, кто рядом и чем занят автопилот
    if (log.some(l => l.includes('стоит'))) console.log('   ' + await page.evaluate(() => { const d = window.__dbg, c = d.car, ap = d.pilot; const near = d.traffic.cars.filter(o => Math.hypot(o.x - c.x, o.z - c.z) < 20).map(o => `${o.st}(${o.x.toFixed(1)},${o.z.toFixed(1)}) курс ${o.a.toFixed(2)} v=${o.v.toFixed(1)} ждёт ${(o.wait || 0).toFixed(0)}с стоит ${(o.idle || 0).toFixed(0)}с`); return `авто(${c.x.toFixed(1)},${c.z.toFixed(1)}) курс ${c.a.toFixed(2)} v=${c.speed.toFixed(1)} удар:${c.impactTag || '-'} заказ:${d.orders.state} автопилот:${ap ? JSON.stringify(Object.fromEntries(Object.entries(ap).filter(([, v]) => typeof v === 'number').map(([k, v]) => [k, +v.toFixed(1)]))) : '-'} рядом: ${near.join(' ; ') || 'никого'}`; })); }
  console.log('итог:', JSON.stringify(await page.evaluate(() => { const d = window.__dbg; return { машина: d.S.car, money: d.S.money, fuel: +d.S.fuel[d.S.car].toFixed(1), батарея: +d.S.bat[d.S.car].toFixed(1), буксиров: d.S.stats.tows || 0, концертов: d.concert.n, публика: d.gig ? d.gig.here : 0, сюжет: d.S.story.done + ' из ' + d.story.total, уровень: d.career.lvl, stats: d.S.stats, красных: d.police.reds, виделаПолиция: d.police.seen, ждалНаКрасный: Math.round(d.pilot.redWait || 0), буксиров: d.G.towed || 0, вмятин: d.car.dents.length,
    опыт: d.S.xp, уровень: d.career.lvl, задания: d.S.daily ? d.S.daily.tasks.map(t => t.id + ' ' + (Math.round(t.have * 10) / 10) + '/' + t.need + (t.done ? ' ✓' : '')).join('; ') : '', всеТри: !!(d.S.daily && d.S.daily.bonus) }; })));
} catch (e) { console.log('ОШИБКА ' + e.message); }
const errs = page.logs.filter(l => !l.includes('GPU stall'));
if (errs.length) console.log('--- консоль ---\n' + errs.slice(0, 12).join('\n'));
await b.close();
