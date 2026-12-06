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
const d6 = (t) => t === 'красный свет, авария, опасная езда у пешехода'; // квитанция называет каждое нарушение один раз

// 1. меню и справка
ok('меню открылось', await ev(`return d.G.state === 'menu' && document.querySelector('#s-menu').classList.contains('on')`));
await page.click('#m-play'); await frames(page, 2);
ok('первый запуск показывает справку', await ev(`return d.G.state`) === 'help');
await page.click('[data-a="helpok"]'); await frames(page, 2);
ok('после справки идёт игра', await ev(`return d.G.state`) === 'play');
ok('новая игра: первый уровень, опыта нет, на сегодня три задания', await ev(`const D = d.S.daily, t = new Date(), day = t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0') + '-' + String(t.getDate()).padStart(2, '0'); return d.S.xp === 0 && d.career.lvl === 1 && !!D && D.day === day && D.tasks.length === 3 && !D.bonus && D.streak === 0`));
await ev(`d.engine.setQuality('low'); d.S.set.quality = 'low'; d.orders.next = 999; d.weather.left = 900;`); // первый дождь отодвинут: сколько игрового времени уйдёт до проверок погоды, зависит от светофоров
// развитие и зоны спроса в общих проверках выключены (у них свой раздел 7ж): уровень 4 — открыты все районы и все виды пассажиров, а надбавок уровня ещё нет
await ev(`d.career.off = true; d.demand.off = true; d.S.xp = 300;`);

// 1б. модели машин из Tripo
await page.waitForFunction(() => window.__dbg.G.modelsDone, null, { timeout: 60000 });
ok('модели такси загружены', await ev(`return ['taxi-palma', 'taxi-marina', 'taxi-costa'].every(k => d.model(k) && d.model(k).geo.index.count > 9000)`));
ok('машина игрока — модель из Tripo', await ev(`return d.car.model`) === 'taxi-palma');
ok('знаковые места: модели зданий встали вместо заглушек', await ev(`const s = d.world.sites; return s.length === 19 && s.every(x => x.mesh && !x.ph && x.mesh.parent === d.world.group && x.mesh.geometry.index.count > 30000)`), await ev(`return JSON.stringify(d.world.sites.map(x => [x.id, !!x.mesh, !!x.ph]))`));
ok('стены модели — препятствие, вход — у остановки', await ev(`const s = d.world.sites.find(x => x.id === 'lm-rio'), p = d.poiById('rio'), r = s.rect; const hit = d.queryColliders((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, 4, []).some(c => c.tag === 'b' && Math.abs(c.x0 - r[0]) < 0.01 && Math.abs(c.z1 - r[3]) < 0.01); return hit && Math.abs((r[0] + r[2]) / 2 - p.stop.x) < 0.5 && r[3] < p.stop.z && p.stop.z - r[3] < 8`));
await page.waitForFunction(() => window.__dbg.G.aoN >= 2, null, { timeout: 20000 }).catch(() => {});
ok('тени в углах пересняты с моделями зданий', await ev(`return d.G.aoN >= 2 && !!d.G.ao && d.U.uAo.value === d.G.ao.rt.texture`), 'съёмок: ' + await ev(`return d.G.aoN || 1`));
ok('у каждого адреса города своя модель (у двух заправок — одна на двоих)', await ev(`const have = new Set(d.world.sites.map(x => x.meta.poi)); return d.pois.length === 18 && d.pois.every(p => have.has(p.model || p.id)) && d.world.sites.filter(x => x.id === 'lm-gas').length === 2`), await ev(`const have = new Set(d.world.sites.map(x => x.meta.poi)); return d.pois.filter(p => !have.has(p.model || p.id)).map(p => p.id).join(',')`));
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
await ev(`d.orders.cancel && d.orders.state !== 'free' && d.orders.cancel(); d.orders.next = 999; d.tp('dealer'); d.sim(0.5);
  { const q = d.sound; if (q.mel && q.tm && q.mel.currentTime > q.tm.end - 18) q.mel.currentTime = 12; }`); await frames(page, 2); // тема радио почти доиграла — отматываем: у самого конца игра честно начнёт следующую, а проверяем мы продолжение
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
ok('пассажиры после посадки сидят в салоне', await ev(`const o = d.orders; return o.state === 'ride' && o.pax.length === 2 && o.pax.every(p => p.inCar && !p.vis && p.ride && p.ride.host === d.car && d.car.seat(p.ride.i)) && o.pax[0].ride.i === 2 && o.pax[1].ride.i === 3`) && await ev(`return !d.people.folk || d.people.shownPax === 2`), 'в кадре было ' + shownA + ', стало ' + await ev(`return d.people.shown + ', из них пассажиров в салоне ' + d.people.shownPax`)); // прохожие за это время входят в кадр и выходят — считаем самих пассажиров
await ev(`d.orders.cancel(); d.sim(0.2);`); await frames(page, 2); void shown0;
// 7г. погода: дождь приходит сам; мокрая дорога, лужи с отражениями, зонты, брызги, тариф; в настройках выключается
ok('погода: дождь по расписанию, пока сухо', await ev(`const w = d.weather; return w.on && w.force == null && w.rain === 0 && w.wet === 0 && w.left > 0 && d.S.set.rain === true && !d.engine.scene.getObjectByName('rain').visible`));
await ev(`d.tp('market'); d.rain(0.9); d.sim(0.4);`); await frames(page, 4);
ok('дождь: струи, мокрая земля, свет тусклее, тени мягче', await ev(`const e = d.engine; return d.U.uRain.value > 0.8 && d.U.uWet.value > 0.9 && e.scene.getObjectByName('rain').visible && e.rain > 0.8 && e.sun.shadow.intensity < 0.6 && d.world.mats.road.customProgramCacheKey().includes('w1') && d.world.mats.tile.customProgramCacheKey().includes('w2')`));
ok('дождь: лужи с отражениями (высокая графика)', await ev(`const p = d.engine.post; return p.on ? d.U.uWetQ.value === 3 && !!p.rt.depthTexture && p.mOut.uniforms.uRefl.value === 1 && p.mOut.uniforms.uRefK.value > 5 : d.U.uWetQ.value <= 1`), await ev(`const p = d.engine.post; return 'обработка ' + p.on + ', глубина ' + p.depthOk + ', уровень ' + d.U.uWetQ.value`));
ok('дождь: прохожие под зонтами, на пляже не загорают', await ev(`const P = d.people; return !P.folk || (P.umbOn && P.m.umb.visible && P.rain > 0.8)`));
ok('дождь: дорога скользкая, тариф на четверть выше', await ev(`const o = d.orders; if (o.state !== 'free') o.cancel(); const m = []; for (let i = 0; i < 6; i++) { o.rain = i % 2 === 0; o.makeOffer(); const f = o.offer; m.push(f.rain === o.rain && f.fare === Math.round((5 + 12.5 * f.len * 0.0025) * (1 + 0.2 * (f.n - 1)) * (o.rain ? 1.25 : 1) * (d.KINDS[f.kind].fareK || 1) * (f.night ? 1.2 : 1) * (f.hot || 1))); o.decline(); } o.next = 1e9; return d.car.wet > 0.9 && m.every(Boolean)`));
// первые секунды автопилот разворачивается через тротуар — там брызг нет, а на первом же перекрёстке может ждать зелёного.
// Брызги рисуются только в настоящих кадрах, поэтому сперва доводим машину до ровного хода по дороге без красного впереди
await page.waitForFunction(() => { const s = window.__dbg.sound; return s.L.rain && s.L.wet; }, null, { timeout: 30000 }).catch(() => {});
await ev(`d.G.auto = true; d.ride('market', 'rio', 1, false); d.sim(6); for (let i = 0; i < 100 && d.orders.state === 'ride'; i++) { const c = d.car, sg = d.signals.ahead(c.x, c.z, Math.sin(c.a), Math.cos(c.a), 50);
  if (c.vf > 7 && !c.onWalk && d.surfaceR(c.x, c.z) === 'road' && !(sg && sg.state !== 'g')) break; d.sim(0.5); }`);
