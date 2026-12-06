// Сквозная проверка игры: npm test
// Меню → игра → клавиатура и сенсорный стик → заказ автопилотом → магазин → улучшение → сохранение.
import { launch, open, frames, URL0, FILE0 } from './lib.mjs';
const res = []; let fail = 0;
const ok = (name, cond, info = '') => { res.push(`${cond ? '  ок ' : 'СБОЙ '} ${name}${info ? ' — ' + info : ''}`); if (!cond) fail++; };
const b = await launch();
const ctx = await b.newContext({ viewport: { width: 960, height: 540 }, hasTouch: false });
const mk = async () => { const p = await ctx.newPage(); p.logs = []; p.on('console', m => { if (m.type() === 'error') p.logs.push(m.text()); }); p.on('pageerror', e => p.logs.push('pageerror: ' + e.message)); await p.goto(URL0); await p.waitForFunction(() => window.__dbg && window.__dbg.G.state === 'menu', null, { timeout: 180000 }); return p; };
let page = await mk();
const ev = (js) => page.evaluate(`(() => { const d = window.__dbg; ${js} })()`);

// 1. меню и справка
ok('меню открылось', await ev(`return d.G.state === 'menu' && document.querySelector('#s-menu').classList.contains('on')`));
await page.click('#m-play'); await frames(page, 2);
ok('первый запуск показывает справку', await ev(`return d.G.state`) === 'help');
await page.click('[data-a="helpok"]'); await frames(page, 2);
ok('после справки идёт игра', await ev(`return d.G.state`) === 'play');
await ev(`d.engine.setQuality('low'); d.S.set.quality = 'low'; d.orders.next = 999;`);

// 1б. модели машин из Tripo
await page.waitForFunction(() => window.__dbg.G.modelsDone, null, { timeout: 60000 });
ok('модели такси загружены', await ev(`return ['taxi-palma', 'taxi-marina', 'taxi-costa'].every(k => d.model(k) && d.model(k).geo.index.count > 9000)`));
ok('машина игрока — модель из Tripo', await ev(`return d.car.model`) === 'taxi-palma');
ok('знаковые места: модели зданий встали вместо заглушек', await ev(`const s = d.world.sites; return s.length === 17 && s.every(x => x.mesh && !x.ph && x.mesh.parent === d.world.group && x.mesh.geometry.index.count > 30000)`), await ev(`return JSON.stringify(d.world.sites.map(x => [x.id, !!x.mesh, !!x.ph]))`));
ok('стены модели — препятствие, вход — у остановки', await ev(`const s = d.world.sites.find(x => x.id === 'lm-rio'), p = d.poiById('rio'), r = s.rect; const hit = d.queryColliders((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, 4, []).some(c => c.tag === 'b' && Math.abs(c.x0 - r[0]) < 0.01 && Math.abs(c.z1 - r[3]) < 0.01); return hit && Math.abs((r[0] + r[2]) / 2 - p.stop.x) < 0.5 && r[3] < p.stop.z && p.stop.z - r[3] < 8`));
await page.waitForFunction(() => window.__dbg.G.aoN >= 2, null, { timeout: 20000 }).catch(() => {});
ok('тени в углах пересняты с моделями зданий', await ev(`return d.G.aoN >= 2 && !!d.G.ao && d.U.uAo.value === d.G.ao.rt.texture`), 'съёмок: ' + await ev(`return d.G.aoN || 1`));
ok('у каждого адреса города своя модель', await ev(`const have = new Set(d.world.sites.map(x => x.meta.poi)); return d.pois.every(p => have.has(p.id))`), await ev(`const have = new Set(d.world.sites.map(x => x.meta.poi)); return d.pois.filter(p => !have.has(p.id)).map(p => p.id).join(',')`));
ok('огни модели светят вечером и отражаются в асфальте', await ev(`const m = d.model('lm-rio'); return m.meta.glow && m.meta.lights.length >= 3 && m.mat.map === m.tex && m.tex.image.width === 1024`));
ok('поток — из моделей, кузова перекрашены', await ev(`return d.traffic.protos.length >= 10 && d.traffic.protos.every(p => p.model) && new Set(d.traffic.protos.map(p => p.tex.uuid)).size === d.traffic.protos.length`));
ok('в магазине миниатюры трёх машин', await ev(`return ['palma', 'marina', 'costa'].every(k => (d.ui.thumbs[k] || '').length > 2000)`));
await ev(`d.car.doorTarget = [1, 0]; d.car.lidTarget = 1; d.sim(0.7);`);
ok('дверь и багажник модели открываются', await ev(`const c = d.car; return c.doors[0].visible && !c.doors[1].visible && c.lid.visible && c.cutU.uBoxOn.value.x === 1 && c.cutU.uBoxOn.value.z === 1 && Math.abs(c.doors[0].rotation.y) > 0.8`));
await ev(`d.car.doorTarget = [0, 0]; d.car.lidTarget = 0; d.sim(1.2);`);
// 1в. звук: записи вместо синтеза
await page.waitForFunction(() => { const s = window.__dbg.sound; return s.bank && s.L.engine_run && s.L.amb_day; }, null, { timeout: 30000 });
ok('записи звука раскодированы', await ev(`const s = d.sound; return s.ctx.state === 'running' && s.bank.duration > 8 && Math.abs(s.shift) < 0.08 && ['engine_idle', 'engine_run', 'skid', 'amb_day'].every(k => s.L[k])`), await ev(`return 'сдвиг ' + d.sound.shift.toFixed(4) + ', метка ' + (d.sound.syncPeak || 0).toFixed(2)`));
ok('короткие звуки играют записью', await ev(`const s = d.sound; return ['ui_click', 'offer', 'cash', 'door_open', 'trunk_close', 'crash_heavy', 'horn', 'honk', 'hey_man', 'splash'].every(n => s.one(n, 0.01)) && s.one('honk', 0.01, 1, -0.6) && !s.one('такого нет')`));
await page.waitForFunction(() => { const s = window.__dbg.sound; return s.mel && !s.mel.paused && s.mel.currentTime > 0.3; }, null, { timeout: 30000 }).catch(() => {});
ok('за рулём играет радио', await ev(`const s = d.sound; return s.recMusic && s.scene === 'drive' && s.track === 'radio_day_1' && !s.viaBlob && !s.mel.paused && s.mel.currentTime > 0.3`), await ev(`const s = d.sound; return s.track + ' ' + (s.mel ? s.mel.currentTime.toFixed(1) : '-')`));
// конец записи: плавный уход и следующая тема
await ev(`const s = d.sound; s.mel.currentTime = s.tm.end - 1.1;`);
await page.waitForFunction(() => { const s = window.__dbg.sound; return s.track === 'radio_day_2' && !s.mel.paused && s.mel.currentTime > 0.2; }, null, { timeout: 15000 }).catch(() => {});
ok('радио само переходит к следующей теме', await ev(`const s = d.sound; return s.track === 'radio_day_2' && !s.mel.paused && s.mel.currentTime > 0.2 && s.mel.currentTime < 8`), await ev(`const s = d.sound; return s.track + ' ' + s.mel.currentTime.toFixed(1)`));
ok('и закрываются', await ev(`const c = d.car; return !c.doors[0].visible && !c.lid.visible && c.cutU.uBoxOn.value.x === 0`));

