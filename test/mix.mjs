// Замер настоящего выхода игры (после общего компрессора) в разных положениях
import { launch, open, frames } from './lib.mjs';
const b = await launch(); const page = await open(b, { w: 960, h: 540 });
await page.waitForFunction(() => window.__dbg && window.__dbg.G.state === 'menu', null, { timeout: 240000 });
await page.click('#m-play'); await frames(page, 2); await page.click('[data-a="helpok"]'); await frames(page, 2);
await page.waitForFunction(() => { const s = window.__dbg.sound; return s.bank && ['engine_idle', 'engine_run', 'skid', 'amb_day', 'amb_night', 'sea', 'garage'].every(k => s.L[k]) && s.mel && s.mel.currentTime > 1; }, null, { timeout: 60000 });
await page.evaluate(() => {
  const d = window.__dbg, s = d.sound, c = s.ctx;
  d.orders.next = 1e9; s.eng0 = s.engine.bind(s); s.engine = () => {}; s.amb0 = s.ambient.bind(s); s.ambient = () => {};   // игра не вмешивается: положения задаём сами
  const tap = (node) => { const a = c.createAnalyser(); a.fftSize = 32768; node.connect(a); return a; };
  const A = { out: tap(s.lim || s.master), sfx: tap(s.master), mus: tap(s.mus) }, buf = new Float32Array(32768);
  window.meas = async (sec) => { const r = {}; for (const k in A) r[k] = { e: 0, n: 0, pk: 0 }; const t1 = performance.now() + sec * 1000;
    while (performance.now() < t1) { for (const k in A) { A[k].getFloatTimeDomainData(buf); let e = 0, pk = 0; for (let i = 0; i < buf.length; i++) { const v = buf[i]; e += v * v; if (Math.abs(v) > pk) pk = Math.abs(v); } r[k].e += e; r[k].n += buf.length; r[k].pk = Math.max(r[k].pk, pk); } await new Promise(q => setTimeout(q, 340)); }
    const db = v => (20 * Math.log10(Math.max(v, 1e-7))).toFixed(1); const o = {}; for (const k in r) o[k] = db(Math.sqrt(r[k].e / r[k].n)) + ' / пик ' + db(r[k].pk); return o; };
});
const ev = (js) => page.evaluate(`(async () => { const d = window.__dbg, s = d.sound; ${js} })()`);
const step = async (name, js, sec = 4, settle = 1500) => { await ev(js); await page.waitForTimeout(settle); const r = await ev(`return await window.meas(${sec})`); console.log(name.padEnd(46), 'выход', r.out.padEnd(22), '| до ограничителя', r.sfx.padEnd(22), '| музыка', r.mus); };
console.log('средняя громкость, дБ / пик, дБ (0 дБ — предел)');
await step('радио + город днём, мотор молчит', `s.amb0(0, 0, 'city'); s.ambNext = 0; s.amb0(0, 0, 'city'); s.eng0(0, 0, 0, false);`, 6);
await step('+ холостые', `s.eng0(0, 0, 0, true);`);
await step('ровный ход (полгаза, полскорости)', `s.eng0(0.5, 0.5, 0, true);`);
await step('накатом на полскорости', `s.eng0(0.5, 0, 0, true);`);
await step('полный газ, предельная скорость', `s.eng0(0.99, 1, 0, true);`);
await step('полный газ + занос', `s.eng0(0.6, 1, 8, true);`);
await step('ровный ход у моря ночью', `s.ambNext = 0; s.amb0(1, 1, 'city'); s.eng0(0.5, 0.5, 0, true);`);
await step('ровный ход + сигнал, касса, тяжёлый удар разом', `s.ambNext = 0; s.amb0(0, 0, 'city'); s.eng0(0.5, 0.5, 0, true); window.iv = setInterval(() => { s.play('horn'); s.play('cash'); s.play('crash', 1); }, 700);`, 5, 300);
await ev(`clearInterval(window.iv)`);
await step('то же при громкости 100 %', `s.setVol(1, 1); window.iv = setInterval(() => { s.play('horn'); s.play('cash'); s.play('crash', 1); }, 700);`, 5, 600);
await ev(`clearInterval(window.iv); s.setVol(0.45, 0.8);`);
await step('только музыка меню (салон)', `s.eng0(0, 0, 0, false); s.ambNext = 0; s.amb0(0, 0, 'shop'); s.setScene('menu');`, 6, 2500);
await step('гараж: музыка меню + гул гаража', `s.ambNext = 0; s.amb0(0, 0, 'garage');`, 5);
console.log('логи:', page.logs.filter(l => !/ReadPixels/.test(l)).slice(0, 5));
await b.close();