// шелест шин по мокрой дороге слышен, пока машина едет: берём наибольшую громкость за дюжину кадров
const wetSnd = await page.evaluate(() => new Promise(res => { let n = 0, m = -1, r = -1; const f = () => { const s = window.__dbg.sound; if (s.L.wet) m = Math.max(m, s.L.wet.g.gain.value); if (s.L.rain) r = Math.max(r, s.L.rain.g.gain.value); if (++n < 12) requestAnimationFrame(f); else res({ wet: +m.toFixed(3), rain: +r.toFixed(3), ask: +window.__dbg.sound.wetK.toFixed(2) }); }; requestAnimationFrame(f); }));
ok('дождь: из-под колёс летят брызги', await ev(`return d.dfx.count.spray > 0`), await ev(`return 'скорость ' + d.car.vf.toFixed(1) + ', брызг ' + (d.dfx.count.spray || 0)`));
ok('дождь слышно: запись шума дождя и шелест шин по мокрой дороге', wetSnd.rain > 0.3 && wetSnd.wet > 0.02, JSON.stringify(wetSnd));
ok('гроза: в сильный дождь время от времени гремит гром', await ev(`const w = d.weather; w.thunder = 0.2; w.events.length = 0; d.sim(0.5); window.__th = { ev: w.events.filter(e => e === 'thunder').length, next: +w.thunder.toFixed(1), n0: d.sound.plays.thunder || 0 }; return window.__th.ev === 1 && w.thunder > 15 && w.thunder < 47`)
  && (await frames(page, 3), await ev(`return (d.sound.plays.thunder || 0) === window.__th.n0 + 1 && d.weather.events.length === 0`)), await ev(`return JSON.stringify(window.__th) + ', сыграно ' + (d.sound.plays.thunder || 0)`));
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
    out[k] = f.kind === k && f.fare === Math.round(base * (K.fareK || 1) * (f.night ? 1.2 : 1) * (f.hot || 1)) && Math.abs(f.par - (f.len / 9.2 + 12 + 4.5 * f.sig) * (K.parK || 1)) < 1e-6 && f.sig >= 0 && !f.from.svc && !f.to.svc && (!K.n || (f.n >= K.n[0] && f.n <= K.n[1])) && (!K.lug || f.lug) && !((k === 'rush' || k === 'vip') && f.lug)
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
// 7е. город с правилами: светофоры, полиция и штрафы, топливо и заправки, платный ремонт
await page.waitForFunction(() => { const s = window.__dbg.sound; return s.L.siren && s.L.pump && s.vbank; }, null, { timeout: 30000 }).catch(() => {});
const keep6 = await ev(`d.sound.plays = {}; return JSON.stringify({ money: d.S.money, stats: d.S.stats, fuel: d.S.fuel, dents: d.S.dents })`); // проверки ниже платят штрафы и жгут бензин — потом вернём как было
await ev(`if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9; d.G.auto = false; d.rain(0); d.car.repair(); d.S.dents[d.S.car] = []; d.S.fuel[d.S.car] = d.CARS[d.S.car].tank; d.police.reset(); d.police.cool = 0; d.S.money = 300;
  window.__inp = { thr: 0, steer: 0, hand: false, abs: null }; d.input.poll = () => window.__inp;
  const cops = () => d.traffic.cars.filter(q => q.cop);
  // патрульную машину k — на ребро e, в s метрах от узла from
  window.__cop = (k, e, from, s) => { const c = cops()[k], T = d.nodes[c.to]; if (T.lock === c) T.lock = null; d.traffic.setHot(c, false); c.e = e; c.from = from; c.to = e.a === from ? e.b : e.a; c.s = s; c.st = 'edge'; c.turn = null; c.next = null; c.hold = null; c.rel = null; c.lane = 0; c.v = 0; c.bumped = 0; d.traffic.place(c); c.a = Math.atan2(c.fx, c.fz); return c; };
  window.__far = () => { const e = d.edges.find(q => q.kind === 'v' && q.vi === 7); cops().forEach((c, k) => window.__cop(k, e, e.a, 18 + k * 14)); };
  window.__sig = (n, kind, col) => { const S = d.signals; S.time = n.sig.off + ({ h: { g: 2, y: 9, r: 12 }, v: { g: 12, y: 19, r: 2 } })[kind][col]; S.phase(); S.paint(); };
  window.__n22 = d.signals.list.find(q => q.i === 2 && q.j === 2); window.__eW = d.edges.find(q => q.kind === 'h' && q.hj === 2 && d.nodes[q.b] === window.__n22);
  window.__noFoot = () => { d.police.foot = []; d.police.footT = 1e9; };
  // к перекрёстку с запада на красный, полный газ, пока не случится dn или не выйдет время
  // в сценах с полицией и топливом обычные машины для такси — призраки: иначе исход зависит от того, кто случайно окажется на пути
  window.__runRed = (cop) => { const n = window.__n22; d.traffic.ghost = true; window.__far(); if (cop) window.__cop(0, window.__eW, window.__eW.a, window.__eW.len - 45); d.police.reset(); d.police.cool = 0; d.police.last = {}; d.car.place(n.x - 34, n.z + 1.6, Math.PI / 2); window.__inp = { thr: 1, steer: 0, hand: false, abs: null };
    for (let i = 0; i < 130 && d.police.state === 'calm' && d.car.x < n.x + 12; i++) { window.__sig(n, 'h', 'r'); d.sim(1 / 30); } };
  window.__halt = () => { window.__inp = { thr: -1, steer: 0, hand: false, abs: null }; d.sim(1.3); window.__inp = { thr: 0, steer: 0, hand: true, abs: null }; d.sim(1.6); window.__inp.hand = false; };`);