// 2. клавиатура: газ и руль
const p0 = await ev(`d.car.place(4.8, 20, Math.PI); return [d.car.x, d.car.z]`);
await page.keyboard.down('KeyW'); await ev(`d.sim(1.5)`); const v1 = await ev(`return d.car.speed`); await page.keyboard.up('KeyW');
ok('W разгоняет машину', v1 > 5, v1.toFixed(1) + ' м/с');
await frames(page, 2);
ok('мотор звучит записью', await ev(`const s = d.sound; return s.L.engine_run.g.gain.value > 0.02 && s.eg.gain.value < 0.005`), await ev(`return d.sound.L.engine_run.g.gain.value.toFixed(3)`));
await page.keyboard.down('KeyS'); await ev(`d.sim(1.2)`); const v2 = await ev(`return d.car.vf`); await page.keyboard.up('KeyS');
ok('S тормозит', v2 < 2, v2.toFixed(1) + ' м/с');
// место для поворота — у остановки, от которой дальше всего до машин потока (иначе встречная может упереться в бампер)
const a0 = await ev(`let best = null, bd = -1; for (const p of d.pois) { const st = p.stop; let m = 1e9; for (const c of d.traffic.cars) m = Math.min(m, Math.hypot(c.x - st.x, c.z - st.z)); if (m > bd) { bd = m; best = st; } } d.car.place(best.x + Math.cos(best.ang) * 2.2, best.z - Math.sin(best.ang) * 2.2, best.ang); return best.ang`);
await page.keyboard.down('KeyW'); await page.keyboard.down('KeyD'); await ev(`d.sim(1.0)`); const a1 = await ev(`return d.car.a`); await page.keyboard.up('KeyW'); await page.keyboard.up('KeyD');
ok('D поворачивает вправо', a1 < a0 - 0.3, 'курс ' + a0.toFixed(2) + ' → ' + a1.toFixed(2)); void p0;

// 2а. свет и «кино»: обработка кадра, тени в углах, отражения огней
ok('обработка кадра работает на высокой графике', await ev(`const e = d.engine; d.S.set.quality = 'high'; d.H.setting('quality', 'high'); return e.post.ok && e.post.on && d.U.uHdr.value > 1`));
await frames(page, 2);
ok('свечение считается: буферы созданы', await ev(`const p = d.engine.post; return !!p.rt && p.chain.length >= 3 && p.rt.width > 100`), await ev(`const p = d.engine.post; return p.rt ? p.rt.width + '×' + p.rt.height + ', ступеней ' + p.chain.length : 'нет'`));
ok('на низкой графике кадр идёт прямо на экран', await ev(`d.S.set.quality = 'low'; d.H.setting('quality', 'low'); const off = !d.engine.post.on && d.U.uHdr.value === 1; d.S.set.quality = 'auto'; d.H.setting('quality', 'auto'); return off`));
ok('тени в углах запечены', await ev(`return !!d.G.ao && d.U.uAoK.value === 1 && d.G.ao.w > 500`), await ev(`return d.G.ao ? d.G.ao.w + '×' + d.G.ao.h + ', точка ' + d.G.ao.texel.toFixed(2) + ' м' : 'нет'`));
ok('отражения огней построены', await ev(`let n = 0; d.world.group.traverse(m => { if (m.name && m.name.startsWith('wet:')) n += m.geometry.attributes.position.count / 6; }); return n > 150`), await ev(`let n = 0; d.world.group.traverse(m => { if (m.name && m.name.startsWith('wet:')) n += m.geometry.attributes.position.count / 6; }); return n + ' полос'`));
// 2б. мелочи езды: стоп-сигналы, поворотник, следы и дым, вмятина и искры
await ev(`const c = d.car, T = d.traffic; window.__step = (n, inp) => { for (let i = 0; i < n; i++) { c.update(1 / 60, inp, T.dyn); if (c.impact > 2.2 && c.hit) d.dfx.sparks(c.hit.x, c.hit.z, c.hit.nx, c.hit.nz, Math.min(1, c.impact / 9)); d.dfx.update(1 / 60, c, d.engine, 0, true); } };
  const st = d.pois.find(p => p.id === 'casino').stop; c.place(st.x + Math.cos(st.ang) * 2.4, st.z - Math.sin(st.ang) * 2.4, st.ang); c.repair(); window.__step(150, { thr: 1, steer: 0, hand: false, abs: null });`);
