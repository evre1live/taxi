import { launch, open } from './lib.mjs';
const b = await launch();
const page = await open(b, { w: 640, h: 360 });
await page.waitForFunction(() => window.__dbg && window.__dbg.G.state === 'menu', null, { timeout: 180000 });
await page.evaluate(() => { const d = window.__dbg; d.S.set.seenHelp = true; d.H.play(); d.G.auto = true; d.orders.next = 0.1; });
const pre = process.env.PRE; if (pre) await page.evaluate(pre);
const N = +(process.env.N || 40), DT = +(process.env.DT || 2);
for (let i = 0; i < N; i++) {
  const r = await page.evaluate((dt) => { const d = window.__dbg; const log = d.sim(dt); const c = d.car, o = d.orders, r = o.route; return { log, s: `t=${d.G.time.toFixed(0)} ${o.state} авто(${c.x.toFixed(1)},${c.z.toFixed(1)}) a=${c.a.toFixed(2)} v=${c.vf.toFixed(1)} ост.${Math.round(o.remain || 0)} rev=${d.pilot.rev.toFixed(1)} pts=${r ? r.pts.slice(0, 4).map(p => p[0].toFixed(0) + ',' + p[1].toFixed(0)).join(' | ') : '-'}` }; }, DT);
  for (const l of r.log) console.log(l); console.log(r.s);
}
const errs = page.logs.filter(l => !l.includes('GPU stall')); if (errs.length) console.log(errs.slice(0, 10).join('\n'));
await b.close();