ok('светофоры: 12 перекрёстков, сигнал на каждом плече, двум улицам разом зелёный не горит', await ev(`const S = d.signals, n = S.list[0], t0 = S.time; let bad = 0, seq = '';
  // ровно один круг с начала зелёного у первого перекрёстка: откуда ни начни проверку, порядок сигналов выйдет один и тот же
  for (let i = 0; i < 400; i++) { S.time = n.sig.off + 0.02 + i * 0.05; S.phase(); for (const q of S.list) if (q.sig.h !== 'r' && q.sig.v !== 'r') bad++; const c = n.sig.h + n.sig.v; if (!seq.endsWith(c + ' ')) seq += c + ' '; }
  S.time = t0; S.phase(); for (const q of S.list) q.sig.dirty = true; S.paint();
  window.__sigSeq = seq + '· ' + [S.list.length, S.arms.length, S.heads.length, S.lamp.count, S.strip.count, bad].join('/');
  return S.list.length === 12 && S.arms.length === 48 && S.heads.length === 64 && S.lamp.count === 192 && S.strip.count === 48 && bad === 0 && S.list.every(q => q.out.length === 4) && seq === 'gr yr rg ry '`), await ev(`return window.__sigSeq`));
const fl = await ev(`const T = d.traffic; let red = 0, grn = 0; d.car.place(37, -2, 0); window.__far();
  for (let i = 0; i < 30 * 70; i++) { const B = T.cars.map(c => ({ st: c.st, to: c.to, kind: c.e.kind, s: c.s, e: c.e })); d.sim(1 / 30);
    T.cars.forEach((c, k) => { const b = B[k], n = d.nodes[b.to]; if (!n.sig || b.st !== 'edge' || c.cop) return; const line = b.e.len - ((b.kind === 'h' ? n.bx : n.bz) + 4.6 + 4.1) - c.len / 2;
      // красным считается проезд стоп-линии, когда красный горит уже дольше полсекунды: кто был у самой линии в миг смены сигнала, тот проезжает
      if (b.s < line && (c.st === 'turn' || (c.e === b.e && c.s >= line))) { if (n.sig[b.kind] === 'r' && (b.kind === 'h' ? n.sig.hRed : n.sig.vRed) > 0.5) red++; else grn++; } }); }
  return { red, grn, idle: Math.round(Math.max(...T.cars.map(c => c.idle || 0))) }`);
ok('поток: на красный стоит, на зелёный едет, заторов нет', fl.red === 0 && fl.grn >= 10 && fl.idle < 45, JSON.stringify(fl));
const apr = await ev(`const n = window.__n22, c = d.car, line = n.x - (n.bx + 4.6 + 4.1); window.__far(); d.police.reset();
  c.place(n.x - 62, n.z + 1.6, Math.PI / 2); d.pilot.nav = { pts: [[c.x, c.z], [n.x + 70, n.z + 1.6]], len: 132 };
  const run = (sec, col) => { for (let i = 0; i < 60 * sec; i++) { window.__sig(n, 'h', col); d.pilot.nav.pts[0] = [c.x, c.z]; d.pilot.nav.len = n.x + 70 - c.x; c.update(1 / 60, d.pilot.input(1 / 60), []); } };
  run(10, 'r'); const nose = c.x + c.len / 2, v = c.speed; run(4, 'g'); d.pilot.nav = null;
  return { gap: +(line - nose).toFixed(2), v: +v.toFixed(2), went: +(c.x - (nose - c.len / 2)).toFixed(1) }`);
ok('автопилот из проверок встаёт у стоп-линии на красный и едет на зелёный', apr.gap > 0 && apr.gap < 2.5 && apr.v < 0.2 && apr.went > 8, JSON.stringify(apr));
ok('пешеходные переходы у светофоров знают свой узел и улицу', await ev(`const L = d.peds.paths.flatMap(p => p.links); return L.length > 40 && L.every(l => l.node && (l.kind === 'h' || l.kind === 'v')) && L.filter(l => l.node.sig).length > 20 && d.peds.signals === d.signals`));
ok('патруль: три машины в потоке, модель из Tripo, мигалка молчит', await ev(`const c = d.traffic.cars.filter(q => q.cop), m = d.model('traffic-police'); return c.length === 3 && !!m && c.every(q => q.mesh.geometry === m.geo && q.bar && !q.bar.visible && !q.hot)`));
// красный свет при патруле: требование остановиться → встал → квитанция
const rA = await ev(`const m0 = d.S.money, r0 = d.S.stats.rating, t0 = d.S.stats.tickets; window.__runRed(true); const cop = d.traffic.cars.filter(q => q.cop)[0];
  const a = { st: d.police.state, hot: cop.hot, reds: d.police.reds, voice: d.sound.lastVoice }; d.sim(0.4); return { a, m0, r0, t0 };`);
await frames(page, 3);
const rA2 = await ev(`const cop = d.traffic.cars.filter(q => q.cop)[0], w = document.querySelector('#wanted'), hud = { banner: !w.classList.contains('hide') && document.querySelector('#wn-t').textContent, badge: document.querySelector('#cop').className, bar: cop.bar.visible };
  window.__halt(); const t = d.police.lastTicket; return { hud, st: d.police.state, money: d.S.money, rating: d.S.stats.rating, tickets: d.S.stats.tickets, t, hot: cop.hot, toast: document.querySelector('#toast').textContent, cls: document.querySelector('#toast').className, voice: d.sound.lastVoice, snd: d.sound.plays.ticket || 0 };`);
ok('проезд на красный при патруле: «остановитесь», мигалка и значок', rA.a.st === 'stop' && rA.a.hot && rA.a.reds >= 1 && rA2.hud.banner === 'Полиция: остановитесь!' && rA2.hud.badge.includes('hot') && rA2.hud.bar, JSON.stringify([rA.a, rA2.hud]));
ok('остановился — штраф $12, рейтинг чуть ниже, патруль успокоился', rA2.st === 'calm' && rA2.money === rA.m0 - 12 && rA2.t.sum === 12 && !rA2.t.ran && rA2.t.by === 'car' && Math.abs(rA2.rating - (rA.r0 - 0.03)) < 1e-9 && rA2.tickets === rA.t0 + 1 && !rA2.hot && rA2.toast === 'Штраф $12: красный свет' && rA2.cls.includes('bad'), JSON.stringify(rA2));
ok('нет свидетелей — нет штрафа', await ev(`const m0 = d.S.money, r = d.police.reds; window.__noFoot(); window.__runRed(false); window.__inp.thr = 0; d.sim(0.5); return d.police.reds === r + 1 && d.police.state === 'calm' && d.S.money === m0 && !d.police.eye`));
const rC = await ev(`const m0 = d.S.money; window.__noFoot(); window.__runRed(true); d.police.last.red = 1e9; let t = 0; while (d.police.state === 'stop' && t < 13) { d.sim(0.25); t += 0.25; } const st = d.police.state, far = d.police.route; d.sim(3.4);`
  + ` return { m0, t, st, far: Math.round(far) };`);