ok('тормоз зажигает стоп-сигналы', await ev(`window.__step(12, { thr: -1, steer: 0, hand: false, abs: null }); return d.car.sigU.uSig.value.x > 0.9`));
ok('поворот руля включает поворотник своей стороны', await ev(`window.__step(40, { thr: 0.4, steer: 1, hand: false, abs: null }); return d.car.blinkR === 1 && d.car.blinkL === 0 && d.car.sigU.uSig.value.z === 1`));
const fx0 = await ev(`return JSON.stringify(d.dfx.count)`);
ok('занос с ручником оставляет следы и дым', await ev(`const a = d.dfx.count.marks, b = d.dfx.count.puffs; window.__step(40, { thr: 0.3, steer: 1, hand: true, abs: null }); return d.dfx.count.marks > a + 10 && d.dfx.count.puffs > b + 5`), fx0 + ' → ' + await ev(`return JSON.stringify(d.dfx.count)`));
ok('удар о стену: вмятина и искры', await ev(`const c = d.car; c.place(-30, c.z, c.a); let hit = false; const s0 = d.dfx.count.sparks; for (let k = 0; k < 400 && !hit; k++) { window.__step(3, { thr: 1, steer: 0, hand: false, abs: null }); hit = c.dents.length > 0; } return hit && d.dfx.count.sparks > s0 && c.damage > 0 && c.dentU.uDentP.value[0].w > 0.3`), await ev(`const c = d.car; return 'вмятин ' + c.dents.length + ', урон ' + c.damage.toFixed(2)`));
ok('гараж выправляет вмятины', await ev(`const c = d.car; const had = c.repair(); return had && c.dents.length === 0 && c.dentU.uDentP.value[0].w === 0 && c.damage === 0`));
ok('у машин потока свои стоп-сигналы и поворотники', await ev(`d.orders.next = 999; d.sim(25); const T = d.traffic.cars; return T.every(c => c.sig) && T.some(c => c.sig.x > 0.5 || c.sig.y || c.sig.z)`));

// 3. заказ: карточка, кнопка «Принять», маршрут
await ev(`d.tp('laundry'); d.order('pier', 'rio');`); await frames(page, 2);
ok('карточка заказа видна', await ev(`return !document.querySelector('#offer').classList.contains('hide') && document.querySelector('#of-route').textContent`) === 'Пирс → Театр «Рио»');
await page.click('#of-btn'); await frames(page, 2);
ok('«Принять» берёт заказ', await ev(`return d.orders.state`) === 'toPickup');
ok('маршрут построен', await ev(`d.sim(0.5); return d.orders.route && d.orders.route.pts.length > 3 && d.orders.route.len > 50`));
// 4. автопилот довозит: подача → посадка → поездка → высадка → оплата
// (автопилот выключаем сразу после первой оплаты, иначе он успевает взять второй заказ)
const log = await ev(`d.G.auto = true; let l = []; for (let i = 0; i < 60 && d.S.stats.trips < 1; i++) l = l.concat(d.sim(5)); d.G.auto = false; d.orders.next = 999; return l.join(' | ')`);
ok('заказ выполнен автопилотом', await ev(`return d.S.stats.trips`) === 1, log.slice(0, 400));
const money = await ev(`return d.S.money`);
ok('деньги начислены', money > 84 && money < 140, '$' + money);
ok('карточка итога показана', await ev(`return /\\+\\$\\d+/.test(document.querySelector('#dn-total').textContent)`));

// 5. пауза и настройки
await ev(`d.sim(8)`); await page.keyboard.press('Escape'); await frames(page, 2);
ok('Esc ставит паузу', await ev(`return d.G.state`) === 'pause');
await page.click('#s-pause [data-a="settings"]'); await frames(page, 3);
ok('настройки открываются из паузы', await ev(`return d.G.state`) === 'settings');
const pv = await ev(`const r = d.ui.previewRect(); return r.w > 100 && r.h > 100 && !!d.engine.viewport`);
ok('окно предпросмотра живое', pv);
await page.click('[data-tab="sound"]'); await page.click('[data-tab="ctrl"]'); await page.click('[data-tab="game"]');
await page.click('[data-tg="mapRot"]'); ok('переключатель меняет настройку', await ev(`return d.S.set.mapRot`) === true);
await page.click('#s-set [data-a="apply"]'); await frames(page, 2);
ok('«Применить» возвращает в паузу', await ev(`return d.G.state`) === 'pause');
await page.click('#s-pause [data-a="resume"]'); await frames(page, 2);
ok('«Продолжить» возвращает в игру', await ev(`return d.G.state`) === 'play');

