// Выполнить выражение в загруженной игре: node test/eval.mjs "<js>"  (доступен d = window.__dbg)
import { launch, open } from './lib.mjs';
const b = await launch();
const page = await open(b, { w: 640, h: 360 });
await page.waitForFunction(() => window.__dbg && window.__dbg.G.state === 'menu', null, { timeout: 180000 });
await page.evaluate(() => { const d = window.__dbg; d.S.set.seenHelp = true; d.H.play(); });
const r = await page.evaluate(`(() => { const d = window.__dbg; ${process.argv[2]} })()`);
console.log(typeof r === 'string' ? r : JSON.stringify(r, null, 1));
const errs = page.logs.filter(l => !l.includes('GPU stall')); if (errs.length) console.log(errs.slice(0, 10).join('\n'));
await b.close();