await frames(page, 3);
const rC2 = await ev(`const banner = document.querySelector('#wn-t').textContent, S0 = d.sound, snd = { voice: S0.lastVoice, ask: +S0.sirenK.toFixed(2), gain: S0.L.siren ? +S0.L.siren.g.gain.value.toFixed(3) : -1 }; window.__snd6 = snd; d.police.report('crash'); d.sim(0.1); d.police.last = {}; d.police.report('crash'); d.police.last = {}; d.police.report('ped'); window.__halt(); const t = d.police.lastTicket; snd.after = S0.lastVoice; return { banner, st: d.police.state, money: d.S.money, t, snd };`);
ok('не остановился — через семь секунд погоня', rC.st === 'chase' && rC.t >= 6.5 && rC.t <= 8 && /^Погоня · до отрыва \d+ м$/.test(rC2.banner), JSON.stringify([rC, rC2.banner]));
ok('догнали: штраф вдвое, новые нарушения в ту же квитанцию, но не больше $60', rC2.st === 'calm' && rC2.t.ran && rC2.t.bill.join() === 'red,crash,crash,ped' && rC2.t.sum === 60 && rC2.money === rC.m0 - 60 && d6(rC2.t.text), JSON.stringify(rC2));
ok('оторвался от погони — штрафа нет', await ev(`const m0 = d.S.money, e0 = d.S.stats.escapes; window.__noFoot(); window.__runRed(true); d.police.set('chase'); d.car.place(300, 115.6, Math.PI / 2); window.__inp = { thr: 0.3, steer: 0, hand: false, abs: null };
  let t = 0; while (t < 12 && d.police.state !== 'calm') { d.sim(0.25); t += 0.25; } window.__inp.thr = 0; const cop = d.traffic.cars.filter(q => q.cop)[0];
  return d.police.state === 'calm' && d.S.stats.escapes === e0 + 1 && d.S.money === m0 && !cop.hot && !cop.bar.visible && document.querySelector('#toast').textContent === 'Оторвались от погони'`));
ok('постовой свистит и штрафует без погони', await ev(`d.police.footT = 0; d.sim(0.05); const f = d.police.foot.find(p => p.static) || d.police.foot[0]; if (!f) return false; window.__far(); d.police.reset(); d.police.cool = 0; d.police.last = {};
  d.car.place(f.x + 6, f.z + 7, 0); d.sim(0.05); const m0 = d.S.money, eye = d.police.eye, w0 = d.sound.plays.whistle || 0, seen = d.police.report('ped'), pend = !!d.police.pend, st = d.police.state; d.sim(1.6); const t = d.police.lastTicket;
  window.__snd6.whistle = (d.sound.plays.whistle || 0) - w0; window.__snd6.foot = d.sound.lastVoice;
  return d.police.foot.length >= 4 && eye && seen && pend && st === 'calm' && t.by === 'foot' && t.sum === 10 && d.S.money === m0 - 10`));
// топливо
const fu = await ev(`const E = d.CARS[d.S.car], c = d.car; window.__far(); d.police.reset(); d.police.on = false; d.S.fuel[d.S.car] = E.tank; c.place(-140, 39.6, Math.PI / 2); window.__inp = { thr: 1, steer: 0, hand: false, abs: null };
  const x0 = c.x; d.sim(6); const used = E.tank - d.S.fuel[d.S.car], dist = c.x - x0; window.__inp.thr = 0;
  d.S.fuel[d.S.car] = E.tank * 0.12; c.place(40, 39.6, Math.PI / 2); d.sim(0.6); const nav = d.G.nav && { id: d.G.nav.poi.id, len: Math.round(d.G.nav.route.len) }, toast = document.querySelector('#toast').textContent;
  return { used: +used.toFixed(3), dist: +dist.toFixed(1), min: +(dist * E.tank / E.range).toFixed(3), max: +(dist * 1.4 * E.tank / E.range).toFixed(3), nav, toast }`);
await frames(page, 3);
ok('бензин уходит с дорогой и газом', fu.used > fu.min && fu.used <= fu.max * 1.02 && fu.dist > 40, JSON.stringify(fu));
ok('мало топлива: предупреждение, красный указатель, маршрут к ближней заправке', fu.nav && fu.nav.id === 'gas' && fu.nav.len > 30 && fu.toast.startsWith('Мало топлива') && await ev(`return document.querySelector('#fuel').classList.contains('low') && d.G.zoneP === d.poiById('gas')`), JSON.stringify(fu));
const gs = await ev(`const E = d.CARS[d.S.car], st = d.poiById('gas').stop; d.car.place(st.x, st.z, st.ang); d.S.money = 100; d.S.fuel[d.S.car] = E.tank * 0.25; window.__inp.thr = 0; d.sim(0.4); return { enter: d.G.enter && d.G.enter.id, need: Math.round(E.tank * 0.75 * 0.4) };`);
await frames(page, 3);
const gs2 = await ev(`const E = d.CARS[d.S.car], hint = document.querySelector('#hint').textContent; d.H.accept(); const on = !!d.G.fueling, Q = window.__snd6; Q.gas1 = d.sound.lastVoice; Q.pumpOn = d.sound.pumpOn; Q.nozzle = d.sound.plays.nozzle || 0; window.__inp.thr = 1; d.sim(0.6); const mid = d.S.fuel[d.S.car] / E.tank, x1 = d.car.speed; d.sim(4); window.__inp.thr = 0;
  Q.gas2 = d.sound.lastVoice; Q.pumpOff = !d.sound.pumpOn; Q.ding = d.sound.plays.pump_ding || 0;
  return { hint, on, mid: +mid.toFixed(2), held: x1 < 0.2, full: d.S.fuel[d.S.car] / E.tank > 0.97, money: d.S.money, toast: document.querySelector('#toast').textContent, done: !d.G.fueling };`);
ok('у колонки: подсказка с ценой, бак наполняется, деньги списаны', gs.enter === 'gas' && gs2.hint.includes('заправить: $' + gs.need) && gs2.on && gs2.mid > 0.26 && gs2.mid < 0.9 && gs2.held && gs2.done && gs2.money === 100 - gs.need && gs2.toast.startsWith('Залито '), JSON.stringify([gs, gs2]));
const tw = await ev(`const E = d.CARS[d.S.car], c = d.car; d.sim(4); d.ride('club', 'market', 1, false, 'normal'); c.place(-100, 39.6, Math.PI / 2); d.S.fuel[d.S.car] = 0.12; d.S.money = 50; const r0 = d.S.stats.rating, n0 = d.G.towed || 0; window.__inp = { thr: 1, steer: 0, hand: false, abs: null };
  d.sim(3); const dry = c.noFuel, v1 = c.speed; let t = 0; while (t < 30 && (d.G.towed || 0) === n0) { d.sim(0.25); t += 0.25; } window.__inp.thr = 0; const gp = d.pois.filter(p => p.func === 'fuel').some(p => Math.hypot(p.stop.x - c.x, p.stop.z - c.z) < 0.5);
  window.__snd6.stall = d.sound.plays.stall || 0; window.__snd6.tow = d.sound.plays.tow || 0;
  return { dry, v1: +v1.toFixed(1), t, gp, fuel: +(d.S.fuel[d.S.car] / E.tank).toFixed(2), money: d.S.money, os: d.orders.state, rating: d.S.stats.rating, r0, noFuel: c.noFuel, toast: document.querySelector('#toast').textContent };`);