// 6. автосалон из города (E у остановки) и покупка
// тему салона плееру подсовываем испорченной: игра должна скачать файл сама и сыграть его из памяти
await page.route('**/audio/music-menu.mp3', r => r.request().resourceType() === 'media' ? r.fulfill({ status: 200, contentType: 'audio/mpeg', body: 'это не звук' }) : r.continue());
await ev(`d.orders.cancel && d.orders.state !== 'free' && d.orders.cancel(); d.orders.next = 999; d.tp('dealer'); d.sim(0.5);`); await frames(page, 2);
await page.keyboard.press('KeyE'); await frames(page, 3);
ok('E у автосалона открывает магазин', await ev(`return d.G.state`) === 'shop');
await page.waitForFunction(() => { const s = window.__dbg.sound; return s.track === 'menu' && !s.mel.paused && s.mel.currentTime > 0.2; }, null, { timeout: 15000 }).catch(() => {});
ok('в салоне играет своя тема', await ev(`const s = d.sound; return s.scene === 'menu' && s.track === 'menu' && !s.mel.paused && s.mel.currentTime > 0.2`), await ev(`const s = d.sound; return s.track + ' ' + s.mel.currentTime.toFixed(1)`));
ok('плеер не взял файл — музыка играет из памяти', await ev(`const s = d.sound; return s.viaBlob && s.recMusic && /^blob:/.test(s.mel.currentSrc)`));
await page.click('[data-car="marina"]'); await frames(page, 2);
ok('дорогая машина заблокирована', await ev(`return document.querySelector('#sh-btn').classList.contains('lock')`));
await ev(`d.S.money = 700; d.ui.setMoney(700, false); d.ui.renderShop();`);
await page.click('#sh-btn'); await frames(page, 2);
ok('покупка Marina S', await ev(`return d.S.owned.includes('marina') && d.S.car === 'marina' && d.S.money === 100 && d.car.id === 'marina' && d.car.model === 'taxi-marina'`));
await page.click('#s-shop [data-a="back"]'); await frames(page, 2);
ok('из магазина возвращаемся в игру', await ev(`return d.G.state`) === 'play');
await page.waitForFunction(() => { const q = window.__dbg.sound; return q.scene === 'drive' && /^radio_/.test(q.track) && !q.mel.paused && q.mel.currentTime > 0.5; }, null, { timeout: 15000 }).catch(() => {});
ok('радио продолжает ту же тему с того же места', await ev(`const q = d.sound; return q.track === q.radioAt.name && q.mel.currentTime >= q.radioAt.t - 0.5 && q.radioAt.t > 1`), await ev(`const q = d.sound; return q.track + ': было ' + q.radioAt.t.toFixed(1) + ' с, стало ' + q.mel.currentTime.toFixed(1) + ' с'`));

// 7. гараж и улучшение
await ev(`d.tp('garage'); d.sim(0.5);`); await frames(page, 2); await page.keyboard.press('KeyE'); await frames(page, 3);
ok('E у гаража открывает улучшения', await ev(`return d.G.state`) === 'garage');
const g0 = await ev(`return d.car.P.grip`);
await page.click('#g-btn'); await frames(page, 2);
ok('улучшение шин куплено', await ev(`return d.S.up.marina.tires === 1 && d.S.money === 40`) && await ev(`return d.car.P.grip`) > g0);
await page.click('[data-up="engine"]'); await page.click('#g-btn'); await frames(page, 2);
ok('на двигатель денег не хватает', await ev(`return d.S.up.marina.engine === 0 && d.S.money === 40`));
await page.click('#s-garage [data-a="back"]'); await frames(page, 2);

// 7а. карусель в парке крутится, когда машина рядом
await ev(`if (d.G.state !== 'play') d.setState('play'); d.tp('park'); d.sim(0.2);`); await frames(page, 2);
const spin0 = await ev(`return d.world.sites.find(x => x.id === 'lm-park').mesh.rotation.y`); await frames(page, 5);
ok('карусель в парке крутится', await ev(`const s = d.world.sites.find(x => x.id === 'lm-park'); return s.spin > 0 && s.mesh.rotation.y`) !== spin0, 'состояние: ' + await ev(`return d.G.state`));
// 7б. люди — модели со скелетом: девять видов (кто кем выглядит — по описанию), позы из общих клипов; на самой слабой графике — прежние фигурки
await page.waitForFunction(() => window.__dbg.people.folk, null, { timeout: 30000 }).catch(() => {});
await ev(`d.tp('rio'); d.sim(0.3);`); await frames(page, 3);
ok('люди — модели со скелетом', await ev(`const P = d.people; return P.folk && P.types.length === 9 && P.shown >= 3 && P.types.reduce((a, t) => a + t.mesh.count, 0) === P.shown && P.types.filter(t => t.mesh.count > 0).length >= 2 && P.types.every(t => t.mesh.parent === d.engine.scene) && !P.m.torso.visible && P.m.hat.visible`), await ev(`const P = d.people; return 'в кадре ' + P.shown + ', видов ' + P.types.length + ', клипы ' + P.folk`));
ok('пешеход идёт клипом походки, стоящий — «занятием»', await ev(`const P = d.people, w = d.peds.walkers.find(w => w.p.moving && w.p.an && w.st === 'walk'), s = P.list.find(p => p.static && p.pose === 'stand' && p.an); return !!w && w.p.an.cur.name === 'walk' && w.p.an.cur.stride > 1 && !!s && ['relax', 'look', 'fold', 'talk'].includes(s.an.cur.name)`));
const row0 = await ev(`const T = d.people.types.find(t => t.count > 0); window.__T = T; return Array.from(T.data.subarray(0, 64 * 4 * Math.max(1, T.count))).reduce((a, v, i) => a + v * (1 + i % 7), 0)`); await frames(page, 4);
ok('позы людей меняются от кадра к кадру', await ev(`const T = window.__T; return Array.from(T.data.subarray(0, 64 * 4 * Math.max(1, T.count))).reduce((a, v, i) => a + v * (1 + i % 7), 0)`) !== row0);
ok('кости людей целы', await ev(`let n0 = 0; for (const T of d.people.types) { const D = T.data; n0 += T.count; for (let r = 0; r < T.count; r++) for (let b = 0; b < T.nb; b++) { const o = r * 256 + b * 8, n = Math.hypot(D[o], D[o + 1], D[o + 2], D[o + 3]); if (!(Math.abs(n - 1) < 0.02) || !(Math.abs(D[o + 4]) < 3 && Math.abs(D[o + 5]) < 3 && Math.abs(D[o + 6]) < 3)) return false; } } return n0 > 0`));
ok('кто кем выглядит: полицейские, продавцы, пляж, платья', await ev(`const P = d.people, id = (p) => P.typeOf(p).id, S = P.list.filter(p => p.static); const cops = S.filter(p => p.look.cop), ven = S.filter(p => p.look.apron), bea = S.filter(p => p.look.beach), dr = P.list.filter(p => p.look.legs === 'dress' && !p.look.beach && !p.look.apron && !p.look.cop);
  return cops.length >= 2 && cops.every(p => id(p) === 'pd-cop' && p.look.top === 0x9fc4ee && !p.look.hat) && ven.length >= 4 && ven.every(p => id(p) === 'pd-vendor') && bea.length >= 6 && bea.every(p => /^pd-beach/.test(id(p))) && new Set(bea.map(id)).size === 2 && dr.length >= 3 && dr.every(p => id(p) === 'pd-lady') && id({ look: d.car.driver.look }) === 'pd-guy' && new Set(P.list.map(id)).size >= 8`), await ev(`const P = d.people, c = {}; for (const p of P.list) { const k = P.typeOf(p).id.slice(3); c[k] = (c[k] || 0) + 1; } return JSON.stringify(c)`));
