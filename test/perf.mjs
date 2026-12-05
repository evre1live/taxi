import { launch, open, frames } from './lib.mjs';
const b = await launch();
for (const [w, h, label] of [[1672, 941, 'ПК'], [844, 390, 'телефон гориз.'], [390, 844, 'телефон верт.']]) {
  const page = await open(b, { w, h, touch: w < 1000, dpr: w < 1000 ? 2 : 1 });
  await page.waitForFunction(() => window.__dbg && window.__dbg.G.state === 'menu', null, { timeout: 180000 });
  await page.evaluate(() => { const d = window.__dbg; d.S.set.seenHelp = true; d.H.play(); d.orders.next = 999; });
  const out = [];
  for (const [x, z] of [[4.8, 16], [24, -40], [178, 42.8], [268, 34], [-110, 33], [325, 34], [73, 80]]) {
    await page.evaluate(([x, z]) => { const d = window.__dbg; d.car.place(x, z, d.car.a); d.G.cam.x = x; d.G.cam.z = z; }, [x, z]);
    await frames(page, 2);
    const r2 = await page.evaluate(() => { const i = window.__dbg.engine.renderer.info; return { calls: i.render.calls, tris: i.render.triangles }; });
    out.push(`(${x},${z}): ${r2.calls} вызовов, ${(r2.tris / 1000).toFixed(0)}k треуг. за кадр`);
  }
  const cpu = await page.evaluate(() => { const d = window.__dbg; d.G.auto = true; d.orders.next = 0.1; const t0 = performance.now(); d.sim(60, 1 / 60); const t = performance.now() - t0; const m = performance.memory; return { ms: (t / 3600).toFixed(3), heap: m ? Math.round(m.usedJSHeapSize / 1e6) : null, geo: d.engine.renderer.info.memory.geometries, tex: d.engine.renderer.info.memory.textures }; });
  console.log(label + ` ${w}×${h}:\n  ` + out.join('\n  ') + `\n  шаг мира ${cpu.ms} мс, куча JS ${cpu.heap} МБ, геометрий ${cpu.geo}, текстур ${cpu.tex}`);
  await page.close();
}
await b.close();