ok('пустой бак: мотор глохнет, буксир везёт на заправку за $20, заказ сорван', tw.dry && tw.gp && tw.fuel === 0.18 && tw.money === 30 && tw.os === 'free' && tw.rating < tw.r0 && !tw.noFuel && tw.toast === 'Буксир до заправки: −$20', JSON.stringify(tw));
// ремонт
const rp = await ev(`const c = d.car, id = d.S.car; d.police.on = true; d.sim(4); c.repair(); d.S.dents[id] = []; const v0 = c.P.vmax; for (const [x, z] of [[0.9, 1.5], [-0.9, -1.2], [0.9, -0.3]]) c.dent({ x: c.x + x, z: c.z + z, nx: -Math.sign(x), nz: 0 }, 7); d.sim(0.1);
  const info = d.H.repairInfo(), saved = d.S.dents[id].length, slow = c.P.vmax / v0, o = { kind: 'normal', fare: 20, time: 10, par: 60, crashes: 0, scares: 0, jolts: 0, cargo: 5 }, tip0 = d.rateTrip(o, 0, 4.7).tip, tip1 = d.rateTrip({ ...o, dmg: c.damage }, 0, 4.7).tip;
  d.S.money = 10; d.H.garage(); const sel = d.ui.garSel, n = document.querySelectorAll('.g-item').length, b0 = document.querySelector('#g-btn').textContent; d.H.repair(); const poor = c.dents.length; d.S.money = 100; d.ui.renderGarage(); const b1 = document.querySelector('#g-btn').textContent; d.H.repair();
  const out = { info, saved, slow: +slow.toFixed(3), tip0, tip1, sel, n, b0, poor, b1, money: d.S.money, left: c.dents.length, savedAfter: d.S.dents[id].length, v: +(c.P.vmax / v0).toFixed(3), state: d.G.state, b2: document.querySelector('#g-btn').textContent }; window.__snd6.fix = d.sound.lastVoice; window.__snd6.repair = d.sound.plays.repair || 0; d.H.back(); return out;`);
ok('вмятины: машина медленнее, чаевых меньше, всё записано в сохранение', rp.info.n === 3 && rp.saved === 3 && rp.info.damage > 0.5 && Math.abs(rp.slow - (1 - 0.1 * rp.info.damage)) < 0.002 && rp.tip1 < rp.tip0 && rp.info.price === Math.round(8 + 44 * rp.info.damage), JSON.stringify(rp));
ok('гараж: ремонт платный — пятая строка, не хватает денег — не чинят, заплатил — кузов цел', rp.state === 'garage' && rp.sel === 'repair' && rp.n === 5 && rp.b0.includes('Нужно $' + rp.info.price) && rp.poor === 3 && rp.b1 === 'Починить за $' + rp.info.price && rp.money === 100 - rp.info.price && rp.left === 0 && rp.savedAfter === 0 && rp.v === 1 && rp.b2 === 'Чинить нечего', JSON.stringify(rp));
const s6 = await ev(`return window.__snd6`);
ok('голоса и звуки города с правилами: рупор патруля, сирена, свисток, квитанция, колонка, буксир, гайковёрт', /^cop_stop2?$/.test(rA.a.voice) && rA2.voice === 'cop_ticket' && rA2.snd >= 1 && s6.voice === 'cop_chase' && s6.ask >= 0.18 && s6.gain > 0.02 && s6.after === 'cop_run' && s6.whistle === 1 && s6.foot === 'cop_ticket'
  && s6.gas1 === 'gas_hello' && s6.pumpOn && s6.nozzle >= 1 && s6.gas2 === 'gas_done' && s6.pumpOff && s6.ding >= 1 && s6.stall >= 1 && s6.tow >= 1 && s6.fix === 'fix_done' && s6.repair === 1, JSON.stringify([rA.a.voice, rA2.voice, rA2.snd, s6]));
ok('заправки — не адреса для пассажиров', await ev(`const o = d.orders; let bad = 0; for (let i = 0; i < 120; i++) { o.makeOffer(); if (o.offer.from.svc || o.offer.to.svc) bad++; o.decline(); } o.next = 1e9; return bad === 0 && d.pois.filter(p => p.svc && p.func === 'fuel').length === 2`));
// 7ж. развитие: уровни и районы, задания дня, ночной тариф, зоны спроса
ok('уровни: пороги опыта и звания', await ev(`const L = d.levelOf; return L(0).lvl === 1 && L(59).lvl === 1 && L(60).lvl === 2 && L(159).lvl === 2 && L(160).lvl === 3 && L(300).lvl === 4 && L(300).cur === 0 && L(300).need === 180 && L(390).k === 0.5 && L(1e7).lvl === 20 && L(1e7).need === 0
  && d.titleOf(1) === 'Новичок' && d.titleOf(3) === 'Водитель' && d.titleOf(5) === 'Таксист' && d.titleOf(8) === 'Мастер' && d.titleOf(20) === 'Легенда Пальма-Бэй' && d.unlocksAt(3, d.career.cars).join('; ') === 'район «Восточный остров»; Marina S в автосалоне'`));
const gate = await ev(`const o = d.orders, C = ['hall', 'laundry', 'cafe', 'park', 'market', 'garage', 'dealer'], Hb = ['pier', 'marina', 'hotel', 'villa'], E = ['rio', 'casino', 'club', 'beach', 'light'], out = {};
  if (o.state !== 'free') o.cancel(); d.rain(0); d.S.stats.rating = 4.9; d.car.place(37, -2, 0);
  for (const [lvl, xp] of [[1, 0], [2, 60], [3, 160], [4, 300]]) { d.S.xp = xp; const q = { c: 0, h: 0, e: 0, fragile: 0, vip: 0 };
    for (let i = 0; i < 260; i++) { o.makeOffer(); const f = o.offer; for (const id of [f.from.id, f.to.id]) { if (C.includes(id)) q.c++; else if (Hb.includes(id)) q.h++; else if (E.includes(id)) q.e++; } if (f.kind === 'fragile') q.fragile++; if (f.kind === 'vip') q.vip++; o.decline(); }
    out[lvl] = q; }
  o.next = 1e9; d.S.xp = 300; d.S.stats.rating = 4.7; return out`);