await ev(`d.S.set.quality = 'min'; d.H.setting('quality', 'min');`); await frames(page, 3);
ok('на самой слабой графике люди — фигурки из частей', await ev(`const P = d.people; return P.m.torso.visible && P.types.every(t => t.mesh.count === 0) && P.shown === 0`));
await ev(`d.S.set.quality = 'high'; d.H.setting('quality', 'high');`); await frames(page, 3);
ok('на высокой графике модели возвращаются', await ev(`const P = d.people; return !P.m.torso.visible && P.types.some(t => t.mesh.count > 0)`));
// 7в. стёкла и люди в машинах: таксист за рулём, водители в потоке, пассажиры после посадки сидят в салоне
ok('у такси стёкла и места в салоне', await ev(`const c = d.car, g = c.bodyG.children.find(m => m.material && m.material.customProgramCacheKey && String(m.material.customProgramCacheKey()).startsWith('carGlass')); return !!g && g.material.transparent && !g.material.depthWrite && c.seats.length >= 4 && c.seat(0).x > 0.2 && c.seat(0).k > 0.5 && c.seat(0).k <= 0.8`));
ok('таксист за рулём, в потоке — водители', await ev(`const P = d.people; return P.riders.includes(d.car.driver) && d.car.driver.i === 0 && d.traffic.cars.filter(c => c.riders && c.riders.length && c.seats).length >= 12 && d.traffic.cars.filter(c => c.conv).every(c => c.riders.length === 2 && !c.boxPeople.visible)`));
const shown0 = await ev(`d.tp('rio'); d.sim(0.2); return 0`); await frames(page, 3);
const shownA = await ev(`return d.people.shown`);
await ev(`d.ride('rio', 'market', 2, false); d.sim(0.2);`); await frames(page, 3);
ok('пассажиры после посадки сидят в салоне', await ev(`const o = d.orders; return o.state === 'ride' && o.pax.length === 2 && o.pax.every(p => p.inCar && !p.vis && p.ride && p.ride.host === d.car && d.car.seat(p.ride.i)) && o.pax[0].ride.i === 2 && o.pax[1].ride.i === 3`) && (await ev(`return d.people.shown`)) >= shownA + 2, 'в кадре было ' + shownA + ', стало ' + await ev(`return d.people.shown`));
await ev(`d.orders.cancel(); d.sim(0.2);`); await frames(page, 2); void shown0;
// 7г. погода: дождь приходит сам; мокрая дорога, лужи с отражениями, зонты, брызги, тариф; в настройках выключается
ok('погода: дождь по расписанию, пока сухо', await ev(`const w = d.weather; return w.on && w.force == null && w.rain === 0 && w.wet === 0 && w.left > 0 && d.S.set.rain === true && !d.engine.scene.getObjectByName('rain').visible`));
await ev(`d.tp('market'); d.rain(0.9); d.sim(0.4);`); await frames(page, 4);
ok('дождь: струи, мокрая земля, свет тусклее, тени мягче', await ev(`const e = d.engine; return d.U.uRain.value > 0.8 && d.U.uWet.value > 0.9 && e.scene.getObjectByName('rain').visible && e.rain > 0.8 && e.sun.shadow.intensity < 0.6 && d.world.mats.road.customProgramCacheKey().includes('w1') && d.world.mats.tile.customProgramCacheKey().includes('w2')`));
ok('дождь: лужи с отражениями (высокая графика)', await ev(`const p = d.engine.post; return p.on ? d.U.uWetQ.value === 3 && !!p.rt.depthTexture && p.mOut.uniforms.uRefl.value === 1 && p.mOut.uniforms.uRefK.value > 5 : d.U.uWetQ.value <= 1`), await ev(`const p = d.engine.post; return 'обработка ' + p.on + ', глубина ' + p.depthOk + ', уровень ' + d.U.uWetQ.value`));
ok('дождь: прохожие под зонтами, на пляже не загорают', await ev(`const P = d.people; return !P.folk || (P.umbOn && P.m.umb.visible && P.rain > 0.8)`));
ok('дождь: дорога скользкая, тариф на четверть выше', await ev(`const o = d.orders; if (o.state !== 'free') o.cancel(); const m = []; for (let i = 0; i < 6; i++) { o.rain = i % 2 === 0; o.makeOffer(); const f = o.offer; m.push(f.rain === o.rain && f.fare === Math.round((5 + 12.5 * f.len * 0.0025) * (1 + 0.2 * (f.n - 1)) * (o.rain ? 1.25 : 1) * (d.KINDS[f.kind].fareK || 1))); o.decline(); } o.next = 1e9; return d.car.wet > 0.9 && m.every(Boolean)`));
await ev(`d.G.auto = true; d.ride('market', 'rio', 1, false); d.sim(11);`); await frames(page, 10); // первые секунды автопилот разворачивается через тротуар — там брызг нет
ok('дождь: из-под колёс летят брызги', await ev(`return d.dfx.count.spray > 0`), await ev(`return 'скорость ' + d.car.vf.toFixed(1) + ', брызг ' + (d.dfx.count.spray || 0)`));
await ev(`d.G.auto = false; d.orders.cancel(); d.H.setting('quality', d.S.set.quality = 'low'); d.sim(0.2);`); await frames(page, 3);
ok('дождь на слабой графике — без луж и отражений', await ev(`return d.U.uWetQ.value === 0 && !d.engine.post.on && d.engine.scene.getObjectByName('rain').material.uniforms.uLayers.value === 2`));
await ev(`d.H.setting('quality', d.S.set.quality = 'high'); d.rain(null); d.weather.rain = 0.9; d.S.set.rain = false; d.H.setting('rain', false); d.sim(9);`); await frames(page, 3);
ok('дождь выключается в настройках', await ev(`const w = d.weather; return !w.on && w.rain === 0 && d.U.uRain.value === 0 && !d.engine.scene.getObjectByName('rain').visible && !d.orders.rain`));
await ev(`d.S.set.rain = true; d.H.setting('rain', true); const w = d.weather; w.wet = 0; w.raining = false; w.left = 2; w.events.length = 0; d.sim(16);`); await frames(page, 3);
ok('дождь приходит сам и сообщает об этом', await ev(`const w = d.weather; return w.on && w.raining && w.rain > 0.5 && w.wet > 0.5 && d.orders.rain === true`) && /дожд/i.test(await ev(`return document.querySelector('#toast').textContent`)), await ev(`const w = d.weather; return 'дождь ' + w.rain.toFixed(2) + ', мокро ' + w.wet.toFixed(2) + ', подсказка «' + document.querySelector('#toast').textContent + '»'`));
await ev(`const w = d.weather; w.raining = false; w.left = 1e6; w.rain = 0; w.wet = 0; d.sim(0.2);`); await frames(page, 2);
// 7д. пассажиры с характером: виды заказов, реплики текстом и голосом, оценка поездки, рейтинг водителя
const keep5 = await ev(`return JSON.stringify({ money: d.S.money, stats: d.S.stats })`); // проверки ниже платят за поездки — потом деньги и счёт поездок вернутся
ok('виды пассажиров: все встречаются, VIP — только при хорошем рейтинге', await ev(`const R = d.orders.R, c = {}, lo = {}; for (let i = 0; i < 3000; i++) { const k = d.pickKind(R, 4.7, d.pois[i % d.pois.length]); c[k] = (c[k] || 0) + 1; const q = d.pickKind(R, 4.2, d.pois[i % d.pois.length]); lo[q] = (lo[q] || 0) + 1; }
  return ['normal', 'rush', 'tourist', 'vip', 'fragile'].every(k => c[k] > 150) && c.normal > c.rush && !lo.vip && lo.rush > 300`));
const kd = await ev(`const o = d.orders, out = {}; if (o.state !== 'free') o.cancel(); o.rain = false;
  for (const k of ['rush', 'tourist', 'vip', 'fragile', 'normal']) { o.forceKind = k; o.makeOffer(); const f = o.offer, K = d.KINDS[k], base = (5 + 12.5 * f.len * 0.0025) * (1 + 0.2 * (f.n - 1));
    out[k] = f.kind === k && f.fare === Math.round(base * (K.fareK || 1)) && Math.abs(f.par - (f.len / 9.2 + 12) * (K.parK || 1)) < 1e-6 && (!K.n || (f.n >= K.n[0] && f.n <= K.n[1])) && (!K.lug || f.lug) && !((k === 'rush' || k === 'vip') && f.lug)
      && (k === 'normal' ? document.querySelector('#of-kind').classList.contains('hide') : document.querySelector('#of-kind b').textContent === K.name && document.querySelector('#of-kind').classList.contains('k-' + k)); o.decline(); }
  o.forceKind = null; o.next = 1e9; return out`);
ok('заказ каждого вида: тариф, время, число людей, пометка на карточке', Object.values(kd).every(Boolean), JSON.stringify(kd));
const cast = await ev(`const o = d.orders, P = d.people, out = {}; for (const [k, id] of [['rush', 'pd-suit'], ['tourist', 'pd-tourist'], ['vip', 'pd-lady'], ['fragile', 'pd-vendor']]) { d.order('market', 'club', 1, false, k); o.accept(); const p = o.pax[0]; out[k] = !!p && (!P.folk || P.typeOf(p).id === id) && (k !== 'fragile' || (p.look.bag === 'suitcase' && o.order.lug)) && o.order.female === (k === 'vip'); o.cancel(); } o.next = 1e9; return out`);
ok('особого пассажира видно по облику: костюм, турист, дама, продавец с коробкой', Object.values(cast).every(Boolean), JSON.stringify(cast));
await ev(`d.tp('market'); d.ride('market', 'club', 1, false, 'vip'); d.sim(1.2);`); await frames(page, 4);
ok('в пути пассажир здоровается: облачко над машиной и голос', await ev(`const o = d.orders, L = o.lastLine, say = document.querySelector('#say'); return !!L && L.id === 'vip_hello' && L.text === d.LINES.vip.hello[0] && !say.classList.contains('hide') && document.querySelector('#say-t').textContent === L.text && say.style.transform.includes('translate') && document.querySelector('#st-text').textContent === 'VIP'`), await ev(`return (d.orders.lastLine || {}).id + ' · «' + document.querySelector('#say-t').textContent + '»'`));
await page.waitForFunction(() => window.__dbg.sound.vbank || !window.__dbg.sound.ctx, null, { timeout: 30000 }).catch(() => {});
ok('голоса: дорожка загружена, все реплики размечены и звучат', await ev(`const s = d.sound, M = d.voiceMan, ids = []; for (const set in d.LINES) for (const key in d.LINES[set]) d.LINES[set][key].forEach((t, i) => ids.push(set + '_' + key + (i ? i + 1 : '')));
  const n0 = s.voiced || 0; const played = !s.ctx || (s.voice('f_good') && s.voiced === n0 + 1 && s.lastVoice === 'f_good'); return ids.length === 31 && !!M && ids.every(id => M.lines[id] && M.lines[id][1] > 0.8 && M.lines[id][1] < 3.2 && M.lines[id][2] > 0.3) && (!s.ctx || !!s.vbank) && played`), await ev(`return 'реплик ' + Object.keys((d.voiceMan || { lines: {} }).lines).length + ', дорожка ' + !!d.sound.vbank + ', звук ' + !!d.sound.ctx`));