ok('районы и особые пассажиры открываются с уровнем водителя', gate[1].c === 520 && gate[1].fragile === 0 && gate[1].vip === 0 && gate[2].h > 20 && gate[2].e === 0 && gate[2].fragile > 5 && gate[2].vip === 0 && gate[3].e > 20 && gate[3].vip === 0 && gate[4].vip > 3, JSON.stringify(gate));
const lv = await ev(`const o = d.orders, C = d.career; C.off = false; C.now = () => new Date(2020, 0, 1); d.S.xp = 50; d.S.daily = d.makeDaily('2020-01-01', 1, 4.7, null); d.ui.toastQ = []; d.ui.toastT = 0;
  const m0 = d.S.money; d.ride('market', 'laundry', 1, false, 'normal'); o.order.time = 20; o.pay(); const r = o.result, g = d.G.lastCareer;
  const card = { xp: document.querySelector('#dn-xp').textContent, lvl: document.querySelector('#dn-lvl').textContent, shown: !document.querySelector('#dn-lvl').classList.contains('hide') };
  const out = { xp: d.S.xp, want: 50 + d.tripXp(r), rxp: r.xp, lvls: g.levels.map(l => [l.lvl, l.pay, l.title, l.unlocks.join('; ')]), extra: d.S.money - m0 - r.total, card, toast: [document.querySelector('#toast').textContent, ...(d.ui.toastQ || []).map(q => q[0])].join(' | ') };
  o.finish(); return out`);
ok('поездка даёт опыт; новый уровень — премия, строка на карточке итога и подсказка, что открылось', lv.xp === lv.want && lv.rxp > 20 && lv.lvls.length === 1 && lv.lvls[0][0] === 2 && lv.lvls[0][1] === 40 && lv.extra === 40 && lv.card.xp === 'Опыт +' + lv.rxp && lv.card.shown && lv.card.lvl === 'Уровень 2 · Новичок+$40'
  && lv.toast.includes('Уровень 2 · Новичок. Открыто: район «Гавань», заказы «Хрупкий груз»'), JSON.stringify(lv));
const dl = await ev(`const o = d.orders, C = d.career, mk = (id, need, pay, x) => ({ id, text: 'Проверка ' + id, need, pay, xp: pay, have: 0, done: false, ...x });
  const a = d.makeDaily('2026-12-07', 1, 4.7, null), b = d.makeDaily('2026-12-07', 1, 4.7, null), hi = d.makeDaily('2026-12-08', 6, 4.9, { day: '2026-12-07', bonus: true, streak: 2 }), gap = d.makeDaily('2026-12-09', 6, 4.9, { day: '2026-12-07', bonus: true, streak: 2 }), und = d.makeDaily('2026-12-08', 6, 4.9, { day: '2026-12-07', bonus: false, streak: 2 });
  const gen = JSON.stringify(a) === JSON.stringify(b) && a.tasks.length === 3 && new Set(a.tasks.map(t => t.id)).size === 3 && ['trips', 'earn'].includes(a.tasks[0].id) && a.tasks.every(t => !['fragile', 'vip'].includes(t.id) && t.have === 0 && !t.done && t.pay >= 30) && hi.streak === 2 && gap.streak === 0 && und.streak === 0;
  // свой набор заданий: две поездки, доллар чаевых, две аккуратные поездки подряд
  C.off = false; C.now = () => new Date(2020, 0, 2); d.S.xp = 300; d.S.daily = { day: '2020-01-02', tasks: [mk('trips', 2, 30), mk('tips', 1, 35, { money: true }), mk('clean', 2, 40)], bonus: false, streak: 0 };
  d.ui.toastQ = []; d.ui.toastT = 0; const m0 = d.S.money, x0 = d.S.xp; let sum = 0, xp = 0, lvPay = 0, lvls = [];
  const trip = () => { d.ride('market', 'laundry', 1, false, 'normal'); o.order.time = 20; o.pay(); sum += o.result.total; xp += o.result.xp; for (const l of d.G.lastCareer.levels) { lvPay += l.pay; lvls.push(l.lvl); } const g = d.G.lastCareer; o.finish(); return g; };
  const g1 = trip(), mid = d.S.daily.tasks.map(t => [t.have, t.done]);
  const fine = d.police.ticket(['red'], 1, 'foot').pay, afterFine = d.S.daily.tasks[2].have; d.police.reset();
  const g2 = trip(), g3 = trip(), D = d.S.daily;
  const out = { gen, mid, afterFine, t1: g1.tasks.map(t => t.id), t2: g2.tasks.map(t => t.id), t3: g3.tasks.map(t => t.id), all2: !!g2.all, all3: g3.all, bonus: D.bonus, streak: D.streak, done: D.tasks.every(t => t.done),
    money: d.S.money - m0, wantMoney: sum - fine + 30 + 35 + 40 + 50 + lvPay, xp: d.S.xp - x0, wantXp: xp + 30 + 35 + 40 + 60, lvls, toasts: [document.querySelector('#toast').textContent, ...(d.ui.toastQ || []).map(q => q[0])] };
  // следующий день: новый набор, серия дней продолжается
  C.now = () => new Date(2020, 0, 3); out.newDay = C.ensureDay(); out.again = C.ensureDay(); out.day = d.S.daily.day; out.streak2 = d.S.daily.streak; out.fresh = d.S.daily.tasks.every(t => t.have === 0 && !t.done) && !d.S.daily.bonus;
  return out`);
ok('задания дня: набор по дате один и тот же, первое — простое, серия дней считается', dl.gen);
ok('задания дня: поездки двигают счёт, штраф обнуляет «аккуратные поездки», награды и премия за все три приходят', JSON.stringify(dl.mid) === '[[1,false],[1,true],[1,false]]' && dl.afterFine === 0 && dl.t1.join() === 'tips' && dl.t2.join() === 'trips' && dl.t3.join() === 'clean' && !dl.all2 && dl.all3 && dl.all3.pay === 50 && dl.bonus && dl.streak === 1 && dl.done
  && dl.money === dl.wantMoney && dl.xp === dl.wantXp && dl.lvls.join() === '5' && dl.toasts.some(t => t === 'Задание выполнено: проверка trips · +$30') && dl.toasts.some(t => t.startsWith('Все задания дня выполнены! +$50')) && dl.toasts.some(t => t.includes('Уровень 5 · Таксист. Открыто: Costa XL в автосалоне, бензин дешевле на 10%')), JSON.stringify(dl));
ok('новый день — новые задания, серия продолжается', dl.newDay === true && dl.again === false && dl.day === '2020-01-03' && dl.streak2 === 1 && dl.fresh, JSON.stringify([dl.newDay, dl.again, dl.day, dl.streak2, dl.fresh]));
// меню и пауза показывают уровень и задания
const pn = await ev(`const C = d.career; d.S.xp = 390; d.S.daily = { day: '2020-01-03', tasks: [{ id: 'trips', text: 'Выполни 5 заказов', need: 5, pay: 30, xp: 30, have: 2, done: false }, { id: 'km', text: 'Проедь с пассажирами 3 км', need: 3, pay: 30, xp: 30, have: 1.62, done: false, unit: 'км' }, { id: 'earn', text: 'Заработай $150', need: 150, pay: 35, xp: 35, have: 150, done: true, money: true }], bonus: false, streak: 3 };
  d.H.pause(); const e = document.querySelector('#p-career'), txt = e.textContent.replace(/\\s+/g, ' '), bar = e.querySelector('.cr-bar i').style.width, shown = getComputedStyle(e).display !== 'none', rows = [...e.querySelectorAll('.cr-task')].map(r => [r.querySelector('.t').textContent, r.querySelector('.p').textContent, r.querySelector('.r').textContent, r.classList.contains('done')]);
  d.H.resume(); d.ui.renderMenu(); const menu = document.querySelector('#m-career').querySelectorAll('.cr-task').length; return { txt, bar, shown, rows, menu, state: d.G.state }`);
ok('пауза и меню: уровень со шкалой опыта, что откроет следующий, три задания с ходом и наградой', pn.shown && pn.bar === '50%' && pn.txt.includes('Уровень 4') && pn.txt.includes('Водитель') && pn.txt.includes('90 / 180') && pn.txt.includes('Уровень 5: Costa XL в автосалоне, бензин дешевле на 10%') && pn.txt.includes('дней подряд: 3') && pn.txt.includes('Все три — ещё +$80')
  && JSON.stringify(pn.rows) === JSON.stringify([['Выполни 5 заказов', '2 из 5', '+$30', false], ['Проедь с пассажирами 3 км', '1,6 из 3 км', '+$30', false], ['Заработай $150', 'выполнено', '✓', true]]) && pn.menu === 3 && pn.state === 'play', JSON.stringify(pn));
// надбавки уровня и машины по уровню
const pk = await ev(`const P = d.perks, c = d.car; d.S.xp = 300; const p4 = P(4), p5 = P(5), p6 = P(6), p9 = P(9), p20 = P(20);
  c.repair(); c.dent({ x: c.x + 0.9, z: c.z + 1, nx: -1, nz: 0 }, 7); d.sim(0.1); const r4 = d.H.repairInfo().price; d.S.xp = 700; const r6 = d.H.repairInfo().price, base = d.repairPrice(c.damage, 1), base6 = d.repairPrice(c.damage, 1, 0.8); c.repair(); d.S.dents[d.S.car] = [];
  const o = { kind: 'normal', fare: 20, time: 10, par: 60, crashes: 0, scares: 0, jolts: 0, cargo: 5 }, t0 = d.rateTrip(o, 0, 4.7).tip, t1 = d.rateTrip({ ...o, perkTip: 1.2 }, 0, 4.7).tip;
  // магазин: Costa XL с пятого уровня
  d.S.xp = 300; const own0 = d.S.owned.slice(), m0 = d.S.money; d.S.money = 2000; d.H.shop(); d.ui.shopSel = 'costa'; d.ui.renderShop(); const b4 = document.querySelector('#sh-btn').textContent, n4 = document.querySelector('#sh-note').textContent, lock4 = document.querySelector('#sh-btn').classList.contains('lock'); d.ui.shopAction(); d.H.buy('costa'); const bought4 = d.S.owned.includes('costa');
  d.S.xp = 480; d.ui.renderShop(); const b5 = document.querySelector('#sh-btn').textContent; d.H.back(); d.S.money = m0; d.S.owned = own0; d.S.xp = 300;
  return { p4, p5, p6, p9, p20, r4, r6, base, base6, t0, t1, b4, n4, lock4, bought4, b5, state: d.G.state }`);
ok('уровень даёт скидки и чаевые: бензин с 5-го, ремонт с 6-го, чаевые с 7-го (до +20%)', pk.p4.fuel === 1 && pk.p4.repair === 1 && pk.p4.tip === 1 && pk.p5.fuel === 0.9 && pk.p5.repair === 1 && pk.p6.repair === 0.8 && Math.abs(pk.p9.tip - 1.06) < 1e-9 && Math.abs(pk.p20.tip - 1.2) < 1e-9 && pk.r4 === pk.base && pk.r6 === pk.base6 && pk.r6 < pk.r4 && pk.t1 > pk.t0 && pk.t0 > 0, JSON.stringify(pk));
ok('автосалон: Costa XL продаётся с пятого уровня', pk.lock4 && pk.b4 === 'С уровня 5' && pk.n4 === 'Цена $950 · ваш уровень 4' && !pk.bought4 && pk.b5 === 'Купить за $950' && pk.state === 'play', JSON.stringify([pk.b4, pk.n4, pk.lock4, pk.bought4, pk.b5, pk.state]));
// ночной тариф
const nt = await ev(`const o = d.orders; if (o.state !== 'free') o.cancel(); d.career.off = true; d.night(1); d.sim(0.1); const n1 = o.night; o.forceKind = 'normal'; o.makeOffer(); const f = o.offer, fare1 = f.fare, base = (5 + 12.5 * f.len * 0.0025) * (1 + 0.2 * (f.n - 1)), moon = !!document.querySelector('#of-meta .wetfare.night'), flame = !!document.querySelector('#of-meta .wetfare.hot'); o.decline();
  d.night(0); d.sim(0.1); const n0 = o.night; o.makeOffer(); const g = o.offer, ok0 = g.fare === Math.round((5 + 12.5 * g.len * 0.0025) * (1 + 0.2 * (g.n - 1))) && !g.night && !document.querySelector('#of-meta .wetfare.night'); o.decline(); o.forceKind = null; o.next = 1e9; d.night(null);
  return { n1, n0, night: f.night, fare1, want: Math.round(base * 1.2), moon, flame, ok0, K: d.NIGHT_K }`);
ok('ночной тариф: ночью заказ на пятую часть дороже, на карточке — месяц', nt.n1 === true && nt.n0 === false && nt.night === true && nt.fare1 === nt.want && nt.moon && !nt.flame && nt.ok0 && nt.K === 1.2, JSON.stringify(nt));
// зона спроса
const dz = await ev(`const o = d.orders, D = d.demand; D.off = false; D.events.length = 0; d.night(0); d.sim(0.1); d.S.xp = 300; d.tp('market'); d.sim(0.2); const Z = D.start(d.career.lvl, 'lights'); d.ui.toastQ = []; d.ui.toastT = 0;
  o.forceKind = 'normal'; let hot = 0, cold = 0, bad = 0; for (let i = 0; i < 60; i++) { o.makeOffer(); const f = o.offer, inZ = Z.pois.includes(f.from.id), want = Math.round((5 + 12.5 * f.len * 0.0025) * (1 + 0.2 * (f.n - 1)) * (inZ ? 1.5 : 1)); if (inZ) hot++; else cold++; if (f.fare !== want || f.hot !== (inZ ? 1.5 : 1)) bad++; if (i < 59 || !inZ) o.decline(); }
  let flame = false; if (o.state !== 'offer') { for (let i = 0; i < 40 && !(o.offer && Z.pois.includes(o.offer.from.id)); i++) { if (o.state === 'offer') o.decline(); o.makeOffer(); } } flame = !!document.querySelector('#of-meta .wetfare.hot'); o.decline(); o.forceKind = null; o.next = 1e9;
  return { zone: [Z.id, Z.k, Z.pois.join(), Math.round(Z.r), Z.left > 80 && Z.left <= 130], hot, cold, bad, flame, boostIn: D.boost(d.poiById('casino')), boostOut: D.boost(d.poiById('market')), lvl1: (() => { const D2 = d.demand, keep = D2.zone, last = D2.last; D2.last = null; const z = D2.start(1); const id = z.id; D2.zone = keep; D2.last = last; D2.events.length = 1; return id; })() }`);