ok('удар и рывок: VIP недоволен, обычному пассажиру рывок не в счёт', await ev(`const o = d.orders; o.sayCd = 0; o.crash(5); const a = o.order.crashes === 1 && o.lastLine.id === 'vip_crash'; o.order.joltCd = 0; o.jolt(6); const b = o.order.jolts === 1; o.jolt(6); const c = o.order.jolts === 1; o.cancel();
  d.ride('market', 'club', 1, false, 'normal'); o.jolt(6); const e = o.order.jolts === 0; o.cancel(); o.next = 1e9; return a && b && c && e`));
ok('хрупкий груз: удары мнут торт, вычет и оценка — по тому, что уцелело', await ev(`const o = d.orders; d.ride('market', 'club', 1, false, 'fragile'); o.sayCd = 0; o.crash(5); const a = o.order.cargo === 4; o.order.joltCd = 0; o.jolt(6); const b = o.order.cargo === 3 && /Торт помят: цел на 3 из 5/.test(document.querySelector('#toast').textContent);
  o.order.time = 20; const fare = o.order.fare, m0 = d.S.money; o.pay(); const r = o.result; const ok = a && b && r.cut === Math.round(fare * 0.24) && r.tip === 0 && r.stars === 3 && r.total === fare - r.cut && d.S.money === m0 + r.total && r.line === d.LINES.fragile.bad[0]; o.finish(); o.next = 1e9; return ok`));
ok('оценка поездки: спешащему — надбавка или ничего, туристу — двойные чаевые, VIP не прощает удар', await ev(`const T = d.rateTrip, b = { fare: 20, time: 30, par: 40, crashes: 0, scares: 0, jolts: 0, cargo: 5 };
  const n = T({ ...b, kind: 'normal' }, 0, 4.7), r1 = T({ ...b, kind: 'rush' }, 0, 4.7), r2 = T({ ...b, kind: 'rush', time: 44 }, 0, 4.7), t = T({ ...b, kind: 'tourist', time: 90 }, 0, 4.7), v = T({ ...b, kind: 'vip', crashes: 1 }, 0, 4.7), f = T({ ...b, kind: 'fragile' }, 0, 4.7), lo = T({ ...b, kind: 'normal' }, 0, 3.7);
  return n.tip === 4 && n.stars === 5 && r1.bonus === 6 && r1.stars === 5 && r2.bonus === 0 && r2.tip === 0 && r2.stars === 3 && !r2.good && t.tip === 8 && t.stars === 5 && v.tip === 0 && v.stars === 3 && f.tip === 6 && f.cut === 0 && lo.tip < n.tip`));
const rt = await ev(`const o = d.orders, S = d.S; S.stats.rating = 4.7; d.ride('market', 'club', 1, false, 'rush'); o.order.time = 10; o.sayCd = 0; o.pay(); const up = S.stats.rating; const card = document.querySelector('#dn-rate').textContent + '|' + document.querySelectorAll('#dn-stars i:not(.off)').length + '|' + document.querySelector('#dn-quote').textContent + '|' + document.querySelector('#dn-extra-t').textContent + ' ' + document.querySelector('#dn-extra').textContent; o.finish();
  d.ride('market', 'club', 1, false, 'vip'); o.order.crashes = 2; o.order.time = 10; o.pay(); const dn = S.stats.rating; o.finish(); o.next = 1e9; d.sim(0.3); return { up, dn, card, rated: S.stats.rated }`); await frames(page, 3);
ok('рейтинг водителя растёт и падает, виден на карточке итога и в строке состояния', rt.up === 4.73 && rt.dn === 4.36 && /Рейтинг ★ 4,7/.test(rt.card) && /\|5\|«Успели! Спасибо вам!»\|За скорость \+\$/.test(rt.card) && /★ 4,4/.test(await ev(`return document.querySelector('#st-sub').textContent`)), JSON.stringify(rt));
await ev(`const k = ${keep5}; d.S.money = k.money; Object.assign(d.S.stats, k.stats); d.S.stats.rating = 4.7; d.S.stats.rated = 0; d.ui.setMoney(d.S.money, false); d.H.setting('rain', true); d.sim(0.2);`); await frames(page, 2);
// 8. сохранение переживает перезагрузку
// сторож тишины: плеер «играет», но звука нет — игра сама уходит на музыку из кода
await ev(`const s = d.sound; s.mprobe.getFloatTimeDomainData = (b) => b.fill(0); s.scene = null; s.setScene('menu');`);
await page.waitForFunction(() => !window.__dbg.sound.recMusic, null, { timeout: 30000 }).catch(() => {});
ok('плеер молчит — включается музыка из кода', await ev(`return d.sound.recMusic === false && d.sound.viaBlob === true`));
await page.waitForTimeout(400); const errs1 = page.logs.slice(); await page.close(); page = await mk();
ok('сохранение загружено', await ev(`return d.S.money === 40 && d.S.car === 'marina' && d.S.up.marina.tires === 1 && d.S.stats.trips === 1 && d.S.set.mapRot === true`));
ok('в меню «Продолжить»', await ev(`return document.querySelector('#m-play').textContent`) === 'Продолжить');
await page.click('#m-play'); await frames(page, 2);
ok('справка второй раз не показывается', await ev(`return d.G.state`) === 'play');
const errs2 = page.logs.slice(); await page.close();