await frames(page, 4);
const dz2 = await ev(`const D = d.demand, sub = document.querySelector('#st-sub').textContent, toast = document.querySelector('#toast').textContent, mk = [...document.querySelectorAll('#marks .mark')].filter(m => m.style.display !== 'none' && m.innerHTML.includes('#ffc24a')).length;
  d.tp('rio'); d.sim(0.2); return { sub, toast, mk }`);
await frames(page, 4);
const dz3 = await ev(`const D = d.demand, mk = [...document.querySelectorAll('#marks .mark')].filter(m => m.style.display !== 'none' && m.innerHTML.includes('#ffc24a')).length; D.zone.left = 0.2; d.sim(0.5); const ended = !D.zone && D.next > 100 && D.events.some(e => e.t === 'end'); D.off = true; D.events.length = 0; d.sim(0.1); return { mk, ended }`);
await frames(page, 3);
ok('зона спроса: заказы оттуда в полтора раза дороже и приходят чаще, на карточке — огонёк', dz.zone[0] === 'lights' && dz.zone[1] === 1.5 && dz.zone[2] === 'casino,rio,club' && dz.zone[4] && dz.bad === 0 && dz.hot >= 30 && dz.cold >= 5 && dz.flame && dz.boostIn === 1.5 && dz.boostOut === 1 && dz.lvl1 === 'center', JSON.stringify(dz));
ok('зона спроса: подсказка, строка состояния со временем, значки над адресами, сама закрывается', dz2.toast === 'Высокий спрос у казино и «Рио»: тариф ×1,5' && /^Спрос ×1,5 казино и «Рио» · \d:\d\d$/.test(dz2.sub) && dz3.mk >= 1 && dz3.ended && await ev(`return document.querySelector('#st-sub').textContent.startsWith('Ур. 4')`), JSON.stringify([dz2, dz3]));
await ev(`const C = d.career; C.off = true; C.now = () => new Date(); d.demand.off = true; d.S.xp = 300; d.S.daily = null; d.ui.toastQ = []; d.night(null); if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9;`);
await ev(`const k = ${keep6}; d.S.money = k.money; Object.assign(d.S.stats, k.stats); Object.assign(d.S.fuel, k.fuel); for (const c in k.dents) d.S.dents[c] = k.dents[c]; d.car.repair(); delete d.input.poll; d.police.reset(); d.police.on = true; d.traffic.ghost = false; d.G.fueling = null; d.G.nav = null; d.ui.setMoney(d.S.money, false);
  d.S.fuel[d.S.car] = 12.5; d.car.dent({ x: d.car.x + 0.9, z: d.car.z + 1, nx: -1, nz: 0 }, 6); d.sim(0.2); d.H.setting('rain', true);`); await frames(page, 2);
// 8. сохранение переживает перезагрузку
// сторож тишины: плеер «играет», но звука нет — игра сама уходит на музыку из кода
await ev(`const s = d.sound; s.mprobe.getFloatTimeDomainData = (b) => b.fill(0); s.scene = null; s.setScene('menu');`);
await page.waitForFunction(() => !window.__dbg.sound.recMusic, null, { timeout: 30000 }).catch(() => {});
ok('плеер молчит — включается музыка из кода', await ev(`return d.sound.recMusic === false && d.sound.viaBlob === true`));
await page.waitForTimeout(400); const errs1 = page.logs.slice();
// сохранение «до уровней»: опыта и заданий в нём нет — игра должна засчитать сделанные поездки и составить задания сама
await ev(`const k = 'taksi-save-v1', o = JSON.parse(localStorage.getItem(k)); delete o.xp; delete o.daily; localStorage.setItem(k, JSON.stringify(o));`);
await page.close(); page = await mk();
ok('сохранение загружено', await ev(`return d.S.money === 40 && d.S.car === 'marina' && d.S.up.marina.tires === 1 && d.S.stats.trips === 1 && d.S.set.mapRot === true`));
ok('бак и вмятины пережили перезагрузку', await ev(`return Math.abs(d.S.fuel.marina - 12.5) < 0.2 && d.S.fuel.palma > 20 && d.S.fuel.palma <= d.CARS.palma.tank && d.S.dents.marina.length === 1 && d.car.dents.length === 1 && d.car.damage > 0`), await ev(`return JSON.stringify([d.S.fuel, d.S.dents.marina.length, d.car.dents.length])`));
ok('старое сохранение без уровней: опыт засчитан по поездкам, задания на сегодня составлены', await ev(`return d.S.xp === d.S.stats.trips * 26 && d.career.lvl === 1 && !!d.S.daily && d.S.daily.tasks.length === 3 && document.querySelectorAll('#m-career .cr-task').length === 3 && document.querySelector('#m-career').textContent.includes('Уровень 1')`), await ev(`return JSON.stringify([d.S.xp, d.S.stats.trips, d.S.daily && d.S.daily.day])`));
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
ok('без моделей: на местах зданий стоят заглушки', await ev(`const s = d.world.sites; return s.length === 19 && s.every(x => x.ph && !x.mesh && x.ph.parent === d.world.group)`));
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
ok('звук: записи дождя, сирены, заправки и служебные реплики собраны', ['whistle', 'ticket', 'nozzle', 'pump_ding', 'stall', 'tow', 'repair', 'thunder'].every(k => man.sfx[k] && man.sfx[k].length) && ['rain', 'wet', 'siren', 'pump'].every(k => man.loops[k] && man.loops[k].end - man.loops[k].start > 3)
  && ['cop_stop', 'cop_stop2', 'cop_chase', 'cop_ticket', 'cop_run', 'gas_hello', 'gas_done', 'fix_done'].every(k => man.voice && man.voice.lines[k] && man.voice.lines[k][1] > 1.5 && man.voice.lines[k][1] < 3.2), 'звуков ' + Object.keys(man.sfx).length + ', петель ' + Object.keys(man.loops).length + ', реплик ' + Object.keys((man.voice || { lines: {} }).lines).length);
const errs = [...errs1, ...errs2, ...errs3].filter(l => !l.includes('GPU stall'));
ok('в консоли нет ошибок', errs.length === 0, errs.slice(0, 3).join(' ; '));
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
console.log(res.join('\n')); console.log(fail ? `\nСбоев: ${fail}` : `\n${plural(res.length, 'Пройдена', 'Пройдены', 'Пройдено')} ${res.length} ${plural(res.length, 'проверка', 'проверки', 'проверок')} из ${res.length}`);
process.exit(fail ? 1 : 0);