// 9. телефон: сенсорный стик ведёт машину
const tctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
page = await tctx.newPage(); page.logs = []; page.on('pageerror', e => page.logs.push('pageerror: ' + e.message));
await page.goto(URL0); await page.waitForFunction(() => window.__dbg && window.__dbg.G.state === 'menu', null, { timeout: 180000 });
await page.tap('#m-play'); await frames(page, 2); await page.tap('[data-a="helpok"]'); await frames(page, 2);
ok('телефон: сенсорный интерфейс включён', await ev(`return document.querySelector('#ui').classList.contains('touch') && getComputedStyle(document.querySelector('#touch')).display !== 'none'`));
await page.waitForFunction(() => window.__dbg.G.modelsDone, null, { timeout: 60000 }).catch(() => {});
ok('телефон: текстуры зданий вдвое меньше', await ev(`const m = d.model('lm-rio'); return !!m && m.tex.image.width === 512 && d.world.sites.every(x => x.mesh)`), await ev(`const m = d.model('lm-rio'); return m ? String(m.tex.image.width) : 'нет модели'`));
await page.waitForFunction(() => window.__dbg.people.folk, null, { timeout: 30000 }).catch(() => {});
ok('телефон: текстуры людей вдвое меньше', await ev(`const T = d.people.types[0]; return !!T && T.mat.map.image.width === 256`));
await ev(`d.engine.setQuality('low'); d.orders.next = 999; d.car.place(0, 38, 0);`);
const client = await tctx.newCDPSession(page);
await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 150, y: 280, id: 1 }] });
await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 230, y: 280, id: 1 }] });
await frames(page, 2);
const s1 = await ev(`d.sim(3.5); return { a: d.car.a, v: d.car.speed, on: d.input.stick.on }`);
await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
ok('стик: тянем вправо — машина едет вправо по экрану', s1.on && s1.v > 4 && Math.abs(s1.a - 2.146) < 0.3, `курс ${s1.a.toFixed(2)} (цель 2,15), ${s1.v.toFixed(1)} м/с`);
await frames(page, 2);
ok('стик отпущен', await ev(`return d.input.stick.on`) === false);
await ev(`d.order('pier', 'rio')`); await frames(page, 2); await page.tap('#of-btn'); await frames(page, 2);
ok('телефон: заказ принимается касанием', await ev(`return d.orders.state`) === 'toPickup');
await page.tap('#btn-pause'); await frames(page, 2);
ok('телефон: кнопка паузы', await ev(`return d.G.state`) === 'pause');
await page.tap('#s-pause [data-a="resume"]'); await frames(page, 2);
await ev(`d.orders.cancel(); d.orders.next = 999; d.tp('dealer'); d.sim(0.4);`); await frames(page, 3);
ok('телефон: у автосалона появляется кнопка «Войти»', await ev(`const h = document.querySelector('#hint'); return !h.classList.contains('hide') && getComputedStyle(h).display !== 'none' && /Автосалон/.test(h.textContent)`));
await page.tap('#hint'); await frames(page, 3);
ok('телефон: «Войти» открывает магазин', await ev(`return d.G.state`) === 'shop');
const errs3 = page.logs.slice();

// 10. модели не пришли (нет сети) — игра идёт на машинах из кода
const fctx = await b.newContext({ viewport: { width: 960, height: 540 } });
await fctx.route('**/models/**', r => r.abort()); await fctx.route('**/audio/**', r => r.abort());
page = await fctx.newPage(); page.logs = []; page.on('pageerror', e => page.logs.push('pageerror: ' + e.message));
await page.goto(URL0); await page.waitForFunction(() => window.__dbg && window.__dbg.G.state === 'menu', null, { timeout: 180000 });
ok('без моделей: игра запускается на машинах из кода', await ev(`return d.car.model === null && d.car.wheels.length === 4 && d.traffic.protos.every(p => !p.model)`));
await page.waitForFunction(() => window.__dbg.G.modelsDone, null, { timeout: 30000 }).catch(() => {});
ok('без моделей: на местах зданий стоят заглушки', await ev(`const s = d.world.sites; return s.length === 17 && s.every(x => x.ph && !x.mesh && x.ph.parent === d.world.group)`));
ok('без моделей: люди — фигурки из частей', await ev(`const P = d.people; return !P.folk && P.types.length === 0 && P.m.torso.visible`));
ok('без моделей: в машинах никого, игра идёт', await ev(`return d.car.seats === null && d.car.seat(0) === null && d.traffic.cars.every(c => !c.seats)`));
await page.click('#m-play'); await frames(page, 2); await page.click('[data-a="helpok"]'); await frames(page, 2);
await page.keyboard.down('KeyW'); await ev(`d.sim(1.5)`); await page.keyboard.up('KeyW');
await frames(page, 2);
ok('без записей: играет синтез', await ev(`const s = d.sound; s.play('cash'); s.play('door_open'); s.play('upgrade'); return !s.bank && !s.L.engine_run && s.eg.gain.value > 0.005`), await ev(`return 'мотор-синтез ' + d.sound.eg.gain.value.toFixed(3) + ', записанная музыка: ' + d.sound.recMusic`));
ok('без моделей: машина едет, магазин открывается', await ev(`const v = d.car.speed; d.H.pause(); d.H.shop(); return v > 5 && d.G.state === 'shop'`), page.logs.join(' ; '));
errs3.push(...page.logs);
await b.close();
// страж выпуска: в игру должны уйти настоящие записи, а не заглушки для проверок
const man = JSON.parse((await import('node:fs')).readFileSync(new URL('../assets/audio/manifest.json', import.meta.url), 'utf8'));
ok('звук — настоящие записи, не заглушки', !man.fake, 'в assets/audio лежат заглушки: нужны записи в art/audio/raw и python3 tools/audio.py build');
const errs = [...errs1, ...errs2, ...errs3].filter(l => !l.includes('GPU stall'));
ok('в консоли нет ошибок', errs.length === 0, errs.slice(0, 3).join(' ; '));
console.log(res.join('\n')); console.log(fail ? `\nСбоев: ${fail}` : `\nВсе ${res.length} проверок пройдены`);
process.exit(fail ? 1 : 0);
