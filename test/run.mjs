// Сквозная проверка игры: npm test
// Меню → игра → клавиатура и сенсорный стик → заказ автопилотом → магазин → улучшение → сохранение.
import { launch, open, frames, URL0, FILE0 } from './lib.mjs';
const res = []; let fail = 0;
const ok = (name, cond, info = '') => { res.push(`${cond ? '  ок ' : 'СБОЙ '} ${name}${info ? ' — ' + info : ''}`); if (!cond) fail++; };
const b = await launch();
const ctx = await b.newContext({ viewport: { width: 960, height: 540 }, hasTouch: false });
const mk = async () => { const p = await ctx.newPage(); p.logs = []; p.on('console', m => { if (m.type() === 'error') p.logs.push(m.text()); }); p.on('pageerror', e => p.logs.push('pageerror: ' + e.message)); await p.goto(URL0 + '?ny=1'); await p.waitForFunction(() => window.__dbg && window.__dbg.G.state === 'menu', null, { timeout: 180000 }); return p; }; // ?ny=1 — Новый год включён в любой день (проверки не зависят от даты)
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
// развитие, зоны спроса, концерт и сюжет в общих проверках выключены (у них свои разделы 7ж, 7и и 7к): уровень 4 — открыты все районы и все виды пассажиров, а надбавок уровня ещё нет
await ev(`d.hail.off = true; d.race.off = true; d.flams.off = true; d.career.off = true; d.demand.off = true; d.concert.off = true; d.nyEve.off = true; d.style.off = true; d.story.off = true; d.regulars.off = true; d.orders.talkOff = true; d.rivals.off = true; d.shift.off = true; d.sched.off = true; d.S.xp = 300;`); // новогодняя ночь и очки стиля — только в своих разделах (7щ, 7ъ) // новогодняя ночь — только в своём разделе (7щ)

// 1б. модели машин из Tripo
await page.waitForFunction(() => window.__dbg.G.modelsDone, null, { timeout: 60000 });
ok('модели такси загружены', await ev(`return ['taxi-palma', 'taxi-marina', 'taxi-costa'].every(k => d.model(k) && d.model(k).geo.index.count > 9000)`));
ok('машина игрока — модель из Tripo', await ev(`return d.car.model`) === 'taxi-palma');
ok('знаковые места: модели зданий встали вместо заглушек', await ev(`const s = d.world.sites; return s.length === 58 && s.every(x => x.mesh && !x.ph && x.mesh.parent === d.world.group && x.mesh.geometry.index.count > 15000)`), await ev(`return JSON.stringify(d.world.sites.map(x => [x.id, !!x.mesh, !!x.ph]))`));
ok('стены модели — препятствие, вход — у остановки', await ev(`const s = d.world.sites.find(x => x.id === 'lm-rio'), p = d.poiById('rio'), r = s.rect; const hit = d.queryColliders((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, 4, []).some(c => c.tag === 'b' && Math.abs(c.x0 - r[0]) < 0.01 && Math.abs(c.z1 - r[3]) < 0.01); return hit && Math.abs((r[0] + r[2]) / 2 - p.stop.x) < 0.5 && r[3] < p.stop.z && p.stop.z - r[3] < 8`));
await page.waitForFunction(() => window.__dbg.G.aoN >= 2, null, { timeout: 20000 }).catch(() => {});
ok('тени в углах пересняты с моделями зданий', await ev(`return d.G.aoN >= 2 && !!d.G.ao && d.U.uAo.value === d.G.ao.rt.texture`), 'съёмок: ' + await ev(`return d.G.aoN || 1`));
ok('у каждого адреса города своя модель (заправки и детейлинги — одна на троих; две зарядки, парк «Анхор» и адреса Западного берега собраны в коде; у порта — контора, у аэропорта — зал)', await ev(`const have = new Set(d.world.sites.map(x => x.meta.poi)), ch = d.pois.filter(p => p.func === 'charge'); return d.pois.length === 39 && ch.length === 2 && ch.every(p => p.model === null) && d.pois.filter(p => p.func !== 'charge' && !['lake', 'garden', 'gallery', 'college', 'cinema', 'mall'].includes(p.id)).every(p => have.has(p.model || p.id)) && d.world.sites.filter(x => x.id === 'lm-gas').length === 3 && d.world.sites.filter(x => x.id === 'lm-detail').length === 3`), await ev(`const have = new Set(d.world.sites.map(x => x.meta.poi)); return d.pois.filter(p => !have.has(p.model || p.id)).map(p => p.id).join(',')`));
ok('огни модели светят вечером и отражаются в асфальте', await ev(`const m = d.model('lm-rio'); return m.meta.glow && m.meta.lights.length >= 3 && m.mat.map === m.tex && m.tex.image.width === 1024`));
ok('поток — из моделей, кузова перекрашены', await ev(`return d.traffic.protos.length >= 10 && d.traffic.protos.every(p => p.model) && new Set(d.traffic.protos.map(p => p.tex.uuid)).size === d.traffic.protos.length`));
ok('в магазине миниатюры шести машин, все разные', await ev(`const ids = Object.keys(d.CARS); return ids.length === 6 && ids.every(k => (d.ui.thumbs[k] || '').length > 2000) && new Set(ids.map(k => d.ui.thumbs[k])).size === 6`));
await ev(`d.car.doorTarget = [1, 0]; d.car.lidTarget = 1; d.sim(0.7);`);
ok('дверь и багажник модели открываются', await ev(`const c = d.car; return c.doors[0].visible && !c.doors[1].visible && c.lid.visible && c.cutU.uBoxOn.value.x === 1 && c.cutU.uBoxOn.value.z === 1 && Math.abs(c.doors[0].rotation.y) > 0.8`));
await ev(`d.car.doorTarget = [0, 0]; d.car.lidTarget = 0; d.sim(1.2);`);
// 1в. звук: записи вместо синтеза
await page.waitForFunction(() => { const s = window.__dbg.sound; return s.bank && s.L.engine_run && s.L.amb_day; }, null, { timeout: 30000 });
ok('записи звука раскодированы', await ev(`const s = d.sound; return s.ctx.state === 'running' && s.bank.duration > 8 && Math.abs(s.shift) < 0.08 && ['engine_idle', 'engine_run', 'skid', 'amb_day'].every(k => s.L[k])`), await ev(`return 'сдвиг ' + d.sound.shift.toFixed(4) + ', метка ' + (d.sound.syncPeak || 0).toFixed(2)`));
ok('короткие звуки играют записью', await ev(`const s = d.sound; return ['ui_click', 'offer', 'cash', 'door_open', 'trunk_close', 'crash_heavy', 'horn', 'honk', 'hey_man', 'splash'].every(n => s.one(n, 0.01)) && s.one('honk', 0.01, 1, -0.6) && !s.one('такого нет')`));
await page.waitForFunction(() => { const s = window.__dbg.sound; return s.mel && !s.mel.paused && s.mel.currentTime > 0.3; }, null, { timeout: 30000 }).catch(() => {});
ok('за рулём играет радио', await ev(`const s = d.sound; return s.recMusic && s.scene === 'drive' && /^radio_day_\\d$/.test(s.track) && !s.viaBlob && !s.mel.paused && s.mel.currentTime > 0.3`), await ev(`const s = d.sound; return s.track + ' ' + (s.mel ? s.mel.currentTime.toFixed(1) : '-')`));
// конец записи: плавный уход и следующая тема
// (какая тема играет сейчас, зависит от того, как долго грузилась страница: сверяем со следующей за ней)
await ev(`const s = d.sound; window.__rt = s.track; s.mel.currentTime = s.tm.end - 1.1;`);
await page.waitForFunction(() => { const s = window.__dbg.sound; return s.track !== window.__rt && /^radio_day_/.test(s.track) && !s.mel.paused && s.mel.currentTime > 0.2; }, null, { timeout: 15000 }).catch(() => {});
ok('радио само переходит к следующей теме', await ev(`const s = d.sound; return s.track !== window.__rt && /^radio_day_/.test(s.track) && !s.mel.paused && s.mel.currentTime > 0.2 && s.mel.currentTime < 8`), await ev(`const s = d.sound; return s.track + ' ' + s.mel.currentTime.toFixed(1)`));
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
// этап 12.5: стёкла новых моделей — глухая часть кузова (оболочки-стекла нет), кузов внутри пустой — его изнанка рисуется тёмной
ok('у такси места в салоне; стёкла — часть кузова (оболочки нет), изнанка кузова тёмная', await ev(`const c = d.car, g = c.bodyG.children.find(m => m.material && m.material.customProgramCacheKey && String(m.material.customProgramCacheKey()).startsWith('carGlass')), inn = c.bodyG.children.find(m => m.isMesh && m.material.side === d.THREE.BackSide); return !g && !!inn && d.MODELS[c.model].hollow === true && c.seats.length >= 4 && c.seat(0).x > 0.2 && c.seat(0).k > 0.5 && c.seat(0).k <= 0.8`));
// этап 12.5: у новых моделей стёкла глухие (салона нет) — в закрытых машинах потока людей не сажаем, в кабриолетах сидят двое
ok('таксист за рулём, в кабриолетах потока — водитель и пассажир, в закрытых машинах (стёкла глухие) людей нет', await ev(`const P = d.people, T = d.traffic.cars, cv = T.filter(c => c.conv); return P.riders.includes(d.car.driver) && d.car.driver.i === 0 && cv.length >= 2 && cv.every(c => c.riders.length === 2 && !c.boxPeople.visible) && T.filter(c => !c.conv && !c.fleet).every(c => !c.riders)`));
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
ok('гроза: в сильный дождь время от времени молния — сначала вспышка (свет сцены вспыхивает), гром приходит через секунды (по расстоянию)',
  await ev(`const w = d.weather, A = d.atmos; A.thunders.length = 0; A.pulses.length = 0; A.events.length = 0; A.nextDist = 1700; w.thunder = 0.2; w.events.length = 0; d.sim(0.5); window.__th = { ev: w.events.filter(e => e === 'thunder').length, next: +w.thunder.toFixed(1), n0: d.sound.plays.thunder || 0, s0: A.strikes }; return window.__th.ev === 1 && w.thunder > 15 && w.thunder < 47`)
  && (await frames(page, 3), await ev(`const A = d.atmos, T = window.__th; T.st = A.strikes; T.wait = A.thunders.length; T.n1 = d.sound.plays.thunder || 0; T.peak = +A.peak.toFixed(2); d.sim(5.4); return T.st === T.s0 + 1 && T.wait === 1 && T.n1 === T.n0 && T.peak > 0.25`))
  && (await frames(page, 3), await ev(`const A = d.atmos; A.nextDist = null; return (d.sound.plays.thunder || 0) === window.__th.n0 + 1 && d.weather.events.length === 0 && A.thunders.length === 0`)),
  await ev(`return JSON.stringify(window.__th) + ', сыграно ' + (d.sound.plays.thunder || 0)`));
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
ok('светофоры: 24 перекрёстка (три — у мостов на Западный берег), сигнал на каждом плече, двум улицам разом зелёный не горит', await ev(`const S = d.signals, n = S.list[0], t0 = S.time; let bad = 0, seq = '';
  // ровно один круг с начала зелёного у первого перекрёстка: откуда ни начни проверку, порядок сигналов выйдет один и тот же
  for (let i = 0; i < 400; i++) { S.time = n.sig.off + 0.02 + i * 0.05; S.phase(); for (const q of S.list) if (q.sig.h !== 'r' && q.sig.v !== 'r') bad++; const c = n.sig.h + n.sig.v; if (!seq.endsWith(c + ' ')) seq += c + ' '; }
  S.time = t0; S.phase(); for (const q of S.list) q.sig.dirty = true; S.paint();
  window.__sigSeq = seq + '· ' + [S.list.length, S.arms.length, S.heads.length, S.lamp.count, S.strip.count, bad].join('/');
  return S.list.length === 24 && S.arms.length === 96 && S.heads.length === 128 && S.lamp.count === 384 && S.strip.count === 96 && bad === 0 && S.list.every(q => q.out.length === 4) && seq === 'gr yr rg ry '`), await ev(`return window.__sigSeq`));
const fl = await ev(`const T = d.traffic; let red = 0, grn = 0; d.car.place(37, -2, 0); window.__far();
  for (let i = 0; i < 30 * 70; i++) { const B = T.cars.map(c => ({ st: c.st, to: c.to, kind: c.e.kind, s: c.s, e: c.e })); d.sim(1 / 30);
    T.cars.forEach((c, k) => { const b = B[k], n = d.nodes[b.to]; if (!n.sig || b.st !== 'edge' || c.cop) return; const line = b.e.len - ((b.kind === 'h' ? n.bx : n.bz) + 4.6 + 4.1) - c.len / 2;
      // красным считается проезд стоп-линии, когда красный горит уже дольше полсекунды: кто был у самой линии в миг смены сигнала, тот проезжает
      if (b.s < line && (c.st === 'turn' || (c.e === b.e && c.s >= line))) { if (n.sig[b.kind] === 'r' && (b.kind === 'h' ? n.sig.hRed : n.sig.vRed) > 0.5) red++; else grn++; } }); }
  const w = T.cars.reduce((a, q) => ((q.idle || 0) > (a.idle || 0) ? q : a), T.cars[0]);
  return { red, grn, idle: Math.round(Math.max(...T.cars.map(c => c.idle || 0))), worst: { at: [Math.round(w.x), Math.round(w.z)], st: w.st, e: w.e.id, s: +w.s.toFixed(1), cop: !!w.cop, hot: !!w.hot, bumped: +(w.bumped || 0).toFixed(1), pass: w.pass ? w.pass.ph : null, hold: !!w.hold, v: +w.v.toFixed(2), taxi: [Math.round(d.car.x), Math.round(d.car.z)], ghost: T.ghost } }`);
ok('поток: на красный стоит, на зелёный едет, заторов нет', fl.red === 0 && fl.grn >= 10 && fl.idle < 45, JSON.stringify(fl));
// поток автопилоту в этой проверке не показываем: машины потока здесь не едут (шаг делает только такси), и вставшая впереди на красный держала бы такси и на зелёный
const apr = await ev(`const n = window.__n22, c = d.car, line = n.x - (n.bx + 4.6 + 4.1), T0 = d.pilot.traffic; d.pilot.traffic = { cars: [] }; window.__far(); d.police.reset();
  c.place(n.x - 62, n.z + 1.6, Math.PI / 2); d.pilot.nav = { pts: [[c.x, c.z], [n.x + 70, n.z + 1.6]], len: 132 };
  const run = (sec, col) => { for (let i = 0; i < 60 * sec; i++) { window.__sig(n, 'h', col); d.pilot.nav.pts[0] = [c.x, c.z]; d.pilot.nav.len = n.x + 70 - c.x; c.update(1 / 60, d.pilot.input(1 / 60), []); } };
  run(10, 'r'); const nose = c.x + c.len / 2, v = c.speed; run(4, 'g'); d.pilot.nav = null; d.pilot.traffic = T0;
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
ok('гараж: ремонт платный — пятая строка из шести, не хватает денег — не чинят, заплатил — кузов цел', rp.state === 'garage' && rp.sel === 'repair' && rp.n === 6 && rp.b0.includes('Нужно $' + rp.info.price) && rp.poor === 3 && rp.b1 === 'Починить за $' + rp.info.price && rp.money === 100 - rp.info.price && rp.left === 0 && rp.savedAfter === 0 && rp.v === 1 && rp.b2 === 'Чинить нечего', JSON.stringify(rp));
const s6 = await ev(`return window.__snd6`);
ok('голоса и звуки города с правилами: рупор патруля, сирена, свисток, квитанция, колонка, буксир, гайковёрт', /^cop_stop2?$/.test(rA.a.voice) && rA2.voice === 'cop_ticket' && rA2.snd >= 1 && s6.voice === 'cop_chase' && s6.ask >= 0.18 && s6.gain > 0.02 && s6.after === 'cop_run' && s6.whistle === 1 && s6.foot === 'cop_ticket'
  && s6.gas1 === 'gas_hello' && s6.pumpOn && s6.nozzle >= 1 && s6.gas2 === 'gas_done' && s6.pumpOff && s6.ding >= 1 && s6.stall >= 1 && s6.tow >= 1 && s6.fix === 'fix_done' && s6.repair === 1, JSON.stringify([rA.a.voice, rA2.voice, rA2.snd, s6]));
ok('заправки — не адреса для пассажиров', await ev(`const o = d.orders; let bad = 0; for (let i = 0; i < 120; i++) { o.makeOffer(); if (o.offer.from.svc || o.offer.to.svc) bad++; o.decline(); } o.next = 1e9; return bad === 0 && d.pois.filter(p => p.svc && p.func === 'fuel').length === 3`));
// 7ж. развитие: уровни и районы, задания дня, ночной тариф, зоны спроса
ok('уровни: пороги опыта и звания', await ev(`const L = d.levelOf; return L(0).lvl === 1 && L(59).lvl === 1 && L(60).lvl === 2 && L(159).lvl === 2 && L(160).lvl === 3 && L(300).lvl === 4 && L(300).cur === 0 && L(300).need === 180 && L(390).k === 0.5 && L(1e7).lvl === 20 && L(1e7).need === 0
  && d.titleOf(1) === 'Новичок' && d.titleOf(3) === 'Водитель' && d.titleOf(5) === 'Таксист' && d.titleOf(8) === 'Мастер' && d.titleOf(20) === 'Легенда Пальма-Бэй' && d.unlocksAt(3, d.career.cars).join('; ') === 'район «Восточный остров»; заказы «За той машиной!»; Marina S в автосалоне'`));
const gate = await ev(`const o = d.orders, C = ['hall', 'laundry', 'cafe', 'park', 'market', 'garage', 'dealer'], Hb = ['pier', 'marina', 'hotel', 'villa'], E = ['rio', 'casino', 'club', 'beach', 'light'], Sn = ['square', 'lake', 'bazaar', 'stadium'], out = {};
  if (o.state !== 'free') o.cancel(); d.rain(0); d.S.stats.rating = 4.9; d.car.place(37, -2, 0);
  for (const [lvl, xp] of [[1, 0], [2, 60], [3, 160], [4, 300]]) { d.S.xp = xp; const q = { c: 0, h: 0, e: 0, s: 0, fragile: 0, vip: 0 };
    for (let i = 0; i < 260; i++) { o.makeOffer(); const f = o.offer; for (const id of [f.from.id, f.to.id]) { if (C.includes(id)) q.c++; else if (Hb.includes(id)) q.h++; else if (E.includes(id)) q.e++; else if (Sn.includes(id)) q.s++; } if (f.kind === 'fragile') q.fragile++; if (f.kind === 'vip') q.vip++; o.decline(); }
    out[lvl] = q; }
  o.next = 1e9; d.S.xp = 300; d.S.stats.rating = 4.7; return out`);
ok('районы и особые пассажиры открываются с уровнем водителя', gate[1].c === 520 && gate[1].fragile === 0 && gate[1].vip === 0 && gate[2].h > 20 && gate[2].e === 0 && gate[2].fragile > 5 && gate[2].vip === 0 && gate[3].e > 20 && gate[3].vip === 0 && gate[3].s === 0 && gate[4].vip > 3 && gate[4].s > 20, JSON.stringify(gate));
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
  && dl.money === dl.wantMoney && dl.xp === dl.wantXp && dl.lvls.join() === '5' && dl.toasts.some(t => t === 'Задание выполнено: проверка trips · +$30') && dl.toasts.some(t => t.startsWith('Все задания дня выполнены! +$50')) && dl.toasts.some(t => t.includes('Уровень 5 · Таксист. Открыто: район «Западный берег», заказы «Беглец», Costa XL в автосалоне, бензин дешевле на 10%')), JSON.stringify(dl));
ok('новый день — новые задания, серия продолжается', dl.newDay === true && dl.again === false && dl.day === '2020-01-03' && dl.streak2 === 1 && dl.fresh, JSON.stringify([dl.newDay, dl.again, dl.day, dl.streak2, dl.fresh]));
// меню и пауза показывают уровень и задания
const pn = await ev(`const C = d.career; d.S.xp = 390; d.S.daily = { day: '2020-01-03', tasks: [{ id: 'trips', text: 'Выполни 5 заказов', need: 5, pay: 30, xp: 30, have: 2, done: false }, { id: 'km', text: 'Проедь с пассажирами 3 км', need: 3, pay: 30, xp: 30, have: 1.62, done: false, unit: 'км' }, { id: 'earn', text: 'Заработай $150', need: 150, pay: 35, xp: 35, have: 150, done: true, money: true }], bonus: false, streak: 3 };
  d.H.pause(); const e = document.querySelector('#p-career'), txt = e.textContent.replace(/\\s+/g, ' '), bar = e.querySelector('.cr-bar i').style.width, shown = getComputedStyle(e).display !== 'none', rows = [...e.querySelectorAll('.cr-task')].map(r => [r.querySelector('.t').textContent, r.querySelector('.p').textContent, r.querySelector('.r').textContent, r.classList.contains('done')]);
  d.H.resume(); d.ui.renderMenu(); const menu = document.querySelector('#m-career').querySelectorAll('.cr-task').length; return { txt, bar, shown, rows, menu, state: d.G.state }`);
ok('пауза и меню: уровень со шкалой опыта, что откроет следующий, три задания с ходом и наградой', pn.shown && pn.bar === '50%' && pn.txt.includes('Уровень 4') && pn.txt.includes('Водитель') && pn.txt.includes('90 / 180') && pn.txt.includes('Уровень 5: район «Западный берег», заказы «Беглец», Costa XL в автосалоне, бензин дешевле на 10%') && pn.txt.includes('дней подряд: 3') && pn.txt.includes('Все три — ещё +$80')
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
// 7з. электромобили и гибриды: батарея и зарядные станции, покраска и диски
// цвет точек снимка экрана (страница сама разбирает картинку) и доля пикселей нужного оттенка в картинке
const pix = async (pts) => { const b64 = (await page.screenshot()).toString('base64'); return page.evaluate(async ({ b64, pts }) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const k = im.width / innerWidth; return pts.map(([x, y]) => [...g.getImageData(Math.round(x * k), Math.round(y * k), 1, 1).data.slice(0, 3)]); }, { b64, pts }); };
const hueShare = (url, h0, h1) => page.evaluate(async ({ url, h0, h1 }) => { const im = new Image(); im.src = url; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const D = g.getImageData(0, 0, c.width, c.height).data; let n = 0, hit = 0;
  for (let i = 0; i < D.length; i += 4) { if (D[i + 3] < 200) continue; n++; const r = D[i] / 255, gg = D[i + 1] / 255, b = D[i + 2] / 255, mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), dl = mx - mn; if (mx < 0.3 || dl / mx < 0.3) continue; let h = mx === r ? ((gg - b) / dl) % 6 : mx === gg ? (b - r) / dl + 2 : (r - gg) / dl + 4; h *= 60; if (h < 0) h += 360; if (h >= h0 && h <= h1) hit++; } return n ? +(hit / n).toFixed(3) : 0; }, { url, h0, h1 });
const e0 = await ev(`window.__keep7 = { car: d.S.car, owned: d.S.owned.slice() }; if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9; d.police.reset(); d.police.on = false; d.traffic.ghost = true; window.__far(); d.night(0); d.rain(0); d.G.nav = null; d.G.fueling = null; d.ui.toastQ = []; d.ui.toastT = 0;
  window.__inp = { thr: 0, steer: 0, hand: false, abs: null }; d.input.poll = () => window.__inp; d.career.off = true; d.S.xp = 300;
  const C = d.CARS, ch = d.pois.filter(p => p.func === 'charge'), o = d.orders; let bad = 0; for (let i = 0; i < 60; i++) { o.makeOffer(); if (o.offer.from.svc || o.offer.to.svc) bad++; o.decline(); } o.next = 1e9;
  return { ids: Object.keys(C).join(), order: d.CAR_ORDER.join(), mv: [C.noche.energy, C.noche.tank, C.noche.bat, C.noche.lvl, C.noche.seats, C.noche.price], hy: [C.canela.energy, C.canela.tank, C.canela.bat, C.canela.lvl, C.canela.seats, C.canela.price], bh: [C.bahia.energy, C.bahia.lvl, C.bahia.price], ch: ch.map(p => [p.id, p.svc, Math.round(p.stop.x), p.short]), bad }`);
ok('машин шесть (Marina Volt и Costa Hybrid сняты с продажи): Noche EV и Bahia EV — электромобили, Canela Hybrid — гибрид, цены $1200, $1500, $1800; в городе две зарядные станции, пассажиров туда не возят', e0.ids === 'palma,marina,costa,noche,canela,bahia' && e0.order === e0.ids && JSON.stringify(e0.mv) === '["ev",0,48,7,4,1200]' && JSON.stringify(e0.hy) === '["hybrid",40,14,9,6,1500]' && JSON.stringify(e0.bh) === '["ev",11,1800]' && e0.ch.length === 2 && e0.ch.every(c => c[1] === true && c[3] === 'Зарядка') && e0.ch[0][2] < 150 && e0.ch[1][2] > 214 && e0.bad === 0, JSON.stringify(e0));
// автосалон
const sh = await ev(`d.S.xp = 1000; d.S.money = 2000; d.ui.setMoney(2000, false); d.H.shop(); const q = (s) => document.querySelector(s);
  const info = (id) => { d.ui.shopSel = id; d.ui.renderShop(); d.H.shopShow(id); return { en: q('#sh-en').textContent, cls: q('#sh-en-r').className, btn: q('#sh-btn').textContent, lock: q('#sh-btn').classList.contains('lock') }; };
  const R = (s) => { const r = q(s).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
  const out = { n: document.querySelectorAll('#sh-cars .carc').length, many: q('#sh-cars').classList.contains('many'), lots: q('#sh-cars').classList.contains('lots'), palma: info('palma'), nc: info('noche'), cn: info('canela'), bh: info('bahia') };
  { const e = q('#sh-cars'); out.fit = e.scrollWidth <= e.clientWidth + 1; } info('noche'); // дальше покупают Noche EV
  const head = R('#s-shop .head'), pan = R('.shop-info'), strip = R('#sh-cars'); out.gap = [Math.round(pan[1] - head[3]), Math.round(strip[1] - pan[3])]; out.y = Math.round(head[3] + 10); out.w = innerWidth;
  out.wide = [...document.querySelectorAll('.shop-info .stat span:last-child, #sh-name, #sh-btn, .carc b')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent); return out`);
await frames(page, 4);
const shPix = await pix([[sh.w * 0.6, sh.y], [sh.w * 0.75, sh.y], [sh.w * 0.9, sh.y]]);
ok('автосалон: шесть машин в ленте, все видны без прокрутки, у каждой — чем питается и запас хода', sh.n === 6 && sh.many && !sh.lots && sh.fit && sh.nc.en === 'Электро · 21 км' && /\bev\b/.test(sh.nc.cls) && sh.cn.en === 'Гибрид · 7 + 24 км' && sh.bh.en === 'Электро · 24 км' && /\bhy\b/.test(sh.cn.cls) && /\bev\b/.test(sh.bh.cls) && sh.palma.en === 'Бензин · 20 км' && sh.wide.length === 0, JSON.stringify(sh));
ok('автосалон: панель машины не наезжает ни на шапку, ни на ленту, зал виден сразу под шапкой', sh.gap[0] >= 0 && sh.gap[1] >= 0 && shPix.every(c => Math.abs(c[0] - 52) + Math.abs(c[1] - 20) + Math.abs(c[2] - 44) > 40), JSON.stringify([sh.gap, shPix]));
ok('автосалон: на седьмом уровне Noche EV продаётся за $1200, Canela Hybrid — с 9-го уровня, Bahia EV — с 11-го', sh.nc.btn === 'Купить за $1200' && !sh.nc.lock && sh.cn.btn === 'С уровня 9' && sh.bh.btn === 'С уровня 11' && sh.cn.lock && sh.bh.lock, JSON.stringify([sh.nc, sh.cn, sh.bh]));
const by = await ev(`d.ui.shopAction(); const c = d.car, out = { owned: d.S.owned.includes('noche'), car: d.S.car, money: d.S.money, id: c.id, model: c.model, bat: d.S.bat.noche, paint: [c.paintU.uPaintK.value.x, d.S.paint.noche, d.S.rims.noche], tip: (d.ui.toastQ || []).map(q => q[0]).join('|') + '|' + document.querySelector('#toast').textContent }; d.H.back(); d.sim(0.2); d.S.xp = 300; out.state = d.G.state; return out`);
await frames(page, 3);
ok('покупка Noche EV: своя модель в заводской краске, батарея полная, подсказка, где заряжаться', by.owned && by.car === 'noche' && by.money === 800 && by.id === 'noche' && by.model === 'taxi-noche' && by.bat === 48 && by.paint[0] === 0 && by.paint[1] === 'stock' && by.paint[2] === 'stock' && by.state === 'play' && by.tip.includes('Noche EV — ваша!') && by.tip.includes('Заряжается на станциях с молнией'), JSON.stringify(by));
// езда на батарее
const evd = await ev(`const E = d.CARS.noche, c = d.car; d.S.bat.noche = E.bat; c.place(-140, 39.6, Math.PI / 2); window.__inp.thr = 1; const x0 = c.x; d.sim(6); const used = E.bat - d.S.bat.noche, dist = c.x - x0, onB = d.onBattery(); window.__inp.thr = 0;
  d.ui.toastQ = []; d.ui.toastT = 0; d.S.bat.noche = E.bat * 0.12; c.place(40, 39.6, Math.PI / 2); d.sim(0.6); const nav = d.G.nav && { id: d.G.nav.poi.id, len: Math.round(d.G.nav.route.len) }, toast = document.querySelector('#toast').textContent;
  return { used: +used.toFixed(3), dist: +dist.toFixed(1), min: +(dist * E.bat / E.erange).toFixed(3), max: +(dist * 1.4 * E.bat / E.erange).toFixed(3), onB, fuel: d.S.fuel.noche, nav, toast }`);
await frames(page, 3);
ok('электромобиль: батарея уходит с дорогой и газом, бензина в нём нет, слышен электромотор', evd.used > evd.min && evd.used <= evd.max * 1.02 && evd.dist > 40 && evd.onB && evd.fuel === 0 && await ev(`return d.sound.ev === true && (d.sound.L.ev_motor ? d.sound.evRec === true : !!d.sound.evg)`), JSON.stringify(evd));
ok('батарея садится: предупреждение, указатель с молнией краснеет, маршрут к ближней зарядке', evd.nav && evd.nav.id === 'charge' && evd.nav.len > 30 && evd.toast.startsWith('Батарея садится') && await ev(`const f = document.querySelector('#fuel'); return f.classList.contains('low') && f.classList.contains('ev') && d.G.zoneP === d.poiById('charge')`), JSON.stringify(evd));
// зарядка
const cs = await ev(`const E = d.CARS.noche, st = d.poiById('charge').stop; d.car.place(st.x, st.z, st.ang); d.S.money = 100; d.S.bat.noche = E.bat * 0.15; window.__inp.thr = 0; d.sim(0.4); return { enter: d.G.enter && d.G.enter.id, need: d.chargeCost(E.bat * 0.85), b0: d.S.bat.noche }`);
await frames(page, 3);
const cs2 = await ev(`const q = (s) => document.querySelector(s), hint = q('#hint').textContent; d.H.accept(); const F = d.G.fueling, on = F && F.key, dur = F ? F.dur : 0; window.__inp.thr = 1; d.sim(2.5); const mid = d.S.bat.noche, held = d.car.speed < 0.2, pump = d.sound.pumpOn, charge = d.sound.chargeOn, plug = d.sound.plays.ev_plug || 0, chg0 = d.sound.plays.ev_charged || 0; window.__inp.thr = 0; return { hint, on, dur: +dur.toFixed(2), mid: +mid.toFixed(2), held, pump, charge, plug, chg0 }`);
await frames(page, 3);
const cs3 = await ev(`const q = (s) => document.querySelector(s), hint = q('#hint').textContent, m0 = d.S.money; d.H.accept(); const stopped = !d.G.fueling, got = d.S.bat.noche - ${cs.b0}, paid = m0 - d.S.money; d.sim(0.2); return { hint, stopped, got: +got.toFixed(2), paid, want: d.chargeCost(got), toast: q('#toast').textContent, text: 'Заряжено ' + Math.round(got) + ' кВт·ч · −$' + paid, pump: d.sound.pumpOn, charge: d.sound.chargeOn, plug: d.sound.plays.ev_plug || 0, chime: d.sound.plays.ev_charged || 0 }`);
ok('у зарядки: подсказка с ценой, батарея наполняется, машина стоит', cs.enter === 'charge' && cs2.hint.includes('зарядить: $' + cs.need) && cs.need === 9 && cs2.on === 'bat' && Math.abs(cs2.dur - 12) < 0.05 && Math.abs(cs2.mid - (cs.b0 + 3.4 * 2.5)) < 0.3 && cs2.held && !cs2.pump && cs2.charge && cs2.plug >= 1, JSON.stringify([cs, cs2]));
ok('зарядку можно прервать: платишь за то, что успело зарядиться', cs3.hint.startsWith('Зарядка…') && cs3.hint.includes('хватит') && cs3.stopped && cs3.got > 7 && cs3.got < 10 && cs3.paid === cs3.want && cs3.paid >= 1 && cs3.toast === cs3.text && !cs3.pump && !cs3.charge && cs3.plug === cs2.plug + 1 && cs3.chime === cs2.chg0, JSON.stringify(cs3));
const cs4 = await ev(`const E = d.CARS.noche, q = (s) => document.querySelector(s); d.sim(3.2); d.S.bat.noche = E.bat - 4; d.S.money = 50; d.H.accept(); const dur = d.G.fueling ? d.G.fueling.dur : 0; d.sim(2); const out = { dur, done: !d.G.fueling, full: +d.S.bat.noche.toFixed(2), money: d.S.money, toast: q('#toast').textContent, chime: d.sound.plays.ev_charged || 0, charge: d.sound.chargeOn }; d.sim(0.2); return out`);
await frames(page, 3);
const cs5 = await ev(`const q = (s) => document.querySelector(s), hintFull = q('#hint').textContent; d.S.bat.noche = 10; d.S.money = 0; d.sim(0.2); return { hintFull }`); await frames(page, 3);
const cs6 = await ev(`const q = (s) => document.querySelector(s), hintPoor = q('#hint').textContent; d.H.accept(); const poor = !d.G.fueling; d.S.money = 100; const g = d.poiById('gas').stop; d.car.place(g.x, g.z, g.ang); d.sim(0.4); return { hintPoor, poor }`); await frames(page, 3);
const cs7 = await ev(`const q = (s) => document.querySelector(s), evAtGas = q('#hint').textContent; d.H.accept(); const noPump = !d.G.fueling, m = d.S.money; d.sim(0.2); return { evAtGas, noPump, m }`);
ok('зарядка до полной кончается сама (сигнал «заряжено»); полной батарее и пустому кошельку станция отказывает', cs4.dur === 1.5 && cs4.done && cs4.chime === cs3.chime + 1 && !cs4.charge && cs4.full === 48 && cs4.money === 49 && cs4.toast === 'Заряжено 4 кВт·ч · −$1' && cs5.hintFull === 'Батарея заряжена' && cs6.hintPoor === 'Не хватает денег на зарядку' && cs6.poor, JSON.stringify([cs4, cs5, cs6]));
ok('электромобилю колонка ни к чему: подсказка есть, бензин не льют', cs7.evAtGas === 'Здесь бензин — электромобилю нужна зарядка' && cs7.noPump && cs7.m === 100, JSON.stringify(cs7));
// пустая батарея — буксир к зарядке
const tw2 = await ev(`const E = d.CARS.noche, c = d.car; d.sim(3); d.ride('club', 'market', 1, false, 'normal'); c.place(-100, 39.6, Math.PI / 2); d.S.bat.noche = 0.05; d.S.money = 50; const n0 = d.G.towed || 0; window.__inp = { thr: 1, steer: 0, hand: false, abs: null };
  d.sim(3); const dry = c.noFuel; let t = 0; while (t < 30 && (d.G.towed || 0) === n0) { d.sim(0.25); t += 0.25; } window.__inp.thr = 0; const at = d.pois.filter(p => p.func === 'charge').some(p => Math.hypot(p.stop.x - c.x, p.stop.z - c.z) < 0.5);
  return { dry, t, at, bat: +(d.S.bat.noche / E.bat).toFixed(2), money: d.S.money, os: d.orders.state, noFuel: c.noFuel, toast: document.querySelector('#toast').textContent }`);
ok('пустая батарея: машина встаёт, буксир везёт к зарядке за $20, заказ сорван', tw2.dry && tw2.at && tw2.bat === 0.18 && tw2.money === 30 && tw2.os === 'free' && !tw2.noFuel && tw2.toast === 'Буксир до зарядки: −$20', JSON.stringify(tw2));
// гибрид
const hy = await ev(`d.sim(4.2); if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9; d.S.owned.push('canela'); d.S.car = 'canela'; d.setCar('canela'); const E = d.CARS.canela, c = d.car, q = (s) => document.querySelector(s); d.S.bat.canela = 0.15; d.S.fuel.canela = E.tank; d.ui.toastQ = []; d.ui.toastT = 0;
  c.place(-140, 39.6, Math.PI / 2); window.__inp.thr = 1; d.sim(1); const onB = d.onBattery(), f1 = d.S.fuel.canela, b1 = d.S.bat.canela; d.sim(5); window.__inp.thr = 0; const f2 = d.S.fuel.canela;
  return { model: c.model, paint: [c.paintU.uPaintK.value.x, +c.paintU.uPaintTo.value.x.toFixed(3)], onB, f1, b1: +b1.toFixed(3), b2: d.S.bat.canela, used: +(f1 - f2).toFixed(3), onB2: d.onBattery(), toast: q('#toast').textContent, tank: E.tank }`);
await frames(page, 3);
const hy2 = await ev(`const q = (s) => document.querySelector(s), bar2 = !q('#fuel-b2').classList.contains('hide'), evCls = q('#fuel').classList.contains('ev'), snd = d.sound.ev; const st = d.poiById('charge2').stop; d.S.money = 100; d.car.place(st.x, st.z, st.ang); d.sim(0.4); return { bar2, evCls, snd }`); await frames(page, 3);
const hy3 = await ev(`const q = (s) => document.querySelector(s), E = d.CARS.canela, hintC = q('#hint').textContent; d.H.accept(); const key = d.G.fueling && d.G.fueling.key; d.sim(4.8); const bat = d.S.bat.canela, done = !d.G.fueling, m1 = d.S.money, onB = d.onBattery(); d.S.fuel.canela = E.tank / 2; const g = d.poiById('gas2').stop; d.car.place(g.x, g.z, g.ang); d.sim(0.4); return { hintC, key, bat, done, m1, onB, lit: Math.round((E.tank - d.S.fuel.canela) * 0.4) }`); await frames(page, 3);
const hy4 = await ev(`const q = (s) => document.querySelector(s), E = d.CARS.canela, hintG = q('#hint').textContent; d.H.accept(); const key = d.G.fueling && d.G.fueling.key; d.sim(4); return { hintG, key, full: d.S.fuel.canela / E.tank > 0.97, done: !d.G.fueling }`);
ok('гибрид (Canela Hybrid): сначала едет на батарее, села — дальше на бензине', hy.model === 'taxi-canela' && hy.onB && hy.f1 === hy.tank && hy.b1 < 0.15 && hy.b1 > 0.08 && hy.b2 === 0 && hy.used > 0.05 && !hy.onB2 && hy.toast === 'Батарея села — дальше на бензине', JSON.stringify(hy));
ok('гибрид: на указателе бак и батарея, заряжается на станции, заправляется на колонке', hy2.bar2 && !hy2.evCls && hy2.snd === false && hy3.hintC.includes('зарядить: $3') && hy3.key === 'bat' && hy3.done && hy3.bat === 14 && hy3.m1 === 97 && hy3.onB && hy4.hintG.includes('заправить: $' + hy3.lit) && hy4.key === 'fuel' && hy4.full && hy4.done, JSON.stringify([hy2, hy3, hy4]));
// бензиновой машине зарядка не нужна
const gc = await ev(`d.sim(3); d.S.car = 'marina'; d.setCar('marina'); const st = d.poiById('charge').stop; d.car.place(st.x, st.z, st.ang); d.sim(0.4); return { car: d.car.id }`); await frames(page, 3);
const gc2 = await ev(`const hint = document.querySelector('#hint').textContent; d.H.accept(); return { hint, none: !d.G.fueling, snd: d.sound.ev, bar2: document.querySelector('#fuel-b2').classList.contains('hide') }`);
ok('бензиновой машине зарядка ни к чему', gc.car === 'marina' && gc2.bar2 && gc2.hint === 'Зарядка — для электромобилей и гибридов' && gc2.none && gc2.snd === false, JSON.stringify([gc, gc2]));
// покраска и диски
const pg = await ev(`d.sim(3); d.S.money = 100; d.ui.setMoney(100, false); d.H.garage(); const q = (s) => document.querySelector(s), U = () => d.show.cars.marina.paintU, cu = () => d.car.paintU, th0 = d.ui.thumbs.marina; window.__th0 = th0;
  const n = document.querySelectorAll('.g-item').length; q('[data-up="look"]').click(); const o = { n, sw: document.querySelectorAll('.sw').length, fac: document.querySelectorAll('.sw.fac').length, b0: q('#g-btn').textContent, title: q('#g-title').textContent, small0: q('[data-up="look"] small').textContent, hl: d.show.hl.children.length, stat: q('#g-stat').textContent };
  q('[data-sw="paint:sky"]').click(); q('[data-sw="rim:gold"]').click(); o.b1 = q('#g-btn').textContent; o.lab = [...document.querySelectorAll('.lk-l b')].map(e => e.textContent).join(); o.prev = [U().uPaintK.value.x, +U().uPaintTo.value.x.toFixed(3), U().uRim.value.w]; o.saved1 = [d.S.paint.marina, d.S.rims.marina, d.S.money, cu().uPaintK.value.x].join();
  q('[data-up="tires"]').click(); o.off = [U().uPaintK.value.x, U().uRim.value.w].join(); // ушёл с покраски — примерка снята
  q('[data-up="look"]').click(); q('[data-sw="paint:sky"]').click(); q('[data-sw="rim:gold"]').click(); d.S.money = 60; d.ui.renderGarage(); o.poorBtn = q('#g-btn').textContent; q('#g-btn').click(); o.poor = [d.S.paint.marina, d.S.rims.marina, d.S.money].join();
  d.S.money = 100; d.ui.renderGarage(); q('#g-btn').click(); o.paid = 100 - d.S.money; o.after = [d.S.paint.marina, d.S.rims.marina].join(); o.car = [cu().uPaintK.value.x, +cu().uPaintTo.value.x.toFixed(3), cu().uRim.value.w]; o.small1 = q('[data-up="look"] small').textContent; o.b2 = q('#g-btn').textContent; o.thNew = d.ui.thumbs.marina !== th0;
  q('[data-sw="paint:stock"]').click(); o.b3 = q('#g-btn').textContent; const m3 = d.S.money; q('#g-btn').click(); o.free = [d.S.paint.marina, d.S.rims.marina, m3 - d.S.money, cu().uPaintK.value.x, cu().uRim.value.w].join();
  d.S.money = 40; d.ui.renderGarage(); q('[data-sw="paint:sky"]').click(); o.b4 = q('#g-btn').textContent; q('#g-btn').click(); o.last = [d.S.paint.marina, d.S.rims.marina, d.S.money].join(); o.cost = [d.lookCost('stock', 'stock', 'sky', 'gold'), d.lookCost('sky', 'gold', 'stock', 'stock'), d.lookCost('sky', 'gold', 'sky', 'mint'), d.lookCost('sky', 'gold', 'sky', 'gold')].join();
  q('[data-sw="paint:red"]').click(); d.H.back(); o.left = [d.G.state, U().uPaintK.value.x, +U().uPaintTo.value.x.toFixed(3), d.ui.lookSel].join(); return o`);
const hue0 = await hueShare(await ev(`return window.__th0`), 185, 225), hue1 = await hueShare(await ev(`return d.ui.thumbs.marina`), 185, 225);
ok('гараж: шестая строка — покраска; десять красок и пять вариантов дисков, первый образец — заводской', pg.n === 6 && pg.sw === 15 && pg.fac === 2 && pg.title === 'Покраска и диски' && pg.b0 === 'Выберите цвет' && pg.small0 === 'заводской вид' && pg.hl === 0 && pg.stat === 'Краска — $40 · диски — $30', JSON.stringify(pg));
ok('примерка: цвет сразу виден на машине в гараже, денег не берут; ушёл с покраски — машина как была', pg.b1 === 'Применить за $70' && pg.lab === 'Небо,Золото' && pg.prev[0] === 1 && Math.abs(pg.prev[1] - 0.574) < 0.01 && pg.prev[2] === 1 && pg.saved1 === 'stock,stock,100,0' && pg.off === '0,0', JSON.stringify(pg));
ok('покраска: не хватает денег — не красят; заплатил — машина в городе перекрашена, диски золотые', pg.poorBtn.includes('Нужно $70') && pg.poor === 'stock,stock,60' && pg.paid === 70 && pg.after === 'sky,gold' && pg.car[0] === 1 && Math.abs(pg.car[1] - 0.574) < 0.01 && pg.car[2] === 1 && pg.small1 === 'небо · золото' && pg.b2 === 'Выберите цвет', JSON.stringify(pg));
ok('заводской вид возвращают бесплатно, новый цвет — снова за деньги; примерил и ушёл из гаража — ничего не изменилось', pg.b3 === 'Вернуть бесплатно' && pg.free === 'stock,gold,0,0,1' && pg.b4 === 'Применить за $40' && pg.last === 'sky,gold,0' && pg.cost === '70,0,30,0' && pg.left.startsWith('play,1,0.574,'), JSON.stringify(pg));
ok('миниатюра в автосалоне перекрашена: кузов стал голубым', pg.thNew && hue0 < 0.03 && hue1 > 0.12, `доля голубого: было ${hue0}, стало ${hue1}`);
await ev(`const k = window.__keep7; d.S.owned = k.owned; d.S.car = k.car; d.setCar(k.car); d.S.bat.noche = 12.5; d.G.nav = null; d.G.fueling = null; d.ui.toastQ = []; d.ui.toastT = 0; d.sim(0.2);`);
// 7м. свои машины: электроседан, гибридный кроссовер, электроминивэн (модели Tripo с заводской краской в текстуре)
const nc = await ev(`const out = {}; window.__keep7m = { car: d.S.car, owned: d.S.owned.slice(), xp: d.S.xp }; if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9; d.S.xp = 6000;
  for (const id of ['noche', 'canela', 'bahia']) { const E = d.CARS[id]; if (!d.S.owned.includes(id)) d.S.owned.push(id); d.S.car = id; d.S.bat[id] = E.bat; d.S.fuel[id] = E.tank; d.S.paint[id] = 'stock'; d.setCar(id); const c = d.car;
    window.__inp = { thr: 1, steer: 0, hand: false, abs: null }; c.place(-140, 39.6, Math.PI / 2); const x0 = c.x; d.sim(4); window.__inp = { thr: 0, steer: 0, hand: true, abs: null }; d.sim(1);
    out[id] = { model: c.model, seats: c.seats ? c.seats.length : 0, len: +c.len.toFixed(2), wid: +c.wid.toFixed(2), parts: c.doors.length + (c.lid ? 1 : 0), dist: +(c.x - x0).toFixed(1), bat: +(E.bat - d.S.bat[id]).toFixed(3), fuel: +(E.tank - d.S.fuel[id]).toFixed(3), onB: d.onBattery(), from: +c.paintU.uPaintFrom.value.y.toFixed(3), k: c.paintU.uPaintK.value.x, glass: !!(d.model('taxi-' + id) || {}).glassGeo }; }
  return out`);
ok('свои машины: модели загружены (стёкла — часть кузова, отдельной оболочки нет), у седана четыре места, у кроссовера и минивэна по шесть; двери и багажник открываются; длина — по модели', ['noche', 'canela', 'bahia'].every(id => nc[id].model === 'taxi-' + id && nc[id].parts === 3 && !nc[id].glass) && nc.noche.seats === 4 && nc.canela.seats === 6 && nc.bahia.seats === 6 && nc.noche.len === 4.51 && nc.canela.len === 4.48 && nc.bahia.len === 4.78 && nc.bahia.wid === 1.96, JSON.stringify(nc));
ok('свои машины едут: электроседан и минивэн тратят батарею, гибрид сначала едет на батарее', ['noche', 'canela', 'bahia'].every(id => nc[id].dist > 20 && nc[id].bat > 0) && nc.noche.fuel === 0 && nc.bahia.fuel === 0 && nc.canela.fuel === 0 && nc.canela.onB, JSON.stringify(nc));
const nc2 = await ev(`d.S.car = 'noche'; d.setCar('noche'); d.S.money = 200; d.ui.setMoney(200, false); window.__thN0 = d.ui.thumbs.noche; d.H.garage(); const q = (s) => document.querySelector(s); q('[data-up="look"]').click();
  q('[data-sw="paint:white"]').click(); const btn = q('#g-btn').textContent; q('#g-btn').click(); const c = () => d.car.paintU; const out = { btn, paint: d.S.paint.noche, k: c().uPaintK.value.x, from: +c().uPaintFrom.value.y.toFixed(3), to: +c().uPaintTo.value.z.toFixed(2), thNew: d.ui.thumbs.noche !== window.__thN0 }; d.H.back(); d.sim(0.3); return out`);
const lightShare = (url) => page.evaluate(async (url) => { const im = new Image(); im.src = url; await im.decode(); const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); const D = g.getImageData(0, 0, c.width, c.height).data; let n = 0, hit = 0;
  for (let i = 0; i < D.length; i += 4) { if (D[i + 3] < 200) continue; n++; const mx = Math.max(D[i], D[i + 1], D[i + 2]) / 255, mn = Math.min(D[i], D[i + 1], D[i + 2]) / 255; if (mx > 0.72 && (mx - mn) / mx < 0.2) hit++; } return n ? +(hit / n).toFixed(3) : 0; }, url);
const wN0 = await lightShare(await ev(`return window.__thN0`)), wN1 = await lightShare(await ev(`return d.ui.thumbs.noche`));
ok('чёрный седан перекрашивается: белая краска ложится на чёрный кузов (и в городе, и на миниатюре в автосалоне)', nc2.paint === 'white' && nc2.k === 1 && nc2.from === 0 && nc2.to > 0.9 && nc2.thNew && wN1 > wN0 + 0.15, JSON.stringify([nc2, wN0, wN1]));
await ev(`const k = window.__keep7m; d.S.paint.noche = 'stock'; d.S.owned = k.owned; d.S.car = k.car; d.S.xp = k.xp; d.setCar(k.car); d.G.nav = null; d.G.fueling = null; d.ui.toastQ = []; d.ui.toastT = 0; d.sim(0.2);`);
// 7и. концерт у «Рио»: расписание, публика и свет, заказы на концерт и с концерта, звук
const gt = await ev(`const mk = () => new d.concert.constructor(), C = mk(), DAY = 430, log = []; for (let t = 0; t < DAY * 3; t += 0.5) { C.update(0.5, t, DAY, 3); for (const e of C.events) log.push(e.t + '@' + Math.round(t % DAY) + '/' + Math.floor(t / DAY)); C.events.length = 0; }
  const lo = mk(); for (let t = 0; t < DAY; t += 0.5) lo.update(0.5, t, DAY, 2); const off = mk(); off.off = true; for (let t = 0; t < DAY; t += 0.5) off.update(0.5, t, DAY, 5); return { log: log.join(' '), n: C.n, low: lo.events.length, off: off.events.length }`);
ok('концерт у «Рио»: раз в два вечера и только с третьего уровня; сбор, концерт и разъезд идут друг за другом', gt.log === 'soon@150/0 show@195/0 out@325/0 none@385/0 soon@150/2 show@195/2 out@325/2 none@385/2' && gt.n === 2 && gt.low === 0 && gt.off === 0, JSON.stringify(gt));
const cg0 = await ev(`const C = d.concert, G = d.gig, p = d.poiById('rio'); C.off = false; d.S.xp = 300; d.night(1); d.rain(0); d.ui.toastQ = []; d.ui.toastT = 0; if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9; d.orders.forceKind = null; window.__inp = { thr: 0, steer: 0, hand: false, abs: null }; d.police.on = false; d.traffic.ghost = true;
  window.__ppl0 = d.people.list.length; d.car.place(p.stop.x - 9, p.stop.z + 1.2, Math.PI / 2); d.G.cam.x = d.car.x; d.G.cam.z = d.car.z; d.sim(0.3); const none = [C.phase, G.here, G.fx.visible].join(); C.start('soon'); d.sim(0.2); return { none, n: G.crowd.length, left: G.crowd.filter(m => m.slot.side < 0).length }`);
await frames(page, 4);
const cg1 = await ev(`const C = d.concert, G = d.gig, q = (s) => document.querySelector(s), toast = q('#toast').textContent, sub = q('#st-sub').textContent, mark = [...document.querySelectorAll('#marks .mark')].some(m => m.style.display !== 'none' && m.innerHTML.includes('#ff8fd0'));
  d.sim(16); const mid = { here: G.here, moving: G.crowd.filter(m => m.p && m.p.moving).length, dance: G.dancing, fx: G.fx.visible }; d.ui.toastQ = []; d.ui.toastT = 0; d.sim(30); return { toast, sub, mark, mid, phase: C.phase }`);
await frames(page, 4);
const cg2 = await ev(`const C = d.concert, G = d.gig, q = (s) => document.querySelector(s), P = d.poiById('rio'), toast = q('#toast').textContent, sub = q('#st-sub').textContent; d.sim(16); const s0 = G.spots.map(s => [s.disc.position.x, s.disc.position.z]); d.sim(0.5);
  const st = G.crowd.filter(m => m.st === 'stand'), moved = G.spots.every((s, i) => Math.hypot(s.disc.position.x - s0[i][0], s.disc.position.z - s0[i][1]) > 0.05);
  return { toast, sub, phase: C.phase, here: G.here, stand: st.length, dancing: G.dancing, place: st.every(m => Math.abs(m.p.x - m.slot.x) < 0.01 && m.p.z > G.front + 0.5 && m.p.z < P.stop.z - 1.5 && Math.abs(m.p.x - P.door.x) > 2.4), clip: st.filter(m => m.p.an && m.p.an.cur && ['dance1', 'dance2', 'cheer', 'clap'].includes(m.p.an.cur.name)).length, folk: d.people.folk,
    fx: G.fx.visible, k: +G.k.toFixed(2), lit: G.spots.every(s => s.disc.material.opacity > 0.2 && s.beam.material.opacity > 0.1 && s.disc.position.z > G.front && s.disc.position.z < P.stop.z + 4) && G.sky.every(b => b.material.opacity > 0.1), moved, ppl: d.people.list.length - window.__ppl0 }`);
ok('перед концертом: подсказка, отсчёт в строке состояния, нота над театром; публика подходит к «Рио» пешком', cg0.none === 'none,0,false' && cg0.n === 24 && cg0.left >= 8 && cg0.left <= 16 && cg1.toast === 'Скоро концерт у «Рио»: зрители едут туда' && /^Концерт у «Рио» · через 0:4\d$/.test(cg1.sub) && cg1.mark && cg1.mid.here >= 6 && cg1.mid.here < 24 && cg1.mid.moving >= 3 && cg1.mid.dance === 0 && !cg1.mid.fx, JSON.stringify([cg0, cg1]));
ok('концерт идёт: вся публика у театра по обе стороны от дорожки и танцует, по площади ходят цветные пятна от прожекторов', cg1.phase === 'show' && cg2.toast === 'Концерт у «Рио» начался' && /^Концерт у «Рио» · идёт · 2:0\d$/.test(cg2.sub) && cg2.here === 24 && cg2.stand >= 22 && cg2.dancing >= 22 && cg2.place && (!cg2.folk || cg2.clip >= 14) && cg2.fx && cg2.k > 0.95 && cg2.lit && cg2.moved && cg2.ppl === 24, JSON.stringify(cg2));
const cg3 = await ev(`const o = d.orders, c = {}; let bad = 0; for (let i = 0; i < 120; i++) { o.makeOffer(); const f = o.offer; c[f.kind] = (c[f.kind] || 0) + 1;
    if (f.kind === 'gig' && (f.to.id !== 'rio' || f.from.id === 'rio' || f.lug || f.n > 3 || f.hot !== 1 || f.fare !== Math.round((5 + 12.5 * f.len * 0.0025) * (1 + 0.2 * (f.n - 1)) * 1.3 * (f.rain ? 1.25 : 1) * (f.night ? 1.2 : 1)))) bad++; o.decline(); }
  let card = ''; for (let i = 0; i < 60 && !(o.offer && o.offer.kind === 'gig'); i++) { if (o.state === 'offer') o.decline(); o.makeOffer(); }
  if (o.offer && o.offer.kind === 'gig') card = [document.querySelector('#of-kind b').textContent, document.querySelector('#of-kind').className, document.querySelector('#of-route').textContent.endsWith('«Рио»')].join('|'); if (o.state === 'offer') o.decline();
  d.S.xp = 100; let low = 0; for (let i = 0; i < 60; i++) { o.makeOffer(); if (o.offer.kind === 'gig' || o.offer.to.id === 'rio') low++; o.decline(); } d.S.xp = 300; o.next = 1e9; return { c, bad, card, low }`);
ok('на концерт: около половины заказов — зрители к «Рио», тариф ×1,3, без багажа; пока Восточный остров закрыт, их не дают', cg3.c.gig >= 40 && cg3.c.gig <= 82 && cg3.bad === 0 && cg3.card === 'На концерт|kind k-gig|true' && cg3.low === 0, JSON.stringify(cg3));
await ev(`d.tp('market'); d.ride('market', 'rio', 2, false, 'gig'); d.sim(1.2);`); await frames(page, 4);
const cg5 = await ev(`const o = d.orders, L = o.lastLine, q = (s) => document.querySelector(s); const out = { id: L && L.id, fem: !!o.order.fem, snd: !!(d.sound.ctx && d.sound.vbank), text: L && L.text, say: !q('#say').classList.contains('hide') && q('#say-t').textContent, st: q('#st-text').textContent, voice: d.sound.lastVoice };
  o.order.time = 20; const fare = o.order.fare, m0 = d.S.money; o.pay(); const r = o.result; out.pay = [r.kind, r.stars, r.total >= fare, d.S.money - m0 === r.total, r.line].join('|'); o.finish(); o.next = 1e9; return out`);
ok('зритель в машине: здоровается облачком и голосом — мужским или женским, смотря кто сел первым (этап 12.4); в строке состояния — «На концерт», поездка оплачена', cg5.id === (cg5.fem ? 'gigf_hello' : 'gig_hello') && cg5.text === 'К «Рио», на концерт!' && cg5.say === cg5.text && cg5.st === 'На концерт' && (!cg5.snd || cg5.voice === cg5.id) && cg5.pay === 'gig|5|true|true|Успели! Спасибо!', JSON.stringify(cg5));
// звук: рядом с театром — бит, радио тише; вдали — ничего
await ev(`const p = d.poiById('rio'); d.car.place(p.stop.x - 9, p.stop.z + 1.2, Math.PI / 2); d.G.cam.x = d.car.x; d.G.cam.z = d.car.z; d.sim(0.3);`);
await page.waitForFunction(() => { const s = window.__dbg.sound; return !s.ctx || (s.cg && s.cbars >= 1 && s.concertK > 0.8 && s.duck < 0.5); }, null, { timeout: 8000 }).catch(() => {});
const cg7 = await ev(`const s = d.sound, near = { ctx: !!s.ctx, k: +(s.concertK || 0).toFixed(2), cg: !!s.cg, bars: s.cbars || 0, duck: s.duck }; d.car.place(-140, 39.6, Math.PI / 2); d.sim(0.2); return near`); await frames(page, 4);
const cg8 = await ev(`const s = d.sound, out = { k: s.concertK, duck: s.duck }; const p = d.poiById('rio'); d.car.place(p.stop.x - 9, p.stop.z + 1.2, Math.PI / 2); d.G.cam.x = d.car.x; d.G.cam.z = d.car.z; d.sim(0.3); return out`);
ok('концерт слышен у театра: бит и гул толпы из кода, радио делается тише; вдали его не слышно', (!cg7.ctx || (cg7.k > 0.8 && cg7.cg && cg7.bars >= 1 && cg7.duck < 0.5)) && cg8.k === 0 && (!cg7.ctx || cg8.duck === 1), JSON.stringify([cg7, cg8]));
// машина едет на зрителя — он отскакивает и возвращается
const cg9 = await ev(`const G = d.gig, c = d.car, row = G.crowd.filter(q => q.st === 'stand' && q.slot.side < 0 && q.slot.z > G.front + 1.75 && q.slot.z < G.front + 2.45).sort((a, b) => a.slot.x - b.slot.x), m = row[0]; if (!m) return { none: true };
  c.place(m.slot.x - 7, m.slot.z, Math.PI / 2); window.__inp = { thr: 1, steer: 0, hand: false, abs: null }; let hit = false, off = 0; for (let i = 0; i < 45 && !hit; i++) { d.sim(1 / 30); hit = m.cool > 0; } d.sim(0.4); off = Math.hypot(m.p.x - m.slot.x, m.p.z - m.slot.z); window.__inp.thr = -1; d.sim(0.8); window.__inp.thr = 0;
  const p = d.poiById('rio'); c.place(p.stop.x - 9, p.stop.z + 1.2, Math.PI / 2); d.sim(3); return { hit, off: +off.toFixed(2), back: Math.hypot(m.p.x - m.slot.x, m.p.z - m.slot.z) < 0.02 }`);
ok('машина едет прямо на зрителя — он отскакивает в сторону, а потом встаёт на место', cg9.hit && cg9.off > 0.6 && cg9.back, JSON.stringify(cg9));
// после концерта
const cg4 = await ev(`const o = d.orders, C = d.concert, D = d.demand, c = {}; C.start('out'); C.count = 1; C.eve = -1; d.ui.toastT = 0; d.ui.toastQ = []; d.sim(0.2); D.off = false; D.start(4, 'lights'); let bad = 0; d.car.place(-100, 39.6, Math.PI / 2); d.sim(0.1);
  for (let i = 0; i < 120; i++) { o.makeOffer(); const f = o.offer; c[f.kind] = (c[f.kind] || 0) + 1; if (f.kind === 'after' && (f.from.id !== 'rio' || f.n < 2 || f.n > 4 || f.lug || f.hot !== 1 || f.fare !== Math.round((5 + 12.5 * f.len * 0.0025) * (1 + 0.2 * (f.n - 1)) * 1.6 * (f.rain ? 1.25 : 1) * (f.night ? 1.2 : 1)))) bad++; o.decline(); }
  D.zone = null; D.off = true; D.events.length = 0; const p = d.poiById('rio'); d.car.place(p.stop.x - 9, p.stop.z + 1.2, Math.PI / 2); d.G.cam.x = d.car.x; d.G.cam.z = d.car.z; d.sim(0.4); let here = 0; for (let i = 0; i < 40; i++) { o.makeOffer(); if (o.offer.kind === 'after') here++; o.decline(); } o.next = 1e9;
  return { c, bad, here, dancing: d.gig.dancing, crowd: d.gig.here }`);
await frames(page, 4);
const cg10 = await ev(`const C = d.concert, G = d.gig, q = (s) => document.querySelector(s), out = { toast: q('#toast').textContent, sub: q('#st-sub').textContent }; d.sim(42); out.mid = { here: G.here, going: G.crowd.filter(m => m.st === 'go').length, fxK: +G.k.toFixed(2) }; d.sim(22); out.phase = C.phase; d.sim(36);
  out.end = { here: G.here, ppl: d.people.list.length - window.__ppl0, gone: G.crowd.every(m => m.st === 'gone'), fx: G.fx.visible }; C.off = true; d.sim(0.2); return out`);
await frames(page, 3);
ok('с концерта: большинство заказов — от «Рио», компании по двое-четверо, тариф ×1,6 (со спросом не складывается), такси у входа их тоже получает', cg4.c.after >= 68 && cg4.c.after <= 110 && cg4.bad === 0 && cg4.here >= 20 && cg4.dancing === 0 && cg4.crowd === 24 && cg10.toast === 'Концерт кончился — у «Рио» ждут такси' && /^С концерта ×1,6 «Рио» · [01]:\d\d$/.test(cg10.sub), JSON.stringify([cg4, cg10.toast, cg10.sub]));
ok('публика расходится пешком, свет гаснет, после концерта у театра никого лишнего', cg10.mid.here < 24 && cg10.mid.going >= 1 && cg10.mid.fxK < 0.05 && cg10.phase === 'none' && cg10.end.here === 0 && cg10.end.ppl === 0 && cg10.end.gone && !cg10.end.fx && await ev(`return document.querySelector('#st-sub').textContent.startsWith('Ур. 4')`), JSON.stringify(cg10));
// 7к. сюжет: шесть глав — поездки с людьми города
// глава от предложения до оплаты: машина сама оказывается у пассажира и у цели; before — что сделать с заказом перед высадкой
const chapter = async (before = '') => {
  const a = await ev(`const o = d.orders, Y = d.story; if (o.state !== 'free') o.cancel(); Y.wait = 0; o.makeOffer(); const ch = o.offer.story; if (!ch) { o.decline(); return { no: true }; }
    const head = document.querySelector('#of-head').textContent, row = document.querySelector('#of-kind b').textContent + '|' + document.querySelector('#of-kind span').textContent, P = d.poiById(ch.from); d.car.place(P.stop.x, P.stop.z, P.stop.ang); d.G.cam.x = d.car.x; d.G.cam.z = d.car.z; o.accept(); d.sim(0.2);
    const p0 = o.pax[0], look = [d.people.folk ? d.people.typeOf(p0).id : '', p0.look.hat || '', p0.look.bag || ''].join(); let t = 0; while (o.state !== 'ride' && t < 20) { d.sim(0.25); t += 0.25; } d.sim(1);
    return { idx: ch.idx, head, row, route: o.order.from.id + '>' + o.order.to.id, kind: o.order.kind, look, female: o.order.female, state: o.state, hello: o.lastLine && o.lastLine.id + '|' + o.lastLine.text, rain: d.weather.raining }`);
  if (a.no) return a;
  await frames(page, 4);
  const b2 = await ev(`const o = d.orders, q = (s) => document.querySelector(s), out = { st: q('#st-text').textContent, say: q('#say-t').textContent, sayFits: q('#say-t').offsetWidth <= innerWidth * 0.86 }; ${before}
    const T = d.poiById(o.order.to.id); d.car.place(T.stop.x, T.stop.z, T.stop.ang); d.G.cam.x = d.car.x; d.G.cam.z = d.car.z; const m0 = d.S.money; d.ui.toastQ = []; d.ui.toastT = 0; let t = 0; while (!o.paid && t < 20) { d.sim(0.25); t += 0.25; }
    const r = o.result; out.r = r && { stars: r.stars, sum: r.fare + r.tip + r.bonus - r.cut, total: r.total, story: r.story && [r.story.n, r.story.total, r.story.pay, r.story.xp, r.story.then || '', r.story.end].join(), line: r.line }; out.money = d.S.money - m0; out.done = d.S.story.done; out.wait = d.story.wait; out.concert = d.concert.phase; return out`);
  await frames(page, 4);
  const c = await ev(`const q = (s) => document.querySelector(s), out = { row: q('#dn-story').classList.contains('hide') ? '' : q('#dn-story-t').textContent + '|' + q('#dn-story-v').textContent, toast: q('#toast').textContent }; d.orders.finish(); d.orders.next = 1e9; d.sim(0.2); return out`);
  return { ...a, ...b2, ...c };
};
const sy0 = await ev(`const o = d.orders, S = d.S, Y = d.story, q = (s) => document.querySelector(s); Y.off = false; Y.wait = 0; S.story.done = 0; if (o.state !== 'free') o.cancel(); o.forceKind = null; d.night(0); d.rain(0); d.concert.off = true; d.ui.toastQ = []; d.ui.toastT = 0; S.xp = 300;
  const T = d.STORY, shape = T.length === 6 && Y.total === 6 && T.map(c => c.lvl).join() === '1,2,3,4,6,8' && T.every(c => c.title.length <= 18 && c.tag.length <= 14 && d.poiById(c.from) && d.poiById(c.to) && !d.poiById(c.from).svc && !d.poiById(c.to).svc && d.KINDS[c.kind] && c.pay > 0 && c.xp > 0 && ['hello', 'crash', 'good', 'bad'].every(k => c.lines[k] && c.lines[k][0].length <= 60) && d.poiOpen(c.from, c.lvl) && d.poiOpen(c.to, c.lvl));
  const t0 = S.stats.trips; S.stats.trips = 0; let early = 0; for (let i = 0; i < 20; i++) { o.makeOffer(); if (o.offer.story) early++; o.decline(); } S.stats.trips = Math.max(1, t0);
  o.makeOffer(); const f = o.offer, card = f.story ? [f.story.idx, f.from.id + '>' + f.to.id, f.kind, f.n, q('#of-head').textContent, q('#of-kind b').textContent, q('#of-kind span').textContent, q('#of-kind').className, f.hot, f.fare === Math.round((5 + 12.5 * f.len * 0.0025) * (f.rain ? 1.25 : 1) * (f.night ? 1.2 : 1))].join('|') : '';
  o.decline(); let again = 0; for (let i = 0; i < 10; i++) { o.makeOffer(); if (o.offer.story) again++; o.decline(); } o.makeOffer(); const head2 = q('#of-head').textContent; o.decline(); Y.trip(); o.makeOffer(); const back = !!o.offer.story; o.decline(); o.forceKind = 'normal'; Y.wait = 0; o.makeOffer(); const forced = !!o.offer.story; o.decline(); o.forceKind = null; o.next = 1e9;
  return { shape, early, card, again, head2, back, forced, xp: d.tripXp({ len: 400, stars: 5, kind: 'tourist', story: { xp: 30 } }) - d.tripXp({ len: 400, stars: 5, kind: 'tourist' }) }`);
ok('сюжет: шесть глав по уровням водителя; первая приходит карточкой «Сюжет · глава 1 из 6» после первой обычной поездки; отказался — вернётся после следующей', sy0.shape && sy0.early === 0 && sy0.card === '0|laundry>garage|tourist|1|Сюжет · глава 1 из 6|Старый таксист|не спешит|kind k-story|1|true' && sy0.again === 0 && sy0.head2 === 'Новый заказ' && sy0.back && !sy0.forced && sy0.xp === 30, JSON.stringify(sy0));
const sy1 = await chapter(`o.sayCd = 0; const m0x = o.say('mid', 0, true), m1 = o.say('mid', 1, true); o.sayCd = 0; o.crash(5); out.mid = [m0x && m0x.id, m1 && m1.id, m1 && m1.text === d.STORY[0].lines.mid[1], o.lastLine.id].join(); o.order.crashes = 0; o.order.time = 20;`);
ok('глава 1: пассажир в шляпе, говорит своё (облачком, длинная реплика помещается), в строке состояния — название главы', sy1.idx === 0 && sy1.head === 'Сюжет · глава 1 из 6' && sy1.route === 'laundry>garage' && sy1.kind === 'tourist' && /^(pd-guy)?,fedora,$/.test(sy1.look) && sy1.female === false && sy1.state === 'ride' && sy1.hello === 'st1_hello|' + 'Тридцать лет я крутил тут баранку. Теперь твоя очередь.' && sy1.st === 'Старый таксист' && sy1.say === 'Тридцать лет я крутил тут баранку. Теперь твоя очередь.' && sy1.sayFits && sy1.mid === 'st1_mid,st1_mid2,true,st1_crash', JSON.stringify(sy1));
ok('глава довезена: премия сверх тарифа, строка на карточке итога, подсказка; следующая — через две обычные поездки', sy1.r && sy1.r.stars >= 4 && sy1.r.story === '1,6,20,30,,false' && sy1.r.total === sy1.r.sum + 20 && sy1.money === sy1.r.total && sy1.done === 1 && sy1.wait === 2 && sy1.row === 'Сюжет · глава 1 из 6|+$20' && sy1.toast === 'Сюжет: глава 1 из 6 пройдена' && sy1.r.line === 'Из тебя выйдет толк. Город в хороших руках.', JSON.stringify(sy1));
const sy2 = await ev(`const o = d.orders, Y = d.story, S = d.S; Y.wait = 2; let soon = 0; for (let i = 0; i < 10; i++) { o.makeOffer(); if (o.offer.story) soon++; o.decline(); } Y.trip(); const w1 = Y.wait; Y.trip(); S.xp = 0; let low = 0; for (let i = 0; i < 10; i++) { o.makeOffer(); if (o.offer.story) low++; o.decline(); } S.xp = 60; o.next = 1e9; return { soon, w1, low, lvl: d.levelOf(60).lvl }`);
const sy3 = await chapter(`o.order.time = o.order.par * 1.6;`);
ok('глава 2 ждёт второго уровня и двух поездок; опоздал с невестой — глава засчитана, но без премии', sy2.soon === 0 && sy2.w1 === 1 && sy2.low === 0 && sy2.lvl === 2 && sy3.idx === 1 && sy3.route === 'hotel>hall' && sy3.kind === 'rush' && sy3.female === true && sy3.st === 'Невеста опаздывает' && sy3.r.stars <= 2 && sy3.r.story === '2,6,0,40,,false' && sy3.r.total === sy3.r.sum && sy3.done === 2 && sy3.row === 'Сюжет · глава 2 из 6|без премии' && sy3.r.line === 'Опоздать на собственную свадьбу…', JSON.stringify([sy2, sy3]));
await ev(`const C = d.concert; d.S.xp = 300; d.S.story.done = 3; C.off = false; C.count = 1; C.eve = -1; C.set('none'); C.events.length = 0;`);
const sy4 = await chapter(`o.order.time = 20;`);
const sy4b = await ev(`const C = d.concert, out = { phase: C.phase, crowd: d.gig.crowd.filter(m => m.st !== 'gone').length }; C.off = true; d.car.place(-140, 39.6, Math.PI / 2); d.G.cam.x = d.car.x; d.G.cam.z = d.car.z; d.sim(0.4); out.left = d.gig.here; return out`);
ok('глава 4: певицу довезли в «Рио» — этим же вечером у театра концерт', sy4.idx === 3 && sy4.route === 'casino>rio' && sy4.kind === 'vip' && sy4.row === 'Сюжет · глава 4 из 6|+$60' && sy4.r.story === '4,6,60,60,concert,false' && sy4.concert === 'soon' && sy4b.phase === 'soon' && sy4b.crowd === 24 && sy4b.left === 0, JSON.stringify([sy4, sy4b]));
await ev(`d.S.xp = 700; d.S.story.done = 4; d.rain(null); d.weather.raining = false; d.weather.left = 600; d.weather.rain = 0;`);
const sy5 = await chapter(`out.storm = [d.weather.raining, d.weather.left >= 120, d.weather.peak >= 0.9, d.weather.rain > 0.05].join(); o.order.time = 20;`);
await ev(`d.weather.raining = false; d.weather.left = 900; d.rain(0); d.S.xp = 1260; d.S.story.done = 5;`);
const sy6 = await chapter(`o.order.time = 20;`);
const sy7 = await ev(`const o = d.orders, Y = d.story; Y.wait = 0; let more = 0; for (let i = 0; i < 20; i++) { o.makeOffer(); if (o.offer.story) more++; o.decline(); } o.next = 1e9; d.ui.renderCareer('m-career'); const end = document.querySelector('#m-career .cr-story').textContent; d.S.story.done = 3; d.S.xp = 300; d.ui.renderCareer('m-career'); const mid = document.querySelector('#m-career .cr-story').textContent; d.S.xp = 100; d.ui.renderCareer('m-career'); const lock = document.querySelector('#m-career .cr-story').textContent;
  d.S.xp = 300; Y.off = true; d.ui.renderCareer('m-career'); const hidden = !document.querySelector('#m-career .cr-story'); return { more, end, mid, lock, hidden, info: JSON.stringify(Y.info(4)) }`);
ok('глава 5: заказ принят — начинается ливень; глава 6 — последняя: «Сюжет пройден», больше глав не предлагают', sy5.idx === 4 && sy5.route === 'pier>light' && sy5.rain === true && sy5.storm === 'true,true,true,true' && sy5.r.story === '5,6,80,70,,false' && sy6.idx === 5 && sy6.route === 'garage>pier' && /fedora,suitcase$/.test(sy6.look) && sy6.r.story === '6,6,150,100,,true' && sy6.toast === 'Сюжет пройден: город теперь ваш' && sy6.done === 6 && sy7.more === 0, JSON.stringify([sy5, sy6, sy7]));
ok('меню: строка «Сюжет: N из 6» — что дальше или с какого уровня', sy7.end === 'Сюжет: 6 из 6 · пройден' && sy7.mid === 'Сюжет: 3 из 6 · дальше — «Певица инкогнито»' && sy7.lock === 'Сюжет: 3 из 6 · дальше — с уровня 4' && sy7.hidden, JSON.stringify(sy7));
// 7л. поток объезжает стоящее такси
await ev(`const T = d.traffic, N = d.nodes, oth = (e, n) => e.a === n ? e.b : e.a;
  window.__ptKeep = { ghost: T.ghost, inp: window.__inp, x: d.car.x, z: d.car.z, a: d.car.a, st: d.G.state }; if (d.G.state !== 'play') d.setState('play'); T.ghost = false; d.police.on = false; if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9; d.rain(0);
  // машина потока k — на ребро e от узла from, в точку s
  window.__ptPut = (k, e, from, s, lane = 0, v = 0) => { const c = T.cars[k], Q = N[c.to]; if (Q.lock === c) Q.lock = null; T.setHot(c, false); c.e = e; c.from = from; c.to = oth(e, from); c.s = s; c.st = 'edge'; c.turn = null; c.next = null; c.hold = null; c.rel = null; c.lane = lane; c.v = v; c.bumped = 0; c.shift = 0; c.pass = null; c.passCd = 0; c.wait = 0; c.idle = 0; T.place(c); c.a = Math.atan2(c.fx, c.fz); return c; };
  // длинная улица и длинный проспект; улица, которая упирается в перекрёсток без светофора, и соседнее плечо этого перекрёстка
  const long = (f) => d.edges.filter(q => !q.bridge && !q.wb && !q.via && !q.far && f(q)).sort((a, b2) => b2.len - a.len || a.id - b2.id)[0]; // улицы островов (на Западном береге — кривые и под углом, эстакада — на высоте, в порту и аэропорту — тупики)
  const E1 = window.__ptE1 = long(q => q.type === 'st'), E2 = window.__ptE2 = long(q => q.type === 'ave'), E3 = window.__ptE3 = long(q => q.type === 'st' && !N[q.b].sig && N[q.b].out.length >= 3), E4 = window.__ptE4 = d.edges[N[E3.b].out.find(i => i !== E3.id)];
  // остальные машины стоят на дальних улицах и в сценах не участвуют
  window.__ptPark = () => { const used = new Set([E1, E2, E3, E4].flatMap(e => [...N[e.a].out, ...N[e.b].out])), free = d.edges.filter(q => !q.bridge && !q.via && !used.has(q.id)); for (const n of N) n.lock = null; T.cars.forEach((c, k) => { const e = free[(k >> 1) % free.length]; window.__ptPut(k, e, k % 2 ? e.a : e.b, e.len / 2 + (k >> 1 >= free.length ? 9 : 0)); c.bumped = 1e9; }); };
  // такси на ребре e по ходу от узла from: в точке s, в y метрах вправо от осевой
  window.__ptTaxi = (e, from, s, y) => { const A = N[from], B = N[oth(e, from)], dx = Math.sign(B.x - A.x), dz = Math.sign(B.z - A.z); window.__inp = { thr: 0, steer: 0, hand: true, abs: null }; d.car.place(A.x + dx * s - dz * y, A.z + dz * s + dx * y, Math.atan2(dx, dz)); d.G.cam.x = d.car.x; d.G.cam.z = d.car.z; };
  // прогон: что было с машинами ks — фазы объезда, самый большой сдвиг, откат назад, зазор до такси; each(t) — что сделать по ходу
  window.__ptRun = (sec, ks, each) => { const p0 = T.passes, x0 = d.car.x, z0 = d.car.z, out = { cars: ks.map(k => ({ ph: [], sh: 0, back: 0, s0: T.cars[k].s, gap: 99, order: 0 })), moved: 0, n: 0 }; d.car.events.length = 0;
    for (let t = 0; t < sec; t += 0.1) { if (each) each(t, out); d.sim(0.1); ks.forEach((k, i) => { const c = T.cars[k], o = out.cars[i], ph = c.pass ? c.pass.ph + (c.pass.onc ? '*' : '') : ''; if (ph && o.ph[o.ph.length - 1] !== ph) o.ph.push(ph); if (Math.abs(c.shift) > Math.abs(o.sh)) o.sh = +c.shift.toFixed(2); if (c.e === d.edges[o.e0 == null ? (o.e0 = c.e.id) : o.e0]) o.back = Math.max(o.back, +(o.s0 - c.s).toFixed(1)); o.gap = Math.min(o.gap, +(Math.hypot(c.x - d.car.x, c.z - d.car.z) - (c.wid + d.car.wid) / 2).toFixed(2)); if (!o.order && T.passes - p0 > out.n && !c.pass && o.ph.length) o.order = T.passes - p0; }); out.n = T.passes - p0; if (Math.hypot(d.car.x - x0, d.car.z - z0) > 0.1) out.moved++; }
    out.end = ks.map(k => { const c = T.cars[k]; return { pass: !!c.pass, sh: +c.shift.toFixed(2) }; }); out.hits = d.car.events.length; out.cars.forEach(o => { o.ph = o.ph.join(); }); return out; };
  window.__ptPark();`);
const pt0 = await ev(`const e = window.__ptE1, T = d.traffic; window.__ptPark(); window.__ptTaxi(e, e.a, e.len * 0.5, 1.85); d.sim(3.3); window.__ptPut(0, e, e.a, e.len * 0.5 - 34, 0, 8); T.cars[0].bumped = 0; const r = window.__ptRun(9, [0]); return r`);
ok('объезд: машина подъехала к стоящему такси — уходит на встречную, проезжает мимо в полуметре и возвращается в полосу', pt0.n === 1 && pt0.cars[0].ph === 'out*,in*' && pt0.cars[0].sh < -1.8 && pt0.cars[0].back === 0 && pt0.cars[0].gap >= 0.3 && pt0.cars[0].gap < 0.8 && pt0.moved === 0 && pt0.hits === 0 && !pt0.end[0].pass && pt0.end[0].sh === 0, JSON.stringify(pt0));
const pt1 = await ev(`const e = window.__ptE1, T = d.traffic; window.__ptPark(); window.__ptTaxi(e, e.a, e.len * 0.55, 1.85); for (const k of [0, 1, 2]) { window.__ptPut(k, e, e.a, e.len * 0.55 - 6.3 * (k + 1), 0, 0); T.cars[k].bumped = 0; } const early = window.__ptRun(2.5, [0, 1, 2]); return { early, r: window.__ptRun(30, [0, 1, 2]) }`);
ok('объезд: такси должно простоять три секунды; упёрлась вплотную — сдаёт назад; очередь из трёх разъезжается с хвоста, по одной', pt1.early.n === 0 && pt1.early.cars.every(o => !o.ph) && pt1.r.n === 3 && pt1.r.cars.every(o => /^back\*,out\*,in\*$/.test(o.ph) && o.back >= 1.5 && o.back <= 5 && o.gap >= 0.3) && pt1.r.cars.map(o => o.order).join() === '3,2,1' && pt1.r.moved === 0 && pt1.r.hits === 0 && pt1.r.end.every(q => !q.pass && q.sh === 0), JSON.stringify(pt1));
const pt2 = await ev(`const e = window.__ptE1, T = d.traffic; window.__ptPark(); window.__ptTaxi(e, e.a, e.len * 0.5, 1.85); d.sim(3.3); window.__ptPut(0, e, e.a, e.len * 0.5 - 6.3, 0, 0); window.__ptPut(1, e, e.b, 14, 0, 6); T.cars[0].bumped = T.cars[1].bumped = 0;
  let at = null; const r = window.__ptRun(16, [0], () => { const c = T.cars[0], o = T.cars[1]; if (!at && c.pass) at = { on: o.e === e && o.st === 'edge', ahead: +(e.len - o.s - c.s).toFixed(1) }; }); r.at = at; return r`);
ok('объезд: навстречу едет машина — ждём, пока проедет, и только потом выезжаем на встречную', pt2.n === 1 && pt2.at && (!pt2.at.on || pt2.at.ahead < -4) && pt2.cars[0].gap >= 0.3 && pt2.hits === 0, JSON.stringify(pt2));
const pt3 = await ev(`const e = window.__ptE2, T = d.traffic; window.__ptPark(); window.__ptTaxi(e, e.a, e.len * 0.5, 4.8); d.sim(3.3); window.__ptPut(0, e, e.a, e.len * 0.5 - 30, 1, 8); T.cars[0].bumped = 0; const a = window.__ptRun(9, [0]);
  window.__ptPark(); window.__ptTaxi(e, e.a, e.len * 0.5, 1.6); d.sim(3.3); window.__ptPut(0, e, e.a, e.len * 0.5 - 30, 0, 8); T.cars[0].bumped = 0; const b2 = window.__ptRun(9, [0]); return { a, b: b2, lw: e.lw }`);
ok('объезд на проспекте: по соседней полосе своего направления, без встречной; такси в левой полосе объезжают справа', pt3.a.n === 1 && pt3.a.cars[0].ph === 'out,in' && pt3.a.cars[0].sh < -1.8 && pt3.b.n === 1 && pt3.b.cars[0].ph === 'out,in' && pt3.b.cars[0].sh > 1.8 && pt3.a.cars[0].gap >= 0.3 && pt3.b.cars[0].gap >= 0.3 && pt3.a.moved + pt3.b.moved === 0, JSON.stringify(pt3));
const pt4 = await ev(`const e = window.__ptE1, T = d.traffic, stop = e.len - (e.kind === 'h' ? d.nodes[e.b].bx : d.nodes[e.b].bz) - 8.7; window.__ptPark(); window.__ptTaxi(e, e.a, stop - 4, 1.85); d.sim(3.3); window.__ptPut(0, e, e.a, stop - 10.3, 0, 0); T.cars[0].bumped = 0; const a = window.__ptRun(8, [0]);
  window.__ptPark(); window.__ptTaxi(e, e.a, e.len * 0.5, 1.85); window.__ptPut(1, e, e.a, e.len * 0.5 + 6.3, 0, 0).bumped = 1e9; d.sim(3.3); window.__ptPut(0, e, e.a, e.len * 0.5 - 6.3, 0, 0); T.cars[0].bumped = 0; const b2 = window.__ptRun(8, [0]);
  window.__ptPark(); window.__ptTaxi(e, e.a, e.len * 0.5, 1.85); d.sim(3.3); T.ghost = true; window.__ptPut(0, e, e.a, e.len * 0.5 - 34, 0, 8); T.cars[0].bumped = 0; const g = window.__ptRun(3, [0]); T.ghost = false; return { a, b: b2, g }`);
ok('объезд: у самой стоп-линии такси не объезжают (оно ждёт светофора), в очереди за другой машиной — тоже', pt4.a.n === 0 && !pt4.a.cars[0].ph && pt4.b.n === 0 && !pt4.b.cars[0].ph && !pt4.g.cars[0].ph, JSON.stringify(pt4));
const pt5 = await ev(`const e = window.__ptE1, T = d.traffic, A = d.nodes[e.a], E = d.CARS[d.S.car]; d.S.fuel[d.S.car] = E.tank; d.S.bat[d.S.car] = E.bat; d.car.locked = false; window.__ptPark(); window.__ptTaxi(e, e.a, e.len * 0.35, 1.85); d.sim(3.3); window.__ptPut(0, e, e.a, e.len * 0.35 - 6.3, 0, 0); T.cars[0].bumped = 0; let go = -1;
  const r = window.__ptRun(9, [0], (t) => { const c = T.cars[0]; if (go < 0 && c.pass && c.pass.ph === 'out' && c.v > 0.5) { go = t; window.__inp = { thr: 1, steer: 0, hand: false, abs: null }; } if (go >= 0 && t > go + 2.2) window.__inp = { thr: 0, steer: 0, hand: true, abs: null }; });
  const c = T.cars[0], dx = c.fx, dz = c.fz; r.go = go; r.behind = c.e === e ? +((d.car.x - A.x) * dx + (d.car.z - A.z) * dz - c.s).toFixed(1) : -1; window.__inp = { thr: 0, steer: 0, hand: true, abs: null }; return r`);
ok('объезд: такси тронулось, пока машина выруливала, — она возвращается в полосу за ним', pt5.go >= 0 && pt5.n === 0 && /^back\*,out\*,in\*$/.test(pt5.cars[0].ph) && !pt5.end[0].pass && pt5.end[0].sh === 0 && pt5.behind > 4 && pt5.hits === 0, JSON.stringify(pt5));
const pt6 = await ev(`const e = window.__ptE3, e4 = window.__ptE4, T = d.traffic, N = d.nodes[e.b]; window.__ptPark(); window.__ptTaxi(e, e.a, e.len * 0.45, 1.85); d.sim(3.3); window.__ptPut(0, e, e.a, e.len * 0.45 - 6.3, 0, 0); const B = window.__ptPut(1, e4, e4.a === e.b ? e4.b : e4.a, e4.len - 40, 0, 6); B.next = e; B.nextLane = 0; T.cars[0].bumped = B.bumped = 0;
  let held = 0, seen = 0, lockFree = 0; const r = window.__ptRun(22, [0], () => { const c = T.cars[0]; if (c.pass && c.pass.onc && B.st === 'edge' && B.e === e4 && B.v < 0.1) { seen++; if (B.hold !== N) held++; if (!T.cars.some(o => o.hold === N)) lockFree++; } });
  r.seen = seen; r.held = held; r.lockFree = lockFree; r.bWent = B.e !== e4; r.sig = !!N.sig; return r`);
ok('объезд: пока машина на встречной, с перекрёстка ей навстречу не выезжают — ждут у стоп-линии и едут после', pt6.n === 1 && !pt6.sig && pt6.seen > 5 && pt6.held === pt6.seen && pt6.lockFree === pt6.seen && pt6.bWent && pt6.hits === 0, JSON.stringify(pt6));
await ev(`const T = d.traffic, K = window.__ptKeep; window.__ptPark(); for (const c of T.cars) c.bumped = 0; T.ghost = K.ghost; window.__inp = K.inp; d.car.place(K.x, K.z, K.a); d.G.cam.x = K.x; d.G.cam.z = K.z; d.sim(0.3); if (d.G.state !== K.st) d.setState(K.st);`);
// 7н. стрелки маршрута — объёмные шевроны из светящегося стекла; бегут вдоль пути без скачков; полосы светофоров тем же стеклом; тонировка новых машин
const ar = await ev(`if (d.G.state !== 'play') d.setState('play'); if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9; d.G.nav = null; d.G.fueling = null; d.S.set.arrows = true; d.traffic.ghost = true; d.G.auto = false;
  window.__arKeep = { car: d.S.car, x: d.car.x, z: d.car.z, a: d.car.a, fuel: d.S.fuel[d.S.car] };
  const fx = d.fx, g = fx.mesh.geometry, P = g.attributes.position, part = g.attributes.aPart; let yMax = 0; const kinds = new Set(); for (let i = 0; i < P.count; i++) { yMax = Math.max(yMax, P.getY(i)); kinds.add(part.getX(i)); }
  d.tp('laundry'); d.ride('laundry', 'rio'); const o = d.orders, dt = 1 / 60; for (let i = 0; i < 60; i++) { d.sim(dt, dt); fx.update(dt, o.route, true, d.G.time); }
  // каждая стрелка — на пути и смотрит вдоль него (на углах путь сглажен: стрелка чуть срезает угол и поворачивает заранее)
  const R = o.route, near = (x, z) => { let bd = 1e9, ang = 0; for (let i = 1; i < R.pts.length; i++) { const a = R.pts[i - 1], b = R.pts[i], dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (L * L))), dd = Math.hypot(a[0] + dx * t - x, a[1] + dz * t - z); if (dd < bd) { bd = dd; ang = Math.atan2(dx, dz); } } return [bd, ang]; };
  let off = 0, turn = 0; const live = [...fx.live.values()].filter(a => a.f > 0.5); for (const a of live) { const [dd, ang] = near(a.x, a.z); off = Math.max(off, dd); let da = Math.abs(a.yaw - ang) % (2 * Math.PI); if (da > Math.PI) da = 2 * Math.PI - da; turn = Math.max(turn, da); }
  return { yMax: +yMax.toFixed(2), kinds: [...kinds].sort().join(), shader: fx.mat.type, depthWrite: fx.mat.depthWrite, shared: fx.glow.instanceMatrix === fx.mesh.instanceMatrix && fx.glow.geometry.attributes.aFade === fx.fade, n: fx.shown, live: live.length, off: +off.toFixed(2), turn: +turn.toFixed(2), state: o.state }`);
ok('стрелки маршрута объёмные: шеврон со срезанной кромкой и стенками, светящееся стекло со своим смешением, под каждой — отсвет на асфальте', ar.yMax > 0.4 && ar.kinds === '0,1,2' && ar.shader === 'ShaderMaterial' && ar.depthWrite === false && ar.shared && ar.n >= 8 && ar.state === 'ride', JSON.stringify(ar));
ok('стрелки лежат на пути и смотрят вдоль него', ar.live >= 8 && ar.off < 1.2 && ar.turn < 0.85, JSON.stringify(ar));
const ar2 = await ev(`const fx = d.fx, o = d.orders, dt = 1 / 60, prev = new Map(); let worst = 0, n = 0, routes = 0, last = null; const sw0 = fx.swaps; d.G.auto = true;
  for (let i = 0; i < 60 * 12; i++) { d.sim(dt, dt); if (o.route !== last) { routes++; last = o.route; } fx.update(dt, o.route, true, d.G.time);
    for (const [id, a] of fx.live) { const p = prev.get(id); if (p && a.born >= 1 && a.f > 0.05) { worst = Math.max(worst, Math.hypot(a.x - p[0], a.z - p[1])); n++; } }
    prev.clear(); for (const [id, a] of fx.live) prev.set(id, [a.x, a.z]); if (o.state !== 'ride') break; }
  d.G.auto = false; return { worst: +worst.toFixed(3), n, routes, swaps: fx.swaps - sw0, v: +d.car.speed.toFixed(1) }`);
ok('стрелки бегут ровно: пока такси едет по маршруту (его пересчитывают несколько раз в секунду), стрелка за кадр сдвигается не больше чем на 20 см', ar2.n > 2000 && ar2.routes > 20 && ar2.worst <= 0.2 && ar2.swaps <= 30, JSON.stringify(ar2));
const ar3 = await ev(`const fx = d.fx, o = d.orders, dt = 1 / 60; d.sim(dt, dt); fx.update(dt, o.route, true, d.G.time);
  const before = [...fx.live.entries()].map(([k, a]) => [k, a.x, a.z]), sw0 = fx.swaps, dr0 = fx.drops;
  fx.update(1e-6, { pts: o.route.pts.map(p => p.slice()), len: o.route.len }, true, d.G.time); // тот же путь, посчитанный заново
  let moved = 0; for (const [k, x, z] of before) { const a = fx.live.get(k); moved = a ? Math.max(moved, Math.hypot(a.x - x, a.z - z)) : 99; } const swS = fx.swaps - sw0, drS = fx.drops - dr0;
  const n1 = fx.shown; fx.update(0, null, false, d.G.time); const paused = fx.shown === n1 && fx.live.size === before.length; // пауза: всё как было
  // другой путь: старые стрелки гаснут на месте, новые проявляются
  const x = d.car.x, z = d.car.z; fx.update(dt, { pts: [[x, z], [x + 70, z]], len: 70 }, true, d.G.time); for (let i = 0; i < 30; i++) fx.update(dt, fx.route, true, d.G.time);
  const A = [...fx.live.values()]; fx.update(dt, { pts: [[x, z], [x, z + 70]], len: 70 }, true, d.G.time); const dead0 = fx.dead.length, born0 = Math.max(...[...fx.live.values()].map(a => a.f));
  for (let i = 0; i < 24; i++) fx.update(dt, fx.route, true, d.G.time); const dead1 = fx.dead.length, along = [...fx.live.values()].filter(a => a.f > 0.5).every(a => Math.abs(a.x - x) < 0.6 && a.z > z);
  // стрелки выключены в настройках — гаснут
  for (let i = 0; i < 24; i++) fx.update(dt, fx.route, false, d.G.time); const off = fx.shown;
  return { moved: +moved.toFixed(4), swaps: swS, drops: drS, paused, A: A.length, dead0, born0: +born0.toFixed(2), dead1, along, off }`);
ok('тот же путь, посчитанный заново, стрелки не сдвигает; на паузе они стоят; другой путь — старые гаснут на месте, новые проявляются; выключил — погасли', ar3.moved < 0.001 && ar3.swaps === 0 && ar3.drops === 0 && ar3.paused && ar3.A >= 10 && ar3.dead0 >= 10 && ar3.born0 < 0.2 && ar3.dead1 === 0 && ar3.along && ar3.off === 0, JSON.stringify(ar3));
const ar4 = await ev(`const o = d.orders; o.cancel(); o.next = 1e9; const K = window.__arKeep; d.car.place(K.x, K.z, K.a); d.S.fuel[d.S.car] = d.CARS[d.S.car].tank * 0.05; d.S.bat[d.S.car] = (d.CARS[d.S.car].bat || 0) * 0.05; d.sim(0.6); return { nav: !!d.G.nav }`); await frames(page, 3);
const ar5 = await ev(`const col = d.fx.uni.uCol.value.getHex(); const K = window.__arKeep; d.S.fuel[d.S.car] = K.fuel; d.S.bat[d.S.car] = d.CARS[d.S.car].bat || 0; d.sim(0.6); return { col, nav: !!d.G.nav }`); await frames(page, 3);
ok('дорога к заправке — янтарными стрелками, к пассажиру и адресу — мятными', ar4.nav && ar5.col === 0xffc24a && !ar5.nav && await ev(`return d.fx.uni.uCol.value.getHex() === 0x62eeae`), JSON.stringify([ar4, ar5]));
const sb = await ev(`const S = d.signals, m = S.strip, n = window.__n22, i = S.arms.findIndex(a => a.n === n && a.kind === 'h'), C = m.instanceColor, col = () => [C.getX(i), C.getY(i), C.getZ(i)].map(v => +v.toFixed(2));
  window.__sig(n, 'h', 'g'); const g = col(); window.__sig(n, 'h', 'r'); const r = col(); window.__sig(n, 'h', 'y'); const y = col(); const G = m.geometry.attributes.aPart; const kinds = new Set(); for (let k = 0; k < G.count; k++) kinds.add(G.getX(k));
  return { type: m.material.type, glow: !!(m.userData.glow && m.userData.glow.instanceColor === C && m.userData.glow.instanceMatrix === m.instanceMatrix), count: m.count, arms: S.arms.length, kinds: [...kinds].sort().join(), g, r, y, depthWrite: m.material.depthWrite }`);
ok('полосы светофоров у стоп-линий — тем же светящимся стеклом (верх с сеткой, кромка, стенки, отсвет), цвет — сигнал', sb.type === 'ShaderMaterial' && sb.glow && sb.count === sb.arms && sb.arms > 20 && sb.kinds === '0,1,2' && !sb.depthWrite && sb.g[1] > 0.9 && sb.g[0] < 0.1 && sb.r[0] > 0.9 && sb.r[1] < 0.1 && sb.y[0] > 0.9 && sb.y[1] > 0.3 && sb.y[2] < 0.1, JSON.stringify(sb));
const gtn = await ev(`const tint = () => { const m = d.car.bodyG.children.find(q => q.material && q.material.userData && q.material.userData.tint); return m ? m.material.userData.tint.value : -1; }, out = {};
  for (const id of ['noche', 'canela', 'bahia', 'marina']) { d.setCar(id); out[id] = tint(); } const K = window.__arKeep; d.setCar(K.car); d.car.place(K.x, K.z, K.a); d.sim(0.2); return out`);
ok('стёкла такси — часть кузова: отдельного стекла с тонировкой нет ни у одной модели (этап 12.5; что стёкла не красятся — раздел 7аз)', gtn.noche === -1 && gtn.canela === -1 && gtn.bahia === -1 && gtn.marina === -1, JSON.stringify(gtn));
// 7о. карта навигации: снимок города в 2,5D для мини-карты, карта на весь экран, своя точка — к ней ведут стрелки
await page.waitForFunction(() => window.__dbg.bake.ready, null, { timeout: 120000 }).catch(() => {});
const mp = await ev(`const B = d.bake;
  // пиксели снимка — через временный холст: читать прямо со снимка несколько раз браузер не любит
  const box = (cv, x, z, r) => { const p = B.px(x, 0, z), t = document.createElement('canvas'); t.width = t.height = r * 2 + 1; const g = t.getContext('2d', { willReadFrequently: true }); g.drawImage(cv, -Math.round(p[0]) + r, -Math.round(p[1]) + r); return g.getImageData(0, 0, t.width, t.height).data; };
  const at = (cv, x, z) => [...box(cv, x, z, 0)].slice(0, 3);
  const greens = (cv, x, z) => { const D = box(cv, x, z, 30); let n = 0; for (let i = 0; i < D.length; i += 4) if (D[i + 1] > D[i] + 20 && D[i + 1] > D[i + 2] + 30) n++; return n; };
  const P = d.poiById('park').stop, sea = at(B.canvas, -200, -212), seaN = at(B.canvasN, -200, -212), park = greens(B.canvas, P.x, P.z - 22), parkN = at(B.canvasN, P.x, P.z - 22), cp = B.px(d.car.x, 0, d.car.z);
  return { ready: B.ready, W: B.W, H: B.H, n: B.n, mini: d.mini.bake === B, sea, park, seaN, parkN, inside: cp[0] > 0 && cp[1] > 0 && cp[0] < B.W && cp[1] < B.H }`);
const lum = (c) => 0.3 * c[0] + 0.59 * c[1] + 0.11 * c[2];
ok('мини-карта — два снимка всего города в 2,5D (днём и ночью) той же камерой, что игра: днём вода голубая и парк зелёный, ночью всё тёмное', mp.ready && mp.mini && mp.n >= 8 && mp.W > 1800 && mp.H > 1300 && mp.inside && mp.sea[2] > mp.sea[0] + 40 && mp.park > 200 && lum(mp.sea) > 160 && lum(mp.seaN) < 60 && lum(mp.parkN) < 80 && mp.seaN[2] > mp.seaN[0] + 25, JSON.stringify(mp));
const mo = await ev(`if (d.G.state !== 'play') d.setState('play'); if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9; d.clearWay(); d.G.nav = null; d.tp('cafe'); d.sim(0.3); d.night(1);
  window.__mpKeep = { x: d.car.x, z: d.car.z, a: d.car.a };
  const vis0 = d.car.group.visible, t0 = d.traffic.cars.filter(c => c.mesh ? c.mesh.visible : true).length; d.openMap();
  return { st: d.G.state, on: document.querySelector('#s-map').classList.contains('on'), hud: document.querySelector('#hud').classList.contains('hide'), zoom: d.mapv.zoom, vis0, carVis: d.car.group.visible, near: d.engine.camera.near, hint: document.querySelector('#map-hint').textContent, clr: document.querySelector('#map-clear').classList.contains('hide') }`);
await frames(page, 5);
const mo2 = await ev(`const M = d.mapStyle, road = d.world.group.children.find(o => /^road:/.test(o.name)); return { night: d.engine.night, style: M.on, uN: M.uN.value, roadMat: road && road.material === M.M.road, water: d.water.material === M.M.water, grade: d.engine.post.grade, vig: d.engine.post.vig, aoK: d.engine.post.aoK, labels: d.mapv.labels.length, ids: d.mapv.labels.map(l => l.poi.id).join(), drawn: d.mapv.drawn, ezoom: +d.engine.zoom.toFixed(3) }`);
// этап 13.2: цветокоррекция на карте остаётся — её выключение с этапа 8.3 не доходило до шейдера, и цвета карты подбирались с ней; выключаются затемнение краёв и затенение в углах
ok('карта на весь экран: игра на паузе, подвижное спрятано, город в оформлении карты по времени суток (сейчас ночь), адреса подписаны, кнопки видны', mo.st === 'map' && mo.on && mo.hud && mo.zoom === 0.13 && mo.vis0 && !mo.carVis && mo.near === 5 && mo.hint.startsWith('Нажмите на улицу') && mo.clr && mo2.night === 1 && mo2.style && mo2.uN === 1 && mo2.roadMat && mo2.water && mo2.grade === 1 && mo2.vig === 0 && mo2.aoK === 0 && mo2.labels >= 12 && mo2.drawn > 2 && mo2.ezoom === 0.13, JSON.stringify([mo, mo2]));
// мышью: перетащить, колесо; точка под курсором остаётся на месте
const box0 = await page.evaluate(() => { const r = document.querySelector('#map-ov').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
const pan0 = await ev(`return [d.mapv.x, d.mapv.z]`);
await page.mouse.move(box0[0], box0[1]); await page.mouse.down(); await page.mouse.move(box0[0] - 60, box0[1] - 40, { steps: 6 }); await page.mouse.up(); await frames(page, 2);
const pan1 = await ev(`const g = d.mapv.ground(${box0[0] + 100}, ${box0[1]}); window.__g0 = g; return [d.mapv.x, d.mapv.z, d.mapv.zoom]`);
await page.mouse.move(box0[0] + 100, box0[1]); await page.mouse.wheel(0, -300); await frames(page, 2);
const pan2 = await ev(`const g = d.mapv.ground(${box0[0] + 100}, ${box0[1]}); return [d.mapv.zoom, +Math.hypot(g.x - window.__g0.x, g.z - window.__g0.z).toFixed(2), d.G.way ? 'есть' : 'нет']`);
ok('карту двигают мышью и пальцем, колесом — масштаб; место под курсором остаётся под ним; перетаскивание точку не ставит', Math.hypot(pan1[0] - pan0[0], pan1[1] - pan0[1]) > 5 && pan2[0] > pan1[2] * 1.3 && pan2[1] < 1 && pan2[2] === 'нет', JSON.stringify([pan0, pan1, pan2]));
// нажатие на улицу — точка у бордюра ближней улицы и путь к ней; на значок адреса — точка у адреса; на точку — убрать
const wp = await ev(`const M = d.mapv; M.zoomTo(0.13, innerWidth / 2, innerHeight / 2); M.x = d.car.x + 40; M.z = d.car.z + 30; M.dirty = true; return 1`); void wp; await frames(page, 4);
const wp1 = await ev(`const M = d.mapv, P = d.poiById('market'), o = { x: 0, y: 0 }; d.engine.project(P.stop.x + 22, 0, P.stop.z - 3, o); const r = M.tap(o.x, o.y), W = d.G.way;
  return { r, way: W && W.poi.way, len: d.G.wayRoute ? Math.round(d.G.wayRoute.len) : 0, off: W ? +Math.hypot(W.poi.stop.x - (P.stop.x + 22), W.poi.stop.z - (P.stop.z - 3)).toFixed(1) : -1, hint: document.querySelector('#map-hint').textContent, clr: !document.querySelector('#map-clear').classList.contains('hide') }`);
await frames(page, 2);
const wp2 = await ev(`const M = d.mapv, L = M.labels.find(l => l.poi.id === 'park'); const r = M.tap(L.sx, L.sy); return { r, id: d.G.way && d.G.way.poi.id, hint: document.querySelector('#map-hint').textContent }`);
await frames(page, 2);
const wp3 = await ev(`const M = d.mapv, w = M.wayAt; const r = M.tap(w[0], w[1] - 10); return { r, way: !!d.G.way, clr: document.querySelector('#map-clear').classList.contains('hide') }`);
ok('нажал на улицу — точка у бордюра рядом, путь к ней и сколько ехать; на адрес — точка у адреса; на точку — убрал', wp1.r === 'road' && wp1.way && wp1.len > 20 && wp1.off < 9 && /^Точка на карте · /.test(wp1.hint) && wp1.clr && wp2.r === 'poi' && wp2.id === 'park' && wp2.hint.startsWith('Парк «Пальмы» · ') && wp3.r === 'clear' && !wp3.way && wp3.clr, JSON.stringify([wp1, wp2, wp3]));
// закрыть клавишей; своя точка — сиреневые стрелки; заказ важнее; доехал — точка снята
await ev(`const M = d.mapv, P = d.poiById('market'), o = { x: 0, y: 0 }; d.engine.project(P.stop.x, 0, P.stop.z, o); M.tap(o.x, o.y); return 1`);
await page.keyboard.press('Escape'); await frames(page, 4);
const wc = await ev(`const road = d.world.group.children.find(o => /^road:/.test(o.name)); return { st: d.G.state, near: d.engine.camera.near, far: d.engine.camera.far, carVis: d.car.group.visible, way: d.G.way && d.G.way.poi.id, style: d.mapStyle.on, roadBack: road && road.material !== d.mapStyle.M.road, waterBack: d.water.material !== d.mapStyle.M.water, grade: d.engine.post.grade }`);
await ev(`d.night(0); d.sim(0.5); return 1`); await frames(page, 6);
const wc2 = await ev(`return { col: d.fx.uni.uCol.value.getHex(), n: d.fx.shown, zone: d.G.zoneP === d.G.way.poi }`);
const wc3 = await ev(`d.ride('cafe', 'beach'); d.sim(0.4); return 1`); void wc3; await frames(page, 4);
const wc4 = await ev(`const r = { col: d.fx.uni.uCol.value.getHex(), way: !!d.G.way }; d.orders.cancel(); d.orders.next = 1e9; d.sim(0.4); return r`); await frames(page, 4);
const wc5 = await ev(`const w = d.G.way.poi.stop; d.ui.toastQ = []; d.ui.toastT = 0; d.car.place(w.x - 4, w.z, Math.PI / 2); d.sim(0.3); return { way: !!d.G.way, toast: document.querySelector('#toast').textContent, col: d.fx.uni.uCol.value.getHex() }`);
await frames(page, 4);
ok('Esc закрывает карту (город снова в своих материалах); к своей точке ведут сиреневые стрелки, рамка остановки — у точки; с заказом стрелки ведут по заказу; доехал — точка снята', wc.st === 'play' && wc.near === 120 && wc.far === 520 && wc.carVis && wc.way === 'market' && !wc.style && wc.roadBack && wc.waterBack && wc.grade === 1 && wc2.col === 0xa98bff && wc2.n >= 5 && wc2.zone && wc4.col === 0x62eeae && wc4.way && !wc5.way && wc5.toast === 'Вы у точки на карте', JSON.stringify([wc, wc2, wc4, wc5]));
const mmL = async () => ev(`const c = document.querySelector('#minimap'), t = document.createElement('canvas'); t.width = c.width; t.height = c.height; const g = t.getContext('2d', { willReadFrequently: true }); g.drawImage(c, 0, 0); const D = g.getImageData(0, 0, t.width, t.height).data; let s = 0; for (let i = 0; i < D.length; i += 4) s += 0.3 * D[i] + 0.59 * D[i + 1] + 0.11 * D[i + 2]; return Math.round(s / (D.length / 4))`);
await ev(`d.night(0); return 1`); await frames(page, 5); const mmDay = await mmL();
await ev(`d.night(1); return 1`); await frames(page, 5); const mmNight = await mmL(); await ev(`d.night(0); return 1`);
const mmTxt = await ev(`return [d.mini.bake.ready, !!document.querySelector('#minimap')]`);
ok('мини-карта темнеет к ночи, как в GTA 6: днём светлая, ночью тёмная', mmTxt[0] && mmDay > 150 && mmNight < 80, JSON.stringify([mmDay, mmNight]));
// снимок для мини-карты в виде «Сзади»: дальние районы на снимке есть (раньше дальность вида прятала их — на мини-карте была пустая вода)
await ev(`window.__mmKeep = { x: d.car.x, z: d.car.z, a: d.car.a }; d.car.place(-360, 80, 0); d.G.cam.x = -360; d.G.cam.z = 80; d.S.set.cam = 'chase'; d.G.camSnap = true; return 1`); await frames(page, 4);
const mmLod = await ev(`return d.world.lodOn && d.world.lod.some(L => !L.m.visible)`);
await ev(`d.G.bakeFull = false; return 1`); await page.waitForFunction(() => window.__dbg.bake.busy, null, { timeout: 20000 }).catch(() => {});
await page.waitForFunction(() => !window.__dbg.bake.busy, null, { timeout: 120000 }).catch(() => {});
const mmFar = await ev(`const B = d.bake, car = d.car, t = document.createElement('canvas'); t.width = t.height = 1; const g = t.getContext('2d', { willReadFrequently: true });
  const px = (x, z) => { const p = B.px(x, 0, z); g.clearRect(0, 0, 1, 1); g.drawImage(B.canvas, -Math.round(p[0]), -Math.round(p[1])); return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3); };
  const water = (c) => Math.abs(c[0] - 152) + Math.abs(c[1] - 205) + Math.abs(c[2] - 234) < 40;
  const far = d.mapInfo.blocks.filter(b => Math.hypot(b.x0 + b.w / 2 - car.x, b.z0 + b.d / 2 - car.z) > 260), wet = far.filter(b => water(px(b.x0 + b.w / 2, b.z0 + b.d / 2))).map(b => b.id);
  d.S.set.cam = 'iso'; d.G.camSnap = true; const K = window.__mmKeep; d.car.place(K.x, K.z, K.a); d.sim(0.1); return { far: far.length, wet, ready: B.ready, busy: B.busy }`);
ok('мини-карта снимается целиком и в виде «Сзади»: дальние районы на ней есть (не пустая вода)', mmLod && mmFar.ready && mmFar.far > 20 && mmFar.wet.length === 0, JSON.stringify({ mmLod, mmFar }));
await page.keyboard.press('KeyK'); await frames(page, 3);
const kk = await ev(`const st = d.G.state; d.closeMap(); return st`);
await page.click('#minimap'); await frames(page, 3);
const km = await ev(`const st = d.G.state; d.closeMap(); const K = window.__mpKeep; d.car.place(K.x, K.z, K.a); d.sim(0.2); return st`);
ok('карту открывает клавиша K и нажатие на мини-карту', kk === 'map' && km === 'map', JSON.stringify([kk, km]));
// 7п. ночной город: улицы тёмные, под фонарями и у вывесок — пятна света (карта света, снятая сверху), неон и окна ярко горят
// карта света в точке города: [r, g, b] (страница читает буфер карты; дробные числа — из половинной точности)
const lmAt = (pts) => ev(`const lm = d.G.lm, r = d.engine.renderer, B = d.U.uLmB.value, W = 1 / B.z, D = -1 / B.w, S = d.U.uLmS.value, half = lm.rt.texture.type === d.THREE.HalfFloatType;
  const h2f = (x) => { const e = (x >> 10) & 31, m = x & 1023; return e === 0 ? m / 1024 * Math.pow(2, -14) : e === 31 ? 65504 : (1 + m / 1024) * Math.pow(2, e - 15); };
  return ${JSON.stringify(pts)}.map(([x, z]) => { const u = Math.floor((x - B.x) / W * lm.w), v = Math.floor((B.y - z) / D * lm.h), buf = half ? new Uint16Array(4) : new Uint8Array(4);
    r.readRenderTargetPixels(lm.rt, u, v, 1, 1, buf); return [0, 1, 2].map(k => +((half ? h2f(buf[k]) : buf[k] / 255) * S).toFixed(3)); });`);
// яркость кадра в середине экрана (без табло по углам): средняя и у самых ярких двух процентов точек
const lumStats = async () => { const b64 = (await page.screenshot()).toString('base64'); return page.evaluate(async (b64) => { const im = new Image(); im.src = 'data:image/png;base64,' + b64; await im.decode();
  const c = document.createElement('canvas'), x0 = Math.round(im.width * 0.25), y0 = Math.round(im.height * 0.3), w = Math.round(im.width * 0.5), h = Math.round(im.height * 0.45); c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(im, -x0, -y0); const D = g.getImageData(0, 0, w, h).data, hist = new Array(256).fill(0); let s = 0;
  for (let i = 0; i < D.length; i += 4) { const l = Math.round(0.3 * D[i] + 0.59 * D[i + 1] + 0.11 * D[i + 2]); s += l; hist[l]++; }
  let k = 0, top = 255; for (let l = 255; l >= 0; l--) { k += hist[l]; if (k >= w * h * 0.02) { top = l; break; } } return { mean: Math.round(s / (w * h)), top }; }, b64); };
const nl = await ev(`if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9; d.rain(0); d.tp('cafe'); d.sim(0.3);
  const L = d.lightList(), lamps = L.filter(l => l.lamp), me = lamps.reduce((a, l) => Math.hypot(l.x - d.car.x, l.z - d.car.z) < Math.hypot(a.x - d.car.x, a.z - d.car.z) ? l : a);
  // тёмная точка рядом: дальше всех от огней (за краем каждого пятна хотя бы на три метра)
  let dark = null; for (let i = 0; i < 400 && !dark; i++) { const a = i * 2.4, r = 8 + (i % 20) * 1.6, x = me.x + Math.cos(a) * r, z = me.z + Math.sin(a) * r; if (L.every(l => Math.hypot(l.x - x, l.z - z) > l.R + 3)) dark = [x, z]; }
  window.__nl = { me, dark }; d.G.camAt = { x: me.x, z: me.z, zoom: 1.2 }; d.G.cam.x = me.x; d.G.cam.z = me.z; d.G.zoom = 1.2; d.night(0);
  return { n: d.G.lm && d.G.lm.n, w: d.G.lm && d.G.lm.w, texel: d.G.lm && d.G.lm.texel, lamps: lamps.length, pools: L.length - lamps.length, me: [+me.x.toFixed(1), +me.z.toFixed(1)], dark: dark && dark.map(v => +v.toFixed(1)) }`);
await frames(page, 4);
const nl0 = { k: await ev(`return d.U.uLmK.value`), sun: await ev(`return d.engine.sun.color.toArray().map(v => +v.toFixed(3)).join()`), lum: await lumStats() };
await ev(`d.night(1); return 1`); await frames(page, 4);
const nl1 = { k: await ev(`return +d.U.uLmK.value.toFixed(3)`), sky: await ev(`return d.engine.hemi.color.toArray().map(v => +v.toFixed(3)).join()`), lum: await lumStats(),
  show: await ev(`const S = d.show, m = S.mode, k = d.U.uLmK.value; S.mode = 'shop'; S.render(); const back = d.U.uLmK.value === k; S.mode = m; return back`) };
const lmv = await lmAt([nl.me, nl.dark || nl.me]);
ok('ночной город: улицы тёмные, под фонарями пятна тёплого света (у каждого фонаря и входа), неон и окна горят — днём всё как было', nl.n > 300 && nl.lamps > 150 && nl.pools > 30 && nl.texel <= 0.8 && nl.dark && nl0.k === 0 && nl0.sun === '0.85,0.78,0.425' && nl1.k === 1 && nl1.sky.split(',').every(v => +v < 0.1)
  && lmv[0][0] > 1 && lmv[0][0] > lmv[0][2] * 1.5 && lmv[1].every(v => v < 0.02) && nl1.lum.mean < nl0.lum.mean * 0.55 && nl1.lum.top > 150 && nl1.show, JSON.stringify([nl, nl0, nl1, lmv]));
await ev(`d.G.camAt = null; d.night(0); return 1`); await frames(page, 2);
// 7р. колёса: точные мерки, колесо крутится вокруг своей оси, кузов кренится — колёса стоят на земле, бордюр, руль по Аккерману, ручник; колёса потока
const wm = await ev(`const ids = ['taxi-palma', 'taxi-marina', 'taxi-costa', 'taxi-noche', 'taxi-canela', 'taxi-bahia', 'traffic-sedan', 'traffic-hatch', 'traffic-van', 'traffic-conv', 'traffic-coupe', 'traffic-police'], pieces = {}, bad = [];
  for (const id of ids) { const m = d.MODELS[id]; pieces[id] = (m.wheelTris || []).filter(Boolean).length; for (const w of m.wheels) if (!(w.length >= 5 && Math.abs(w[1] - w[3]) < 0.045 && w[3] > 0.28 && w[3] < 0.43 && w[4] > 0.08 && w[4] < 0.18)) bad.push(id); }
  return { pieces, bad }`);
const wk = await ev(`window.__wkKeep = { car: d.S.car, owned: d.S.owned.slice() }; if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9; d.night(0);
  d.S.owned = [...new Set([...d.S.owned, 'palma'])]; d.S.car = 'palma'; d.setCar('palma'); const c = d.car, THREE = d.THREE, P = d.poiById('park').stop;
  c.place(P.x, P.z, P.ang); c.wheelSpin = 0; c.wheelSpinR = 0; c.roll = 0.08; c.pitch = 0; c.steer = 0; c.sync(0);
  // рамка колеса в мире (по вершинам его сетки): при повороте колеса она не должна сдвигаться — колесо крутится вокруг своей оси
  const box = (w) => { const b = new THREE.Box3(), v = new THREE.Vector3(); c.group.updateMatrixWorld(true); w.traverse(o => { if (o.isMesh) { const p = o.geometry.attributes.position, ix = o.geometry.index.array; for (let i = 0; i < ix.length; i += 5) b.expandByPoint(v.fromBufferAttribute(p, ix[i]).applyMatrix4(o.matrixWorld)); } }); return b; };
  const w0 = c.wheels[0], u = w0.userData, b0 = box(w0); c.wheelSpin = 1.3; c.sync(0); const b1 = box(w0);
  const cc0 = b0.getCenter(new THREE.Vector3()), cc1 = b1.getCenter(new THREE.Vector3()), s0 = b0.getSize(new THREE.Vector3()), s1 = b1.getSize(new THREE.Vector3());
  const spinOk = cc0.distanceTo(cc1) < 0.012 && Math.abs(s1.y - 2 * u.r) < 0.025 && Math.abs(s0.y - s1.y) < 0.015;
  const roll = { inGroup: c.wheels.every(w => w.parent === c.group), body: +c.bodyG.rotation.z.toFixed(3), wheel: c.wheels.map(w => +w.rotation.z.toFixed(3)).join() };
  c.roll = 0; c.wheelSpin = 0; c.wheelSpinR = 0;
  // качение без проскальзывания: поворот колеса × радиус = пройденный путь; на ручнике задние стоят
  const nin = { thr: 0, steer: 0, hand: false, abs: null }, x0 = c.x, z0 = c.z; c.vx = Math.sin(c.a) * 8; c.vz = Math.cos(c.a) * 8;
  for (let i = 0; i < 10; i++) c.update(0.03, nin, []);
  const dist = Math.hypot(c.x - x0, c.z - z0), roll1 = c.wheelSpin * c.wheelR, rear1 = c.wheelSpinR * c.wheelR;
  const sR = c.wheelSpinR, sF = c.wheelSpin; for (let i = 0; i < 6; i++) c.update(0.03, { ...nin, hand: true }, []);
  const hand = { front: +(c.wheelSpin - sF).toFixed(3), rear: +(c.wheelSpinR - sR).toFixed(3) };
  // руль по Аккерману: внутреннее колесо повёрнуто сильнее, оба катятся вокруг одной точки
  c.steer = 0.4; c.sync(0); const W = c.wheels.map(w => w.userData), wb = W[0].z - W[2].z, tr = W[0].x - W[1].x, dl = c.wheels[0].rotation.y, dr = c.wheels[1].rotation.y;
  const ack = { dl: +dl.toFixed(3), dr: +dr.toFixed(3), ok: dl > dr && dr > 0 && Math.abs((1 / Math.tan(dr) - 1 / Math.tan(dl)) - tr / wb) < 0.002 };
  c.steer = 0; c.sync(0);
  return { r: u.r, wr: c.wheelR, spinOk, d: +cc0.distanceTo(cc1).toFixed(4), sy: [+s0.y.toFixed(3), +s1.y.toFixed(3)], roll, dist: +dist.toFixed(3), roll1: +roll1.toFixed(3), rear1: +rear1.toFixed(3), hand, ack }`);
// бордюр: машина вдоль тротуара так, что колёса одной стороны на нём — кузов поднят и наклонён, колёса той стороны выше
const wcb = await ev(`const c = d.car, P = d.poiById('park').stop; let got = null; c.roll = c.rollV = c.pitch = c.pitchV = c.bump = c.bumpV = 0;
  for (const sg of [1, -1]) for (let s = 0.2; s < 3.5 && !got; s += 0.1) { c.place(P.x + P.nx * s * sg, P.z + P.nz * s * sg, P.ang); const h = c.wheels.map(w => +w.userData.h.toFixed(2));
    if (h[0] === h[2] && h[1] === h[3] && h[0] !== h[1]) got = { h: h.join(), s: +(s * sg).toFixed(1) }; }
  if (!got) return { got };
  const W = c.wheels.map(w => w.userData), tr = W[0].x - W[1].x, want = Math.atan2((W[0].h - W[1].h), tr);
  const r = { ...got, body: +c.bodyG.rotation.z.toFixed(4), want: +want.toFixed(4), y: +c.bodyG.position.y.toFixed(3), wy: c.wheels.map(w => +(w.position.y - w.userData.y).toFixed(2)).join() };
  c.place(P.x - P.nx * 0.01, P.z - P.nz * 0.01, P.ang); return r`);
const wt = await ev(`const T = d.traffic, cs = T.cars.filter(c => c.spinU); if (!cs.length) return { n: 0 }; const s0 = cs.map(c => c.spinA); d.sim(1.2);
  const moved = cs.filter((c, i) => c.v > 1.5 && Math.abs(c.spinA - s0[i]) > 1e-3).length, fast = cs.filter(c => c.v > 1.5).length, steer = Math.max(...cs.map(c => Math.abs(c.steerV)));
  return { n: cs.length, of: T.cars.length, moved, fast, steer: +steer.toFixed(3), def: cs[0].mesh.material.defines.CAR_SPIN !== undefined }`);
await ev(`const k = window.__wkKeep; d.S.owned = k.owned; d.S.car = k.car; d.setCar(k.car); d.car.roll = 0; return 1`); await frames(page, 2);
ok('колёса по точным меркам: у всех машин четыре колеса-детали (слитые с кузовом вырезаны при сборке модели), колесо крутится вокруг своей оси (рамка на месте)', wm.bad.length === 0 && Object.values(wm.pieces).every(n => n === 4) && wk.spinOk && Math.abs(wk.wr - wk.r) < 0.02, JSON.stringify([wm, wk.spinOk, wk.d, wk.sy, wk.r, wk.wr]));
ok('кузов кренится — колёса стоят на земле; качение без проскальзывания; на ручнике задние стоят; руль по Аккерману', wk.roll.inGroup && wk.roll.body === 0.08 && wk.roll.wheel === '0,0,0,0' && Math.abs(wk.roll1 - wk.dist) < 0.02 * wk.dist && Math.abs(wk.rear1 - wk.dist) < 0.02 * wk.dist && Math.abs(wk.hand.front) > 0.5 && wk.hand.rear === 0 && wk.ack.ok, JSON.stringify(wk));
ok('бордюр: колёса одной стороны на тротуаре — кузов поднят и наклонён, колёса той стороны выше на бордюр', !!wcb.h && Math.abs(wcb.body - wcb.want) < 1e-3 && Math.abs(wcb.want) > 0.05 && Math.abs(wcb.y - 0.07) < 0.005 && wcb.wy === wcb.h, JSON.stringify(wcb));
ok('у машин потока колёса крутятся и поворачивают (в шейдере, сетка одна)', wt.n >= 12 && wt.def && wt.fast > 0 && wt.moved === wt.fast && wt.steer <= 0.55, JSON.stringify(wt));
// 7с. места для машины: детейлинг (ремонт и покраска), автосервис (улучшения), автосалон (продажа) — по два каждого вида в разных частях города;
// модели Tripo, щиты с названиями; у входа подсказка, что там делают; экран показывает только своё, в заголовке — имя места
const pl = await ev(`const F = { shop: [], service: [], detail: [] }; for (const p of d.pois) if (F[p.func]) F[p.func].push(p.id);
  const NEW = ['dealer2', 'service', 'detail', 'detail2'], site = {}, gap = {};
  for (const id of NEW) { const P = d.poiById(id), S = P.site; site[id] = S && S.mesh ? S.id : null; gap[id] = S ? +(P.stop.z - (S.z + S.meta.wall[3])).toFixed(1) : null; }
  const spread = Object.fromEntries(Object.entries(F).map(([k, ids]) => { const ps = ids.map(d.poiById); let m = 1e9; for (const a of ps) for (const b of ps) if (a !== b) m = Math.min(m, Math.hypot(a.stop.x - b.stop.x, a.stop.z - b.stop.z)); return [k, Math.round(m)]; }));
  return { F, site, gap, spread, svc: NEW.every(id => d.poiById(id).svc), rides: d.pois.filter(p => !p.svc).some(p => NEW.includes(p.id)) }`);
const pe = [];
for (const id of ['detail', 'service', 'dealer2', 'garage', 'detail2']) {
  await ev(`if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9; d.car.repair(); d.S.dents[d.S.car] = []; ${id === 'detail2' ? `d.car.dent({ x: d.car.x + 0.9, z: d.car.z + 1, nx: -1, nz: 0 }, 6);` : ''} d.tp('${id}'); d.sim(0.5);`); await frames(page, 2);
  pe.push(await ev(`const en = d.G.enter ? d.G.enter.id : null, hint = document.querySelector('#hint').textContent; d.H.accept(); const shop = d.G.state === 'shop';
    const r = { id: '${id}', en, hint, st: d.G.state, head: document.querySelector(shop ? '#sh-head' : '#g-head').textContent, items: shop ? '' : [...document.querySelectorAll('#s-garage .g-item')].map(e => e.dataset.up).join(), note: shop ? '' : (document.querySelector('#s-garage .g-note') || {}).textContent || '', sel: d.ui.garSel }; d.H.back(); return r;`));
  await frames(page, 2);
}
await ev(`d.car.repair(); d.S.dents[d.S.car] = []; d.H.garage();`); await frames(page, 2); // без места (только для проверок) — всё
const pm = await ev(`const r = { st: d.G.state, head: document.querySelector('#g-head').textContent, items: [...document.querySelectorAll('#s-garage .g-item')].map(e => e.dataset.up).join(), menu: [...document.querySelectorAll('#s-menu [data-a]')].map(e => e.dataset.a).join() }; d.H.back(); return r;`); await frames(page, 2);
await ev(`d.openMap(); const V = d.mapv.view(); d.mapv.zoomTo(d.MAPZ.min, V.w / 2, V.h / 2);`); await frames(page, 3); // весь город
const pmap = await ev(`const ids = d.mapv.labels.map(l => l.poi.id); d.closeMap(); return ['dealer2', 'service', 'detail', 'detail2'].filter(id => !ids.includes(id))`); await frames(page, 2);
const byId = Object.fromEntries(pe.map(r => [r.id, r]));
ok('места для машины: по три автосалона, автосервиса и детейлинга в разных частях города (третьи — в Новом городе), модели Tripo стоят фасадом к остановке; пассажиры туда не ездят',
  pl.F.shop.length === 3 && pl.F.service.length === 3 && pl.F.detail.length === 3 && Object.values(pl.spread).every(v => v > 100) && Object.values(pl.site).every(Boolean)
  && Object.values(pl.gap).every(g => g > 3 && g < 13) && pl.svc && !pl.rides && pmap.length === 0, JSON.stringify({ pl, pmap }));
ok('у входа — что там делают; детейлинг: ремонт и покраска (с вмятинами — сразу ремонт), автосервис и гараж: улучшения, автосалон «Модерн» — продажа; в меню магазина и улучшений нет — только на месте',
  byId.detail.en === 'detail' && byId.detail.hint.includes('ремонт, мойка и покраска') && byId.detail.st === 'garage' && byId.detail.head === 'Детейлинг «Блеск»' && byId.detail.items === 'repair,wash,look' && byId.detail.sel === 'look' && byId.detail.note.includes('автосервис')
  && byId.detail2.items === 'repair,wash,look' && byId.detail2.sel === 'repair' && byId.detail2.head === 'Детейлинг «Глянец»'
  && byId.service.hint.includes('улучшения') && byId.service.head === 'Автосервис «Турбо»' && byId.service.items === 'tires,brakes,engine,susp' && byId.service.note.includes('детейлинг')
  && byId.garage.items === 'tires,brakes,engine,susp' && byId.garage.head === 'Гараж «У Рауля»'
  && byId.dealer2.st === 'shop' && byId.dealer2.head === 'Автосалон «Модерн»' && byId.dealer2.hint.includes('продажа машин')
  && pm.st === 'garage' && pm.head === 'Улучшения' && pm.items === 'tires,brakes,engine,susp,repair,look' && pm.menu === 'play,rush,ach,settings', JSON.stringify({ pe, pm }));
// 7т. Новый город: остров к югу за каналом Анхор, три моста, сквер, парк с колесом обозрения, стадион, базар; район с 4-го уровня
const ng = await ev(`const M = d.mapInfo, I = M.ISLANDS, S = I.find(q => q.id === 'S'), A = M.ANHOR, sf = (x, z) => M.surface(x, z);
  const br = M.VBRIDGES.map(B => { const e = d.edges[B.edge], a = d.nodes[e.a], b = d.nodes[e.b]; return { i: B.i, bridge: e.bridge, from: a.j, to: b.j, x: a.x === b.x && a.x === B.x }; });
  const sb = d.world.sites.map(x => x.id), blocksS = M.blocks.filter(b => b.isl === 'S').map(b => b.id).join();
  const surf = { canal: sf(40, (A.z0 + A.z1) / 2), deck: sf(1, (A.z0 + A.z1) / 2), walk: sf(M.VBRIDGES[1].x + M.VBRIDGES[1].hw + 1.5, (A.z0 + A.z1) / 2), block: sf(-112, 285), road: sf(0, 245.4), sea: sf(0, S.z1 + 20) };
  const hall = d.poiById('hall'), r = d.routeTo(hall.stop.x, hall.stop.z, 0, 1, d.poiById('stadium')), over = r.pts.some((p, k) => k > 0 && Math.min(p[1], r.pts[k - 1][1]) < A.z0 && Math.max(p[1], r.pts[k - 1][1]) > A.z1 && M.VBRIDGES.some(B => Math.abs(p[0] - B.x) < B.half));
  const NEW = ['square', 'lake', 'bazaar', 'stadium'], open = NEW.map(id => [d.poiOpen(id, 3), d.poiOpen(id, 4)].join('/')).join(), edge = NEW.every(id => d.poiById(id).edge !== undefined && d.surface(d.poiById(id).stop.x, d.poiById(id).stop.z) === 'road');
  const dist = d.DISTRICTS.find(q => q.id === 'south');
  return { islands: I.length, S: [S.i0, S.i1, S.j0, S.j1].join(), blocksS, br, surf, len: Math.round(r.len), over, open, edge, dist: dist ? dist.name + '/' + dist.lvl : null, unl: d.unlocksAt(4, d.career.cars).join('; '),
    chimes: sb.includes('lm-chimes'), bazaar: sb.includes('lm-bazaar'), stadium: sb.includes('lm-stadium'), gas: sb.filter(x => x === 'lm-gas').length, detail: sb.filter(x => x === 'lm-detail').length }`);
// колесо обозрения крутится, кабинки висят ровно; мост держит машину; в районе есть поток и прохожие
const ngw = await ev(`const W = d.world.wheel, P = d.poiById('lake'); const ph0 = W ? W.phase : null; for (let i = 0; i < 20; i++) for (const f of d.world.anims) f(0.1, P.stop.x, P.stop.z - 20); const m = new d.THREE.Matrix4(); if (W && W.cabins) W.cabins.getMatrixAt(3, m); const e = m.elements;
  return { ok: !!(W && W.wheel && W.cabins), dph: W ? +(W.phase - ph0).toFixed(3) : 0, upright: Math.abs(e[0] - 1) < 1e-6 && Math.abs(e[5] - 1) < 1e-6 && Math.abs(e[1]) < 1e-6, inGroup: W && W.wheel.parent === d.world.group }`);
const ngb = await ev(`const c = d.car, A = d.mapInfo.ANHOR; if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9; d.police.on = false; c.place(2.2, A.z0 - 12, 0); c.vx = 0; c.vz = 9; window.__inp = { thr: 0.6, steer: 0, hand: false, abs: null }; d.input.poll = () => window.__inp;
  let worst = 'road', z0 = c.z; for (let i = 0; i < 40; i++) { d.sim(0.1); const s = d.surface(c.x, c.z); if (s !== 'road') worst = s; } window.__inp.thr = 0; d.sim(1.2); window.__inp = { thr: 0, steer: 0, hand: false, abs: null };
  const Pd = d.peds.walkers.filter(w => w.p && w.p.z > A.z1).length;
  // машина потока на юге острова: ставим её на улицу у набережной Бозсу и смотрим, что она едет по дорогам
  const e = d.edges.find(q => q.kind === 'h' && d.nodes[q.a].z > 300 && d.nodes[q.b].z > 300), tc = d.traffic.cars.find(q => !q.cop), T0 = d.nodes[tc.to]; if (T0.lock === tc) T0.lock = null;
  tc.e = e; tc.from = e.a; tc.to = e.b; tc.s = 12; tc.st = 'edge'; tc.turn = null; tc.next = null; tc.hold = null; tc.rel = null; tc.lane = 0; tc.v = 0; tc.bumped = 0; d.traffic.place(tc); tc.a = Math.atan2(tc.fx, tc.fz);
  const t0 = [tc.x, tc.z]; let troad = true; for (let i = 0; i < 80; i++) { d.sim(0.1); if (d.surface(tc.x, tc.z) !== 'road') troad = false; }
  return { z0: Math.round(z0), z1: Math.round(c.z), x: +c.x.toFixed(1), worst, crash: c.dents.length, tmoved: Math.round(Math.hypot(tc.x - t0[0], tc.z - t0[1])), troad, peds: Pd }`);
ok('Новый город: третий остров к югу за каналом Анхор, 8 кварталов, три моста — рёбра графа; вода, мост и дороги на своих местах; маршрут из центра к стадиону идёт по мосту',
  ng.islands === 3 && ng.S === '0,4,4,6' && ng.blocksS === 'S00,S01,S10,S11,S20,S21,S30,S31' && ng.br.length === 3 && ng.br.every(q => q.bridge && q.from === 3 && q.to === 4 && q.x)
  && ng.surf.canal === 'water' && ng.surf.deck === 'road' && ng.surf.walk === 'walk' && ng.surf.block === 'block' && ng.surf.road === 'road' && ng.surf.sea === 'water' && ng.over && ng.len > 250 && ng.len < 600, JSON.stringify(ng));
ok('в районе — сквер с курантами, парк «Анхор», стадион «Хумо», базар «Чорсу» (адреса для пассажиров с 4-го уровня), заправка и места для машины; модели Tripo стоят',
  ng.open === 'false/true,false/true,false/true,false/true' && ng.edge && ng.dist === 'Новый город/4' && ng.unl.startsWith('район «Новый город»') && ng.chimes && ng.bazaar && ng.stadium && ng.gas === 3 && ng.detail === 3, JSON.stringify(ng));
ok('колесо обозрения крутится, кабинки висят ровно; машина проезжает мост через Анхор по дороге без аварий; в Новом городе есть поток и прохожие',
  ngw.ok && ngw.dph > 0.1 && ngw.upright && ngw.inGroup && ngb.z1 > ngb.z0 + 30 && ngb.worst === 'road' && ngb.crash === 0 && ngb.tmoved > 25 && ngb.troad && ngb.peds >= 10, JSON.stringify({ ngw, ngb }));
// 7у. Приморское шоссе (этап 10.2): над морем вокруг островов, изгибы, съезды с углов, отбойники; поток и маршруты по шоссе
const hwA = await ev(`const M = d.mapInfo, H = M.HWY, sf = d.surface, fw = H.edges, rp = H.ramps;
  const axis = (v) => (Math.abs(v[0]) === 1 && v[1] === 0) || (v[0] === 0 && Math.abs(v[1]) === 1);
  const len = Math.round(fw.reduce((a, e) => a + e.len, 0)), curved = fw.filter(e => e.pts.length > 20).length, ends = [...fw, ...rp].every(e => axis(e.da) && axis(e.db));
  const corners = rp.every(e => { const n = d.nodes[e.a]; return n.out.length === 3 && !n.sig; }), sea = H.nodes.every(n => n.sea && !n.sig && n.out.length >= 2);
  let deck = 0, wet = 0, n = 0, rails = 0;
  for (const e of fw) for (let i = 2; i < e.pts.length - 2; i += 5) {
    const a = e.pts[i - 1], b = e.pts[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, p = e.pts[i], w = e.hw + 3.5; n++;
    if (sf(p[0], p[1]) === 'road' && sf(p[0] + nx * (e.hw - 1), p[1] + nz * (e.hw - 1)) === 'road') deck++;
    if (sf(p[0] + nx * w, p[1] + nz * w) === 'water' && sf(p[0] - nx * w, p[1] - nz * w) === 'water') wet++;
    if (d.queryColliders(p[0], p[1], e.hw + 2, []).filter(c => c.t === 2).length >= 2) rails++;
  }
  const prom = rp.every(e => { const a = d.nodes[e.a]; return sf(a.x + e.da[0] * 7.5, a.z + e.da[1] * 7.5) === 'road'; });
  const meshes = d.world.group.children.filter(o => (o.name || '').startsWith('hwy:')).length, mapYellow = d.mapStyle.pick({ name: 'hwy:0,0' }) === d.mapStyle.M.fwy;
  return { nodes: H.nodes.length, fw: fw.length, rp: rp.length, len, curved, ends, corners, sea, deck, wet, rails, n, prom, meshes, mapYellow }`);
// машина упирается в отбойник и остаётся на полотне
const hwB = await ev(`const c = d.car, e = d.mapInfo.HWY.edges[0], p = e.pts[Math.floor(e.pts.length / 2)]; if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9;
  c.place(p[0], p[1] + 2, 0); c.vx = 0; c.vz = 0; c.impactTag = ''; window.__inp = { thr: 1, steer: 0, hand: false, abs: null }; let hit = false;
  for (let i = 0; i < 75; i++) { d.sim(1 / 30); if (c.impactTag === 'rail') hit = true; } window.__inp = { thr: 0, steer: 0, hand: false, abs: null }; d.sim(0.5);
  return { hit, s: d.surface(c.x, c.z), dz: +(c.z - p[1]).toFixed(1), hw: e.hw }`);
// поток: машина на изгибе восточной части едет быстро и не съезжает с полотна
const hwC = await ev(`const e = d.mapInfo.HWY.edges.find(q => q.name === 'восток'), tc = d.traffic.cars.find(q => !q.cop && !q.hot), T0 = d.nodes[tc.to]; if (T0.lock === tc) T0.lock = null;
  tc.e = e; tc.from = e.a; tc.to = e.b; tc.s = 30; tc.st = 'edge'; tc.turn = null; tc.next = null; tc.hold = null; tc.rel = null; tc.lane = 0; tc.v = 12; tc.bumped = 0; d.traffic.place(tc); tc.a = Math.atan2(tc.fx, tc.fz);
  const s0 = tc.s; let road = true, vmax = 0; for (let i = 0; i < 60; i++) { d.sim(0.1); if (d.surface(tc.x, tc.z) !== 'road') road = false; vmax = Math.max(vmax, tc.v); }
  return { moved: Math.round(tc.e === e ? tc.s - s0 : e.len - s0), road, vmax: +vmax.toFixed(1) }`);
// маршрут от пирса к маяку идёт по шоссе; автопилот довозит пассажира, ни разу не оказавшись в воде
const hwD = await ev(`const P = d.poiById('pier'), L = d.poiById('light'), r = d.routeTo(P.stop.x, P.stop.z, Math.sin(P.stop.ang), Math.cos(P.stop.ang), L);
  const via = r.pts.some(q => { const e = d.mapInfo.onHwy(q[0], q[1]); return e && e.type === 'fwy'; }), dry = r.pts.every(q => d.surface(q[0], q[1]) !== 'water');
  d.tp('pier'); d.ride('pier', 'light'); d.G.auto = true; let t = 0, water = 0, onF = 0;
  for (; t < 180 && d.orders.state === 'ride'; t += 1 / 30) { d.sim(1 / 30); if (d.surface(d.car.x, d.car.z) === 'water') water++; const e = d.mapInfo.onHwy(d.car.x, d.car.z); if (e && e.type === 'fwy') onF += 1 / 30; }
  const st = d.orders.state; d.G.auto = false; if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9;
  return { via, dry, len: Math.round(r.len), st, t: Math.round(t), water, onF: Math.round(onF) }`);
// катера кружат мимо шоссе и островов
const hwE = await ev(`const I = d.mapInfo.ISLANDS; let bad = 0; for (const b of d.boats ? d.boats.list : []) for (let k = 0; k < 96; k++) { const [x, z] = d.boats.pos(b, k / 96 * b.P);
    for (const [ox, oz] of [[0, 0], [4, 0], [-4, 0], [0, 4], [0, -4]]) { const X = x + ox, Z = z + oz; if (d.mapInfo.onHwy(X, Z) || I.some(q => X > q.x0 && X < q.x1 && Z > q.z0 && Z < q.z1)) { bad++; break; } } }
  return { n: d.boats ? d.boats.list.length : 0, bad }`);
ok('Приморское шоссе: пять изогнутых перегонов над морем (больше полутора километров) и шесть съездов с углов островов; у узлов дороги идут вдоль осей, светофоров нет; полотно — дорога, за отбойниками — вода, съезд пересекает набережную; отбойники и разделитель — препятствия; на карте шоссе жёлтое',
  hwA.nodes === 6 && hwA.fw === 5 && hwA.rp === 6 && hwA.len > 1500 && hwA.curved === 5 && hwA.ends && hwA.corners && hwA.sea && hwA.deck === hwA.n && hwA.wet === hwA.n && hwA.rails >= hwA.n - 3 && hwA.prom && hwA.meshes > 5 && hwA.mapYellow, JSON.stringify(hwA));
ok('отбойник держит: машина на полном газу упирается в него и остаётся на полотне', hwB.hit && hwB.s === 'road' && hwB.dz < hwB.hw, JSON.stringify(hwB));
ok('поток на шоссе: машина на изгибе разгоняется больше 15 м/с и не съезжает с полотна', hwC.moved > 60 && hwC.road && hwC.vmax > 15, JSON.stringify(hwC));
ok('маршрут от пирса к маяку идёт по шоссе и не задевает воду; автопилот довозит пассажира', hwD.via && hwD.dry && hwD.len < 700 && hwD.st !== 'ride' && hwD.water === 0 && hwD.onF > 5, JSON.stringify(hwD));
ok('катера кружат мимо шоссе и островов', hwE.n === 3 && hwE.bad === 0, JSON.stringify(hwE));
// 7ф. Западный берег (этап 10.3): улицы под любыми углами, кварталы любой формы, мосты, поток и маршруты
const wbA = await ev(`const W = d.mapInfo.WB, N = d.nodes, E = d.edges, gen = N.filter(n => n.gen), ge = E.filter(e => e.gen), br = d.mapInfo.WBRIDGES, sf = d.surface;
  const odd = ge.filter(e => { const a = e.da; return Math.abs(a[0]) > 0.05 && Math.abs(a[1]) > 0.05; }).length, curved = ge.filter(e => e.pts.length > 6).length;
  const lots = W.blocks.filter(b => b.lot), shapes = new Set(lots.map(b => b.lot.length > 6 ? 'many' : b.lot.length)).size;
  let inLot = 0, onWalk = 0, onRoad = 0, nr = 0;
  for (const b of lots) { const c = b.lot.reduce((a, p) => [a[0] + p[0] / b.lot.length, a[1] + p[1] / b.lot.length], [0, 0]); if (sf(c[0], c[1]) === 'block') inLot++; const p = b.curb[0], q = b.lot.reduce((m, r) => Math.hypot(r[0] - p[0], r[1] - p[1]) < Math.hypot(m[0] - p[0], m[1] - p[1]) ? r : m); if (sf((p[0] + q[0]) / 2, (p[1] + q[1]) / 2) === 'walk') onWalk++; }
  for (const e of ge) { const p = d.mapInfo.edgePoint(e, e.a, e.len / 2, {}); nr++; if (sf(p.x, p.z) === 'road') onRoad++; }
  const anch = br.map(B => { const e = E[B.edge], n = N[e.a].gen ? N[e.b] : N[e.a]; return !!n.sig && n.out.length === 4; });
  return { gen: gen.length, ge: ge.length, odd, curved, lots: lots.length, plazas: W.blocks.filter(b => b.plaza).length, shapes, inLot, onWalk, onRoad, nr, sig: gen.filter(n => n.sig).length, br: br.length, anch, deck: br.every(B => sf((B.x0 + B.xs) / 2, B.z) === 'road' && sf((B.x0 + B.xs) / 2, B.z + B.hw + 1.5) === 'walk' && sf((B.x0 + B.xs) / 2, B.z + B.half + 3) === 'water') }`);
// поток: за три минуты машины заезжают на Западный берег, не застревают на перекрёстках под углом и не оказываются в воде
const wbB = await ev(`const T = d.traffic, wb = new Set(d.edges.filter(e => e.wb).map(e => e.id)), seen = new Set(); let water = 0, maxIdle = 0, idleAt = null, turns = 0;
  for (let i = 0; i < 1800; i++) { d.sim(0.1); for (const c of T.cars) { if (wb.has(c.e.id)) seen.add(c); if (d.surface(c.x, c.z) === 'water' && !c.e.via && !(c.next && c.next.via)) water++; if (wb.has(c.e.id) && c.st === 'turn' && d.nodes[c.to].gen) turns++; if (wb.has(c.e.id) && (c.idle || 0) > maxIdle) { maxIdle = c.idle; idleAt = [Math.round(c.x), Math.round(c.z)]; } } }
  return { cars: T.cars.length, wb: seen.size, water, maxIdle: +maxIdle.toFixed(1), idleAt, turns }`);
// маршруты: от адресов города к точкам Западного берега — ни одной точки над водой; автопилот довозит
const wbC = await ev(`const ge = d.edges.filter(e => e.gen); let wet = 0, n = 0, maxLen = 0;
  for (const P of d.pois.filter(p => !p.svc).slice(0, 12)) for (let k = 0; k < 4; k++) { const e = ge[(k * 13 + n * 7) % ge.length], p = d.mapInfo.edgePoint(e, e.a, e.len / 2, {});
    const r = d.routeTo(P.stop.x, P.stop.z, Math.sin(P.stop.ang), Math.cos(P.stop.ang), { stop: { x: p.x - p.dz * 2, z: p.z + p.dx * 2, nx: -p.dz, nz: p.dx }, edge: e.id, t: 0.5, tdx: p.dx, tdz: p.dz }); n++; maxLen = Math.max(maxLen, r.len);
    if (r.pts.some(q => d.surface(q[0], q[1]) === 'water')) wet++; }
  return { n, wet, maxLen: Math.round(maxLen) }`);
// своя машина: в балюстраду набережной и в парапет моста упирается, в воду не падает
const wbD = await ev(`const c = d.car, L = d.mapInfo.WB.land, rc = d.mapInfo.WB.ringCurb;
  if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9;
  // место на набережной без скамеек и пальм рядом, вдали от мостов
  let i = 0, o = null, start = null;
  for (let k = Math.floor(L.length * 0.4); k < L.length; k++) { const p = L[k], q = rc[k], l = Math.hypot(p[0] - q[0], p[1] - q[1]); o = [(p[0] - q[0]) / l, (p[1] - q[1]) / l]; start = [p[0] - o[0] * 3.6, p[1] - o[1] * 3.6];
    if (d.queryColliders(start[0] + o[0] * 1.5, start[1] + o[1] * 1.5, 3.2, []).every(c2 => c2.t === 2) && Math.abs(start[1] - 38) > 30 && Math.abs(start[1] + 38) > 30 && Math.abs(start[1] - 245) > 30) { i = k; break; } }
  c.place(start[0], start[1], Math.atan2(o[0], o[1])); c.vx = 0; c.vz = 0; c.impactTag = ''; window.__inp = { thr: 1, steer: 0, hand: false, abs: null }; let hit = '';
  for (let k = 0; k < 60; k++) { d.sim(1 / 30); if (c.impactTag) hit = c.impactTag; } window.__inp = { thr: 0, steer: 0, hand: false, abs: null }; d.sim(0.5);
  const s1 = d.surface(c.x, c.z);
  const B = d.mapInfo.WBRIDGES[1]; c.place((B.x0 + B.xs) / 2, B.z, 0); c.vx = 0; c.vz = 0; c.impactTag = ''; window.__inp = { thr: 1, steer: 0, hand: false, abs: null }; let hit2 = '';
  for (let k = 0; k < 60; k++) { d.sim(1 / 30); if (c.impactTag) hit2 = c.impactTag; } window.__inp = { thr: 0, steer: 0, hand: false, abs: null }; d.sim(0.5);
  return { i, hit, s1, hit2, s2: d.surface(c.x, c.z), dz: +(c.z - B.z).toFixed(1), half: B.half }`);
ok('Западный берег: перекрёстки под любыми углами, кривые улицы, кварталы разной формы; на перекрёстках берега светофоров нет, у мостов на острове — есть',
  wbA.gen > 30 && wbA.ge > 50 && wbA.odd > 30 && wbA.curved >= 6 && wbA.lots >= 18 && wbA.shapes >= 3 && wbA.inLot === wbA.lots && wbA.onWalk >= wbA.lots - 1 && wbA.onRoad === wbA.nr && wbA.sig === 0 && wbA.br === 3 && wbA.anch.every(Boolean) && wbA.deck, JSON.stringify(wbA));
ok('поток на Западном береге: машины заезжают, поворачивают на перекрёстках под углом, не стоят дольше 25 с и не бывают в воде', wbB.wb >= 4 && wbB.water === 0 && wbB.maxIdle < 25 && wbB.turns > 20, JSON.stringify(wbB)); // порог был 6, но за три минуты на берег заезжает от 5 до 14 машин из 35 (четыре прогона 11–12 декабря) — 6 было впритык
ok('маршруты с острова на Западный берег идут по мостам и не задевают воду', wbC.n >= 40 && wbC.wet === 0, JSON.stringify(wbC));
ok('балюстрада набережной и парапет моста держат машину на берегу', wbD.s1 !== 'water' && wbD.s2 !== 'water' && !!wbD.hit && !!wbD.hit2, JSON.stringify(wbD));
// 7х. Эстакада над рекой (этап 10.4): высота полотна, петли, машина наверху, поток, маршрут
const viA = await ev(`const V = d.mapInfo.VIA, N = d.nodes, E = d.edges, BX = V.BX;
  const over = [-38, 38, 245.4].map(z => { for (const e of V.edges) { const p = d.mapInfo.deckProj(e, V.vx, z, (s, y, dd) => dd); if (p && p.d < 1) return +p.y.toFixed(2); } return null; });
  const self = V.loops.map(e => { const P = d.mapInfo.deckProj, J = N[e.a]; const lo = P(e, BX.x, J.z, (s, y) => y), hi = P(e, BX.x, J.z, (s, y) => -y); return lo && hi ? +(hi.y - lo.y).toFixed(2) : null; });
  return { nodes: V.nodes.map(n => [n.name, n.out.length, n.y, !!n.sig]), bx: [BX.out.length, !!BX.sig], over, self, len: Math.round([...V.edges, ...V.loops].reduce((a, e) => a + e.len, 0)), w1: N.find(n => n.name === 'W1').out.length }`);
// своя машина: въезд с шоссе у W1, подъём, над мостом — на высоте; в отбойник упирается и не падает
const viB = await ev(`const c = d.car, V = d.mapInfo.VIA, W1 = d.nodes.find(n => n.name === 'W1'); if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9;
  c.place(W1.x + 12, W1.z - 2, -Math.PI / 2); window.__inp = { thr: 0.75, steer: 0, hand: false, abs: null }; let maxEl = 0, wet = 0, deck = 0, path = [];
  for (let i = 0; i < 600; i++) {
    // руль: держимся оси эстакады (простое слежение по точке впереди)
    const e = c.deck && c.deck.e ? c.deck.e : V.edges[0], s = c.deck && c.deck.e ? c.deck.s + 9 : 9, p = d.mapInfo.edgePoint(e, e.a, Math.min(e.len - 0.5, s), {});
    const tx = p.x - p.dz * 5.4, tz = p.z + p.dx * 5.4, want = Math.atan2(tx - c.x, tz - c.z); let da = want - c.a; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    window.__inp = { thr: 0.75, steer: Math.max(-1, Math.min(1, -da * 2.5)), hand: false, abs: null };
    d.sim(1 / 30); maxEl = Math.max(maxEl, c.el || 0); if (c.deck) deck++; if (d.surface(c.x, c.z) === 'water' && !c.deck) wet++; if (i % 30 === 0) path.push([Math.round(c.x), Math.round(c.z), +(c.el || 0).toFixed(1)]);
    if (c.z > 30) break;
  }
  window.__inp = { thr: 0, steer: 0, hand: false, abs: null }; d.sim(0.3);
  const atZ = Math.round(c.z), el1 = +(c.el || 0).toFixed(2);
  // поперёк — в отбойник
  c.place(V.vx, -10, Math.PI / 2, 8); c.impactTag = ''; window.__inp = { thr: 1, steer: 0, hand: false, abs: null }; let hit = '';
  for (let i = 0; i < 60; i++) { d.sim(1 / 30); if (c.impactTag) hit = c.impactTag; } window.__inp = { thr: 0, steer: 0, hand: false, abs: null }; d.sim(0.5);
  return { maxEl: +maxEl.toFixed(2), wet, deck, atZ, el1, path: path.slice(0, 8), hit, el2: +(c.el || 0).toFixed(2), dx: +(c.x - V.vx).toFixed(1) }`);
// поток: машины ездят по эстакаде и петлям, на высоте полотна; не стоят
const viC = await ev(`d.car.place(4.8, 16, 0); for (const c of d.traffic.cars) c.idle = 0; // такси после проверки отбойника стояло поперёк эстакады и запирало поток (проверка порой падала)
  const T = d.traffic, via = new Set([...d.mapInfo.VIA.edges, ...d.mapInfo.VIA.loops].map(e => e.id)), seen = new Set(), loopSeen = new Set(); let badY = 0, maxIdle = 0, n = 0, idleAt = null;
  for (let i = 0; i < 1800; i++) { d.sim(0.1); for (const c of T.cars) { if (via.has(c.e.id) && c.st === 'edge') { seen.add(c); if (c.e.type === 'st') loopSeen.add(c); n++; const p = d.mapInfo.edgePoint(c.e, c.from, c.s, {}); if (Math.abs((c.y || 0) - p.y) > 0.05 || Math.abs(c.mesh.position.y - p.y) > 0.05) badY++; if ((c.idle || 0) > maxIdle) { maxIdle = c.idle; idleAt = [c.e.name, Math.round(c.s), d.nodes[c.to].name || c.to, c.st, c.hold ? (c.hold.name || c.hold.id) : null]; } } } }
  return { cars: seen.size, loop: loopSeen.size, n, badY, maxIdle: +maxIdle.toFixed(1), idleAt }`);
// маршрут с пирса к галерее на Западном береге: идёт по эстакаде; автопилот довозит, не побывав в воде
const viD = await ev(`const W1 = d.nodes.find(n => n.name === 'W1'), G2 = d.poiById('bazaar'), r = d.routeTo(W1.x + 14, W1.z - 3, -1, 0, G2);
  const viaPts = r.pts.filter(q => (q[2] || 0) > 1).length;
  d.tp('pier'); d.ride('pier', 'bazaar'); d.car.place(W1.x + 14, W1.z - 3, -Math.PI / 2); d.G.auto = true; let t = 0, water = 0, up = 0;
  for (; t < 240 && d.orders.state === 'ride'; t += 1 / 30) { d.sim(1 / 30); if (!d.car.deck && d.surface(d.car.x, d.car.z) === 'water') water++; if ((d.car.el || 0) > 4) up += 1 / 30; }
  const st = d.orders.state; d.G.auto = false; if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9;
  return { len: Math.round(r.len), viaPts, st, t: Math.round(t), water, up: Math.round(up) }`);
// с эстакады — по петле вниз на мост и на Западный берег: автопилот проходит петлю
const viE = await ev(`const V = d.mapInfo.VIA, P = d.poiById('cinema'); d.tp('pier'); d.ride('pier', 'cinema'); d.car.place(V.vx - 3.4, -30, 0, 8); d.G.auto = true; let t = 0, water = 0, loop = 0, minEl = 9, path = [];
  for (; t < 200 && d.orders.state === 'ride'; t += 1 / 30) { d.sim(1 / 30); const c = d.car; if (!c.deck && d.surface(c.x, c.z) === 'water') water++; if (c.deck && c.deck.e && c.deck.e.type === 'st') loop += 1 / 30; if (Math.round(t * 30) % 150 === 0) path.push([Math.round(c.x), Math.round(c.z), +(c.el || 0).toFixed(1)]); }
  const st = d.orders.state; d.G.auto = false; if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9;
  return { st, t: Math.round(t), water, loop: Math.round(loop), path }`);
ok('эстакада: над реку от W1 до W2, узлы JN и JS на высоте 8 м, над всеми тремя мостами — 8 м; петли проходят сами над собой; у узла на мосту светофора нет',
  viA.over.every(y => y === 8) && viA.self.every(h => h > 6) && viA.nodes.every(n => n[1] === 3 && n[2] === 8 && !n[3]) && viA.bx[0] === 4 && !viA.bx[1] && viA.w1 === 3 && viA.len > 900, JSON.stringify(viA));
ok('своя машина въезжает на эстакаду с шоссе, поднимается на 8 м, идёт над мостом, в отбойник упирается и остаётся наверху', viB.maxEl > 7.9 && viB.wet === 0 && viB.atZ > 30 && viB.el1 > 7.9 && !!viB.hit && viB.el2 > 7.9 && Math.abs(viB.dx) < 9.5, JSON.stringify(viB));
// сколько машин проедет по эстакаде за три минуты — дело случая (в прогонах бывало от 2 до 11): суть проверки — высота и простои, поэтому хватает двух машин и трёхсот замеров
ok('поток на эстакаде и петлях: машины едут на высоте полотна и не стоят дольше 25 с', viC.cars >= 2 && viC.n >= 300 && viC.loop >= 1 && viC.badY === 0 && viC.maxIdle < 25, JSON.stringify(viC));
ok('с шоссе у Центра к базару «Чорсу» маршрут идёт по эстакаде; автопилот довозит пассажира, не побывав в воде', viD.viaPts > 5 && viD.st !== 'ride' && viD.water === 0 && viD.up > 5, JSON.stringify(viD));
ok('с эстакады к кинотеатру «Ривьера»: по петле вниз на мост, на Западный берег; автопилот довозит, не побывав в воде', viE.st !== 'ride' && viE.water === 0 && viE.loop > 8, JSON.stringify(viE));
// 7ц. Порт и аэропорт (этап 10.5): мостики-подъезды, дороги с разворотами, адреса, препятствия, поток, маршруты, самолёт
const faA = await ev(`const N = d.nodes, sf = d.surface, M = d.mapInfo, P = M.PORT, A = M.AIR, AP = M.AIRPLAN, node = k => N.find(n => n.name === k);
  const sp = M.SPURS.map(q => [q.to, sf(q.x, (q.z0 + q.z1) / 2), sf(q.x + q.hw + 1.5, (q.z0 + q.z1) / 2), sf(q.x + q.half + 3, (q.z0 + q.z1) / 2)].join());
  const po = d.poiById('port'), ai = d.poiById('airport'), far = d.DISTRICTS.find(q => q.id === 'far'), pe = d.edges[po.edge], ae = d.edges[ai.edge];
  const tags = (x, z, r) => { const o = {}; for (const c of d.queryColliders(x, z, r, [])) o[c.tag] = (o[c.tag] || 0) + 1; return o; }, tp = tags(-380, -307, 95), ta = tags(-425, 505, 180);
  return { nodes: ['PN', 'PW', 'PE', 'AN', 'AW', 'AE'].map(k => { const n = node(k); return k + n.out.length + (n.sig ? 's' : ''); }).join(), sp,
    port: [pe.name, sf(po.stop.x, po.stop.z), sf(po.wait.x, po.wait.z), sf(po.door.x, po.door.z), po.stop.z < P.PN.z], air: [ae.name, sf(ai.stop.x, ai.stop.z), sf(ai.wait.x, ai.wait.z), sf(ai.door.x, ai.door.z)],
    far: far ? [far.lvl, far.pois.join()] : null, surf: [sf(-380, -320), sf(-320, -296), sf(-310, -268), sf(-400, AP.RW.z), sf(-400, A.curbZ + 15), sf(-500, A.z0 + 5)].join(),
    port_c: [tp.cont || 0, tp.crane || 0, tp.truck || 0, tp.mast || 0], air_c: [ta.fence || 0, ta.car || 0, ta.b || 0], ms: d.G.farMs }`);
// поток: машины, пущенные на мостики, доезжают до тупиков, разворачиваются и возвращаются; не стоят и не бывают в воде
// машины соперников (c.rival) едут по своим делам — через мосты в город; здесь проверяется обычный поток
// (этап 13.2) «не бывает в воде» — кроме эстакады шоссе над морем (рёбра via), как в проверке Западного берега: за полторы минуты машина может уехать из порта
// на шоссе, и раньше это считалось «водой» (один полный прогон 12 декабря: 93 отсчёта)
const faB = await ev(`const T = d.traffic, N = d.nodes, E = d.edges, far = E.filter(e => e.far || e.spur), dead = new Set(N.filter(n => n.out.length === 1 && far.some(e => e.a === n.id || e.b === n.id)).map(n => n.id));
  const starts = [['PN', 'PW'], ['PN', 'PE'], ['AN', 'AW'], ['AN', 'AE']].map(([a, b]) => { const A = N.find(n => n.name === a), B = N.find(n => n.name === b); return E.find(e => (e.a === A.id && e.b === B.id) || (e.b === A.id && e.a === B.id)) ? [A, B] : null; });
  const cars = T.cars.filter(c => !c.cop && !c.rival && Math.hypot(c.x - d.car.x, c.z - d.car.z) > 80).slice(0, 4), turned = new Set(); let water = 0, maxIdle = 0, idleAt = null, back = 0;
  cars.forEach((c, i) => { const [A, B] = starts[i]; const e = E.find(q => (q.a === A.id && q.b === B.id) || (q.b === A.id && q.a === B.id)); if (T.lock === c) T.lock = null; for (const n of N) if (n.lock === c) n.lock = null;
    Object.assign(c, { e, from: A.id, to: B.id, s: 8, st: 'edge', next: null, turn: null, hold: null, lane: 0, nextLane: 0, v: 0, shift: 0, pass: null, idle: 0, wait: 0, flip: false }); T.place(c); c.a = Math.atan2(c.fx, c.fz); c.mesh.rotation.y = c.a; });
  for (let i = 0; i < 900; i++) { d.sim(0.1); for (const c of cars) { if (c.st === 'turn' && dead.has(c.to)) turned.add(c); if (turned.has(c) && c.st === 'edge' && dead.has(c.from)) back++; if (d.surface(c.x, c.z) === 'water' && !c.e.via && !(c.next && c.next.via)) water++; if ((c.idle || 0) > maxIdle) { maxIdle = c.idle; idleAt = [Math.round(c.x), Math.round(c.z)]; } } }
  return { n: cars.length, turned: turned.size, back: back > 0, water, maxIdle: +maxIdle.toFixed(1), idleAt }`);
// маршруты из города и автопилот: в порт и в аэропорт по мостикам, ни одной точки над водой
const faC = await ev(`const r1 = d.routeTo(d.poiById('pier').stop.x, d.poiById('pier').stop.z, 1, 0, d.poiById('port')), r2 = d.routeTo(d.poiById('pier').stop.x, d.poiById('pier').stop.z, 1, 0, d.poiById('airport'));
  const wet = r => r.pts.filter(q => d.surface(q[0], q[1]) === 'water').length, out = { r1: Math.round(r1.len), r2: Math.round(r2.len), w1: wet(r1), w2: wet(r2), rides: [] };
  for (const [a, b] of [['gallery', 'port'], ['mall', 'airport']]) {
    d.tp(a); d.ride(a, b); d.G.auto = true; let t = 0, water = 0;
    for (; t < 150 && d.orders.state === 'ride'; t += 1 / 30) { d.sim(1 / 30); if (!d.car.deck && d.surface(d.car.x, d.car.z) === 'water') water++; }
    out.rides.push([b, d.orders.state, Math.round(t), water]); d.G.auto = false; if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9;
  }
  return out`);
// своя машина: в колесоотбойник причала и в забор лётного поля упирается, в воду и на поле не попадает
const faD = await ev(`const c = d.car, run = (x, z, a) => { c.place(x, z, a); c.vx = 0; c.vz = 0; c.impactTag = ''; window.__inp = { thr: 1, steer: 0, hand: false, abs: null }; let hit = ''; for (let k = 0; k < 75; k++) { d.sim(1 / 30); if (c.impactTag) hit = c.impactTag; } window.__inp = { thr: 0, steer: 0, hand: false, abs: null }; d.sim(0.5); return [hit ? 1 : 0, d.surface(c.x, c.z)]; };
  const A = d.mapInfo.AIR; return { quay: run(-366, -338, Math.PI), fence: run(-560, A.termZ - 6, 0) }`);
// самолёт: заход и посадка, пробег по полосе, взлёт, потом не виден
const faE = await ev(`const P = d.planes, RW = d.mapInfo.AIRPLAN.RW, at = t => { P.t = t; P.update(0); return { x: Math.round(P.x), y: +P.y.toFixed(1), v: P.vis, yaw: +P.m.rotation.y.toFixed(2) }; };
  const o = { app: at(7), roll: at(20), climb: at(48), gone: at(70) }; P.t = 4; P.update(0); return { ...o, rw: [RW.x0, RW.x1] }`);
ok('порт и аэропорт: мостики через протоки (проезжая часть, тротуары, вода рядом), у подъездов — перекрёстки на три стороны, на концах улиц — развороты, светофоров нет',
  faA.nodes === 'PN3,PW1,PE1,AN3,AW1,AE1' && faA.sp.every(q => /,road,walk,water$/.test(q)) && faA.far && faA.far[0] === 6 && faA.far[1] === 'port,airport', JSON.stringify(faA));
ok('адреса: контора порта — у северной стороны Причальной улицы, аэропорт — у Терминальной; пассажир ждёт на тротуаре; площадка порта проезжая, дома и лётное поле — нет',
  faA.port.join() === 'Причальная ул.,road,walk,walk,true' && faA.air.join() === 'Терминальная ул.,road,walk,walk' && faA.surf === 'road,block,block,block,walk,road', JSON.stringify([faA.port, faA.air, faA.surf]));
ok('в порту — штабеля контейнеров, три крана, тягачи и мачты; в аэропорту — забор лётного поля, машины на стоянке, терминал и вышка (всё — препятствия)',
  faA.port_c[0] > 35 && faA.port_c[1] === 12 && faA.port_c[2] === 5 && faA.port_c[3] >= 5 && faA.air_c[0] >= 2 && faA.air_c[1] > 60 && faA.air_c[2] >= 2, JSON.stringify([faA.port_c, faA.air_c, faA.ms]));
ok('поток в порту и аэропорту: доезжает до тупиков, разворачивается и едет обратно; не стоит дольше 25 с и не бывает в воде', faB.n === 4 && faB.turned >= 3 && faB.back && faB.water === 0 && faB.maxIdle < 25, JSON.stringify(faB));
ok('маршруты с острова в порт и в аэропорт идут по мостикам и не задевают воду; автопилот довозит пассажиров', faC.w1 === 0 && faC.w2 === 0 && faC.r1 > 300 && faC.r2 > 400 && faC.rides.every(q => q[1] !== 'ride' && q[3] === 0), JSON.stringify(faC));
ok('колесоотбойник причала и забор лётного поля держат машину', faD.quay[0] === 1 && faD.quay[1] === 'road' && faD.fence[0] === 1 && faD.fence[1] === 'walk', JSON.stringify(faD));
ok('самолёт садится с востока, катится по полосе, взлетает на восток и улетает', faE.app.y > 10 && faE.app.x > faE.rw[1] && faE.roll.y === 0 && faE.roll.x > faE.rw[0] && faE.roll.x < faE.rw[1] && faE.climb.y > 20 && faE.climb.yaw > 1 && faE.climb.x > faE.roll.x && !faE.gone.v, JSON.stringify(faE));
// 7ч. Модели порта и аэропорта (этап 10.6): Tripo на местах, вывески на их щитах, контейнеры — копии одной сетки
const fm = await ev(`const S = d.world.sites.filter(s => /^(pt|ap)-/.test(s.id)), ids = {}; for (const s of S) ids[s.id] = (ids[s.id] || 0) + 1;
  const C = []; d.world.group.traverse(o => { if (o.isInstancedMesh && /^cont:/.test(o.name)) C.push(o); });
  const cols = new Set(), c = new d.THREE.Color(); for (const m of C) for (let i = 0; i < m.count; i++) { m.getColorAt(i, c); cols.add(c.getHexString()); }
  const geo = C.length ? C[0].geometry : null, mat = C.length ? C[0].material : null, img = mat && mat.map && mat.map.image;
  let opaque = !!img; if (img) { const px = img.getContext('2d').getImageData(0, 0, img.width, img.height).data; for (let i = 3; i < px.length; i += 4 * 97) if (px[i] < 255) { opaque = false; break; } }
  const extra = (id) => { const s = S.find(x => x.id === id); return !!(s && s.mesh && s.extraObj && s.extraObj.parent === d.world.group); };
  return { ids: JSON.stringify(ids), all: S.every(s => s.mesh && !s.ph), cont: d.world.contN, cells: C.length, sum: C.reduce((a, m) => a + m.count, 0), share: C.every(m => m.geometry === geo && m.material === mat), cols: cols.size, opaque,
    signs: ['pt-office', 'pt-warehouse', 'ap-terminal'].every(extra), beacon: extra('ap-tower'), plane: d.planes.model, lost: d.world.atlas.lost, warm: !!(d.MODELS['ap-terminal'].warm && d.MODELS['ap-tower'].warm) }`);
ok('порт и аэропорт — модели Tripo: контейнеровоз, 5 тягачей, склад, контора, зал аэропорта, 3 самолёта у выходов и вышка встали на свои места', fm.ids === '{"pt-ship":1,"pt-truck":5,"pt-warehouse":1,"pt-office":1,"ap-terminal":1,"ap-plane":3,"ap-tower":1}' && fm.all, JSON.stringify(fm));
ok('контейнеры — копии одной сетки с рисованной фактурой (непрозрачной: ночью не светится) разных цветов, по участкам', fm.cont > 90 && fm.sum === fm.cont && fm.cells >= 6 && fm.share && fm.cols >= 6 && fm.opaque, JSON.stringify(fm));
ok('вывески на пустых щитах моделей (контора, склад, зал аэропорта), красный огонь на вышке; все вывески города поместились в атлас', fm.signs && fm.beacon && fm.lost === 0, JSON.stringify(fm));
ok('самолёт над полосой — та же модель, что у выходов; стекло зала и вышки вечером горит тёплым светом', fm.plane === 'ap-plane' && fm.warm, JSON.stringify(fm));
// 7ш. Виды камеры (этап 11.1): классика, следом, сзади, сверху
await ev(`d.S.set.cam = 'iso'; d.G.camSnap = true; d.car.place(4.8, 16, 0); d.G.cam.x = 4.8; d.G.cam.z = 16; if (d.G.state !== 'play') d.setState('play');`); await frames(page, 3);
const cmSeq = await ev(`const seq = []; for (let i = 0; i < 4; i++) { d.H.cam(); seq.push(d.S.set.cam); } return seq.join()`);
const cmM = {};
for (const m of ['iso', 'follow', 'chase', 'top']) {
  await ev(`d.S.set.cam = '${m}'; d.G.camSnap = true; d.car.place(4.8, 16, 0); d.G.cam.x = 4.8; d.G.cam.z = 16;`); await frames(page, 4);
  cmM[m] = await ev(`const E = d.engine, c = E.camera, V = d.VIEW, car = d.car, fx = Math.sin(car.a), fz = Math.cos(car.a), ex = c.position.x - car.x, ez = c.position.z - car.z, T = d.THREE;
    const g = d.signals.glow.geometry.attributes.position, nrm = new T.Vector3().crossVectors(new T.Vector3(g.getX(1) - g.getX(0), g.getY(1) - g.getY(0), g.getZ(1) - g.getZ(0)), new T.Vector3(g.getX(2) - g.getX(0), g.getY(2) - g.getY(0), g.getZ(2) - g.getZ(0))).normalize(), cf = new T.Vector3(); c.getWorldDirection(cf);
    return { mode: E.mode, persp: !!c.isPerspectiveCamera, sky: E.sky.mesh.visible, fog: E.scene.fog.near < 1e5, bill: d.U.uBill.value, f: [+V.f.x.toFixed(2), +V.f.z.toFixed(2)], fwd: +(V.f.x * fx + V.f.z * fz).toFixed(2),
      behind: +(ex * fx + ez * fz).toFixed(1), h: +c.position.y.toFixed(1), glow: +Math.abs(nrm.dot(cf)).toFixed(2), lod: !!d.world.lodOn, hid: d.world.lod.filter(L => !L.m.visible).length, wet: d.world.mats.wet.visible };`);
}
// стик в виде «сзади»: «вверх» — туда, куда смотрит машина
await ev(`d.S.set.cam = 'chase'; d.G.camSnap = true; d.car.place(4.8, 16, 0);`); await frames(page, 4);
const cmStick = await ev(`const I = d.input, m0 = I.mode; I.mode = 'stick'; I.stick.on = true; I.stick.x0 = 100; I.stick.y0 = 100; I.stick.x = 100; I.stick.y = 40; Object.getPrototypeOf(I).poll.call(I); const a = I.abs; I.stick.on = false; I.mode = m0; return a ? +(a.x * Math.sin(d.car.a) + a.z * Math.cos(d.car.a)).toFixed(2) : null`);
// стена позади машины: камера «сзади» встаёт перед ней, а не в доме
const cmWall = await ev(`const q = d.queryColliders(4.8, 16, 60, []).filter(o => o.tag === 'b' && o.t === 0 && o.x1 - o.x0 > 8).sort((a, b) => Math.hypot((a.x0 + a.x1) / 2 - 4.8, a.z1 - 16) - Math.hypot((b.x0 + b.x1) / 2 - 4.8, b.z1 - 16))[0];
  if (!q) return null; const x = (q.x0 + q.x1) / 2; d.car.place(x, q.z1 + 2.6, 0); d.G.camSnap = true; window.__wall = q; return [q.x0, q.z0, q.x1, q.z1].map(v => +v.toFixed(1))`);
await frames(page, 24);
const cmW2 = await ev(`const q = window.__wall, c = d.engine.camera.position; return q ? { camD: +d.G.camD.toFixed(2), inside: c.x > q.x0 && c.x < q.x1 && c.z > q.z0 && c.z < q.z1, dz: +(c.z - q.z1).toFixed(1) } : null`);
// цель позади камеры — указатель у края экрана; карта — всегда изометрия, после неё — снова вид «сзади»
const cmBack = await ev(`const o = {}, c = d.engine.camera, b = new d.THREE.Vector3(); c.getWorldDirection(b); d.engine.project(c.position.x - b.x * 30, 1, c.position.z - b.z * 30, o); return { behind: !!o.behind, off: o.x < 0 || o.x > d.engine.width || o.y < 0 || o.y > d.engine.height }`);
await ev(`d.openMap()`); await frames(page, 3);
const cmMap = await ev(`return [d.engine.mode, d.engine.camera.isOrthographicCamera, d.G.state].join()`);
await ev(`d.closeMap()`); await frames(page, 3);
const cmMap2 = await ev(`return [d.engine.mode, d.engine.camera.isPerspectiveCamera, d.engine.persp.near].join()`);
await ev(`d.S.set.cam = 'iso'; d.G.camSnap = true; d.car.place(4.8, 16, 0);`); await frames(page, 3);
const cmIso = await ev(`return { mode: d.engine.mode, lod: !!d.world.lodOn, hid: d.world.lod.filter(L => !L.m.visible && !(d.world.propsOff && L.k === 'prop')).length, cars: d.traffic.cars.every(c => !c.mesh || c.mesh.visible), wet: d.world.mats.wet.visible, bill: d.U.uBill.value }`);
const CM = JSON.stringify({ cmSeq, cmM, cmStick, cmWall, cmW2, cmBack, cmMap, cmMap2, cmIso });
ok('камера: кнопка переключает виды по кругу — следом, сзади, сверху, классика', cmSeq === 'follow,chase,top,iso', CM);
ok('классика — прежняя изометрия; следом, сзади и сверху — камера с перспективой; небо и дымка — только сзади', !cmM.iso.persp && !cmM.iso.sky && !cmM.iso.fog && cmM.iso.bill === 0 && cmM.iso.f[0] === -0.54 && cmM.iso.f[1] === -0.84
  && ['follow', 'chase', 'top'].every(m => cmM[m].persp && cmM[m].mode === m && cmM[m].bill === 1) && cmM.chase.sky && cmM.chase.fog && !cmM.follow.sky && !cmM.top.sky && !cmM.follow.fog, CM);
ok('следом и сзади камера позади машины и смотрит туда же, сверху — север вверху; стик «вверх» в виде сзади — вперёд по машине', cmM.follow.fwd > 0.95 && cmM.follow.behind < -5 && cmM.follow.h > 20
  && cmM.chase.fwd > 0.95 && cmM.chase.behind < -6 && cmM.chase.behind > -14 && cmM.chase.h > 2 && cmM.chase.h < 4 && cmM.top.f[0] === 0 && cmM.top.f[1] === -1 && cmM.top.h > 30 && cmStick > 0.9, CM);
ok('ореолы светофоров — лицом к камере в любом виде; дальние мелочи в виде сзади прячутся, в классике всё на месте', cmM.chase.glow > 0.95 && cmM.follow.glow > 0.95 && cmM.chase.lod && cmM.chase.hid > 50 && !cmM.chase.wet
  && cmIso.mode === 'iso' && !cmIso.lod && cmIso.hid === 0 && cmIso.cars && cmIso.wet && cmIso.bill === 0, CM);
ok('камера сзади не заходит в дом за машиной; цель позади камеры — указатель у края; карта — в изометрии, после неё — снова вид сзади', cmWall && cmW2 && cmW2.camD < 0.8 && !cmW2.inside
  && cmBack.behind && cmBack.off && cmMap === 'iso,true,map' && cmMap2 === 'chase,true,0.8', CM);
// 7щ. Новый год (этап 11.2): ёлка у мэрии, гирлянды, новогодняя ночь, салют над морем, Дед Мороз
const nyA = await ev(`const N = d.NY, D = (y, m, dd) => new Date(y, m, dd), T = N.tree, hall = d.poiById('hall'), near = T ? d.queryColliders(T.x, T.z, 6, []) : [], G = d.garlands;
  const pos = G ? G.pts.geometry.attributes.position : null, smp = G ? G.sample.map(s => { let lo = 1e9, hi = 0, y0 = 1e9, y1 = -1e9; for (let i = s.i; i < s.i + s.n; i++) { const h = Math.hypot(pos.getX(i) - s.x, pos.getZ(i) - s.z); lo = Math.min(lo, h); hi = Math.max(hi, h); y0 = Math.min(y0, pos.getY(i)); y1 = Math.max(y1, pos.getY(i)); } return s.rot || (lo > 0.08 && hi < 2.4 && y0 > s.y && y1 < s.y + s.h); }) : [];
  return { on: N.on, year: N.year === new Date().getFullYear() + (new Date().getMonth() === 11 ? 1 : 0), season: [D(2026, 11, 1), D(2027, 0, 10), D(2027, 0, 11), D(2026, 10, 30), D(2026, 11, 31)].map(x => N.season(x)).join(),
    tree: !!T && Math.hypot(T.x - hall.stop.x, T.z - hall.stop.z) < 30 && T.h > 9, col: near.some(c => c.tag === 'tree' && c.t === 1 && c.r > 3.5), fountain: near.some(c => c.tag === 'fountain'),
    palms: G ? G.palms : 0, all: d.STAMPS.list.length, bulbs: G ? G.count : 0, treeBulbs: G ? G.count - G.palmBulbs : 0, smp: smp.length && smp.every(Boolean),
    hosts: d.nyShow ? d.nyShow.hosts.map(p => [p.look.hat, !!p.look.beard, Math.hypot(p.x - T.x, p.z - T.z) < 5.5]).join() : '', mesh: d.people.m.santa.visible && d.people.m.beard.visible }`);
// новогодняя ночь: до курантов — заказы к ёлке, после праздника — от мэрии
const nyB = await ev(`const o = d.orders, E = d.nyEve, st0 = o.story, cc = o.concert, n0 = o.night; o.story = null; o.concert = null; if (o.state !== 'free') o.cancel(); o.forceKind = null; o.rain = false; o.night = false;
  const R = { to: 0, toHall: 0, fare: 0, from: 0, fromHall: 0 };
  E.start('soon');
  for (let i = 0; i < 60; i++) { o.makeOffer(); const f = o.offer; if (f.kind === 'nyto') { R.to++; if (f.to.id === 'hall' && f.from.id !== 'hall') R.toHall++; if (f.fare === Math.round((5 + 12.5 * f.len * 0.0025) * (1 + 0.2 * (f.n - 1)) * 1.3)) R.fare++; } o.decline(); }
  E.start('out');
  for (let i = 0; i < 60; i++) { o.makeOffer(); const f = o.offer; if (f.kind === 'nyfrom') { R.from++; if (f.from.id === 'hall' && f.n >= 2) R.fromHall++; } o.decline(); }
  o.story = st0; o.concert = cc; o.night = n0; o.next = 1e9; E.start('none'); return R`);
// праздник: куранты, публика у ёлки, салют над площадью
await ev(`d.S.set.cam = 'iso'; d.G.camSnap = true; const T = d.NY.tree; d.car.place(T.x + 9, T.z + 13, -0.6); d.night(1); for (const k of ['bell', 'fw_boom', 'fw_crackle', 'fw_launch']) d.sound.plays[k] = 0; d.fireworks.count.bursts = 0; d.fireworks.count.rockets = 0; d.nyEve.off = false; d.nyEve.start('show'); d.G.steps = 8;`);
await page.waitForFunction(() => { const E = window.__dbg.nyEve; return E.phase !== 'show' || E.dur - E.left > 26; }, null, { timeout: 240000 }); await frames(page, 2);
const nyC = await ev(`const S = d.nyShow, T = d.NY.tree, E = d.nyEve, ppl = S.crowd.filter(m => m.p).map(m => m.p);
  const r = { ph: E.phase, strikes: E.strikes, bell: d.sound.plays.bell || 0, here: S.here, ring: ppl.every(p => { const q = Math.hypot(p.x - T.x, p.z - T.z); return q > 4.6 && q < 9.5; }),
    clear: ppl.every(p => !d.queryColliders(p.x, p.z, 0.3, []).some(c => c.t === 1 && c.tag !== 'tree' && Math.hypot(c.x - p.x, c.z - p.z) < c.r) && Math.hypot(p.x - T.x, p.z - T.z) > 3.8),
    party: ppl.filter(p => p.acts && p.acts.includes('cheer')).length, rockets: d.fireworks.count.rockets, bursts: d.fireworks.count.bursts, boom: (d.sound.plays.fw_boom || 0) + (d.sound.plays.fw_crackle || 0), launch: d.sound.plays.fw_launch || 0 };
  d.G.steps = 1; E.start('none'); E.off = true; return r`);
// салют над морем: по ночам, залп с воды у берега; днём — нет
const nyD = await ev(`const K = d.nySky, F = d.fireworks, s0 = K.salvos, pier = d.poiById('pier').stop, view = { iso: false, f: d.VIEW.f, r: d.VIEW.r, cx: pier.x, cz: pier.z, ok: () => true };
  K.next = 0; K.update(0.1, 0.2, null, view); const day = K.salvos === s0;
  let s = null; for (let k = 0; k < 8 && !s; k++) { K.next = 0; K.update(0.1, 1, null, view); s = K.salvos > s0 ? K.lastSea : null; }
  const sea = F.rockets.filter(q => q.sea); let land = false; if (s) for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283; if (d.surface(s.x + Math.cos(a) * 90, s.z + Math.sin(a) * 90) !== 'water') land = true; }
  return { day, found: !!s, water: !!s && d.surface(s.x, s.z) === 'water' && !d.mapInfo.onHwy(s.x, s.z), land, rockets: sea.length, low: sea.length > 0 && sea.every(q => q.y0 < 0) }`);
// Дед Мороз: в праздник среди пассажиров; с ним Снегурочка, мешок-подарок — в багажник
const nyE = await ev(`const o = d.orders, P = d.people, c = {}; for (let i = 0; i < 3000; i++) { const k = d.pickKind(o.R, 4.7, d.pois[i % d.pois.length], 9); c[k] = (c[k] || 0) + 1; }
  d.order('market', 'club', 2, true, 'santa'); o.accept(); const a = o.pax[0], b = o.pax[1];
  const r = { santa: c.santa || 0, ev: (c.nyto || 0) + (c.nyfrom || 0), hat: a && a.look.hat, beard: !!(a && a.look.beard), bag: a && a.look.bag, lug: !!o.order.lug, model: !!a && (!P.folk || P.typeOf(a).id === 'pd-suit'),
    snow: b ? [b.look.hat, b.look.legs, b.look.top === 0x8fd0ff, !b.look.beard].join() : '', hello: d.TEXT_LINES.santa.hello[0], K: d.KINDS.santa.fareK };
  o.cancel(); o.next = 1e9; d.night(null); d.car.place(4.8, 16, 0); d.G.cam.x = 4.8; d.G.cam.z = 16; return r`);
const NYJ = JSON.stringify({ nyA, nyB, nyC, nyD, nyE });
ok('Новый год: с 1 декабря по 10 января по дате устройства, год — наступающий; у мэрии вместо фонтана — ёлка-препятствие, у неё Дед Мороз и Снегурочка', nyA.on && nyA.year && nyA.season === 'true,true,false,false,true' && nyA.tree && nyA.col && !nyA.fountain && nyA.hosts === 'santa,true,true,santa,false,true' && nyA.mesh, NYJ);
ok('гирлянды: на четырёх пальмах из пяти, лампочки вьются по стволу; на ёлке — две спирали', nyA.palms > 0.7 * nyA.all && nyA.palms < 0.9 * nyA.all && nyA.all > 600 && nyA.smp && nyA.treeBulbs === 340 && nyA.bulbs > 20000, NYJ);
ok('новогодняя ночь: до курантов город едет к ёлке (тариф ×1,3), после праздника — от мэрии компаниями', nyB.to > 12 && nyB.toHall === nyB.to && nyB.fare === nyB.to && nyB.from > 25 && nyB.fromHall === nyB.from, NYJ);
ok('праздник у ёлки: куранты бьют 12 раз, публика встаёт вокруг ёлки и пляшет, салют над площадью — с громом', nyC.strikes === 12 && nyC.bell === 12 && nyC.here >= 18 && nyC.ring && nyC.clear && nyC.party >= 12 && nyC.rockets >= 3 && nyC.bursts >= 2 && nyC.boom >= 2 && nyC.launch >= 3, NYJ);
ok('салют над морем: ночью — залп с воды недалеко от берега, днём — нет', nyD.day && nyD.found && nyD.water && nyD.land && nyD.rockets >= 2 && nyD.low, NYJ);
ok('Дед Мороз — в праздник среди пассажиров (с колпаком, бородой и мешком в багажнике), со Снегурочкой; к ёлке и с праздника сами не выпадают', nyE.santa > 120 && nyE.ev === 0 && nyE.hat === 'santa' && nyE.beard && nyE.bag === 'suitcase' && nyE.lug && nyE.model && nyE.snow === 'santa,dress,true,true' && /Хо-хо-хо/.test(nyE.hello) && nyE.K === 1.5, NYJ);
// 7ъ. Езда со стилем (этап 11.3): дрифт, впритирку, прыжок с трамплина, цепочка, надбавка за стиль
const stA = await ev(`const S = d.style; S.off = false; S.events.length = 0; S.chainT = 0; S.chainN = 0; S.drift = null; S.near.clear();
  const car = { x: 0, z: 0, a: 0, len: 4.6, wid: 1.9, vx: 0, vz: 12, speed: 12, vl: 3, el: 0, air: 0, impact: 0 };
  for (let i = 0; i < 36; i++) S.update(1 / 30, car, [], true);   // 1,2 с заноса боком
  car.vl = 0; for (let i = 0; i < 18; i++) S.update(1 / 30, car, [], true);
  const drift = S.events.find(e => e.t === 'drift');
  // впритирку: своя машина проходит мимо стоящей в 0,5 м на 16 м/с, сразу после дрифта — цепочка
  const tc = { mesh: {}, x: 0, z: 40, a: 0, len: 4.4, wid: 1.9, v: 0, bumped: 0 }; car.vz = 16; car.speed = 16; car.x = tc.wid / 2 + car.wid / 2 + 0.5; car.z = 25;
  for (let i = 0; i < 60; i++) { car.z += 16 / 30; S.update(1 / 30, car, [tc], true); }
  const near = S.events.find(e => e.t === 'near'), n0 = S.count.near; S.chainT = 0; S.chainN = 0;
  // задел — не в счёт; прошёл в 1,6 м — тоже
  const tc2 = { ...tc, bumped: 1 }; car.z = 25; for (let i = 0; i < 60; i++) { car.z += 16 / 30; S.update(1 / 30, car, [tc2], true); }
  const tc3 = { ...tc }; car.x = tc.wid / 2 + car.wid / 2 + 1.6; car.z = 25; for (let i = 0; i < 60; i++) { car.z += 16 / 30; S.update(1 / 30, car, [tc3], true); }
  const r = { drift: drift ? [drift.text, drift.pts > 5, drift.k] : null, near: near ? [near.text, near.k, near.pts > 10] : null, extra: S.count.near - n0 };
  S.events.length = 0; S.chainT = 0; S.chainN = 0; return r`);
// трамплин в порту: разгон вдоль причала, подъём, полёт, посадка — очки за прыжок
await ev(`d.S.set.cam = 'iso'; d.G.camSnap = true; d.style.events.length = 0; window.__inp = { thr: 1, steer: 0, hand: false, abs: null }; d.input.poll = () => window.__inp; const r = d.RAMPS[0]; window.__dn = d.car.dents.length; d.car.place(r.x - r.fx * 34, r.z - r.fz * 34, r.a); d.car.vx = r.fx * 16; d.car.vz = r.fz * 16; d.G.cam.x = d.car.x; d.G.cam.z = d.car.z;`);
await frames(page, 2);
const stB = await ev(`const c = d.car, S = d.style, r = d.RAMPS.find(q => q.id === 'port'); let up = false, fly = 0, top = 0, landX = null; const j0 = S.count.jump;
  for (let i = 0; i < 120; i++) { d.sim(1 / 30); if (c.ramp) up = true; if (c.fly) { fly++; top = Math.max(top, c.air); } if (landX == null && S.count.jump > j0) landX = c.x - r.x; }
  const e = S.events.find(q => q.t === 'jump'); window.__inp.thr = 0; window.__inp.hand = true; d.sim(1.5);
  return { ramps: d.RAMPS.length, up, fly, top: +top.toFixed(2), jump: e ? [e.text, e.pts] : null, best: Math.round(S.best.jump), dents: c.dents.length - window.__dn, land: landX && Math.round(landX), told: !!d.G.rampTold }`);
// надбавка за стиль: любителю — до +60 % к тарифу (110 очков — +50 %), строка на карточке; VIP — рывок, без надбавки
const stC = await ev(`const o = d.orders; if (o.state !== 'free') o.cancel();
  d.ride('market', 'club', 1, false, 'normal'); const o1 = o.order; o1.time = 10; o.stunt(110); o.pay(); const r1 = o.result, row = !document.querySelector('#dn-style').classList.contains('hide') && document.querySelector('#dn-style-v').textContent === '+$' + r1.style; o.cancel();
  d.ride('market', 'club', 1, false, 'vip'); const o2 = o.order, j0 = o2.jolts; o2.joltCd = 0; o.stunt(40); const j1 = o2.jolts; o.pay(); const r2 = o.result; o.cancel(); o.next = 1e9;
  return { pts: o1.style, bonus: r1.style, want: Math.round(o1.fare * 0.5), sum: r1.total === r1.fare + r1.tip + r1.bonus - r1.cut + r1.style, row, vipJolt: j1 - j0, vipBonus: r2.style, vipPts: o2.style }`);
// на экране: надпись трюка, звон и «вжух», замедление
await ev(`for (const k of ['chime', 'whoosh']) d.sound.plays[k] = 0; d.G.slowT = 0; d.G.ts = 1; d.style.chainT = 0; d.style.chainN = 0; d.style.award('near', 12, 'Впритирку!');`); await frames(page, 2);
const stD = await ev(`const e = document.querySelector('#stylepop'); return { on: e.classList.contains('on') && e.classList.contains('k-near'), text: document.querySelector('#sp-t').textContent, pts: document.querySelector('#sp-k').textContent, chime: d.sound.plays.chime || 0, whoosh: d.sound.plays.whoosh || 0, ts: +(d.G.ts || 1).toFixed(2), slow: d.G.slowT > 0 || d.G.ts < 0.9 }`);
// занос после ручника тянется газом: задние колёса держат хуже, пока руль повёрнут и газ нажат
const slide = (assist) => `const c = d.car; c.place(-466, -340.5, Math.PI / 2); c.vx = 15; c.vz = 0; window.__inp.hand = true; window.__inp.thr = 0; window.__inp.steer = 1; for (let i = 0; i < 7; i++) d.sim(1 / 30);
  window.__inp.hand = false; window.__inp.thr = 1; window.__inp.steer = 0.8; let sum = 0, k = 0; for (let i = 0; i < 15; i++) { if (!${assist}) c.slideK = 0; d.sim(1 / 30); sum += Math.abs(c.vl || 0); if (i === 8) k = c.slideK; } return [+(sum / 15).toFixed(2), +k.toFixed(2)]`;
const stE1 = await ev(slide(true)), stE0 = await ev(slide(false));
await ev(`window.__inp = { thr: 0, steer: 0, hand: true, abs: null }; d.sim(1); d.style.off = true; d.style.events.length = 0; d.G.slowT = 0; d.G.ts = 1; d.car.place(4.8, 16, 0); d.G.cam.x = 4.8; d.G.cam.z = 16;`);
const STJ = JSON.stringify({ stA, stB, stC, stD, stE1, stE0 });
ok('езда со стилем: дрифт засчитан по времени заноса, проезд впритирку — по зазору и скорости; задел или прошёл далеко — не в счёт; подряд — цепочка ×1,5', !!stA.drift && stA.drift[0] === 'Дрифт 1,2 с' && stA.drift[1] && stA.drift[2] === 1 && !!stA.near && stA.near[0] === 'Впритирку!' && stA.near[1] === 1.5 && stA.near[2] && stA.extra === 0, STJ);
ok('трамплин в порту: машина въезжает по наклону, летит выше 2 м и дальше 10 м, садится без вмятин; очки за прыжок, подсказка у трамплина', stB.ramps === 9 && stB.up && stB.fly > 15 && stB.top > 2 && !!stB.jump && /^Прыжок \d+ м$/.test(stB.jump[0]) && stB.best >= 10 && stB.best <= 30 && stB.dents === 0 && stB.told, STJ);
ok('надбавка за стиль: пассажиру-любителю +50 % за 110 очков, строка «За стиль» на карточке; VIP — это рывок, без надбавки', stC.pts === 110 && stC.bonus === stC.want && stC.bonus > 0 && stC.sum && stC.row && stC.vipJolt === 1 && stC.vipBonus === 0 && stC.vipPts === 0, STJ);
ok('трюк на экране: надпись с очками, звон и «вжух», мир на миг замедляется', stD.on && stD.text === 'Впритирку!' && stD.pts === '+12' && stD.chime >= 1 && stD.whoosh >= 1 && stD.slow, STJ);
ok('занос после ручника тянется газом: боком несёт заметно дольше, чем без помощи', stE1[0] > stE0[0] * 1.3 && stE1[1] > 0.3, STJ);
// после правок 11.3: комментарий посреди строки отрезал код (заказ не убирался из предложения, колёса не крутились, колпак сидел в голове)
const stF = await ev(`const o = d.orders; if (o.state !== 'free') o.cancel(); d.order('market', 'club', 1, false, 'normal'); o.accept(); const r = { offer: o.offer === null, from: o.lastFrom && o.lastFrom.id, spin: Number.isFinite(d.car.wheelSpin) && Number.isFinite(d.car.wheelSpinR) }; o.cancel(); o.next = 1e9;
  const g = d.people.m.santa.geometry; g.computeBoundingBox(); r.hat = +g.boundingBox.min.y.toFixed(2); return r`);
ok('заказ после посадки уходит из предложения, колёса крутятся, колпак — на голове, а не в ней', stF.offer && stF.from === 'market' && stF.spin && stF.hat > -0.01, JSON.stringify(stF));
await ev(`delete d.input.poll; return 1`);
// 7ы. Новые заказы (этап 11.4): «На рейс», «Груз из порта», «С заездом», «За той машиной!», «Беглец»
const nwA = await ev(`const o = d.orders, out = {}; if (o.state !== 'free') o.cancel(); d.rain(0); d.night(0); d.sim(0.1); d.S.xp = 3000; d.S.stats.rating = 4.9; d.tp('cafe');
  for (const k of ['flight', 'cargo', 'multi', 'chase']) { o.forceKind = k; const r = out[k] = { bad: 0 };
    for (let i = 0; i < 5; i++) { o.makeOffer(); const f = o.offer, K = d.KINDS[k];
      if (f.kind !== k || (k === 'flight' && f.to.id !== 'airport') || (k === 'cargo' && !K.dests.includes(f.to.id)) || (k === 'multi' && !(f.via && f.via !== f.from && f.via !== f.to)) || (k === 'chase' && !f.to.chase)) r.bad++;
      if (f.fare !== Math.round((5 + 12.5 * f.len * 0.0025) * (1 + 0.2 * (f.n - 1)) * (K.fareK || 1) * (f.night ? 1.2 : 1) * (f.hot || 1))) r.bad++;
      r.route = document.querySelector('#of-route').textContent; r.cls = document.querySelector('#of-kind').className; r.icon = !!document.querySelector('#of-kind svg'); r.name = document.querySelector('#of-kind b').textContent; o.decline(); } }
  o.forceKind = null; const R = Math.random, cnt = (night, from, lvl = 9) => { const c = {}; for (let i = 0; i < 1500; i++) { const k = d.pickKind(R, 4.8, { id: from }, lvl, night); c[k] = (c[k] || 0) + 1; } return c; };
  out.day = cnt(false, 'market'); out.nightM = cnt(true, 'market'); out.port = cnt(false, 'port'); out.air = cnt(false, 'airport'); out.lvl4 = cnt(true, 'port', 4); out.lvl2 = cnt(false, 'market', 2);
  d.S.xp = 300; o.next = 1e9; return out`);
const NWA = JSON.stringify(nwA);
ok('новые заказы: на рейс — в аэропорт, груз — в лавки и кафе, с заездом — через остановку по пути, за машиной — «за машиной»; тариф по виду, свой значок на карточке',
  ['flight', 'cargo', 'multi', 'chase'].every(k => nwA[k].bad === 0 && nwA[k].icon && nwA[k].cls === 'kind k-' + k) && nwA.multi.route.split('→').length === 3 && nwA.chase.route.endsWith('→ за машиной') && nwA.flight.name === 'На рейс', NWA);
ok('беглец — только ночью и с 5-го уровня, груз — только из порта и с 6-го, из аэропорта на рейс не едут, с заездом — со 2-го, за машиной — с 3-го',
  !nwA.day.fugitive && nwA.nightM.fugitive > 20 && !nwA.day.cargo && nwA.port.cargo > 300 && !nwA.air.flight && nwA.day.flight > 30 && !nwA.lvl4.cargo && !nwA.lvl4.fugitive && !nwA.lvl4.flight && nwA.lvl4.chase > 20 && nwA.lvl2.multi > 20 && !nwA.lvl2.chase, NWA);
// рейс и груз
const nwB = await ev(`const o = d.orders, out = {}; d.ui.toastQ = []; d.ui.toastT = 0;
  d.tp('park'); d.ride('park', 'airport', 1, true, 'flight'); d.sim(0.1); const par = o.order.par; o.order.time = par * 0.6; d.sim(0.1); out.slow = o.lastLine && o.lastLine.text;
  o.order.time = par - 0.5; d.sim(1); out.gone = o.order.gone; out.goneLine = o.lastLine && o.lastLine.text; out.toast = document.querySelector('#toast').textContent;
  const f1 = o.order.fare; o.pay(); out.late = { stars: o.result.stars, tip: o.result.tip, cut: o.result.cut, want: Math.round(f1 * 0.5), bonus: o.result.bonus }; d.ui.showDone(o.result); out.lateCard = document.querySelector('#dn-extra-t').textContent; o.finish();
  d.ride('park', 'airport', 1, true, 'flight'); d.sim(0.1); o.order.time = o.order.par * 0.8; const f2 = o.order.fare; o.pay(); out.ok = { stars: o.result.stars, bonus: o.result.bonus, want: Math.round(f2 * 0.5), cut: o.result.cut }; d.ui.showDone(o.result); out.okCard = document.querySelector('#dn-extra-t').textContent; o.finish();
  d.tp('port'); d.ride('port', 'market', 1, true, 'cargo'); d.sim(0.1); out.bag = o.pax[0].look.bagCol === d.KINDS.cargo.look.bagCol; o.crash(8); out.c1 = o.order.cargo; out.t1 = document.querySelector('#toast').textContent; o.order.joltCd = 0; o.jolt(9); out.c2 = o.order.cargo; o.crash(3); out.c3 = o.order.cargo;
  const f3 = o.order.fare; o.order.time = 10; o.pay(); out.cargo = { stars: o.result.stars, tip: o.result.tip, cut: o.result.cut, want: Math.round(f3 * 0.12 * 3), line: o.result.line }; d.ui.showDone(o.result); out.cargoCard = document.querySelector('#dn-extra-t').textContent; o.finish(); o.next = 1e9; return out`);
const NWB = JSON.stringify(nwB);
ok('на рейс: поздно — «Посадку же закроют!», опоздал — рейс улетел (половина тарифа, без чаевых); успел — +50 % «Успел на рейс»',
  nwB.slow === 'Посадку же закроют!' && nwB.gone && nwB.goneLine === 'Всё… рейс улетел.' && nwB.toast.startsWith('Рейс улетел') && nwB.late.stars === 2 && nwB.late.tip === 0 && nwB.late.cut === nwB.late.want && nwB.late.bonus === 0 && nwB.lateCard === 'Рейс улетел'
  && nwB.ok.stars === 5 && nwB.ok.bonus === nwB.ok.want && nwB.ok.cut === 0 && nwB.okCard === 'Успел на рейс', NWB);
ok('груз из порта: ящик в багажнике, удар его бьёт (сильный — на два), рывок — нет; вычет «Побитый груз», без чаевых',
  nwB.bag && nwB.c1 === 3 && nwB.t1 === 'Ящик побит: цел на 3 из 5' && nwB.c2 === 3 && nwB.c3 === 2 && nwB.cargo.cut === nwB.cargo.want && nwB.cargo.tip === 0 && nwB.cargo.line === 'Ящик побит, хозяин не обрадуется.' && nwB.cargoCard === 'Побитый груз', NWB);
// с заездом
const nwC = await ev(`const o = d.orders, out = {}; d.tp('cafe'); d.ride('cafe', 'light', 2, false, 'multi', 'market'); d.sim(0.2); out.t0 = o.target().id;
  d.tp('market'); d.sim(0.6); out.s1 = o.state; const p = o.pax[0]; d.sim(1.5); out.out1 = p.vis && !p.inCar && o.pax[1].inCar && d.car.locked;
  let hid = false; for (let i = 0; i < 40 && o.state === 'errand'; i++) { d.sim(0.5); if (!p.vis && !p.inCar) hid = true; }
  out.hid = hid; out.s2 = o.state; out.back = p.inCar && !p.vis && o.order.viaDone && !d.car.locked; out.t2 = o.target().id; out.line = o.lastLine && o.lastLine.text;
  d.tp('light'); d.sim(0.4); out.s3 = o.state; for (let i = 0; i < 20 && o.state === 'alight'; i++) d.sim(0.5); out.res = o.result && o.result.kind; o.finish(); o.next = 1e9; return out`);
ok('с заездом: сперва к остановке по пути — пассажир выходит, заходит внутрь и возвращается (второй ждёт в машине), потом — к адресу',
  nwC.t0 === 'market' && nwC.s1 === 'errand' && nwC.out1 && nwC.hid && nwC.s2 === 'ride' && nwC.back && nwC.t2 === 'light' && nwC.line === 'Всё, поехали дальше!' && nwC.s3 === 'alight' && nwC.res === 'multi', JSON.stringify(nwC));
// за той машиной: держался рядом — она встала у тротуара; упустил — высадка у тротуара
// (этап 13.2) Редкий случай — примерно один заказ из десяти-сорока: машина полминуты не находит места (едет по шоссе или мосту) и встаёт где была;
// тротуара там нет, высадка — у ближайшей улицы, и короткий путь этой проверки (поставить такси в 3 м за точкой высадки) не подходит.
// В двух полных прогонах из четырёх 12 декабря проверка на этом падала. Теперь в таком случае берётся другой заказ (до четырёх попыток).
const nwD = await ev(`const o = d.orders, out = {}; let ch, k, n = 0;
  for (out.tries = 1; out.tries <= 4; out.tries++) {
    d.tp('market'); d.ride('market', 'club', 1, false, 'chase'); d.sim(0.7); for (let i = 0; i < 12 && !o.order.chase.car; i++) d.sim(0.35); ch = o.order.chase; k = ch.car; out.picked = !!k; if (!k) return out;
    out.fast = +(k.k / ch.k0).toFixed(2); out.tg = o.target().chase && o.target().edge === (k.st === 'turn' && k.next ? k.next : k.e).id; d.sim(0.35); out.route = !!o.route && o.route.len > 5;
    n = 0; while (!ch.end && n < 700) { if (k.st === 'edge' && k.s > 4) d.car.place(k.x - k.fx * 20, k.z - k.fz * 20, Math.atan2(k.fx, k.fz)); d.sim(0.25); n++; } // на поворотах такси не переставляем — не загородить ей путь
    if (ch.end === 'stop' && k.park == null && out.tries < 4) { o.finish(); o.next = 1e9; d.sim(1); continue; }
    break;
  }
  out.end = ch.end; out.held = ch.t >= ch.need; out.halt = k.halt; out.to = o.order.to.id; out.line = o.lastLine && o.lastLine.text;
  d.car.place(k.x - k.fx * 40, k.z - k.fz * 40, Math.atan2(k.fx, k.fz)); d.sim(3); out.v = +k.v.toFixed(2); out.park = k.shift > 0.2;
  const st = o.order.to.stop; d.car.place(st.x - k.fx * 3, st.z - k.fz * 3, Math.atan2(k.fx, k.fz)); d.sim(0.5); out.s = o.state; for (let i = 0; i < 24 && o.state === 'alight'; i++) d.sim(0.5);
  out.res = o.result && { kind: o.result.kind, stars: o.result.stars, cut: o.result.cut }; out.freed = !k.halt && k.k === ch.k0 && k.park == null; o.finish();
  d.tp('park'); d.ride('park', 'club', 1, false, 'chase'); d.sim(0.7); for (let i = 0; i < 12 && !o.order.chase.car; i++) d.sim(0.35); const c2 = o.order.chase, k2 = c2.car; out.picked2 = !!k2; if (!k2) return out;
  for (let i = 0; i < 30; i++) { if (k2.st === 'edge' && k2.s > 4) d.car.place(k2.x - k2.fx * 20, k2.z - k2.fz * 20, Math.atan2(k2.fx, k2.fz)); d.sim(0.25); }
  const far = ['light', 'hall', 'pier', 'casino'].map(id => d.poiById(id)).sort((a, b) => Math.hypot(b.stop.x - k2.x, b.stop.z - k2.z) - Math.hypot(a.stop.x - k2.x, a.stop.z - k2.z))[0]; d.tp(far.id); d.sim(0.3);
  out.end2 = c2.end; out.lost = o.order.lost; const fk = o.order.followK; out.to2 = o.order.to.short; out.line2 = o.lastLine && o.lastLine.text; out.freed2 = k2.k === c2.k0;
  const s2 = o.order.to.stop; if (!s2) return out; d.car.place(s2.x, s2.z, s2.ang); d.sim(0.5); for (let i = 0; i < 24 && o.state === 'alight'; i++) d.sim(0.5);
  out.res2 = o.result && { stars: o.result.stars, tip: o.result.tip, cut: o.result.cut, want: Math.round(o.result.fare * (1 - Math.max(0.2, Math.min(1, fk)))) }; o.finish(); o.next = 1e9; return out`);
const NWD = JSON.stringify(nwD);
ok('за той машиной: она едет быстрее потока, маршрут ведёт к ней; продержался рядом — встала у тротуара («Встала! Тормози рядом.»), высадка рядом с ней, потом её отпускают',
  nwD.picked && nwD.fast >= 1.29 && nwD.tg && nwD.route && nwD.end === 'stop' && nwD.held && nwD.halt && nwD.to === 'curb' && nwD.line === 'Встала! Тормози рядом.' && nwD.v === 0 && nwD.park && nwD.s === 'alight' && nwD.res && nwD.res.kind === 'chase' && nwD.res.stars === 5 && nwD.res.cut === 0 && nwD.freed, NWD);
ok('за той машиной: отстал — «Упустили!», высадка у ближнего тротуара, оплата за проеханное, без чаевых',
  nwD.picked2 && nwD.end2 === 'lost' && nwD.lost && nwD.to2 === 'Высадка тут' && nwD.line2 === 'Упустили!' && nwD.freed2 && nwD.res2 && nwD.res2.stars <= 2 && nwD.res2.tip === 0 && nwD.res2.cut === nwD.res2.want && nwD.res2.cut > 0, NWD);
// беглец: патруль узнал такси — «остановитесь»; остановился — штраф, беглец убегает; оторвался — «Оторвались», с погоней на хвосте не выходит
const nwE = await ev(`const o = d.orders, P = d.police, out = {}; P.reset(); P.on = true; d.S.money = 500; d.night(1); d.sim(0.1); d.ui.toastQ = []; d.ui.toastT = 0;
  // (этап 13.2) патруль для проверки — тот, что едет по обычной улице и за которым в 22 м есть дорога. Раньше брался первый попавшийся:
  // если он был на мосту, шоссе или у поворота, такси вставало мимо дороги («Машину вытащили на дорогу»), и проверка падала (один полный прогон 12 декабря)
  const plain = (c) => c.st === 'edge' && !c.e.hwy && !c.e.via && !c.e.bridge && c.e.type !== 'fwy' && c.s > 26 && d.surface(c.x - c.fx * 22, c.z - c.fz * 22) === 'road';
  const pick = (skip) => { for (let i = 0; i < 80; i++) { const c = d.traffic.cars.find(c => c.cop && c !== skip && plain(c)); if (c) return c; d.sim(0.5); } return d.traffic.cars.find(c => c.cop && c !== skip); };
  const near = (c) => d.car.place(c.x - c.fx * 22, c.z - c.fz * 22, Math.atan2(c.fx, c.fz));
  const c0 = pick(null); d.tp('club'); d.ride('club', 'hotel', 1, false, 'fugitive'); d.sim(0.2); out.wanted = P.wanted; const m0 = d.S.money; near(c0); d.sim(0.3);
  out.spot = P.state === 'stop' && P.bill.join() === 'hide' && c0.hot; out.seen = o.lastLine && o.lastLine.text;
  d.sim(1.6); out.fine = m0 - d.S.money; out.ost = o.state; out.paid = o.paid; out.toast = document.querySelector('#toast').textContent; out.run = o.pax.every(p => p.vis && !p.inCar);
  d.sim(6); out.free = o.state === 'free' && !o.pax.length; P.reset(); d.sim(3);
  const c1 = pick(c0); d.tp('club'); d.ride('club', 'hotel', 1, false, 'fugitive'); d.sim(0.2); near(c1); d.sim(0.3); out.spot2 = P.state;
  d.tp('hotel'); d.sim(0.5); out.blocked = o.state === 'ride'; out.btoast = document.querySelector('#toast').textContent;
  P.escaped(); d.sim(0.1); out.esc = o.lastLine && o.lastLine.text; out.escapes = o.order.escapes; d.sim(0.6); out.al = o.state; for (let i = 0; i < 20 && o.state === 'alight'; i++) d.sim(0.5);
  out.res = o.result && { kind: o.result.kind, total: o.result.total }; if (o.state !== 'free') o.finish(); P.reset(); d.night(0); d.sim(0.1); out.wantedOff = !P.wanted; o.next = 1e9; return out`);
ok('беглец: патруль узнаёт такси — «остановитесь»; остановился — штраф $30 «укрывательство беглеца», беглец выскакивает и убегает, поездка сорвана',
  nwE.wanted && nwE.spot && nwE.seen === 'Нас заметили! Отрывайся!' && nwE.fine === 30 && nwE.ost === 'done' && nwE.paid && nwE.toast === 'Штраф $30: укрывательство беглеца · беглец сбежал' && nwE.run && nwE.free, JSON.stringify(nwE));
ok('беглец: с погоней на хвосте у адреса не выходит; оторвался — «Оторвались. Дальше — спокойно.», доехали — оплата',
  nwE.spot2 === 'stop' && nwE.blocked && nwE.btoast === 'С полицией на хвосте он не выйдет — оторвитесь' && nwE.esc === 'Оторвались. Дальше — спокойно.' && nwE.escapes === 1 && nwE.al === 'alight' && nwE.res && nwE.res.kind === 'fugitive' && nwE.res.total > 0 && nwE.wantedOff, JSON.stringify(nwE));
// задания дня и строка состояния за машиной (с отрисовкой кадра)
const nwF = await ev(`const D = { tasks: [{ id: 'multi', need: 2, have: 0 }, { id: 'chase', need: 2, have: 0 }, { id: 'flight', need: 2, have: 0 }] };
  d.dailyEvent(D, { t: 'trip', r: { kind: 'multi', total: 10 } }); d.dailyEvent(D, { t: 'trip', r: { kind: 'chase', lost: true, total: 5 } }); d.dailyEvent(D, { t: 'trip', r: { kind: 'chase', total: 30 } }); d.dailyEvent(D, { t: 'trip', r: { kind: 'flight', bonus: 0, total: 9 } }); d.dailyEvent(D, { t: 'trip', r: { kind: 'flight', bonus: 12, total: 40 } });
  const pool = d.TASK_POOL.flat().map(t => t.id); return { have: D.tasks.map(t => t.have).join(), pool: ['multi', 'chase', 'flight'].every(id => pool.includes(id)) }`);
ok('задания дня под новые заказы: «с заездом», «не упусти машину» (упущенная не в счёт), «успей на рейс» (только вовремя)', nwF.have === '1,1,1' && nwF.pool, JSON.stringify(nwF));
await ev(`const o = d.orders; d.tp('market'); d.ride('market', 'club', 1, false, 'chase'); d.sim(0.7); const k = o.order.chase.car; if (k) for (let i = 0; i < 8; i++) { if (k.st === 'edge' && k.s > 4) d.car.place(k.x - k.fx * 22, k.z - k.fz * 22, Math.atan2(k.fx, k.fz)); d.sim(0.25); } return 1`);
await frames(page, 2, 240000);
const nwG = await ev(`const o = d.orders, m = d.ui.marks.t; const r = { text: document.querySelector('#st-text').textContent, sub: document.querySelector('#st-sub').textContent, mark: m && m.el.style.display !== 'none' ? m.kind : null, follow: !!document.querySelector('#st-sub .follow') }; o.cancel(); o.next = 1e9; return r`);
ok('за машиной на экране: строка «За той машиной!» с расстоянием и полоской, над целью — метка прицела (за краем — красная стрелка)',
  nwG.text === 'За той машиной!' && /^не упусти · \d+ м/.test(nwG.sub) && nwG.follow && ['target', 'arrowR'].includes(nwG.mark), JSON.stringify(nwG));
// погоня кончилась, когда патруль был на повороте: поворот доезжает, игра не падает (ошибка жила с этапа 6)
const nwH = await ev(`const T = d.traffic, c = T.cars.find(q => q.cop && !q.hot); let n = 0; while (c.st !== 'turn' && n < 1200) { d.sim(0.1); n++; } if (c.st !== 'turn') return { skip: n };
  T.setHot(c, true); T.setHot(c, false); let err = null; try { d.sim(5); } catch (e) { err = e.message; } return { err, st: c.st, next: !!c.next || c.st === 'edge' }`);
ok('патруль бросил погоню посреди поворота — доезжает поворот, игра не падает', !nwH.err && !nwH.skip && nwH.st && nwH.next, JSON.stringify(nwH));
// 7ь. Ответы пассажиру и постоянные клиенты (этап 11.5)
const rgA = await ev(`const o = d.orders, out = {}; d.regulars.off = false; o.talkOff = false; if (o.state !== 'free') o.cancel(); d.rain(0); d.night(0); d.sim(0.1); d.S.regs = {}; d.regulars.last = {};
  o.remain = 2.5; d.tp('market'); d.ride('market', 'light', 1, false, 'normal'); d.sim(0.4); o.order.pers = 'talk'; o.order.askRoll = 1; out.r0 = Math.round(o.order.r0 || 0);
  d.sim(5); d.tp('light', 70); d.sim(1.2); out.ask = !!o.ask; out.bubble = document.querySelector('#say-t').textContent === (o.ask && o.ask.q.text);
  const rp = document.querySelector('#reply'); out.ui = { vis: !rp.classList.contains('hide'), n: rp.querySelectorAll('.rp').length, kbd: rp.querySelectorAll('kbd').length };
  const q = o.ask && o.ask.q, want = q ? Math.max(-2, Math.min(2, q.a[0][1].talk || 0)) : 9; d.input.replyN = 1; d.input.fire('reply'); out.mood = o.order.mood === want; out.closed = rp.classList.contains('hide') && !o.ask; out.react = o.lastLine && o.lastLine.set === 'react';
  o.cancel(); d.tp('market'); d.ride('market', 'light', 1, false, 'normal'); d.sim(0.2); o.order.pers = 'talk'; o.askNow(); d.sim(7.6); out.silent = { mood: o.order.mood, line: o.lastLine && o.lastLine.text, open: !!o.ask };
  o.order.pers = 'fun'; o.askNow(); const qi = o.ask.q.a.findIndex(a => (a[1].fun || 0) > 0); if (qi >= 0) { document.querySelector('#reply .rp[data-i="' + qi + '"]').click(); } out.tap = qi < 0 || o.order.mood > -1; o.cancel();
  const base = { kind: 'normal', fare: 30, time: 10, par: 60, crashes: 0, scares: 0, jolts: 0 }, R = (x) => d.rateTrip({ ...base, ...x }, 0, 4.7);
  out.rate = { t0: R({}).tip, tP: R({ mood: 2 }).tip, tN: R({ mood: -2 }).tip, sN: R({ mood: -2 }).stars, sP: R({ mood: 2, crashes: 1 }).stars, s1: R({ crashes: 1 }).stars, tH: R({ hearts: 3 }).tip, raw: 30 * 0.2 }; // тариф × 20 % при рейтинге 4,7 и обычной подвеске
  o.next = 1e9; return out`);
const RGA = JSON.stringify(rgA);
ok('вопрос пассажира: облачко и 2–3 ответа внизу (клавиши 1–3, на телефоне — кнопки), ответ меняет настроение по характеру, пассажир отвечает; промолчал — тоже ответ',
  rgA.r0 > 150 && rgA.ask && rgA.bubble && rgA.ui.vis && rgA.ui.n >= 2 && rgA.ui.kbd === rgA.ui.n && rgA.mood && rgA.closed && rgA.react && rgA.silent.mood === -1 && rgA.silent.line === 'Что, совсем не разговариваете?' && !rgA.silent.open && rgA.tap, RGA);
ok('настроение поездки: ±12 % чаевых за ступень, на краях — звезда; сердечко постоянного клиента — +10 % чаевых',
  rgA.rate.tP === Math.round(rgA.rate.raw * 1.24) && rgA.rate.tN === Math.round(rgA.rate.raw * 0.76) && rgA.rate.sN === 4 && rgA.rate.sP === rgA.rate.s1 + 1 && rgA.rate.tH === Math.round(rgA.rate.raw * 1.3), RGA);
const rgB = await ev(`const o = d.orders, out = {}; d.S.regs = {}; d.regulars.last = {}; d.S.xp = 300;
  o.forceReg = 'rosa'; o.makeOffer(); o.forceReg = null; const f = o.offer; out.offer = f.kind === 'reg' && f.reg === 'rosa' && d.REGS.rosa.homes.includes(f.from.id) && d.REGS.rosa.dests.includes(f.to.id) && f.n === 1;
  out.card = document.querySelector('#of-kind b').textContent + '|' + document.querySelector('#of-kind .hearts').textContent + '|' + document.querySelector('#of-kind').className;
  d.tp(f.from.id); o.accept(); out.look = o.pax[0].look.hat === 'straw' && o.pax[0].look.legs === 'dress'; for (const p of o.pax) { p.inCar = true; p.vis = false; } o.set('ride'); o.order.helloT = 0.3; d.sim(0.5); out.meet = o.lastLine && o.lastLine.text;
  o.order.time = 10; o.pay(); out.h1 = o.result.reg && o.result.reg.hearts; out.saved = d.S.regs.rosa && d.S.regs.rosa.trips === 1; d.ui.showDone(o.result); out.row = document.querySelector('#dn-reg').textContent; o.finish();
  o.forceReg = 'rosa'; o.makeOffer(); o.forceReg = null; d.tp(o.offer.from.id); o.accept(); for (const p of o.pax) { p.inCar = true; p.vis = false; } o.set('ride'); o.order.helloT = 0.3; d.sim(0.5); out.hello = o.lastLine && o.lastLine.text; out.hearts = o.order.hearts;
  o.order.crashes = 3; o.order.time = 10; o.pay(); out.drop = o.result.reg.hearts; o.finish();
  d.S.regs.rosa.hearts = 4; const m0 = d.S.money; d.ride('market', 'park', 1, false, 'reg'); o.order.reg = 'rosa'; o.order.hearts = 4; o.order.time = 10; o.pay(); out.gift = { g: o.result.reg.gift, h: o.result.reg.hearts, got: d.S.money - m0 === o.result.total && o.result.total >= 60 }; o.finish();
  d.ride('market', 'park', 1, false, 'reg'); o.order.reg = 'rosa'; o.order.hearts = 5; o.order.time = 10; o.pay(); out.gift2 = o.result.reg.gift; o.finish();
  // кто звонит: уровень и район водителя, пауза между звонками одного и того же
  d.regulars.last = {}; let lvl1 = new Set(); for (let i = 0; i < 80; i++) { const g = d.regulars.pick(Math.random, 1, { x: d.poiById('market').stop.x, z: d.poiById('market').stop.z }); if (g) lvl1.add(g.id); }
  d.regulars.last.rosa = d.regulars.t; let again = 0; for (let i = 0; i < 40; i++) { const g = d.regulars.pick(Math.random, 1, { x: d.poiById('market').stop.x, z: d.poiById('market').stop.z }); if (g && g.id === 'rosa') again++; }
  out.lvl1 = [...lvl1].sort().join(); out.again = again; d.regulars.last = {};
  d.ui.renderCareer('p-career'); out.panel = (document.querySelector('#p-career .cr-regs') || {}).textContent || '';
  const D = { tasks: [{ id: 'reg', need: 2, have: 0 }] }; d.dailyEvent(D, { t: 'trip', r: { kind: 'reg', total: 9 } }); d.dailyEvent(D, { t: 'trip', r: { kind: 'normal', total: 9 } }); out.task = D.tasks[0].have;
  d.regulars.off = true; o.talkOff = true; o.next = 1e9; return out`);
const RGB = JSON.stringify(rgB);
ok('постоянный клиент: звонит из своих мест к своим, на карточке — имя и сердечки, свой облик; при знакомстве представляется, потом здоровается по-свойски',
  rgB.offer && rgB.card === 'Сеньора Роза|♡♡♡♡♡|kind k-reg' && rgB.look && rgB.meet === 'Я Роза, меня весь рынок знает. Запомни меня, сынок!' && rgB.hello === 'Опять ты, сынок! Вот радость.' && rgB.hearts === 1, RGB);
ok('сердечки: хорошая поездка — +1 (строка на карточке итога), плохая — −1; на пятом — подарок $60 один раз; запоминаются в сохранении',
  rgB.h1 === 1 && rgB.saved && rgB.row === 'Роза♥♡♡♡♡' && rgB.drop === 0 && rgB.gift.g === 60 && rgB.gift.h === 5 && rgB.gift.got && rgB.gift2 === 0, RGB);
ok('кто звонит: на первом уровне — только Роза и Марко, тот же клиент не звонит чаще раза в две с половиной минуты; на паузе — список знакомых; задание дня «постоянные клиенты»',
  rgB.lvl1 === 'marco,rosa' && rgB.again === 0 && rgB.panel.startsWith('Постоянные: Роза') && rgB.task === 1, RGB);
// 7э. Соперники-таксисты (этап 11.6)
const rvA = await ev(`const o = d.orders, Rv = d.rivals, T = d.traffic, out = {}; Rv.off = false; Rv.reset(); if (o.state !== 'free') o.cancel(); d.rain(0); d.night(0); d.sim(0.1); d.ui.toastQ = []; d.ui.toastT = 0;
  out.cars = Rv.list.map(r => r.id + ':' + (!!r.c.sign && !r.c.cop && r.c.k === d.RIV.k && r.c.rival === r.id)).join();
  const r = Rv.list[0], P = d.poiById('hall'), D0 = Rv.day(), m0 = D0[r.id] || 0; Rv.go(r, P); const L0 = Rv.left(r); let t = 0, at = false;
  for (; t < 200 && r.st === 'go'; t += 0.5) d.sim(0.5); // доехал — main.js отдаёт ему пассажира (не наш заказ)
  out.go = { L0: Math.round(L0), t, st: r.st, d: Math.round(Math.hypot(r.c.x - P.stop.x, r.c.z - P.stop.z)), earned: (Rv.day()[r.id] || 0) - m0 >= 12, halt: r.c.halt };
  d.sim(5); out.after = r.st === 'roam' && !r.c.halt && !r.c.goal; o.next = 1e9; return out`);
ok('соперники: лиловое такси Бьянки и мятное Хорхе — машины потока с шашкой; едут к адресу по дорогам и светофорам, забирают пассажира и едут дальше',
  rvA.cars === 'bianca:true,jorge:true' && rvA.go.L0 > 100 && rvA.go.st !== 'go' && rvA.go.d < 25 && rvA.go.earned && rvA.after, JSON.stringify(rvA));
const rvB = await ev(`const o = d.orders, Rv = d.rivals, T = d.traffic, out = {}; Rv.reset(); d.ui.toastQ = []; d.ui.toastT = 0;
  const near = (r, P, back) => { const e = d.edges[P.edge], sA = P.t * e.len; if (sA > back + 6) T.put(r.c, e, e.a, sA - back); else T.put(r.c, e, e.b, (e.len - sA) - back); };
  d.RIV.chance = 1; d.tp('cafe'); let tries = 0; do { if (o.state === 'offer') o.decline(); o.makeOffer(); tries++; } while (!o.offer.rival && tries < 30); d.RIV.chance = 0.5;
  out.contest = !!o.offer.rival; out.card = document.querySelector('#of-riv').textContent; if (o.state === 'offer') o.decline(); Rv.reset();
  d.tp('light'); d.order('hall', 'park', 1, false, 'normal'); const r = Rv.list[0]; o.offer.rival = r.id; Rv.go(r, o.offer.from); o.accept(); near(r, o.order.from, 35);
  const l0 = Rv.day().lost || 0; let t = 0; for (; t < 30 && o.state === 'toPickup'; t += 0.5) d.sim(0.5);
  out.snatch = { t, state: o.state, toast: document.querySelector('#toast').textContent, leaving: (o.leaving || []).length, lost: (Rv.day().lost || 0) - l0, wait: r.t > 3 };
  for (let i = 0; i < 30 && (o.leaving || []).length; i++) d.sim(0.5); out.gone = (o.leaving || []).length === 0; Rv.reset(); d.sim(0.3);
  d.tp('market'); d.order('market', 'park', 1, false, 'normal'); const r2 = Rv.list[1]; o.offer.rival = r2.id; Rv.go(r2, o.offer.from); o.accept(); d.sim(1.6); out.r2 = r2.st;
  for (let i = 0; i < 20 && o.state === 'boarding'; i++) d.sim(0.5); o.order.time = 10; const fare = o.order.fare, w0 = Rv.day().wins || 0; o.pay();
  out.beat = o.result.beat && o.result.beat.name === 'Хорхе' && o.result.beat.sum === Math.max(3, Math.round(fare * 0.3)) && o.result.total === o.result.fare + o.result.tip + o.result.beat.sum; out.wins = (Rv.day().wins || 0) - w0;
  d.ui.showDone(o.result); out.row = document.querySelector('#dn-beat').textContent.startsWith('Обогнали: Хорхе'); o.finish();
  const tb = Rv.table(); d.ui.renderCareer('p-career'); out.panel = (document.querySelector('#p-career .cr-riv') || {}).textContent || ''; out.table = tb.length === 3 && tb.some(q => q.id === 'me');
  const D = { tasks: [{ id: 'beat', need: 2, have: 0 }] }; d.dailyEvent(D, { t: 'trip', r: { kind: 'normal', beat: { id: 'jorge', sum: 3 }, total: 9 } }); d.dailyEvent(D, { t: 'trip', r: { kind: 'normal', total: 9 } }); out.task = D.tasks[0].have;
  // до 2-го уровня соперники за заказы не спорят; сюжетные главы — тоже
  d.S.xp = 0; d.RIV.chance = 1; let low = 0; for (let i = 0; i < 20; i++) { o.makeOffer(); if (o.offer.rival) low++; o.decline(); } d.RIV.chance = 0.5; d.S.xp = 300; out.low = low;
  Rv.reset(); Rv.off = true; o.next = 1e9; return out`);
const RVB = JSON.stringify(rvB);
ok('соперник едет за тем же пассажиром: на карточке «Бьянка тоже едет…»; успел раньше — «перехватила пассажира», пассажиры уходят к нему, заказ пропал',
  rvB.contest && rvB.card.endsWith('тоже едет за этим пассажиром') && rvB.snatch.state === 'free' && rvB.snatch.toast === 'Бьянка перехватила пассажира' && rvB.snatch.leaving >= 1 && rvB.snatch.lost === 1 && rvB.snatch.wait && rvB.gone, RVB);
ok('обогнал соперника: он бросает пассажира, премия «Обогнали» +30 % тарифа; таблица дня на паузе; задание дня; до 2-го уровня соперников нет',
  rvB.r2 === 'roam' && rvB.beat && rvB.wins === 1 && rvB.row && rvB.table && rvB.panel.startsWith('Таблица дня:') && rvB.task === 1 && rvB.low === 0, RVB);
// 7ю. Смены с итогом и свой автопарк (этап 11.7)
const shA = await ev(`const o = d.orders, Sh = d.shift, S = d.S, out = {}, DAY = 430; if (o.state !== 'free') o.cancel(); d.rain(0); d.sim(0.1); d.ui.toastQ = []; d.ui.toastT = 0;
  Sh.off = false; d.G.time = Math.floor(d.G.time / DAY) * DAY + 330; Sh.cur = null; Sh.lastX = null; d.sim(0.1); out.plan = Sh.cur.plan === d.planOf(d.career.lvl) && Sh.cur.plan === 60 + 15 * d.career.lvl;
  const owned0 = S.owned.slice(), fleet0 = S.fleet.slice(), car0 = S.car, fid = ['marina', 'costa'].find(id => id !== S.car), net = d.FLEET.net[fid], fname = d.CARS[fid].name; out.fid = fid;
  S.owned = [...new Set([...S.owned, 'marina', 'costa'])]; S.fleet = []; d.fleetSync(); S.fleetBank = 0;
  o.next = 1e9; const m0 = S.money; Sh.cur.plan = 5; d.tp('market'); d.ride('market', 'park', 1, false, 'normal'); o.order.time = 10; const fare = o.order.fare; o.pay(); out.planPay = S.money - m0 - o.result.total; out.best = Sh.cur.best && Sh.cur.best.total === o.result.total; o.finish();
  // автопарк: нанять — машина в потоке с водителем, капает доход; до 3-го уровня нельзя
  d.S.xp = 0; const lock = d.H.fleetInfo(fid); d.H.fleet(fid); out.lowHire = S.fleet.length; d.S.xp = 300;
  d.ui.shopSel = fid; d.ui.renderShop(); out.btn0 = document.querySelector('#sh-fleet').textContent === 'Нанять водителя · +$' + net + ' за смену'; d.H.fleet(fid); d.ui.renderShop(); out.btn1 = document.querySelector('#sh-fleet').textContent === 'Водитель работает · +$' + net + ' за смену · снять';
  o.next = 1e9; const fc = d.traffic.cars.find(c => c.fleet === fid); out.car = !!fc && !!(fc.riders && fc.riders.length) && fc.mesh.geometry === d.model('taxi-' + fid).geo;
  out.lock = lock.can === false && lock.why === 'Автопарк — с уровня 3';
  const b0 = S.fleetBank; d.sim(43); out.bank = Math.abs((S.fleetBank - b0) - net / DAY * 43) < 0.05;
  // рассвет: итог смены, деньги автопарка на руки, новая смена
  const mm = S.money, bank = Math.floor(S.fleetBank); let card = null; for (let i = 0; i < 80 && !d.G.shiftCard; i++) d.sim(1); card = d.G.shiftCard;
  out.card = card && card.trips === 1 && card.earned >= fare && card.planDone && card.fleet >= bank && card.fleetCars.join() === fname; out.paid = S.money - mm === card.fleet; out.next = Sh.cur.trips0 === S.stats.trips;
  out.lowLock = lock.why; out.n = card && card.n;
  // сел сам в машину автопарка — водитель отдыхает, машина ушла из потока; в сохранении — только купленные
  d.H.select(fid); out.sel = S.fleet.length === 0 && !d.traffic.cars.some(c => c.fleet === fid); d.H.select(car0);
  S.owned = owned0; S.fleet = fleet0; d.fleetSync(); out.cleared = !d.traffic.cars.some(c => c.fleet);
  o.next = 1e9; return out`);
const SHA = JSON.stringify(shA);
ok('смена: план $60 + $15 за уровень, выполнил — премия $15; на рассвете — итог (поездки, заработок, автопарк), деньги автопарка на руки, новая смена',
  shA.plan && shA.planPay === 15 && shA.best && shA.card && shA.paid && shA.next, SHA);
ok('автопарк: в автосалоне «Нанять водителя · +$N за смену» (с 3-го уровня) — машина ездит в потоке с водителем и приносит доход; сел сам — водитель отдыхает',
  shA.lowHire === 0 && shA.lock && shA.btn0 && shA.btn1 && shA.car && shA.bank && shA.sel && shA.cleared, SHA);
await ev(`if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9; d.G.shiftCard = { n: 7, trips: 9, earned: 214, tips: 41, best: { total: 46, from: 'Казино', to: 'Марина' }, stars: 4.8, km: 6.3, fines: 12, fleet: 32, plan: 120, planDone: true, record: true }; d.rivals.off = false; return 1`);
await frames(page, 2, 240000);
const shB = await ev(`const c = document.querySelector('#shiftc'); const r = { vis: !c.classList.contains('hide'), head: document.querySelector('#sc-h').textContent, rows: [...c.querySelectorAll('.r2')].map(x => x.textContent).join('|'), plan: c.querySelector('.sc-plan').textContent, status: document.querySelector('#status').classList.contains('hide') };
  c.click(); r.closed = c.classList.contains('hide') && !document.querySelector('#status').classList.contains('hide'); d.rivals.off = true;
  d.H.pause(); r.pause = (document.querySelector('#p-career .cr-shift') || {}).textContent || ''; d.H.pause(); d.shift.off = true; return r`);
ok('итог смены на экране: «Итог смены №7», строки поездок, заработка, автопарка и места за день, план и рекорд; закрывается касанием; на паузе — строка смены',
  shB.vis && shB.head === 'Итог смены №7' && shB.rows.includes('Поездок9') && shB.rows.includes('Автопарк+$32') && /Место за день\d-е из 3/.test(shB.rows) && shB.plan === 'План смены $120 выполнен · рекорд смены!' && shB.status && shB.closed && shB.pause.startsWith('Смена №'), JSON.stringify(shB));
// 7я. Второй сезон сюжета со сценками-комиксами (этап 11.8)
const s2A = await ev(`const o = d.orders, Y = d.story, S = d.S, out = {}; if (o.state !== 'free') o.cancel(); window.__s2keep = { story: { ...S.story }, xp: S.xp, off: Y.off }; Y.off = false; Y.wait = 0;
  const T2 = d.STORY2; out.shape = T2.length === 6 && T2.map(c => c.lvl).join() === '9,10,11,12,13,14' && T2.every(c => d.poiById(c.from) && d.poiById(c.to) && d.KINDS[c.kind] && d.COMICS[c.id] && d.COMICS[c.id].in.panels.length >= 2 && d.COMICS[c.id].out.panels.length >= 1 && Object.values(c.lines).flat().every(t => t.length <= 70));
  S.story.done = 6; S.story.s2 = 0; S.story.seen = false; S.xp = 1260; let none = 0; for (let i = 0; i < 10; i++) { Y.wait = 0; o.makeOffer(); if (o.offer.story) none++; o.decline(); } out.none = none;
  d.ui.renderCareer('m-career'); out.menu8 = document.querySelector('#m-career .cr-story').textContent;
  S.xp = 1700; d.ui.renderCareer('m-career'); out.menu9 = document.querySelector('#m-career .cr-story').textContent; Y.wait = 0; o.makeOffer(); const ch = o.offer.story;
  out.offer = !!ch && ch.season === 2 && ch.idx === 0 && ch.id === 'jorge'; out.head = document.querySelector('#of-head').textContent;
  const P = d.poiById(ch.from); d.car.place(P.stop.x, P.stop.z, P.stop.ang); d.G.cam.x = d.car.x; d.G.cam.z = d.car.z; o.accept();
  out.comic = d.G.state === 'comic' && document.querySelector('#s-comic').classList.contains('on'); out.title = document.querySelector('.cm-title').textContent; out.shown = document.querySelectorAll('#cm-wrap .cm-p.on').length;
  let clicks = 0; const titles = [out.title]; while (d.G.state === 'comic' && clicks < 12) { document.querySelector('#s-comic').click(); clicks++; const t = document.querySelector('.cm-title').textContent; if (titles[titles.length - 1] !== t) titles.push(t); }
  out.clicks = clicks; out.titles = titles.join('|'); out.back = d.G.state === 'play' && S.story.seen;
  let t = 0; while (o.state !== 'ride' && t < 20) { d.sim(0.25); t += 0.25; } for (let i = 0; i < 6; i++) d.sim(0.25); out.hello = o.lastLine ? o.lastLine.id : 'нет'; out.voice = !d.sound.ctx || !d.sound.vbank || d.sound.lastVoice === 's2st1_hello'; return out`);
await frames(page, 2, 240000);
const s2B = await ev(`const o = d.orders, S = d.S, out = {}; const T = d.poiById(o.order.to.id); d.car.place(T.stop.x, T.stop.z, T.stop.ang); d.G.cam.x = d.car.x; d.G.cam.z = d.car.z; d.ui.toastQ = []; d.ui.toastT = 0;
  o.order.time = 10; let t = 0; while (!o.paid && t < 20) { d.sim(0.25); t += 0.25; } const r = o.result; out.res = r && r.story && [r.story.season, r.story.n, r.story.total, r.story.pay, r.story.id].join();
  out.s2 = S.story.s2; out.toast = [document.querySelector('#toast').textContent, ...(d.ui.toastQ || []).map(q => q[0])].join('|'); out.queued = !!d.G.comicQ; d.ui.showDone(r); out.row = document.querySelector('#dn-story-t').textContent;
  for (let i = 0; i < 40 && o.state !== 'free'; i++) d.sim(0.25); out.free = o.state; return out`);
await frames(page, 3, 240000);
const s2C = await ev(`const o = d.orders, Y = d.story, S = d.S, out = {}; out.outro = d.G.state === 'comic' && document.querySelector('.cm-title').textContent; while (d.G.state === 'comic') document.querySelector('#s-comic').click();
  // финал сезона: шестая глава
  S.story.s2 = 5; S.xp = 4000; Y.wait = 0; o.makeOffer(); const ch = o.offer.story; out.last = !!ch && ch.id === 'festival' && ch.idx === 5; d.car.place(d.poiById(ch.from).stop.x, d.poiById(ch.from).stop.z, d.poiById(ch.from).stop.ang); o.accept(); d.comicEnd();
  let t = 0; while (o.state !== 'ride' && t < 20) { d.sim(0.25); t += 0.25; } const T = d.poiById(o.order.to.id); d.car.place(T.stop.x, T.stop.z, T.stop.ang); d.ui.toastQ = []; d.ui.toastT = 0; o.order.time = 10; t = 0; while (!o.paid && t < 20) { d.sim(0.25); t += 0.25; }
  out.end = o.result && o.result.story && o.result.story.end; out.toast = [document.querySelector('#toast').textContent, ...(d.ui.toastQ || []).map(q => q[0])].join('|'); out.s2 = S.story.s2; o.finish(); d.G.comicQ = null;
  d.ui.renderCareer('m-career'); out.menu = document.querySelector('#m-career .cr-story').textContent; let more = 0; for (let i = 0; i < 10; i++) { Y.wait = 0; o.makeOffer(); if (o.offer.story) more++; o.decline(); } out.more = more;
  const K = window.__s2keep; Object.assign(S.story, K.story); S.xp = K.xp; Y.off = K.off; o.next = 1e9; return out`);
// голоса сюжета: у каждой реплики обоих сезонов — своя запись (этап 11.8)
const s2V = await ev(`const M = d.voiceMan, ids = []; [[d.STORY, 'st'], [d.STORY2, 's2st']].forEach(([T, p]) => T.forEach((c, i) => { for (const k in c.lines) c.lines[k].forEach((t, j) => ids.push(p + (i + 1) + '_' + k + (j ? j + 1 : ''))); }));
  return { n: ids.length, bad: ids.filter(id => !(M && M.lines[id] && M.lines[id][1] > 1 && M.lines[id][1] < 6.5 && M.lines[id][2] > 0.3)) }`);
const S2J = JSON.stringify({ s2A, s2B, s2C });
ok('второй сезон «Фестиваль огней»: шесть глав с 9-го по 14-й уровень, у каждой — сценка-вступление и развязка; на 8-м уровне его ещё нет, в меню — «Сезон 2 … дальше — …»',
  s2A.shape && s2A.none === 0 && s2A.menu8 === 'Сюжет: 6 из 6 · пройден' && s2A.menu9 === 'Сезон 2: 0 из 6 · дальше — «Конкурент на обочине»' && s2A.offer && s2A.head === 'Сезон 2 · глава 1 из 6', S2J);
ok('сценка-комикс: заказ принят — игра встаёт, панели появляются по касанию (перед первой главой — заставка сезона), после последней — снова игра',
  s2A.comic && s2A.title === 'Сезон 2 · Фестиваль огней' && s2A.shown === 1 && s2A.clicks === 5 && s2A.titles === 'Сезон 2 · Фестиваль огней|Глава 1 · Конкурент на обочине' && s2A.back && s2A.hello === 's2st1_hello', S2J);
ok('глава второго сезона пройдена: премия, «Сезон 2: глава 1 из 6 пройдена», после карточки итога — развязка-комикс; финал — «Сезон 2 пройден», глав больше нет',
  s2B.res === '2,1,6,60,jorge' && s2B.s2 === 1 && s2B.toast.includes('Сезон 2: глава 1 из 6 пройдена') && s2B.queued && s2B.row === 'Сезон 2 · глава 1 из 6' && s2B.free === 'free' && s2C.outro === 'Развязка'
  && s2C.last && s2C.end && s2C.toast.includes('Сезон 2 пройден: вы — лучший таксист Пальма-Бэй!') && s2C.s2 === 6 && s2C.menu === 'Сезон 2: 6 из 6 · пройден' && s2C.more === 0, S2J);
ok('голоса сюжета: у всех 65 реплик обоих сезонов своя запись (1–6,5 с), приветствие главы звучит', s2V.n === 65 && s2V.bad.length === 0 && s2A.voice, JSON.stringify({ s2V, voice: s2A.voice }));
// 7аа. Город по расписанию (этап 11.9): автобусы по маршрутам, скорая с сиреной, пеликаны над набережными, дельфины у пляжа
const scA = await ev(`const Sc = d.sched, T = d.traffic, o = d.orders, out = {}; if (o.state !== 'free') o.cancel(); o.next = 1e9; d.rain(0); d.night(0); window.__pol = d.police.on; d.police.on = false; window.__ghost = T.ghost; T.ghost = false; d.ui.toastQ = []; d.ui.toastT = 0; d.tp('dealer');
  Sc.off = false; d.sim(0.1);
  out.n = Sc.buses.list.length; out.inT = Sc.buses.list.every(B => T.cars.includes(B.c) && B.c.bus === B.r.id && B.c.len > 9); out.stops = d.BUS_STOPS.length;
  out.tripo = [Sc.buses.list.every(B => B.c.mesh.geometry === d.model('traffic-bus').geo), !!Sc.amb.c && Sc.amb.c.mesh.geometry === d.model('traffic-ambulance').geo, !!Sc.stopsTripo && !Sc.stopsCode.visible];
  out.shelter = d.BUS_STOPS.filter(S => !(d.queryColliders(S.sx, S.sz, 2.5, []).some(c => c.tag === 'shelter') && d.surface(S.sx, S.sz) === 'walk')).map(S => S.name);
  out.wait = d.BUS_STOPS.map(S => S.people.length).join(); const dc = S => Math.hypot(S.sx - d.car.x, S.sz - d.car.z);
  out.waitOk = d.BUS_STOPS.every(S => dc(S) < d.BUS.show ? S.people.length >= 1 && S.people.length <= 3 : dc(S) > d.BUS.show + 50 ? S.people.length === 0 : true);
  out.eta = d.BUS_STOPS.map(S => Sc.buses.etaText(S)); out.etaOk = out.eta.every(t => /^через \\d+:\\d\\d$|^подходит$|^у остановки$/.test(t));
  // автобус №1 подъезжает ко второй остановке: встаёт у бордюра, ждущие садятся через переднюю дверь, стоит 6,5–14 с, едет к следующей
  const B = Sc.buses.list.find(q => q.r.id === 1), S = B.r.stopsX[1], c = B.c; if (B.st === 'stop') Sc.buses.leave(B);
  B.i = 1; T.put(c, S.e, S.from, S.along - 28); Sc.buses.target(B); const m = 2 * (S.e.hw - 1.45); d.car.place(S.x + S.ux * 20 - S.nx * m, S.z + S.uz * 20 - S.nz * m, Math.atan2(-S.ux, -S.uz)); d.sim(0.2);
  out.near = S.people.length; for (let k = 0; k < 3 && S.people.length < 2; k++) Sc.buses.addWaiting(S, false);
  let w = S.people.length, t = 0; const b0 = B.n; for (; t < 40 && B.st !== 'stop'; t += 0.1) { w = S.people.length; d.sim(0.1); }
  out.arrive = B.st === 'stop' ? +t.toFixed(1) : -1; out.along = +((c.x - S.x) * S.ux + (c.z - S.z) * S.uz).toFixed(2); out.lat = +((c.x - S.x) * S.nx + (c.z - S.z) * S.nz).toFixed(2);
  const dp = Sc.buses.door(B, S); out.door = d.surface(dp.x, dp.z);
  let dw = 0; for (; dw < 20 && B.st === 'stop'; dw += 0.1) d.sim(0.1); out.dwell = +dw.toFixed(1); out.board = [B.n - b0, w];
  out.next = B.i === 2 && B.st === 'drive' && !!c.goal && c.goal.e === B.r.stopsX[2].e && c.park == null;
  // табло у остановки — рядом с такси
  const S0 = d.BUS_STOPS[0]; d.car.place(S0.x - S0.ux * 16 - S0.nx * 1.6, S0.z - S0.uz * 16 - S0.nz * 1.6, Math.atan2(S0.ux, S0.uz)); d.G.cam.x = d.car.x; d.G.cam.z = d.car.z;
  return out`);
await frames(page, 3);
const scT = await ev(`return { tags: [...document.querySelectorAll('#marks .tag')].filter(e => e.style.display !== 'none').map(e => e.textContent), wait: d.BUS_STOPS[0].people.length }`);
const SCA = JSON.stringify({ scA, scT });
ok('автобусы: два маршрута по 2 автобуса ходят в потоке, 9 остановок с павильоном на тротуаре, на остановках ждут 1–3 человека, у каждой — когда автобус',
  scA.n === 4 && scA.inT && scA.stops === 9 && scA.shelter.length === 0 && scA.waitOk && scA.etaOk, SCA);
ok('автобус, скорая и павильон остановки — модели из Tripo (автобус перекрашен в цвет маршрута, павильоны из кода убраны)', scA.tripo.every(Boolean), SCA);
ok('автобус у остановки: встаёт у бордюра против павильона, люди садятся через переднюю дверь, стоит 6,5–14 с и едет к следующей остановке',
  scA.arrive > 0 && Math.abs(scA.along) < 1.2 && scA.lat > -0.25 && scA.lat < 0.45 && scA.door === 'walk' && scA.dwell >= 6.4 && scA.dwell <= 14.3 && scA.board[0] === scA.board[1] && scA.next, SCA);
ok('табло остановки рядом с такси: номер маршрута, название, «через м:сс» или «подходит»; люди ждут только у остановок рядом с такси',
  scT.tags.some(x => /^1Северная набережная (через \d+:\d\d|подходит|у остановки)$/.test(x)) && scT.wait >= 1 && scA.near >= 1, SCA);
const scB = await ev(`const Sc = d.sched, A = Sc.amb, T = d.traffic, S = d.S, c = A.c, out = {}; d.ui.toastQ = []; d.ui.toastT = 0; if (A.st !== 'idle') A.finish();
  out.car = !!c && T.cars.includes(c) && c.amb === true && !!c.bar && c.bar.userData.cols.join() === [0xff2a1a, 0xf4f4ff].join();
  const e = d.edges.find(q => q.type === 'ave' && q.len > 70 && !q.bridge && !q.hwy && !q.via && !T.cars.some(o => o !== c && o.e === q));
  const far = d.pois.filter(p => !p.svc && p.edge != null && !d.edges[p.edge].hwy && !d.edges[p.edge].bridge).sort((p, q) => Math.hypot(q.stop.x - c.x, q.stop.z - c.z) - Math.hypot(p.stop.x - c.x, p.stop.z - c.z))[0];
  const put = (s) => { T.put(c, e, e.a, s); c.em = true; c.blockT = 0; A.met = false; A.done = false; A.behind = false; };
  const taxi = (s, lat) => { const p = d.mapInfo.edgePoint(e, e.a, s, {}); d.car.place(p.x - p.dz * lat, p.z + p.dx * lat, Math.atan2(p.dx, p.dz)); };
  out.call = A.call(null, far) && A.st === 'go' && c.em && !!c.goal; d.sim(0.3); out.siren = T.sirens.includes(c) && c.bar.visible && Sc.amb.siren(d.car) >= 0;
  // пропустил: такси у обочины впереди, скорая обходит по осевой — спасибо и премия
  put(12); taxi(40, e.hw - 1.3); const m0 = S.money; let t = 0; for (; t < 10 && !A.done; t += 0.1) d.sim(0.1);
  out.yield = [A.yields, S.money - m0, +t.toFixed(1)]; out.toastY = (document.querySelector('#toast').textContent || '') + '|' + (d.ui.toastQ || []).map(q => q[0]).join('|');
  // загородил: такси стоит на осевой прямо перед скорой
  put(12); taxi(27, 0.3); d.sim(1.5); out.behind = A.behind; return out`);
await frames(page, 2);
const scW = await ev(`const w = document.querySelector('#wanted'); return { vis: !w.classList.contains('hide'), amb: w.classList.contains('amb'), text: (document.querySelector('#wn-t') || {}).textContent || '' }`);
const scB2 = await ev(`const Sc = d.sched, A = Sc.amb, T = d.traffic, S = d.S, c = A.c, out = {}; d.ui.toastQ = []; d.ui.toastT = 0;
  const m1 = S.money, k1 = S.stats.tickets || 0; let t = 0; for (; t < 16 && !A.done; t += 0.1) d.sim(0.1);
  out.block = [A.blocks, m1 - S.money, (S.stats.tickets || 0) - k1, +t.toFixed(1)]; out.toastB = (document.querySelector('#toast').textContent || '') + '|' + (d.ui.toastQ || []).map(q => q[0]).join('|');
  // на месте вызова: встаёт у бордюра с мигалкой на 14 с, потом уезжает без сирены
  d.tp('dealer'); A.finish(); A.call(null, d.poiById('marina')); A.done = true; const g = c.goal, sG = (g.from === g.e.a ? g.t : 1 - g.t) * g.e.len; T.put(c, g.e, g.from, Math.max(4, sG - 20));
  t = 0; for (; t < 14 && A.st !== 'scene'; t += 0.1) d.sim(0.1); out.scene = [A.st, c.flash, c.halt, c.bar.visible, +t.toFixed(1)];
  t = 0; for (; t < 20 && A.st === 'scene'; t += 0.1) d.sim(0.1); d.sim(0.1); out.after = [A.st, +t.toFixed(1), c.em, c.flash, c.bar.visible, A.t >= d.AMB.gap[0] - 1 && A.t <= d.AMB.gap[1]];
  return out`);
const SCB = JSON.stringify({ scB, scW, scB2 });
ok('скорая: белый фургон с крестами и мигалкой; на вызове — сирена и мигалка, едет по осевой; поток прижимается к обочине',
  scB.car && scB.call && scB.siren, SCB);
ok('пропустил скорую (стоял у обочины) — «Пропустили скорую» и премия $6; загородил дорогу — плашка «Скорая сзади», через 7 с штраф $25 с камеры',
  scB.yield[0] === 1 && scB.yield[1] === 6 && scB.toastY.includes('Пропустили скорую · +$6') && scB.behind && scW.vis && scW.amb && scW.text === 'Скорая сзади — уступите дорогу'
  && scB2.block[0] === 1 && scB2.block[1] === 25 && scB2.block[2] === 1 && scB2.block[3] > 5.5 && scB2.toastB.includes('Штраф $25 с камеры скорой'), SCB);
ok('скорая на месте вызова: стоит у бордюра с мигалкой 14 с, потом уезжает без сирены; следующий вызов — через 80–140 с',
  scB2.scene[0] === 'scene' && scB2.scene[1] && scB2.scene[2] && scB2.scene[3] && scB2.after[0] === 'idle' && Math.abs(scB2.after[1] - 14) < 0.6 && !scB2.after[2] && !scB2.after[3] && !scB2.after[4] && scB2.after[5], SCB);
const scC = await ev(`const Sc = d.sched, P = Sc.birds, D = Sc.dolphins, out = {}, DAY = 430, base = Math.floor(d.G.time / DAY) * DAY + DAY; d.ui.toastQ = []; d.ui.toastT = 0; d.tp('dealer');
  d.G.time = base + 100; d.sim(0.1); out.fly = P.flying && P.b.slice(0, 5).every(b => b.y > 11 && d.surface(b.x, b.z) !== 'block' && Math.hypot(b.x + 40, b.z + 130) > 30) && P.b.slice(5).every(b => b.sit === 1);
  const p0 = [P.b[0].x, P.b[0].z]; d.sim(3); out.moved = +Math.hypot(P.b[0].x - p0[0], P.b[0].z - p0[1]).toFixed(1);
  out.dIdle = !D.active && !D.mesh.visible;
  d.G.time = base + 300; d.sim(0.2); out.roost = P.b.every(b => b.sit === 1 && b.y < 1.6 && b.x > -49 && b.x < -31 && b.z > -137.5 && b.z < -123) && !P.flying;
  // рассвет: дельфины у пляжа, прыгают; такси рядом — подсказка один раз за выход стайки
  d.G.time = base + 392; d.car.place(446, 0, Math.PI); const n0 = D.toldN; d.sim(0.1); const j0 = D.jumps; for (let i = 0; i < 30 && !(document.querySelector('#toast').textContent || '').includes('дельфины'); i++) d.sim(0.1); d.sim(8);
  out.dol = D.active && D.mesh.visible && D.d.every(q => q.x > 405 && q.x < 434 && Math.abs(q.z) < 100); out.jumps = D.jumps - j0; out.splash = D.splashes;
  out.toast = (document.querySelector('#toast').textContent || '') + '|' + (d.ui.toastQ || []).map(q => q[0]).join('|'); d.sim(3); out.told = D.toldN - n0;
  out.models = [P.models, D.models, Sc.gulls.models, Sc.gulls.spots.length, d.boats.list.map(b => b.model).join()];
  d.tp('dealer'); d.G.time = base + 100; d.sim(0.1); d.H.pause(); out.pause = (document.querySelector('#p-career .cr-city') || {}).textContent || ''; d.H.pause();
  Sc.off = true; d.sim(0.1); out.off = !d.traffic.cars.some(c => c.bus || c.amb) && d.BUS_STOPS.every(S => S.people.length === 0); d.police.on = window.__pol; d.traffic.ghost = window.__ghost; return out`);
const SCC = JSON.stringify(scC);
ok('пеликаны: днём пятеро летают клином над водой вокруг центра (двое сидят на причале), ночью вся стая на сваях причала',
  scC.fly && scC.moved > 15 && scC.roost, SCC);
ok('пеликаны, дельфины, чайки и лодки — модели из «Рыбака»: моторная яхта, катер и парусник; чайки на сваях причала и порта',
  scC.models[0] === true && scC.models[1] === true && scC.models[2] === true && scC.models[3] >= 4 && scC.models[4] === 'bt-yacht,bt-motor,bt-sail', SCC);
ok('дельфины: на рассвете и закате у пляжа, прыгают с брызгами; такси рядом — «У пляжа резвятся дельфины!»; днём их нет; на паузе — строка «Город: …»',
  scC.dIdle && scC.dol && scC.jumps >= 2 && scC.splash >= 4 && scC.toast.includes('У пляжа резвятся дельфины!') && scC.told === 1 && scC.pause.startsWith('Город: автобусы №1 и №2 ходят по кругу') && scC.pause.includes('пеликаны') && scC.off, SCC);
// 7аб. Мелочи улиц и пляжа — модели из Tripo (этап 11.9): скамейки, урны, гидранты, будки, газетные автоматы, фонари, шезлонги, зонты;
// версии из кода (слой «prop» кварталов) спрятаны, копии моделей рисуются только рядом с серединой кадра
const scP = await ev(`const P = d.sprops, W = d.world, L = W.lod.filter(q => q.k === 'prop'), c = P.counts(), out = { on: P.on, off: W.propsOff, layers: L.length, vis: L.filter(q => q.m.visible).length, c: Object.values(c).every(n => n > 0) && c.lamp > 500 && c.bench > 200 && c.umbrella >= 20, sets: P.sets.length };
  const at = (S, i) => { const e = S.mesh.instanceMatrix.array; return [e[i * 16 + 12], e[i * 16 + 13], e[i * 16 + 14]]; };
  const sp = P.spots(d.STREET.lamp), o = sp[Math.floor(sp.length / 2)]; P.last = null; P.update(o.x, o.z, 30);
  const S = P.sets.find(q => q.k === 'lamp'); let best = 1e9; for (let i = 0; i < S.mesh.count; i++) { const p = at(S, i); best = Math.min(best, Math.hypot(p[0] - o.x, p[2] - o.z)); }
  out.near = best < 0.01 && P.drawn > 0 && P.drawn < 200;
  P.last = null; P.update(5000, 5000, 30); out.far = P.drawn === 0;
  P.last = null; P.update(0, 0, 5000); out.cap = P.sets.every(q => q.mesh.count <= d.SPR.max) && P.drawn > 600;
  P.last = null; d.S.set.cam = 'iso'; d.G.camAt = { x: o.x, z: o.z, zoom: 3 }; d.G.cam.x = o.x; d.G.cam.z = o.z; d.G.camSnap = true;
  return out`);
await frames(page, 3);
const scP2 = await ev(`const P = d.sprops, r = { drawn: P.drawn, last: P.last && Math.round(P.last[2]) }; d.G.camAt = null; return r`);
ok('город без повторов: восемь домов моделями из Tripo — каждый внутри своего квартала, не налезает на соседние дома и места, вход — к улице',
  await ev(`const H = d.world.sites.filter(s => /^hs-/.test(s.id)), W = d.world.sites, ov = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0.3 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0.3;
    return H.length === 8 && H.every(h => { const r = h.rect, B = d.mapInfo.blocks.find(b => r[0] >= b.x0 - 0.05 && r[2] <= b.x1 + 0.05 && r[1] >= b.z0 - 0.05 && r[3] <= b.z1 + 0.05); if (!B || !h.mesh) return false;
      const own = d.queryColliders((r[0] + r[2]) / 2, (r[1] + r[3]) / 2, Math.hypot(r[2] - r[0], r[3] - r[1]), []).filter(c => c.tag === 'b' && c.x0 !== undefined && ov([c.x0, c.z0, c.x1, c.z1], r) && !(Math.abs(c.x0 - r[0]) < 0.01 && Math.abs(c.z1 - r[3]) < 0.01));
      const edge = [B.z1 - r[3], B.x1 - r[2], r[1] - B.z0, r[0] - B.x0][h.q];
      return own.length === 0 && W.every(o => o === h || !ov(o.rect, r)) && edge < 3; })`),
  await ev(`return JSON.stringify(d.world.sites.filter(s => /^hs-/.test(s.id)).map(h => [h.id, h.q, h.rect.map(v => +v.toFixed(1)), !!h.mesh]))`));
ok('мелочи улиц и пляжа — модели из Tripo (скамейки, урны, гидранты, будки, газетные автоматы, фонари, шезлонги, зонты), версии из кода спрятаны; рисуются только ближние — на тех же местах',
  scP.on && scP.off && scP.layers > 300 && scP.vis === 0 && scP.c && scP.sets >= 12 && scP.near && scP.far && scP.cap && scP2.drawn > 0 && scP2.drawn < 400, JSON.stringify([scP, scP2]));
// 7ав. Свет и жизнь в кадре (этап 11.10): утренний туман, лучи на закате, ветер в листве, пена за лодками, молния в небе
const atA = await ev(`const A = d.atmos, D = 430, out = {}; out.mist = [d.mistAt(410, D), d.mistAt(5, D), d.mistAt(60, D), d.mistAt(200, D)].map(v => +v.toFixed(2)); out.rays = [d.raysAt(185, D), d.raysAt(405, D), d.raysAt(60, D), d.raysAt(300, D)].map(v => +v.toFixed(2));
  d.rain(0); d.night(null); const t0 = d.G.time; d.G.time = Math.floor(t0 / D) * D + D + 5; d.sim(0.2); out.m1 = +A.mist.toFixed(2); out.r1 = +A.rays.toFixed(2); out.w0 = +d.U.uWind.value.toFixed(2);
  d.rain(1); d.sim(0.2); out.m2 = +A.mist.toFixed(2); d.sim(3); out.w1 = +d.U.uWind.value.toFixed(2); d.rain(0); d.weather.rain = 0; d.sim(0.2);
  d.G.time = Math.floor(d.G.time / D) * D + 190; d.sim(0.2); out.r2 = +A.rays.toFixed(2); out.m3 = +A.mist.toFixed(2); d.night(0); d.sim(0.2); out.r3 = A.rays; d.night(null);
  // пена: у каждой лодки первое сечение ленты — за кормой, на воде; лента тянется по её дороге назад
  const B = d.boats, P = B.wake.geometry.attributes.position.array, N = d.WAKE.n; out.wake = B.list.map((b, i) => { const o = (i * (N + 1)) * 6, cx = (P[o] + P[o + 3]) / 2, cz = (P[o + 2] + P[o + 5]) / 2, e = (i * (N + 1) + N) * 6, ex = (P[e] + P[e + 3]) / 2, ez = (P[e + 2] + P[e + 5]) / 2;
    return [+Math.hypot(cx - b.x, cz - b.z).toFixed(1), +Math.hypot(ex - b.x, ez - b.z).toFixed(1), +(P[o + 1] - d.WATER_Y).toFixed(2), +Math.hypot(P[o] - P[o + 3], P[o + 2] - P[o + 5]).toFixed(1), +Math.hypot(P[e] - P[e + 3], P[e + 2] - P[e + 5]).toFixed(1)]; });
  return out`);
await frames(page, 3);
const atB = await ev(`const u = d.engine.post.mOut.uniforms; return { post: d.engine.post.on, rays: +u.uRays.value.toFixed(2), wind: +d.U.uWind.value.toFixed(2) }`);
ok('утренний туман: на рассвете и ранним утром у земли и над водой, к середине утра тает, в дождь его нет; лучи — на закате и рассвете, днём и ночью их нет; время задано вручную — ни того ни другого',
  atA.mist[0] > 0.6 && atA.mist[1] === 1 && atA.mist[2] === 0 && atA.mist[3] === 0 && atA.rays[0] === 1 && atA.rays[1] === 1 && atA.rays[2] === 0 && atA.rays[3] === 0 && atA.m1 === 1 && atA.r1 === 0 && atA.m2 === 0 && atA.r2 === 1 && atA.m3 === 0 && atA.r3 === 0 && (!atB.post || atB.rays > 0.5), JSON.stringify([atA, atB]));
ok('ветер: пальмы качаются, в дождь гнутся сильнее; пена за лодками — лента от кормы назад, на воде, расширяется',
  atA.w0 > 0.7 && atA.w0 < 1.3 && atA.w1 > 1.9 && atA.wake.length === 3 && atA.wake.every(w => w[0] > 2 && w[0] < 8 && w[1] > 8 && Math.abs(w[2] - 0.04) < 0.01 && w[4] > w[3] * 2), JSON.stringify(atA.wake) + ' ветер ' + atA.w0 + ' → ' + atA.w1);
await ev(`const A = d.atmos; d.night(1); d.rain(1); d.sim(0.2); window.__h0 = d.engine.hemi.intensity; A.thunders.length = 0; A.strike({ dist: 600 }); A.hold = 0.8; d.sim(0.05); return 1`);
await frames(page, 2); // свет сцены и небо обновляются в кадре: вспышка на время проверки замирает (hold)
const atC = await ev(`const A = d.atmos, S = d.engine.sky.uni, out = { f: +A.flash.toFixed(2), bolt: !!A.bolt, sky: S.uBolt.value.w, hemi: +(d.engine.hemi.intensity / window.__h0).toFixed(2) }; A.hold = null; d.sim(1.2); out.after = +A.flash.toFixed(3); out.boltAfter = !!A.bolt; d.sim(1.5); out.thunder = A.thunders.length; d.rain(0); d.night(null); A.events.length = 0; return out`);
ok('молния: вспышка заливает город светом (рассеянный свет в разы ярче), в небе — ломаная молния; через секунду гаснет, гром — следом', atC.f > 0.5 && atC.bolt && atC.sky === 1 && atC.hemi > 2 && atC.after < 0.01 && !atC.boltAfter && atC.thunder === 0, JSON.stringify(atC));
// 7аг. Грязь и мойка, приложение такси, фоторежим, повторы (этап 11.11)
const gmA = await ev(`const G = d.grime, id = d.S.car, out = {}; G.set(id, 0); d.car.setDirt(0); G.warned = false; G.events.length = 0;
  out.dry = +G.update(id, 1000, 0, false).toFixed(4); G.set(id, 0); out.wet = +G.update(id, 1000, 1, false).toFixed(4); G.set(id, 0); out.off = +G.update(id, 1000, 0, true).toFixed(4);
  G.set(id, 0.9); d.car.setDirt(0.9); out.u = d.car.paintU ? +d.car.paintU.uDirt.value.x.toFixed(2) : -1; out.cut = [d.tipCut(0.3), +d.tipCut(0.9).toFixed(2), d.tipCut(1)]; out.price = [d.washPrice(0), d.washPrice(0.9)];
  // заказ на грязной машине: чаевые срезаны, строка в итоге
  const o = d.orders; if (o.state !== 'free') o.cancel(); d.ride('market', 'park', 1, false, 'normal'); d.sim(0.1); o.order.time = o.order.par * 0.7; d.S.money = 300; o.pay(); out.r = { dirt: o.result.dirt, tip: o.result.tip }; d.ui.showDone(o.result); out.row = !document.querySelector('#dn-dirt').classList.contains('hide') && document.querySelector('#dn-dirt-v').textContent; o.finish && o.finish(); if (o.state !== 'free') o.cancel(); o.forceKind = null; d.ui.hideDone();
  // мойка в детейлинге
  d.H.garage('detail'); d.ui.garSel = 'wash'; d.ui.renderGarage(); out.btn = document.querySelector('#g-btn').textContent; const m0 = d.S.money; document.querySelector('#g-btn').click(); out.washed = [+G.get(id).toFixed(2), m0 - d.S.money, d.car.paintU ? d.car.paintU.uDirt.value.x : -1]; d.H.back ? d.H.back() : null; return out`);
await frames(page, 2);
ok('грязь: такси пачкается в пути — в дождь в 3 раза быстрее, не по асфальту в 9 раз; на машине видно (налёт в шейдере); у грязной меньше чаевых (строка в итоге), в детейлинге — мойка по цене грязи',
  gmA.dry > 0.03 && gmA.dry < 0.04 && Math.abs(gmA.wet / gmA.dry - 3.2) < 0.05 && Math.abs(gmA.off / gmA.dry - 9) < 0.1 && gmA.u === 0.9 && gmA.cut[0] === 0 && gmA.cut[1] > 0.35 && gmA.cut[2] === 0.5 && gmA.price[0] === 0 && gmA.price[1] === 13
  && (gmA.r.dirt > 0 || gmA.r.tip === 0) && (gmA.r.dirt === 0 || /^−\$\d+$/.test(gmA.row)) && /Помыть за \$13/.test(gmA.btn) && gmA.washed[0] === 0 && gmA.washed[1] === 13 && gmA.washed[2] === 0, JSON.stringify(gmA));
const apA = await ev(`const o = d.orders; if (o.state !== 'free') o.cancel(); o.forceKind = 'normal'; o.makeOffer(); const q = (s) => document.querySelector(s), out = { app: q('#offer .app b').textContent, clk: q('#of-clk').textContent, pax: q('#of-pax b') && q('#of-pax b').textContent, ava: q('#of-pax .ava') && q('#of-pax .ava').textContent, rt: q('#of-pax .rt') && q('#of-pax .rt').textContent, pts: document.querySelectorAll('#of-route .pt').length, route: q('#of-route').textContent, from: o.offer.from.short, to: o.offer.to.short, same: !!o.offer.pax && o.offer.pax.name }; o.accept(); out.keep = !!o.order && !!o.order.pax && o.order.pax.name === out.pax; o.cancel(); o.forceKind = null; return out`);
ok('приложение такси: в карточке заказа — «Пальма Такси» и часы, пассажир (буква в кружке, имя, рейтинг), адреса точками на линии (текст — «откуда → куда»)',
  apA.app === 'Пальма Такси' && /^\d{1,2}:\d\d$/.test(apA.clk) && apA.pax && apA.ava === apA.pax.charAt(0) && /^★ [45],\d$/.test(apA.rt) && apA.pts === 2 && apA.route === apA.from + ' → ' + apA.to && apA.same === apA.pax && apA.keep, JSON.stringify(apA));
const phA = await ev(`if (d.G.state !== 'play') d.H.resume(); d.H.photo(); window.__pt0 = d.G.time; const out = { st: d.G.state, f0: d.engine.post.fx.filter }; d.H.photoFilter(); d.H.photoFilter(); out.f = d.engine.post.fx.filter; d.H.photoTime(); d.H.photoTime(); out.tod = +(d.G.time % 430).toFixed(1); d.photo.drag(0.1, 0.05); d.photo.zoom(0.5); out.dist = d.photo.dist; d.H.photoShot(); return out`);
await frames(page, 6);
const phB = await ev(`const out = { cam: d.engine.mode, shots: d.photo.shots, prev: !document.querySelector('#ph-prev').classList.contains('hide'), href: /^blob:/.test(document.querySelector('#ph-save').href) }; d.H.photoBack(); d.H.photoExit(); out.st = d.G.state; out.t = d.G.time === window.__pt0; out.f = d.engine.post.fx.filter; d.H.resume(); out.after = d.G.state; return out`);
ok('фоторежим: из паузы, камера облетает машину (тянуть, колесо), фильтры и время суток, «Снять» — снимок картинкой («Сохранить», «Поделиться»), выход — время и фильтр как были',
  phA.st === 'photo' && phA.f0 === 0 && phA.f === 2 && phA.tod === 190 && phB.cam === 'chase' && phA.dist === 4 && phB.shots === 1 && phB.prev && phB.href && phB.st === 'pause' && phB.t && phB.f === 0 && phB.after === 'play', JSON.stringify([phA, phB]));
await frames(page, 2);
const rpA = await ev(`const R = d.replay, c = d.car, pol = d.police.on; d.police.on = false; if (d.G.state !== 'play') d.H.resume(); window.__inp = { thr: 1, steer: 0.2, hand: false, abs: null }; d.input.poll = () => window.__inp; d.sim(3); window.__inp = { thr: 0, steer: 0, hand: true, abs: null };
  const out = { n: R.count, worthy: [R.worthy({ t: 'jump', pts: 5, k: 1 }), R.worthy({ t: 'drift', pts: 12, k: 1 }), R.worthy({ t: 'near', pts: 20, k: 2 })] };
  const live = [c.x, c.z, c.a]; R.propose(d.G.time - 1.5, { t: 'jump', pts: 30, k: 1 }); d.H.replay(); out.st = d.G.state; out.on = R.on; R.step(0.6, c); out.moved = +Math.hypot(c.x - live[0], c.z - live[1]).toFixed(1); d.H.replayExit(); out.back = d.G.state; out.same = c.x === live[0] && c.z === live[1] && c.a === live[2]; c.place(c.x, c.z, c.a); d.police.reset(); d.police.on = pol; return out`); // разгон для записи — без полиции и штрафов
ok('повтор: последние секунды пишутся всегда; после яркого трюка (прыжок, долгий дрифт, цепочка) — кнопка «Повтор»; в повторе мир стоит, машина едет по записи, камера облетает; после — машина там же, где была',
  rpA.n > 40 && rpA.worthy[0] && !rpA.worthy[1] && rpA.worthy[2] && rpA.st === 'replay' && rpA.on && rpA.moved > 1 && rpA.back === 'play' && rpA.same, JSON.stringify(rpA));
// 7ад. Телефон и скорость (этап 12.1): облегчённые сетки, счётчик кадров, автоподбор с чёткостью, проверка скорости, установка, перенос сохранения
const ldA = await ev(`const sites = d.world.sites.filter(S => S.mesh); return { sites: sites.length, lod: sites.filter(S => S.mesh.userData.lod).length, cars: d.traffic.cars.filter(c => c.mesh && c.mesh.userData.lod).length, folk: d.people.types.filter(t => t.geoLo).length, off: d.LOD.off, scale: d.engine.scale }`);
ok('модели — полные, как до этапа 12.1 (владелец: «модели стали плоскими»): облегчённых сеток нет ни у домов, ни у машин, ни у прохожих; чёткость кадра — 100 %',
  ldA.sites === 58 && ldA.lod === 0 && ldA.cars === 0 && ldA.folk === 0 && ldA.off && ldA.scale === 1, JSON.stringify(ldA));
const fpA = await ev(`d.H.setting('fps', true); d.S.set.fps = true; return 1`); await frames(page, 2); await page.waitForTimeout(700); await frames(page, 2);
const fpB = await ev(`const e = document.querySelector('#fps'), out = { on: !e.classList.contains('hide'), txt: e.textContent }; d.S.set.fps = false; d.H.setting('fps', false); out.off = e.classList.contains('hide');
  // автоподбор — как до 12.1: 110 медленных кадров (по 50 мс) — уровнем ниже; чёткость кадра не меняется
  const E = d.engine, aq0 = d.G.autoQ, sq = d.S.set.quality, qb = E.quality; d.S.set.quality = 'auto'; d.applyQuality(); out.q0 = E.quality; d.G.aq = null; let t = 1e6; for (let i = 0; i < 175; i++) { t += 50; d.autoQ(t); }
  out.q1 = E.quality; out.scale = E.scale; d.G.autoQ = aq0; d.S.set.quality = sq; d.applyQuality(); d.G.aq = null; out.back = E.quality === qb; return out`);
ok('счётчик кадров: включается во вкладке «Телефон» (цифра, уровень графики) и прячется; автоподбор — как до 12.1: долго мало кадров — уровнем ниже, чёткость кадра не трогает',
  fpB.on && /^\d+ к\/с · /.test(fpB.txt) && fpB.off && fpB.q1 !== fpB.q0 && fpB.scale === 1 && fpB.back, JSON.stringify(fpB));
// проверка скорости — из настроек; в проверках короче (0,3 с разгон, 0,7 с счёт на вид)
const bnA = await ev(`const o = d.orders; if (o.state !== 'free') o.cancel(); d.ride('market', 'park', 1, false, 'normal'); d.H.pause(); d.H.settings(); d.ui.tab = 'phone'; d.ui.renderSettings(); d.H.bench(); const out = { ride: d.G.phoneMsg && d.G.phoneMsg.bench, st: d.G.state, bench: !!d.G.bench };
  o.cancel(); d.G.phoneMsg = null; d.BENCH.warm = 300; d.BENCH.meas = 700; window.__b0 = { x: d.car.x, z: d.car.z, a: d.car.a, m: d.S.money, cam: d.S.set.cam, t: d.G.time }; d.H.bench(); out.started = d.G.state === 'play' && !!d.G.bench && d.G.auto && !document.querySelector('#bench').classList.contains('hide'); return out`);
await page.waitForFunction(() => !window.__dbg.G.bench, null, { timeout: 120000 });
const bnB = await ev(`const b = window.__b0, B = d.S.set.bench; d.BENCH.warm = 1200; d.BENCH.meas = 3800;
  return { st: d.G.state, ret: d.G.ret, tab: d.ui.tab, same: Math.hypot(d.car.x - b.x, d.car.z - b.z) < 0.01 && d.car.a === b.a, money: d.S.money === b.m, cam: d.S.set.cam === b.cam, t: d.G.time === b.t, auto: d.G.auto, fps: B && B.fps.length, row: (document.querySelector('#bn-res') || {}).textContent || '', card: document.querySelector('#bench').classList.contains('hide') }`);
ok('проверка скорости: с пассажиром не начинается; без него автопилот едет по городу во всех четырёх видах, потом всё как было (машина на месте, деньги, вид, время), итог по видам — во вкладке «Телефон»',
  bnA.ride === 'сначала довезите пассажира' && bnA.st === 'settings' && !bnA.bench && bnA.started && bnB.st === 'settings' && bnB.ret === 'pause' && bnB.tab === 'phone' && bnB.same && bnB.money && bnB.cam && bnB.t && !bnB.auto && bnB.fps === 4 && /^классика \d+, следом \d+, сзади \d+, сверху \d+ к\/с/.test(bnB.row) && bnB.card, JSON.stringify([bnA, bnB]));
const pwA = await page.evaluate(async () => {
  const d = window.__dbg, out = {}, get = async (u) => { const r = await fetch(u); return { ok: r.ok, type: r.headers.get('content-type') || '', text: r.ok ? await r.text() : '' }; };
  const man = await get('manifest.webmanifest'); try { const j = JSON.parse(man.text); out.man = [j.name, j.short_name, j.display, j.start_url, j.icons.length, j.icons.some(i => i.purpose === 'maskable')]; } catch (e) { out.man = 'bad'; }
  const png = await fetch('icon-192.png'); out.png = png.ok && (await png.arrayBuffer()).byteLength > 2000;
  const sw = await get('sw.js'); const m = /const FILES = (\{.*?\});/s.exec(sw.text); out.sw = m ? Object.keys(JSON.parse(m[1])).filter(k => k.startsWith('models/')).length : 0; out.swV = /const V = '[0-9a-f]{10}'/.test(sw.text);
  out.links = [!!document.querySelector('link[rel=manifest]'), !!document.querySelector('link[rel=apple-touch-icon]'), [...document.scripts].some(s => /app\.js\?v=[0-9a-f]{10}$/.test(s.src))];
  out.mode = d.installMode(); out.ctl = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
  const code = d.saveCode(), r = d.readSaveCode('вот код: ' + code + ' '); out.code = code.startsWith('PALMA1:') && r && r.money === Math.round(d.S.money) && r.lvl >= 1; out.bad = d.readSaveCode('PALMA1:!!!') === null && d.readSaveCode('привет') === null;
  d.G.pasted = code; d.ui.renderSettings(); out.apply = !!document.querySelector('[data-a=saveApply]'); d.G.pasted = null; d.ui.renderSettings();
  out.rows = document.querySelectorAll('#set-body .srow').length; out.btns = ['bench', 'saveCopy', 'savePaste'].every(a => document.querySelector(`#set-body [data-a=${a}]`));
  d.H.back(); out.back = d.G.state; return out; });
ok('на экран «Домой»: у страницы есть описание приложения (имя, значки, весь экран) и хранилище файлов игры (sw.js с отпечатками моделей; в проверках не включается); код сохранения переносит игру, чужой текст не принимается',
  Array.isArray(pwA.man) && pwA.man[0] === 'Такси — Пальма-Бэй' && pwA.man[2] === 'fullscreen' && pwA.man[4] === 3 && pwA.man[5] && pwA.png && pwA.sw > 200 && pwA.swV && pwA.links.every(Boolean) && pwA.mode === 'other' && !pwA.ctl && pwA.code && pwA.bad && pwA.apply && pwA.rows === 4 && pwA.btns && pwA.back === 'pause', JSON.stringify(pwA));
if ((await ev(`return d.G.state`)) === 'pause') await ev(`d.H.resume()`);
// 7ае. Новое в городе (этап 12.2): голосующие на тротуаре, «Безумная смена», ночные гонки, трамплины, фламинго, награды
const hlA = await ev(`const H = d.hail, o = d.orders, c = d.car; if (o.state !== 'free') o.cancel(); o.next = 1e9; H.reset(); d.police.on = false; d.tp('market'); c.place(c.x, c.z, c.a); d.sim(0.2);
  let ok = false; for (let i = 0; i < 12 && !ok; i++) { ok = H.spawn(c, d.GR); if (!ok) { c.a += 0.6; } }
  const out = { spawned: ok && !!H.p, wave: H.p && H.p.wave, zone: false }; if (!H.p) return out;
  const p0 = H.p, st = H.poi.stop; d.sim(0.1); out.mini = !!H.p;
  c.place(st.x, st.z, Math.atan2(H.poi.tdx || 0, H.poi.tdz || 1)); d.sim(0.4);
  out.st = o.state; out.street = !!(o.order && o.order.street); out.same = o.pax[0] === p0; out.kmFare = o.order && +(o.order.fare / Math.max(1, (5 + 12.5 * o.order.len * 0.0025))).toFixed(2);
  if (!o.order) return out; const s0 = d.S.stats.street || 0; o.order.time = o.order.par * 0.6; o.pay(); out.res = { street: o.result.street, n: (d.S.stats.street || 0) - s0 }; o.finish(); o.next = 1e9; return out`);
ok('голосующие на тротуаре: впереди у бордюра человек машет рукой; остановился рядом — сел он же, без приложения (тариф ×1,15), поездка засчитана «с улицы»',
  hlA.spawned && hlA.wave === 1 && hlA.mini && ['toPickup', 'boarding'].includes(hlA.st) && hlA.street && hlA.same && hlA.res && hlA.res.street && hlA.res.n === 1, JSON.stringify(hlA));
const rsA = await ev(`const o = d.orders, R = d.rush; if (o.state !== 'free') o.cancel(); const m0 = d.S.money; d.S.rushBest = null; d.H.rush(); const out = { on: R.on, t0: R.t, pill: !document.querySelector('#rushp').classList.contains('hide') };
  d.sim(0.8); out.st = o.state; out.rushOrder = !!(o.order && o.order.rush); if (!o.order) return out;
  const t1 = R.t; o.order.time = o.order.par * 0.5; o.pay(); out.add = +(R.t - t1).toFixed(1); out.n = R.n; o.finish(); d.sim(0.8); out.next = o.state;
  R.t = 0.05; d.sim(0.3); out.end = !R.on; out.rushFlag = o.rush; out.best = d.S.rushBest; out.card = !document.querySelector('#shiftc').classList.contains('hide') && document.querySelector('#sc-h').textContent; out.pillOff = document.querySelector('#rushp').classList.contains('hide');
  d.ui.hideShift(); if (o.state !== 'free') o.cancel(); o.next = 1e9; return out`);
ok('«Безумная смена»: две минуты на часах, заказ рядом приходит и принимается сам; довёз — плюс секунды; время вышло — итог с рекордом',
  rsA.on && rsA.t0 === 120 && rsA.pill && ['toPickup', 'offer'].includes(rsA.st) && rsA.rushOrder && rsA.add >= 10 && rsA.add <= 28 && rsA.n === 1 && ['toPickup', 'offer'].includes(rsA.next) && rsA.end && !rsA.rushFlag && rsA.best && rsA.best.n === 1 && /Безумная смена/.test(rsA.card) && rsA.pillOff, JSON.stringify(rsA));
const rcA = await ev(`const R = d.race, o = d.orders, c = d.car; if (o.state !== 'free') o.cancel(); o.next = 1e9; d.tp('market'); d.sim(0.2); R.stop('reset'); d.sim(0.05); R.events.length = 0;
  const ok1 = R.invite(c, { lvl: 9, R: d.GR }); d.sim(0.1); const out = { inv: ok1 && R.st === 'invite', way: !!(d.G.way && d.G.way.race && d.G.way.poi === R.start), rival: R.r && R.r.id, rst: R.r && R.r.st };
  if (!ok1) return out; const rv = R.r, k0 = rv.c.k, s = R.start.stop; c.place(s.x, s.z, s.ang || 0); d.sim(0.3); out.count = R.st; out.halt = rv.c.halt;
  d.sim(3.3); out.go = R.st; out.k = +rv.c.k.toFixed(2); out.goal = !!rv.c.goal; out.wayFin = !!(d.G.way && d.G.way.poi === R.fin); d.hud(); out.status = document.querySelector('#st-text').textContent;
  const m0 = d.S.money, f = R.fin.stop; c.place(f.x, f.z, f.ang || 0); d.sim(0.2); out.win = d.S.money - m0; out.wins = d.S.stats.raceWins; out.beat = !!d.S.stats.raceBeat[rv.id]; out.back = R.st; out.kBack = rv.c.k === k0; out.rstBack = rv.st; out.wayOff = !d.G.way || !d.G.way.race; return out`);
ok('ночная гонка: соперник зовёт — стрелки к старту; встал — отсчёт, соперник ждёт рядом; «Марш!» — он едет к финишу быстрее потока; первым у финиша — премия $80, соперник снова обычный',
  rcA.inv && rcA.way && rcA.rst === 'race' && rcA.count === 'count' && rcA.halt && rcA.go === 'go' && rcA.k === 1.55 && rcA.goal && rcA.wayFin && rcA.status === 'Гонка' && rcA.win === 80 && rcA.wins >= 1 && rcA.beat && rcA.back === 'idle' && rcA.kBack && rcA.rstBack === 'roam' && rcA.wayOff, JSON.stringify(rcA));
const flA = await ev(`const F = d.flams, c = d.car, m0 = d.S.money, n0 = F.found; F.off = false; d.S.flam = d.S.flam.filter(i => i !== 5); const [x, z] = d.FLAM.spots[5]; c.place(x, z, 0); d.sim(0.15); F.off = true;
  const out = { got: d.S.flam.includes(5), pay: d.S.money - m0, n: F.found, spots: d.FLAM.spots.length };
  // все места: на земле, где можно проехать, не в стенах
  const buf = []; out.free = d.FLAM.spots.every(([x, z]) => d.surface(x, z) !== 'water' && !d.queryColliders(x, z, 1.2, buf).some(o => o.t === 1 ? Math.hypot(x - o.x, z - o.z) < o.r + 1 : o.t === 0 ? x > o.x0 - 1 && x < o.x1 + 1 && z > o.z0 - 1 && z < o.z1 + 1 : false)); return out`);
const rpA2 = await ev(`const c = d.car, out = { n: d.RAMPS.length, ids: d.RAMPS.map(r => r.id).join(',') }; const r = d.RAMPS.find(q => q.id === 'lake'); d.S.ramps = (d.S.ramps || []).filter(i => i !== 'lake'); const m0 = d.S.money;
  c.place(r.x - r.fx * 28, r.z - r.fz * 28, r.a); window.__inp = { thr: 1, steer: 0, hand: false, abs: null }; d.input.poll = () => window.__inp; let fly = false;
  for (let i = 0; i < 150 && !d.S.ramps.includes('lake'); i++) { d.sim(1 / 30); if (c.fly) fly = true; }
  window.__inp = { thr: 0, steer: 0, hand: true, abs: null }; d.sim(1.5); out.fly = fly; out.got = d.S.ramps.includes('lake'); out.pay = d.S.money - m0; return out`);
ok('трамплины и фламинго: трамплинов 9 (в порту и ещё восемь по городу), первый прыжок с каждого — +$20; 30 розовых фламинго на проезжих местах, подобрал — +$15',
  flA.got && flA.pay === 15 && flA.spots === 30 && flA.free && rpA2.n === 9 && rpA2.fly && rpA2.got && rpA2.pay === 20, JSON.stringify([flA, rpA2]));
const acA = await ev(`d.G.achT = 0; d.sim(0.1); const A = d.ach, out = { race1: !!d.S.ach.race1, trip1: !!d.S.ach.trip1 }; d.H.pause(); d.H.ach(); out.st = d.G.state; out.cards = document.querySelectorAll('#ach-list .ach').length; out.done = document.querySelectorAll('#ach-list .ach.done').length; out.cnt = A.count();
  out.x = document.querySelector('#ach-x').textContent; d.H.achBack(); out.back = d.G.state; d.H.resume(); return out`);
ok('награды: 21 цель с прогрессом (поездки, ночь, улица, смена на время, гонки, трамплины, трюки, фламинго…); открытая — плашка с кубком; экран «Награды» из паузы и меню',
  acA.race1 && acA.trip1 && acA.st === 'ach' && acA.cards === 21 && acA.done === acA.cnt && acA.done >= 2 && /Фламинго: \d+ из 30/.test(acA.x) && /Трамплины: \d+ из 9/.test(acA.x) && acA.back === 'pause', JSON.stringify(acA));
// виды с перспективой (владелец 8 декабря: «в других режимах камеры, кроме классического, отключены визуальные эффекты»)
await ev(`window.__pf = { q: d.S.set.quality, cam: d.S.set.cam, t: d.G.time }; d.S.set.quality = 'high'; d.H.setting('quality', 'high'); d.rain(1); d.night(1); d.S.set.cam = 'chase'; d.G.camSnap = true; d.sim(0.3);`); await frames(page, 3);
const pfA = await ev(`const u = d.engine.post.mOut.uniforms; return { post: d.engine.post.on, refl: u.uRefl.value, wetP: d.wetP.visible, iso: d.world.mats.wet.visible, n: d.wetP.userData.n }`);
await ev(`d.S.set.cam = 'iso'; d.G.camSnap = true; d.sim(0.1);`); await frames(page, 3);
const pfB = await ev(`const u = d.engine.post.mOut.uniforms; return { refl: u.uRefl.value, wetP: d.wetP.visible, iso: d.world.mats.wet.visible }`);
await ev(`d.rain(0); d.night(null); d.G.time = 412; d.S.set.cam = 'follow'; d.G.camSnap = true; d.sim(0.2);`); await frames(page, 3);
const pfC = await ev(`const u = d.engine.post.mOut.uniforms; return { mist: +u.uMist.value.toFixed(2), rays: +u.uRays.value.toFixed(2), persp: u.uPersp.value }`);
await ev(`const k = window.__pf; d.rain(null); d.G.time = k.t; d.S.set.cam = k.cam; d.G.camSnap = true; d.S.set.quality = k.q; d.H.setting('quality', k.q); d.sim(0.1);`); await frames(page, 2);
ok('виды «Сзади», «Следом», «Сверху» — с эффектами классики: в дождь лужи отражают город, огни отражаются в асфальте, утром дымка и тёплый свет низкого солнца',
  (!pfA.post || pfA.refl === 2) && pfA.wetP && !pfA.iso && pfA.n > 300 && (!pfA.post || pfB.refl === 1) && !pfB.wetP && pfB.iso && (!pfA.post || (pfC.mist > 0.2 && pfC.rays > 0.2 && pfC.persp === 1)), JSON.stringify([pfA, pfB, pfC]));
// пауза при карточке заказа: карточка не закрывает меню паузы
await ev(`const o = d.orders; if (o.state !== 'free') o.cancel(); o.next = 0.01; d.sim(0.3); d.H.pause();`); await frames(page, 2);
const paA = await ev(`const r = document.querySelector('#s-pause [data-a="resume"]').getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2), b = e && e.closest('[data-a]');
  const out = { offer: d.orders.state, st: d.G.state, hit: b && b.dataset.a, tl: getComputedStyle(document.querySelector('#hud .tl')).visibility }; d.H.pause(); out.back = d.G.state; out.tl2 = getComputedStyle(document.querySelector('#hud .tl')).visibility;
  if (d.orders.state === 'offer') d.orders.decline(); d.orders.next = 1e9; return out`);
ok('пауза с карточкой заказа: карточка прячется, «Продолжить» нажимается; после паузы карточка на месте',
  paA.offer === 'offer' && paA.st === 'pause' && paA.hit === 'resume' && paA.tl === 'hidden' && paA.back === 'play' && paA.tl2 === 'visible', JSON.stringify(paA));
// новая версия игры на сайте: номер сборки другой — кнопка «Обновить»
const nvA = await ev(`return (async () => { const out = { build: d.BUILD.length >= 6, same: await d.verCheck('<script src="app.js?v=' + d.BUILD + '"></script>') }; out.hid = document.querySelector('#newv').classList.contains('hide');
  out.nv = await d.verCheck('<script src="app.js?v=00000000ff"></script>'); out.shown = !document.querySelector('#newv').classList.contains('hide'); d.G.newBuild = null; d.ui.newVersion(false); return out; })()`);
ok('новая версия на сайте: игра сверяет номер сборки и показывает кнопку «Обновить»', nvA.build && nvA.same === null && nvA.hid && nvA.nv === '00000000ff' && nvA.shown, JSON.stringify(nvA));
// 7аж. Центр города моделями Tripo (этап 12.3): семь зданий на южных и восточных участках, модели пришли, стены не на дороге
const twA = await ev(`const ids = ['tw-hotel', 'tw-bank', 'tw-mirror', 'tw-condo', 'tw-colonial', 'tw-radio', 'tw-store'], out = { n: 0, bad: [] };
  for (const id of ids) { const S = d.world.sites.find(q => q.id === id); if (!S) { out.bad.push(id + ': нет'); continue; }
    if (!S.mesh || S.ph) out.bad.push(id + ': без модели'); if (!(S.meta.H > 12)) out.bad.push(id + ': низкий ' + S.meta.H); if (![0, 1].includes(S.q)) out.bad.push(id + ': вход не к камере');
    const [x0, z0, x1, z1] = S.rect; let road = 0; for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) { const t = d.surface(x0 + (x1 - x0) * i / 6, z0 + (z1 - z0) * j / 6); if (t === 'road' || t === 'water') road++; }
    if (road) out.bad.push(id + ': на дороге ' + road); out.n++; }
  return out`);
ok('центр города: семь зданий из Tripo (отель, банк, стеклянная башня, жёлтый дом, испанский дом, радиостанция, универмаг) стоят входом к камере, модели пришли, стены не на дороге',
  twA.n === 7 && twA.bad.length === 0, JSON.stringify(twA));
// 7аз. Новые модели машин (этап 12.5): 14 подробных моделей по образам, которые выбрал владелец; краска, диски и огни работают как прежде
const nmA = await ev(`const T = ['taxi-palma', 'taxi-marina', 'taxi-costa', 'taxi-noche', 'taxi-canela', 'taxi-bahia'], F = ['traffic-sedan', 'traffic-hatch', 'traffic-van', 'traffic-conv', 'traffic-coupe', 'traffic-police', 'traffic-bus', 'traffic-ambulance'], bad = [], tris = {};
  for (const id of [...T, ...F]) { const m = d.model(id), me = d.MODELS[id]; if (!m) { bad.push(id + ': нет модели'); continue; }
    const taxi = id.startsWith('taxi-'), n = m.geo.index.count / 3; tris[id] = Math.round(n / 1000);
    if (n < (taxi ? 50000 : 25000)) bad.push(id + ': мало треугольников');
    if (!me.nrm || !m.tex.userData.nrm) bad.push(id + ': нет карты нормалей');
    if ((me.wheelTris || []).filter(Boolean).length !== 4 || m.bodyTris == null) bad.push(id + ': колёса не детали');
    if (!Array.isArray(me.paint) || me.paint.length < 3) bad.push(id + ': нет заводской краски');
    if (m.glassGeo) bad.push(id + ': осталась оболочка-стекло');
    if (taxi && !(me.hollow && me.parts && me.parts.door && me.parts.lid && me.seats3d)) bad.push(id + ': нет дверей, багажника или мест'); }
  for (const id of ['noche', 'canela', 'bahia']) { const c = d.CARS[id], me = d.MODELS['taxi-' + id]; if (Math.abs(c.dims.L0 - me.L0) > 0.02 || Math.abs(c.dims.L1 - me.L1) > 0.02 || Math.abs(c.len - (me.L1 - me.L0)) > 0.03) bad.push(id + ': кузов для физики не по модели'); }
  return { bad, tris }`);
ok('новые модели машин: шесть такси (от 50 тыс. треугольников) и восемь машин города (от 25 тыс.), у каждой карта нормалей, четыре колеса-детали и заводская краска; кузов для физики — по модели',
  nmA.bad.length === 0, JSON.stringify(nmA));
// текстура: стёкла помечены «не красить» (альфа 250), огни — меньше; перекраска потока стёкла и огни не трогает, краску меняет
const nmB = await ev(`const px = (img) => { const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0); return g.getImageData(0, 0, c.width, c.height).data; };
  const out = {};
  for (const id of ['taxi-marina', 'taxi-noche', 'traffic-sedan']) { const D = px(d.model(id).tex.image); let keep = 0, lamp = 0; for (let i = 3; i < D.length; i += 4) { if (D[i] === 250) keep++; else if (D[i] < 250) lamp++; } out[id] = [+(keep * 4 / D.length).toFixed(3), +(lamp * 4 / D.length).toFixed(4)]; }
  const sd = d.model('traffic-sedan'), P = d.traffic.protos.find(p => p.model === 'traffic-sedan' && p.tex !== sd.tex), A = px(sd.tex.image), B = px(P.tex.image); let glass = 0, lamps = 0, body = 0, n = 0;
  for (let i = 0; i < A.length; i += 4) { const ch = Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2]) > 24; if (A[i + 3] === 250) { if (ch) glass++; } else if (A[i + 3] < 250) { if (ch) lamps++; } else { n++; if (ch) body++; } }
  out.repaint = { glass, lamps, body: +(body / n).toFixed(3) };
  out.stock = d.traffic.protos.filter(p => p.tex === d.model(p.model).tex).map(p => p.model.replace('traffic-', '')).sort().join();
  return out`);
ok('текстуры новых моделей: стёкла помечены «не красить», огни — своей меткой; перекраска машины потока меняет краску, а стёкла и огни не трогает',
  ['taxi-marina', 'taxi-noche', 'traffic-sedan'].every(id => nmB[id][0] > 0.01 && nmB[id][1] > 0.0005) && nmB.repaint.glass === 0 && nmB.repaint.lamps === 0 && nmB.repaint.body > 0.08, JSON.stringify(nmB));
ok('в потоке пять машин в заводском цвете (со своими надписями): седан, хэтчбек, фургон, кабриолет, купе', nmB.stock === 'conv,coupe,hatch,sedan,van', nmB.stock);
// краска и диски из гаража на новой модели; высокие фонари — тоже стоп-сигналы
const nmC = await ev(`const keep = { car: d.S.car, owned: d.S.owned.slice(), paint: { ...d.S.paint }, rims: { ...d.S.rims } }, out = {};
  for (const id of ['palma', 'marina', 'costa', 'noche', 'canela', 'bahia']) { if (!d.S.owned.includes(id)) d.S.owned.push(id); d.S.car = id; d.S.paint[id] = 'red'; d.S.rims[id] = 'gold'; d.setCar(id); const c = d.car, me = d.MODELS['taxi-' + id], U = c.paintU;
    out[id] = { k: U.uPaintK.value.x, rim: U.uRim.value.w, from: [+(U.uPaintFrom.value.x * 360).toFixed(0), +U.uPaintFrom.value.y.toFixed(2)], want: [Math.round(me.paint[0]), +me.paint[1].toFixed(2)], lamp: +c.sigU.uLamp.value.z.toFixed(2), wheels: c.wheels.length, pieces: c.wheels.filter(w => w.children[0].children.length === 1).length, inner: !!c.bodyG.children.find(o => o.isMesh && o.material.side === d.THREE.BackSide) };
    if (id in keep.paint) d.S.paint[id] = keep.paint[id]; else delete d.S.paint[id]; if (id in keep.rims) d.S.rims[id] = keep.rims[id]; else delete d.S.rims[id]; }
  d.S.owned = keep.owned; d.S.car = keep.car; d.setCar(keep.car); d.sim(0.2); return out`);
ok('краска и диски из гаража ложатся на каждое новое такси (краска — по заводскому тону модели), колёса — детали, в проёме дверей темно; у кроссовера и минивэна стоп-сигналы стоят высоко',
  ['palma', 'marina', 'costa', 'noche', 'canela', 'bahia'].every(id => nmC[id].k === 1 && nmC[id].rim === 1 && Math.abs(nmC[id].from[0] - nmC[id].want[0]) <= 1 && Math.abs(nmC[id].from[1] - nmC[id].want[1]) < 0.02 && nmC[id].wheels === 4 && nmC[id].pieces === 4 && nmC[id].inner)
  && nmC.palma.lamp === 1.18 && nmC.canela.lamp > 1.6 && nmC.bahia.lamp > 1.3, JSON.stringify(nmC));
await ev(`d.police.on = true; delete d.input.poll; d.hail.reset(); d.race.stop('reset'); d.sim(0.05); d.orders.next = 1e9;`);
await ev(`const C = d.career; C.off = true; C.now = () => new Date(); d.demand.off = true; d.S.xp = 300; d.S.daily = null; d.ui.toastQ = []; d.night(null); if (d.orders.state !== 'free') d.orders.cancel(); d.orders.next = 1e9;`);
await ev(`const k = ${keep6}; d.S.money = k.money; Object.assign(d.S.stats, k.stats); Object.assign(d.S.fuel, k.fuel); for (const c in k.dents) d.S.dents[c] = k.dents[c]; d.car.repair(); delete d.input.poll; d.police.reset(); d.police.on = true; d.traffic.ghost = false; d.G.fueling = null; d.G.nav = null; d.ui.setMoney(d.S.money, false);
  d.S.fuel[d.S.car] = 12.5; d.S.bat.noche = 12.5; d.car.dent({ x: d.car.x + 0.9, z: d.car.z + 1, nx: -1, nz: 0 }, 6); d.sim(0.2); d.H.setting('rain', true);`); await frames(page, 2);
// 7аи. Голоса этапа 12.4: вопросы и ответы пассажиров, постоянные клиенты, Дед Мороз, особые заказы — 187 новых реплик.
// Дорожка голосов раскодируется по одной реплике (кусок MP3 по байтам из манифеста); вся целиком — только запасной путь.
const eva = (js) => page.evaluate(`(async () => { const d = window.__dbg; ${js} })()`);
const vcA = await ev(`const M = d.voiceMan, T = d.TEXT_LINES, ids = {}, add = (id, text) => { ids[id] = text; }, n = (i) => (i ? i + 1 : '');
  for (const set in T) for (const key in T[set]) T[set][key].forEach((t, i) => { add(set + '_' + key + n(i), t); if (d.TWO_VOICES.includes(set)) add(set + 'f_' + key + n(i), t); });
  for (const q of d.ASK) for (const g of ['m', 'f']) { if (typeof q.q === 'function') { add('ask' + g + '_weather_rain', q.q({ rain: 1 })); add('ask' + g + '_weather_night', q.q({ night: 1 })); add('ask' + g + '_weather_day', q.q({})); } else add('ask' + g + '_' + q.id, q.q); }
  for (const p in d.PERS) for (const key of ['good', 'ok', 'bad', 'silent']) (d.PERS[p][key] || []).forEach((t, i) => { if (t !== '…') for (const g of ['m', 'f']) add('re' + g + '_' + p + '_' + key + n(i), t); });
  for (const r in d.REGS) { for (const key in d.REGS[r].lines) if (d.REGS[r].lines[key][0] !== '…') add('reg_' + r + '_' + key, d.REGS[r].lines[key][0]); add('reg_' + r + '_ask', d.REGS[r].ask.q); }
  const all = Object.keys(ids), miss = all.filter(id => !(M.lines[id] && M.lines[id][1] > 0.3 && M.lines[id][1] < 6 && M.lines[id][2] > 0.3));
  const many = Object.keys(d.REGS).filter(r => Object.values(d.REGS[r].lines).some(L => L.length !== 1));
  return { ids, n: all.length, miss, total: Object.keys(M.lines).length, six: Object.values(M.lines).every(q => q.length === 6 && q[4] > q[3] && q[5] > 0.15 && q[5] < 0.19), many, kbps: M.kbps }`);
const vj = JSON.parse((await import('node:fs')).readFileSync(new URL('../art/audio/voice.json', import.meta.url), 'utf8')).lines, vjNew = vj.filter(l => l.stage === '12.4'), vjText = Object.fromEntries(vj.map(l => [l.id, l.text]));
const vcTxt = Object.keys(vcA.ids).filter(id => vjText[id] !== vcA.ids[id]), vcExtra = vjNew.filter(l => !(l.id in vcA.ids)).map(l => l.id);
ok('голоса этапа 12.4: у каждой реплики, которую может сказать пассажир, есть запись — 187 новых (вопросы и ответы, постоянные клиенты, Дед Мороз, особые заказы), всего 291; слова записи — те же, что в облачке; лишних записей нет',
  vcA.n === 187 && vcA.miss.length === 0 && vcA.total === 291 && vcA.six && vcA.many.length === 0 && vcA.kbps === 80 && vjNew.length === 187 && vcTxt.length === 0 && vcExtra.length === 0,
  JSON.stringify({ n: vcA.n, miss: vcA.miss.slice(0, 5), total: vcA.total, six: vcA.six, many: vcA.many, новых: vjNew.length, слова: vcTxt.slice(0, 5), лишние: vcExtra.slice(0, 5) }));
const vcB = await ev(`const o = d.orders, s = d.sound, M = d.voiceMan, out = {}, snd = !!(s.ctx && s.vbank); if (o.state !== 'free') o.cancel(); o.talkOff = false; d.regulars.off = true; d.rain(0); d.night(0); d.sim(0.1);
  d.tp('market'); d.ride('market', 'light', 1, false, 'normal'); d.sim(0.4); const O = o.order; O.pers = 'fun';
  O.fem = O.female = false; o.ask = null; O.askIds = []; o.askNow(); const q1 = o.lastLine; out.askM = [/^askm_/.test(q1.id) && !!M.lines[q1.id], q1.set, !snd || s.lastVoice === q1.id].join();
  o.reply(0); const r1 = o.lastLine; out.reM = [r1.set, /^rem_fun_(good2?|ok|bad)$/.test(r1.id) && !!M.lines[r1.id], !snd || s.lastVoice === r1.id].join();
  O.fem = O.female = true; o.rain = true; O.askIds = d.ASK.map(q => q.id).filter(id => id !== 'weather'); o.askNow(); const q2 = o.lastLine; out.askF = [q2.id, q2.text, !snd || s.lastVoice === q2.id].join(); o.rain = false;
  o.reply(-1); out.reF = [o.lastLine.id, o.lastLine.text].join();
  O.pers = 'calm'; O.askIds = []; o.askNow(); const v0 = s.lastVoice; o.reply(-1); out.dots = [o.lastLine.text, o.lastLine.id, s.lastVoice === v0].join(); o.cancel();
  d.ride('market', 'park', 1, false, 'reg'); d.sim(0.4); const P = o.order; P.reg = 'rosa'; P.pers = 'talk'; P.askIds = []; o.ask = null; o.askNow(); out.regAsk = [o.lastLine.id, o.lastLine.text === d.REGS.rosa.ask.q, !snd || s.lastVoice === 'reg_rosa_ask'].join(); o.reply(0); out.regRe = String(o.lastLine.id);
  o.askNow(); out.regAsk2 = String(o.lastLine.id); o.reply(0); const h = o.say('hello', 0, true); out.regHello = h && h.id; o.cancel();
  d.ride('market', 'park', 1, false, 'multi', 'cafe'); d.sim(0.4); const U = o.order; U.fem = false; const a = o.say('hello', 0, true); U.fem = true; const b = o.say('hello', 0, true); out.multi = [a && a.id, b && b.id, !!b && b.text === a.text, !snd || s.lastVoice === (b && b.id)].join(); o.cancel();
  d.ride('market', 'park', 1, false, 'santa'); d.sim(0.4); const m1 = o.say('mid', 0, true), m2 = o.say('mid', 1, true); o.order.askIds = []; o.ask = null; o.askNow(); out.santa = [m1 && m1.id, m2 && m2.id, String(o.lastLine.id)].join(); o.reply(0); o.cancel();
  d.regulars.off = false; return out`);
ok('вопрос в пути и ответ на реплику водителя звучат голосом пассажира: мужским или женским, смотря кто сел; про погоду — та запись, что по погоде; «…» остаётся без голоса',
  vcB.askM === 'true,ask,true' && vcB.reM === 'react,true,true' && vcB.askF === 'askf_weather_rain,Ну и ливень!,true' && vcB.reF === 'ref_fun_silent,Эй, ты там уснул?' && vcB.dots === '…,,true', JSON.stringify(vcB));
ok('постоянный клиент свой вопрос задаёт своим голосом, общий — облачком; заказ «с заездом» и ему подобные — двумя голосами; у Деда Мороза в пути две реплики, вопросы он задаёт облачком',
  vcB.regAsk === 'reg_rosa_ask,true,true' && vcB.regRe === 'null' && vcB.regAsk2 === 'null' && vcB.regHello === 'reg_rosa_hello' && vcB.multi === 'multi_hello,multif_hello,true,true' && vcB.santa === 'santa_mid,santa_mid2,null', JSON.stringify(vcB));
const vcC = await eva(`const s = d.sound, M = d.voiceMan, out = { snd: !!(s.ctx && s.vbank) }; if (!out.snd) return out;
  const ids = ['m_hello', 'cop_stop', 'st1_hello', 's2st6_good', 'askm_long', 'reg_sancho_mid', 'ref_quiet_ok', 'santa_hello', 'fugitive_free', 'nyfromf_bad'], rows = [];
  s.vclips.clear(); s.vfull = null; s.vfullP = null; s.vprobeP = null; s.vmode = 'clip';
  for (const id of ids) { const v = M.lines[id], k = await s.clip(id), x = k.ab.getChannelData(0), sr = k.ab.sampleRate, T = (v[4] - v[3]) / (M.kbps * 125);
    let pk = 0; for (let i = 0; i < x.length; i++) pk = Math.max(pk, Math.abs(x[i]));
    let first = -1, last = 0; for (let i = 0; i < x.length; i++) if (Math.abs(x[i]) > pk * 0.01) { if (first < 0) first = i; last = i; }
    let head = 0; for (let i = 0; i < Math.floor(k.off * sr); i++) head = Math.max(head, Math.abs(x[i]));
    rows.push({ id, dT: +(k.ab.duration - T).toFixed(3), shift: +(first / sr - v[5]).toFixed(3), off: +(k.off - v[5]).toFixed(3), dDur: +((last - first) / sr - v[1]).toFixed(3), head: +head.toFixed(4), pk: +pk.toFixed(2), dur: k.dur, tail: +(k.ab.duration - last / sr).toFixed(3) }); }
  out.rows = rows; out.mode = s.vmode; out.full = !!s.vfull; out.cache = s.vclips.size; out.mb = +(s.vbank.byteLength / 1048576).toFixed(1); out.cshift = s.cshift; out.head = M.head;
  return out`);
const vcRow = (r) => Math.abs(r.dT) < 0.06 && r.shift > -0.045 && r.shift < 0.05 && Math.abs(r.off + 0.05 - vcC.cshift) < 0.002 && r.dDur > -0.35 && r.dDur < 0.02 && r.head < 0.003 && r.pk > 0.5 && r.dur === 0 && r.tail > 0.04;
ok('голоса раскодируются по одной реплике: проба раскодировщика находит метку на месте, кусок дорожки даёт реплику целиком, до речи и после неё — тишина, вся дорожка в память не разворачивается',
  !vcC.snd || (vcC.mode === 'clip' && !vcC.full && vcC.cache === 8 && vcC.mb > 7 && vcC.mb < 8.5 && Math.abs(vcC.cshift) < 0.03 && vcC.head.length === 3 && vcC.rows.length === 10 && vcC.rows.every(vcRow)),
  vcC.snd ? `сдвиг раскодировщика ${(vcC.cshift * 1000).toFixed(1)} мс, начало речи ${Math.min(...vcC.rows.map(r => r.shift * 1000)).toFixed(0)}…${Math.max(...vcC.rows.map(r => r.shift * 1000)).toFixed(0)} мс от расчётного, сжатая дорожка ${vcC.mb} МБ; ` + JSON.stringify(vcC.rows.filter(r => !vcRow(r))) : 'звука в проверочном браузере нет');
const vcD = await eva(`const s = d.sound, M = d.voiceMan, out = { snd: !!(s.ctx && s.vbank) }; if (!out.snd) return out; const wait = (ms) => new Promise(r => setTimeout(r, ms));
  out.state = s.ctx.state; const p0 = s.vplayed || 0, n0 = s.voiced || 0, until = async (f, ms = 8000) => { const t0 = Date.now(); while (!f() && Date.now() - t0 < ms) await wait(40); return f(); };
  const a = s.voice('reg_rosa_meet'), b = s.voice('askf_tip'); await until(() => (s.vplayed || 0) > p0); await wait(300);   // первая реплика не начинается вовсе: её оборвала вторая
  out.two = [a, b, (s.voiced || 0) - n0, (s.vplayed || 0) - p0, s.vlast && s.vlast.id].join(); out.late = s.vlast && s.vlast.late;
  s.voice('fix_done', 1, 6); await until(() => s.vlast && s.vlast.id === 'fix_done'); out.delay = [s.vlast.id, s.vlast.late < -1].join(); out.wait = -s.vlast.late; // раскодирована заранее, зазвучит в свой срок
  s.voice('gas_done'); await until(() => s.vlast && s.vlast.id === 'gas_done'); out.cut = s.vlast.id;                              // и её обрывает следующая
  out.none = [s.voice('нет_такой'), s.voice(null)].join();
  const ref = M.lines.f_good, rms = (ab, off, len) => { const x = ab.getChannelData(0), a = Math.floor(off * ab.sampleRate), n = Math.floor(len * ab.sampleRate); let e = 0; for (let i = a; i < a + n && i < x.length; i++) e += x[i] * x[i]; return Math.sqrt(e / n); };
  const H = M.head; M.head = [5, 40, H[2]]; s.vprobeP = null; s.vclips.clear(); const k = await s.clip('f_good'); M.head = H;       // проба не прошла — вся дорожка
  out.fall = [s.vmode, !!s.vfull, Math.abs(k.off - ref[0]) < 0.06, k.dur === ref[1], Math.round(s.vfull.duration)].join(); const eFull = rms(s.vfull, k.off, ref[1]);
  s.vfull = null; s.vmode = 'clip'; s.vprobeP = null; s.vclips.clear();
  M.lines.__t = [ref[0], ref[1], ref[2], 5, 40, 0.16]; const k2 = await s.clip('__t'); delete M.lines.__t;                              // проба прошла, а кусок — нет: тоже вся дорожка
  out.fall2 = [s.vmode, k2.ab === s.vfull, k2.dur === ref[1], Math.abs(k2.off - ref[0]) < 0.06].join();
  s.vfull = null; s.vfullP = null; s.vmode = 'clip'; s.vprobeP = null; s.vclips.clear();
  const k3 = await s.clip('f_good'); out.same = [s.vmode, k3.dur === 0, !s.vfull, +(20 * Math.log10(rms(k3.ab, ref[5] + s.cshift, ref[1]) / eFull)).toFixed(2)].join();
  return out`);
ok('голос звучит: новая реплика обрывает прежнюю ещё до её начала, реплика с задержкой раскодируется заранее и ждёт своего срока; проба раскодировщика не прошла или кусок не раскодировался — играет запасной путь (вся дорожка), и звук в нём тот же',
  !vcD.snd || (vcD.two === 'true,true,2,1,askf_tip' && vcD.delay === 'fix_done,true' && vcD.cut === 'gas_done' && vcD.none === 'false,false' && vcD.fall === 'full,true,true,true,788' && vcD.fall2 === 'full,true,true,true' && vcD.same.startsWith('clip,true,true,') && Math.abs(+vcD.same.split(',')[3]) < 0.5),
  vcD.snd ? JSON.stringify(vcD) : 'звука в проверочном браузере нет');
// 7ая. Этап 13: отражения на машинах (панорама города вокруг машины игрока), тень под машиной, карта теней, комиксы-картинки
const g13 = await eva(`const E = d.engine, env = E.env, U = d.U, R = E.renderer, out = {}, wait = (ms) => new Promise(r => setTimeout(r, ms));
  const fr = async (n) => { const f0 = window.__frames; const t0 = Date.now(); while (window.__frames < f0 + n && Date.now() - t0 < 120000) await wait(20); };
  if (d.G.state !== 'play') d.setState('play'); const cam0 = d.S.set.cam, q0 = E.quality, n0 = E.night, fn0 = d.G.forceNight; out.pos = [d.car.x, d.car.z, d.car.a]; d.S.set.cam = 'iso'; d.tp('cafe'); d.sim(0.3); await fr(3);
  // слабая графика: в панораме одно небо, по кадрам она не снимается — только когда меняется время суток
  E.setQuality('low'); await fr(3); let s0 = env.shots; await fr(5);
  out.low = [env.ok, env.kind, env.size, U.uEnvK.value.x, U.uEnvK.value.z, env.shots - s0, E.sun.shadow.mapSize.x].join();
  s0 = env.shots; d.night(n0 > 0.5 ? 0.1 : 0.9); await fr(3); out.lowSky = env.shots - s0; d.G.forceNight = fn0; await fr(2);
  // средняя: город 128 точек, грань через кадр
  E.setQuality('mid'); await fr(3); s0 = env.shots; await fr(6); out.mid = [env.kind, env.size, U.uEnvK.value.y, U.uEnvK.value.z, E.sun.shadow.mapSize.x].join(); out.midN = env.shots - s0;
  // высокая: город 256 точек, грань за кадр, карта теней 4096
  E.setQuality('high'); await fr(3); s0 = env.shots; await fr(6); out.high = [env.kind, env.size, U.uEnvK.value.y, U.uEnvK.value.z].join(); out.highN = env.shots - s0;
  out.sm = [E.sun.shadow.mapSize.x, R.capabilities.maxTextureSize >= 8192 ? 4096 : 2048].join();
  out.tex = U.uEnv.value === env.rt.texture && env.rt.texture.isCubeTexture === true && env.rt.texture.generateMipmaps === true;
  // после съёмки всё на месте: машина и люди видны, небо — как у вида, диск солнца на небе, тени пересчитываются сами
  out.kept = [d.car.group.visible, d.people.types.every(t => t.mesh.visible), E.sky.mesh.visible === (E.mode === 'chase'), E.sky.uni.uDisc.value, R.shadowMap.autoUpdate, U.uEnvK.value.x].join();
  // материалы: у кузова блеск есть, у тёмной изнанки нет; тень под машиной — по очертаниям кузова
  const body = d.car.bodyG.children.find(m => m.isMesh && m.material && m.material.defines && m.material.map); const inner = d.car.bodyG.children.find(m => m.isMesh && m.material && m.material.defines && 'CAR_MATTE' in m.material.defines);
  out.mat = [!!body && !('CAR_MATTE' in body.material.defines), inner ? 'изнанка матовая' : 'изнанки нет', d.car.blob.material.isShaderMaterial === true, !!d.car.blob.geometry.attributes.aBox,
    d.traffic.cars.filter(c => c.mesh).every(c => c.mesh.children.some(ch => ch.geometry && ch.geometry.attributes.aBox))].join();
  // гараж: у зала своя панорама, после кадра гаража городская возвращается на место
  d.H.garage(); await fr(3); out.gar = [d.G.state, !!d.show.envTex, d.show.envTex !== env.rt.texture, U.uEnv.value === env.rt.texture, U.uEnvK.value.x].join(); d.H.back(); await fr(2);
  // вид «сзади»: машина крупно — для сравнения кадров с отражениями и без
  d.S.set.cam = 'chase'; d.G.camSnap = true; d.sim(0.3); await fr(8); out.cam0 = cam0; out.q0 = q0; return out`);
const g13P = []; for (let i = 0; i < 9; i++) for (let j = 0; j < 6; j++) g13P.push([960 * (0.3 + 0.05 * i), 540 * (0.5 + 0.07 * j)]);
await ev(`d.U.uEnvK.value.x = 0;`); await frames(page, 3, 240000); const g13off = await pix(g13P);
await ev(`d.U.uEnvK.value.x = 1;`); await frames(page, 3, 240000); const g13on = await pix(g13P);
const g13d = g13P.map((_, i) => Math.abs(g13on[i][0] - g13off[i][0]) + Math.abs(g13on[i][1] - g13off[i][1]) + Math.abs(g13on[i][2] - g13off[i][2])), g13ch = g13d.filter(v => v > 12).length;
await ev(`d.S.set.cam = '${g13.cam0}'; d.G.camSnap = true; d.engine.setQuality('${g13.q0}'); d.car.place(${g13.pos.join(', ')}); d.G.cam.x = d.car.x; d.G.cam.z = d.car.z; d.sim(0.2);`); await frames(page, 2, 240000);
ok('отражения на машинах: вокруг машины игрока снимается панорама города — на высокой графике грань за кадр (256 точек), на средней через кадр (128), на слабой в ней одно небо; после съёмки машина, люди, небо и тени на месте',
  g13.low === 'true,sky,64,1,1,0,1024' && g13.lowSky === 6 && g13.mid === 'city,128,1,0,2048' && g13.midN >= 2 && g13.midN <= 4 && g13.high === 'city,256,0,0' && g13.highN >= 5 && g13.highN <= 8 && g13.tex
  && g13.kept === 'true,true,true,1,true,1', JSON.stringify(g13));
ok('карта теней: на высокой графике 4096 точек (если видеокарта умеет), на средней 2048, на слабой 1024; тень под машиной повторяет очертания кузова; у тёмной изнанки кузова блеска нет',
  g13.sm.split(',')[0] === g13.sm.split(',')[1] && g13.mat.startsWith('true,') && g13.mat.endsWith(',true,true,true'), JSON.stringify({ sm: g13.sm, mat: g13.mat }));
ok('отражения видны в кадре: с панорамой машина выглядит иначе, чем без неё; в гараже — своя панорама зала, после него городская на месте',
  g13ch >= 3 && g13.gar === 'garage,true,true,true,1', `точек кадра изменилось ${g13ch} из ${g13P.length}, наибольшая разница ${Math.max(...g13d)}; гараж ${g13.gar}`);
// комиксы второго сезона — картинки из GPT Image (assets/comics); подписи и реплики поверх, прежний рисунок кодом — запасной
const cm13 = await eva(`const out = {}, wait = (ms) => new Promise(r => setTimeout(r, ms)), C = d.COMICS, all = [];
  for (const k in C) for (const sc of (k === 'start' ? [C[k]] : [C[k].in, C[k].out])) for (const p of sc.panels) all.push(p);
  out.n = all.length; out.imgs = new Set(all.map(p => p.img)).size; out.noimg = all.filter(p => !p.img || !/^[a-z0-9-]+$/.test(p.img)).length;
  const bad = []; for (const p of all) { try { const r = await fetch('comics/' + p.img + '.webp'); const b = await r.blob(); const bm = await createImageBitmap(b); if (!r.ok || bm.width !== 960 || bm.height !== 720 || b.size < 40000 || b.size > 450000) bad.push(p.img + ':' + bm.width + 'x' + bm.height + ':' + b.size); } catch (e) { bad.push(p.img + ':' + e.message); } }
  out.bad = bad;
  if (d.G.state !== 'play') d.setState('play'); d.playComic([C.jorge.in]); while (d.ui.comicNext()) {}
  const P = [...document.querySelectorAll('#cm-wrap .cm-p')]; const t0 = Date.now(); while (!P.every(p => { const i = p.querySelector('img.cm-img'); return i && i.complete && i.naturalWidth > 0; }) && Date.now() - t0 < 20000) await wait(50);
  out.panels = P.length; out.pic = P.filter(p => p.classList.contains('pic') && p.querySelector('img.cm-img').naturalWidth === 960 && getComputedStyle(p.querySelector('svg.cm-old')).visibility === 'hidden').length;
  out.boom = (P[0].querySelector('svg.cm-fx') || { textContent: '' }).textContent; out.say = P[2].querySelector('.cm-say').textContent; out.cap = P[0].querySelector('.cm-cap').textContent;
  // картинка не пришла (нет сети): панель показывает прежний рисунок кодом
  const im = P[1].querySelector('img.cm-img'); im.dispatchEvent(new Event('error')); out.fall = [P[1].classList.contains('noimg'), !P[1].querySelector('img.cm-img'), getComputedStyle(P[1].querySelector('svg.cm-old')).visibility].join();
  d.comicEnd(); out.end = d.G.state; return out`);
ok('комиксы — картинки: у всех 25 кадров второго сезона свой рисунок 960×720 (файлы на месте и раскодируются), подписи, реплики и «ПФФ!» лежат поверх; не пришла картинка — виден прежний рисунок кодом',
  cm13.n === 25 && cm13.imgs === 25 && cm13.noimg === 0 && cm13.bad.length === 0 && cm13.panels === 3 && cm13.pic === 3 && cm13.boom === 'ПФФ!' && cm13.say === 'Эй, жёлтое такси! Подбросишь конкурента?' && cm13.cap === 'Мятное такси встало посреди улицы.'
  && cm13.fall === 'true,true,visible' && cm13.end === 'play', JSON.stringify(cm13));
// затенение в углах проходом по кадру (этап 13.2); время и цветокоррекция в сборке кадра (с этапа 8.3 они не доходили до шейдера)
const ao13 = await eva(`const E = d.engine, P = E.post, R = E.renderer, u = P.mOut.uniforms, out = {}, wait = (ms) => new Promise(r => setTimeout(r, ms));
  const fr = async (n) => { const f0 = window.__frames; const t0 = Date.now(); while (window.__frames < f0 + n && Date.now() - t0 < 120000) await wait(20); };
  if (d.G.state !== 'play') d.setState('play'); out.cam0 = d.S.set.cam; out.q0 = E.quality; out.pos = [d.car.x, d.car.z, d.car.a]; out.fn0 = d.G.forceNight == null ? null : d.G.forceNight;
  d.S.set.cam = 'iso'; d.tp('cafe'); d.night(0); d.G.camSnap = true; d.sim(0.3); E.setQuality('high'); await fr(4);
  // буфер затенения: вдвое мельче кадра, идёт в сборку кадра
  const A = P.aoA; out.on = [P.aoOn, !!A, !!A && A.width === Math.max(2, P.w >> 1) && A.height === Math.max(2, P.h >> 1), u.uAO.value.x, !!A && u.tAO.value === A.texture].join();
  // что в буфере: ровная земля и крыши открыты, у стен, под машинами и в кронах темнее
  if (A) { const w = A.width, h = A.height, buf = new Uint8Array(w * h * 4); R.readRenderTargetPixels(A, 0, 0, w, h, buf); let open = 0, dark = 0;
    for (let i = 0; i < w * h; i++) { const v = buf[i * 4]; if (v >= 252) open++; else if (v < 200) dark++; } out.open = +(open / (w * h)).toFixed(3); out.dark = +(dark / (w * h)).toFixed(3); }
  // время в сборке кадра идёт вместе с игрой, цветокоррекция — та, что задана
  const t1 = u.uTime.value; d.sim(0.5); await fr(2); out.time = +(u.uTime.value - t1).toFixed(2); out.grade = [u.uGrade.value, P.grade].join();
  // карта города: без затенения и затемнения краёв, цветокоррекция остаётся (с ней карта и подбиралась); закрыли — всё вернулось
  d.H.map(); await fr(3); out.map = [d.G.state, u.uAO.value.x, u.uGrade.value, u.uVig.value].join(); d.H.mapClose(); await fr(3); out.unmap = [d.G.state, u.uAO.value.x, u.uGrade.value, u.uVig.value > 0].join();
  // средняя графика: затенения нет, буферы отданы; высокая — снова есть
  E.setQuality('mid'); await fr(3); out.mid = [P.aoOn, P.aoA === null, u.uAO.value.x, u.tAO.value === null].join();
  E.setQuality('high'); await fr(3); out.back = [P.aoOn, !!P.aoA, u.uAO.value.x].join();
  d.S.set.cam = 'iso'; d.G.camSnap = true; d.sim(0.3); await fr(3); d.G.camSnap = false; d.G.budget = 0; await fr(4); return out`);
const ao13P = []; for (let i = 0; i < 16; i++) for (let j = 0; j < 9; j++) ao13P.push([960 * (0.035 + 0.062 * i), 540 * (0.22 + 0.082 * j)]);
await ev(`d.engine.post.aoK = 0;`); await frames(page, 3, 240000); const ao13off = await pix(ao13P);
await ev(`d.engine.post.aoK = 1;`); await frames(page, 3, 240000); const ao13on = await pix(ao13P);
const ao13d = ao13P.map((_, i) => ao13on[i][0] + ao13on[i][1] + ao13on[i][2] - ao13off[i][0] - ao13off[i][1] - ao13off[i][2]);
const ao13dark = ao13d.filter(v => v < -9).length, ao13light = ao13d.filter(v => v > 12).length, ao13same = ao13d.filter(v => Math.abs(v) <= 6).length;
await ev(`d.G.budget = null; d.G.forceNight = ${JSON.stringify(ao13.fn0)}; d.S.set.cam = '${ao13.cam0}'; d.G.camSnap = true; d.engine.setQuality('${ao13.q0}'); d.car.place(${ao13.pos.join(', ')}); d.G.cam.x = d.car.x; d.G.cam.z = d.car.z; d.sim(0.2);`); await frames(page, 2, 240000);
ok('затенение в углах: на высокой графике по глубине кадра считается буфер вдвое мельче кадра — ровная земля и крыши в нём открыты, у стен, под машинами и в кронах темнее; на карте города и на средней графике затенения нет, после них оно возвращается',
  ao13.on === 'true,true,true,1,true' && ao13.open >= 0.35 && ao13.dark >= 0.02 && ao13.dark <= 0.45 && ao13.map === 'map,0,1,0' && ao13.unmap === 'play,1,1,true' && ao13.mid === 'false,true,0,true' && ao13.back === 'true,true,1', JSON.stringify(ao13));
ok('затенение в кадре: в углах кадр темнее, открытые места и интерфейс те же, светлее не стало нигде; время в сборке кадра идёт вместе с игрой (рябь луж, туман), цветокоррекция доходит до шейдера',
  ao13dark >= 6 && ao13light <= 2 && ao13same >= 0.55 * ao13P.length && ao13.time >= 0.4 && ao13.grade === '1,1', `точек темнее ${ao13dark}, светлее ${ao13light}, без изменений ${ao13same} из ${ao13P.length}; время ушло на ${ao13.time} с; цветокоррекция ${ao13.grade}`);
// 8. сохранение переживает перезагрузку
// сторож тишины: плеер «играет», но звука нет — игра сама уходит на музыку из кода
// (этап 13.2: ждём до 90 с вместо 30 — сторож считает события плеера, а под нагрузкой браузера проверок они приходят редко: в одном прогоне 30 с не хватило; в итог пишется, сколько ждали и что у плеера)
const sw0 = Date.now();
await ev(`const s = d.sound; s.mprobe.getFloatTimeDomainData = (b) => b.fill(0); s.scene = null; s.setScene('menu');`);
await page.waitForFunction(() => !window.__dbg.sound.recMusic, null, { timeout: 90000 }).catch(() => {});
ok('плеер молчит — включается музыка из кода', await ev(`return d.sound.recMusic === false && d.sound.viaBlob === true`),
  `ждал ${((Date.now() - sw0) / 1000).toFixed(1)} с; ` + await ev(`const s = d.sound, a = s.mel; return JSON.stringify({ rec: s.recMusic, blob: s.viaBlob, heard: !!s.heard, mute0: s.mute0, paused: a ? a.paused : null, t: a ? +a.currentTime.toFixed(1) : null, ctx: s.ctx ? s.ctx.state : null, on: s.musicOn, muted: s.muted, hidden: document.hidden, state: d.G.state })`));
await page.waitForTimeout(400); const errs1 = page.logs.slice();
// сохранение «до уровней»: опыта и заданий в нём нет — игра должна засчитать сделанные поездки и составить задания сама
// игра сама сохраняется раз в 6 с езды — до закрытия страницы она не должна затереть правку сохранения
await ev(`d.G.fuelSave = -1e9; const k = 'taksi-save-v1', o = JSON.parse(localStorage.getItem(k)); delete o.xp; delete o.daily; window.__sv = [o.paint.marina, o.rims.marina, o.bat.noche].join(); delete o.bat.canela; delete o.paint.palma; o.rims.costa = 'нет такого';
  o.owned.push('mvolt'); o.up.mvolt = { tires: 1, brakes: 0, engine: 0, susp: 0 }; o.car = 'mvolt'; window.__ref = 900 + d.UPG.tires.price[0]; localStorage.setItem(k, JSON.stringify(o));`); // ездил на снятой с продажи Marina Volt с одним улучшением
const ref7 = await ev(`return window.__ref`);
const sv7 = await ev(`return window.__sv`);
await page.close(); page = await mk();
ok('сохранение загружено', await ev(`return d.S.money === 40 + ${ref7} && d.S.car === 'marina' && d.S.up.marina.tires === 1 && d.S.stats.trips === 1 && d.S.set.mapRot === true`), await ev(`return JSON.stringify([d.S.money, d.S.car])`));
ok('снятая с продажи Marina Volt: деньги за неё и её улучшение вернулись, пересел на Marina S, сохранение уже переписано', await ev(`const sv = JSON.parse(localStorage.getItem('taksi-save-v1')); return !d.S.owned.includes('mvolt') && d.refunds.length === 1 && d.refunds[0].name === 'Marina Volt' && d.refunds[0].sum === ${ref7} && !sv.owned.includes('mvolt') && sv.money === 40 + ${ref7}`), await ev(`return JSON.stringify([d.S.owned, d.refunds])`));
ok('бак и вмятины пережили перезагрузку', await ev(`return Math.abs(d.S.fuel.marina - 12.5) < 0.2 && d.S.fuel.palma > 20 && d.S.fuel.palma <= d.CARS.palma.tank && d.S.dents.marina.length === 1 && d.car.dents.length === 1 && d.car.damage > 0`), await ev(`return JSON.stringify([d.S.fuel, d.S.dents.marina.length, d.car.dents.length])`));
ok('ход сюжета пережил перезагрузку', await ev(`d.ui.renderCareer('m-career'); return d.S.story.done === 3 && d.story.done === 3 && /^Сюжет: 3 из 6/.test(document.querySelector('#m-career .cr-story').textContent)`), await ev(`return JSON.stringify(d.S.story)`));
ok('краска, диски и заряд батареи пережили перезагрузку; чего в сохранении нет — заводское', sv7 === 'sky,gold,12.5' && await ev(`const u = d.car.paintU; return d.S.paint.marina === 'sky' && d.S.rims.marina === 'gold' && u.uPaintK.value.x === 1 && Math.abs(u.uPaintTo.value.x - 0.574) < 0.01 && u.uRim.value.w === 1 && d.S.bat.noche === 12.5 && d.S.bat.canela === 14 && d.S.paint.palma === 'stock' && d.S.rims.costa === 'stock'`), sv7 + ' → ' + await ev(`return JSON.stringify([d.S.paint, d.S.rims, d.S.bat])`));
ok('старое сохранение без уровней: опыт засчитан по поездкам, задания на сегодня составлены', await ev(`return d.S.xp === d.S.stats.trips * 26 && d.career.lvl === 1 && !!d.S.daily && d.S.daily.tasks.length === 3 && document.querySelectorAll('#m-career .cr-task').length === 3 && document.querySelector('#m-career').textContent.includes('Уровень 1')`), await ev(`return JSON.stringify([d.S.xp, d.S.stats.trips, d.S.daily && d.S.daily.day])`));
ok('в меню «Продолжить»', await ev(`return document.querySelector('#m-play').textContent`) === 'Продолжить');
await page.click('#m-play'); await frames(page, 2);
ok('справка второй раз не показывается', await ev(`return d.G.state`) === 'play');
const errs2 = page.logs.slice(); await page.close();

// 9. телефон: сенсорный стик ведёт машину
const tctx = await b.newContext({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
page = await tctx.newPage(); page.logs = []; page.on('pageerror', e => page.logs.push('pageerror: ' + e.message));
await page.goto(URL0 + '?ny=0'); await page.waitForFunction(() => window.__dbg && window.__dbg.G.state === 'menu', null, { timeout: 180000 }); // телефон — без Нового года
ok('телефон: кнопка «Ручник» видна и включает ручной тормоз (для заносов)', await ev(`const e = document.querySelector('#tb-hand'), I = d.input, en = I.enabled; I.enabled = true; I.btn.hand = true; Object.getPrototypeOf(I).poll.call(I); const h = I.hand; I.btn.hand = false; I.enabled = en; return !!e && getComputedStyle(e).display !== 'none' && h === true`));
ok('вне праздника (?ny=0): у мэрии фонтан, нет ни ёлки, ни гирлянд, ни салюта, ни Деда Мороза', await ev(`const h = d.poiById('hall'), near = d.queryColliders(h.stop.x, h.stop.z - 16, 14, []); let s = 0; for (let i = 0; i < 2000; i++) if (d.pickKind(d.orders.R, 4.7, d.pois[i % d.pois.length], 9) === 'santa') s++;
  return !d.NY.on && !d.NY.tree && !d.garlands && !d.fireworks && !d.nyShow && d.nyEve.off && near.some(c => c.tag === 'fountain') && !near.some(c => c.tag === 'tree') && !d.people.m.santa.visible && s === 0`));
await page.tap('#m-play'); await frames(page, 2); await page.tap('[data-a="helpok"]'); await frames(page, 2);
ok('новая игра: сюжет с начала', await ev(`return d.S.story.done === 0 && d.story.total === 6`));
ok('телефон: сенсорный интерфейс включён', await ev(`return document.querySelector('#ui').classList.contains('touch') && getComputedStyle(document.querySelector('#touch')).display !== 'none'`));
await page.waitForFunction(() => window.__dbg.G.modelsDone, null, { timeout: 60000 }).catch(() => {});
ok('телефон: текстуры зданий вдвое меньше', await ev(`const m = d.model('lm-rio'); return !!m && m.tex.image.width === 512 && d.world.sites.every(x => x.mesh)`), await ev(`const m = d.model('lm-rio'); return m ? String(m.tex.image.width) : 'нет модели'`));
await page.waitForFunction(() => window.__dbg.people.folk, null, { timeout: 30000 }).catch(() => {});
ok('телефон: текстуры людей вдвое меньше', await ev(`const T = d.people.types[0]; return !!T && T.mat.map.image.width === 256`));
await ev(`d.hail.off = true; d.race.off = true; d.flams.off = true; d.engine.setQuality('low'); d.orders.next = 999; d.traffic.ghost = true; d.sched.off = true; d.car.place(0, 38, 0);`); // поток не врезается в такси посреди перекрёстка
const client = await tctx.newCDPSession(page);
await client.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 150, y: 280, id: 1 }] });
await client.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: 230, y: 280, id: 1 }] });
await frames(page, 2);
const s1 = await ev(`d.sim(3.5); return { a: d.car.a, v: d.car.speed, on: d.input.stick.on }`);
await client.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await ev(`d.traffic.ghost = false`);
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
// раскладка магазина и гаража на телефоне: лёжа и стоя
await ev(`const q = (s) => document.querySelector(s), R = (e) => { const r = (typeof e === 'string' ? q(e) : e).getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
  window.__shopLay = () => { const out = { gap: [], wide: [], n: document.querySelectorAll('#sh-cars .carc').length }; for (const id of Object.keys(d.CARS)) { d.ui.shopSel = id; d.ui.renderShop(); const head = R('#s-shop .head'), pan = R('.shop-info'), strip = R('#sh-cars'); out.gap.push(Math.round(Math.min(pan[1] - head[3], strip[1] - pan[3])));
    for (const e of document.querySelectorAll('.shop-info .stat span:last-child, #sh-name, #sh-btn')) if (e.scrollWidth > e.clientWidth + 1) out.wide.push(e.textContent); for (const c of document.querySelectorAll('.carc')) { const b = R(c.querySelector('b')), r = R(c); if (b[0] < r[0] - 0.5 || b[2] > r[2] + 0.5) out.wide.push(c.textContent); } } return out; };
  window.__garLay = () => { q('[data-up="look"]').click(); const det = R('.g-det'), list = R('#g-list'), head = R('#s-garage .head'), sw = [...document.querySelectorAll('.sw')].map(R), items = [...document.querySelectorAll('.g-item')].map(R);
    return { n: items.length, rows: new Set(items.map(r => Math.round(r[1]))).size, overlap: !(det[2] <= list[0] || det[0] >= list[2] || det[3] <= list[1] || det[1] >= list[3]), inDet: sw.length === 15 && sw.every(r => r[0] >= det[0] && r[2] <= det[2] && r[1] >= det[1] && r[3] <= det[3]), size: Math.round(sw[0][2] - sw[0][0]), fits: [det, list].every(r => r[0] >= 0 && r[2] <= innerWidth && r[1] >= head[3] && r[3] <= innerHeight) }; };`);
const tsh = await ev(`return window.__shopLay()`);
ok('телефон: в магазине шесть машин, панель не наезжает на шапку и ленту, подписи помещаются', tsh.n === 6 && tsh.gap.length === 6 && tsh.gap.every(g => g >= 0) && tsh.wide.length === 0, JSON.stringify(tsh));
await page.setViewportSize({ width: 390, height: 844 }); await frames(page, 4);
const tsp = await ev(`return window.__shopLay()`);
ok('телефон стоя: панель магазина над лентой машин, подписи помещаются', tsp.n === 6 && tsp.gap.every(g => g >= 0) && tsp.wide.length === 0, JSON.stringify(tsp));
const tgp = await ev(`d.H.back(); d.H.garage(); return window.__garLay()`);
ok('телефон стоя: в гараже шесть пунктов в два ряда, образцы красок крупные и не вылезают из панели', tgp.n === 6 && tgp.rows === 2 && !tgp.overlap && tgp.inDet && tgp.size >= 38 && tgp.fits, JSON.stringify(tgp));
await page.setViewportSize({ width: 844, height: 390 }); await frames(page, 4);
const tgl = await ev(`const o = window.__garLay(); d.H.back(); return o`);
ok('телефон лёжа: в гараже шесть пунктов столбиком, панель покраски помещается на экране', tgl.n === 6 && tgl.rows === 6 && !tgl.overlap && tgl.inDet && tgl.size >= 30 && tgl.fits, JSON.stringify(tgl));
// сюжет на телефоне стоя: карточка главы и самая длинная реплика помещаются на экране
await page.setViewportSize({ width: 390, height: 844 }); await frames(page, 4);
await ev(`if (d.G.state !== 'play') d.setState('play'); const o = d.orders, Y = d.story; if (o.state !== 'free') o.cancel(); d.S.stats.trips = Math.max(1, d.S.stats.trips || 0); d.S.story.done = 0; Y.off = false; Y.wait = 0; o.makeOffer();`); await frames(page, 3);
const tst = await ev(`const o = d.orders, q = (s) => document.querySelector(s), R = (s) => { const r = q(s).getBoundingClientRect(); return [Math.round(r.left), Math.round(r.top), Math.round(r.right), Math.round(r.bottom)]; };
  const out = { story: !!(o.offer && o.offer.story), head: q('#of-head').textContent, card: R('#offer'), wide: [...document.querySelectorAll('#of-head, #of-kind b, #of-kind span, #of-route')].filter(e => e.scrollWidth > e.clientWidth + 1).map(e => e.textContent), w: innerWidth };
  if (o.state === 'offer') o.decline(); o.next = 999; out.line = d.STORY.flatMap(c => Object.values(c.lines).flat()).sort((a, b2) => b2.length - a.length)[0]; d.ui.say(out.line, 9); return out`);
await frames(page, 3);
const tsb = await ev(`const r = document.querySelector('#say-t').getBoundingClientRect(), lh = parseFloat(getComputedStyle(document.querySelector('#say-t')).lineHeight); d.ui.sayT = 0.01; return { l: Math.round(r.left), r: Math.round(r.right), t: Math.round(r.top), lines: Math.round((r.height - 2 * 9 * d.ui.hs) / lh) }`);
ok('телефон стоя: карточка главы сюжета помещается, длинная реплика переносится и не вылезает за экран', tst.story && tst.head === 'Сюжет · глава 1 из 6' && tst.card[0] >= 0 && tst.card[2] <= tst.w && tst.wide.length === 0 && tst.line.length >= 50 && tsb.l >= 0 && tsb.r <= tst.w && tsb.t >= 0 && tsb.lines >= 2, JSON.stringify([tst, tsb]));
// карта на телефоне стоя и лёжа: кнопки и строки на экране, друг на друга не наезжают, подсказка помещается
const mapLay = async () => { await frames(page, 2); return ev(`if (d.G.state !== 'play') d.setState('play'); d.openMap(); const M = d.mapv, P = d.poiById('market'), o = { x: 0, y: 0 }; d.engine.project(P.stop.x, 0, P.stop.z, o); M.tap(o.x, o.y);
  const R = (e) => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }, els = [...document.querySelectorAll('.map-bar > *, .map-tools > *, #map-clear')], rs = els.map(R), W = innerWidth, H = innerHeight;
  let over = 0; for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) { const a = rs[i], b = rs[j]; if (a[0] < b[2] - 1 && a[2] > b[0] + 1 && a[1] < b[3] - 1 && a[3] > b[1] + 1) over++; }
  const hint = document.querySelector('#map-hint'), out = { n: els.length, inside: rs.every(r => r[0] >= -1 && r[1] >= -1 && r[2] <= W + 1 && r[3] <= H + 1 && r[2] - r[0] > 10), over, hint: hint.textContent, fits: hint.scrollWidth <= hint.clientWidth + 1 && hint.scrollHeight <= hint.clientHeight + 2, way: !!d.G.way };
  d.clearWay(); d.closeMap(); return out`); };
const mpP = await mapLay(); await page.setViewportSize({ width: 844, height: 390 }); await frames(page, 4); const mpL = await mapLay();
ok('телефон: на карте стоя и лёжа все кнопки на экране и не наезжают друг на друга, строка о точке помещается', [mpP, mpL].every(m => m.n === 7 && m.inside && m.over === 0 && m.fits && m.way && /^(Рыбный рынок|Точка на карте) · /.test(m.hint)), JSON.stringify([mpP, mpL]));
const errs3 = page.logs.slice();

// 10. модели не пришли (нет сети) — игра идёт на машинах из кода
const fctx = await b.newContext({ viewport: { width: 960, height: 540 } });
await fctx.route('**/models/**', r => r.abort()); await fctx.route('**/audio/**', r => r.abort());
page = await fctx.newPage(); page.logs = []; page.on('pageerror', e => page.logs.push('pageerror: ' + e.message));
await page.goto(URL0 + '?ny=1'); await page.waitForFunction(() => window.__dbg && window.__dbg.G.state === 'menu', null, { timeout: 180000 });
ok('без моделей: игра запускается на машинах из кода', await ev(`return d.car.model === null && d.car.wheels.length === 4 && d.traffic.protos.every(p => !p.model)`));
await page.waitForFunction(() => window.__dbg.G.modelsDone, null, { timeout: 30000 }).catch(() => {});
ok('без моделей: на местах зданий стоят заглушки', await ev(`const s = d.world.sites; return s.length === 58 && s.every(x => x.ph && !x.mesh && x.ph.parent === d.world.group)`));
ok('без моделей: в порту и аэропорту — запасные версии из кода (судно, тягачи, склад, контора, зал, самолёты, вышка), самолёт над полосой — из кода', await ev(`const S = d.world.sites.filter(s => /^(pt|ap)-/.test(s.id)); return S.length === 13 && S.every(s => s.ph && s.ph.isGroup && s.ph.children.length > 0 && !s.mesh) && d.planes.model === null && d.world.contN > 90`), await ev(`return JSON.stringify(d.world.sites.filter(s => /^(pt|ap)-/.test(s.id)).map(s => [s.id, !!s.mesh, s.ph && s.ph.isGroup, s.ph && s.ph.children.length]))`));
ok('без моделей: люди — фигурки из частей', await ev(`const P = d.people; return !P.folk && P.types.length === 0 && P.m.torso.visible`));
ok('без моделей: скамейки, фонари, урны, зонты… — из кода, на своих местах', await ev(`const W = d.world, L = W.lod.filter(q => q.k === 'prop'); return !d.sprops.on && !W.propsOff && L.length > 300 && L.every(q => q.m.visible) && d.sprops.counts().lamp > 500 && d.sprops.group.children.length === 0`));
ok('без моделей: в машинах никого, игра идёт', await ev(`return d.car.seats === null && d.car.seat(0) === null && d.traffic.cars.every(c => !c.seats)`));
ok('без моделей: пеликаны, дельфины, чайки и лодки — фигурки из кода (модели из «Рыбака» не пришли)', await ev(`const S = d.sched; return !S.birds.models && S.birds.mb.visible && !S.dolphins.models && !S.gulls.models && S.gulls.spots.length >= 4 && S.gulls.code.visible && d.boats.list.every(b => !b.model)`));
await page.click('#m-play'); await frames(page, 2); await page.click('[data-a="helpok"]'); await frames(page, 2);
await page.keyboard.down('KeyW'); await ev(`d.sim(1.5)`); await page.keyboard.up('KeyW');
await frames(page, 2);
ok('без записей: играет синтез', await ev(`const s = d.sound; s.play('cash'); s.play('door_open'); s.play('upgrade'); return !s.bank && !s.L.engine_run && s.eg.gain.value > 0.005`), await ev(`return 'мотор-синтез ' + d.sound.eg.gain.value.toFixed(3) + ', записанная музыка: ' + d.sound.recMusic`));
ok('без моделей: машина едет, магазин открывается', await ev(`const v = d.car.speed; d.H.pause(); d.H.shop(); return v > 5 && d.G.state === 'shop'`), page.logs.join(' ; '));
ok('без моделей: публика концерта — фигурки из частей, свет зажигается и гаснет', await ev(`const C = d.concert, G = d.gig; d.setState('menu'); d.S.xp = 300; C.off = false; const n0 = d.people.list.length; C.start('show'); d.sim(1.5); const a = [G.here, d.people.folk, G.crowd.every(m => m.p && !m.p.asFolk), d.people.list.length - n0, G.k > 0.5].join(); C.start('none'); d.sim(0.3); C.off = true; return a === '24,false,true,24,true' && G.here === 0 && d.people.list.length === n0`), await ev(`return JSON.stringify([d.gig.here, d.people.folk, d.concert.phase, d.G.state])`) + ' ' + page.logs.join(' ; '));
ok('без моделей: краска ложится на кузов из кода — и в городе, и в гараже', await ev(`const P = d.CARS.palma, c0 = d.show.cars.palma.col; d.S.paint.palma = 'sky'; d.setCar('palma'); d.show.setLook('palma'); const a = [d.car.look.body, d.show.cars.palma.col, d.car.model]; d.S.paint.palma = 'stock'; d.setCar('palma'); d.show.setLook('palma');
  return c0 === P.body && a[0] === 0x5fb8ff && a[1] === 0x5fb8ff && a[2] === null && d.show.cars.palma.col === P.body && d.car.look.body === null`), page.logs.join(' ; '));
errs3.push(...page.logs);
await b.close();
// страж выпуска: в игру должны уйти настоящие записи, а не заглушки для проверок
const man = JSON.parse((await import('node:fs')).readFileSync(new URL('../assets/audio/manifest.json', import.meta.url), 'utf8'));
ok('звук — настоящие записи, не заглушки', !man.fake, 'в assets/audio лежат заглушки: нужны записи в art/audio/raw и python3 tools/audio.py build');
ok('звук: записи дождя, сирены, заправки и служебные реплики собраны', ['whistle', 'ticket', 'nozzle', 'pump_ding', 'stall', 'tow', 'repair', 'thunder'].every(k => man.sfx[k] && man.sfx[k].length) && ['rain', 'wet', 'siren', 'pump'].every(k => man.loops[k] && man.loops[k].end - man.loops[k].start > 3)
  && ['cop_stop', 'cop_stop2', 'cop_chase', 'cop_ticket', 'cop_run', 'gas_hello', 'gas_done', 'fix_done'].every(k => man.voice && man.voice.lines[k] && man.voice.lines[k][1] > 1.5 && man.voice.lines[k][1] < 3.2), 'звуков ' + Object.keys(man.sfx).length + ', петель ' + Object.keys(man.loops).length + ', реплик ' + Object.keys((man.voice || { lines: {} }).lines).length);
ok('звук: записи электромотора, зарядки, разъёма и сигнала «заряжено» собраны', ['ev_plug', 'ev_charged'].every(k => man.sfx[k] && man.sfx[k].length) && man.loops.ev_motor && man.loops.ev_motor.end - man.loops.ev_motor.start > 4 && man.loops.ev_charge && man.loops.ev_charge.end - man.loops.ev_charge.start > 1.2, JSON.stringify([man.sfx.ev_plug, man.sfx.ev_charged, man.loops.ev_motor, man.loops.ev_charge]));
{ const fs = await import('node:fs'), root = new URL('../', import.meta.url), names = [...fs.readFileSync(new URL('src/js/season2.js', root), 'utf8').matchAll(/img: '([a-z0-9-]+)'/g)].map(m => m[1]);
  const sw = fs.readFileSync(new URL('public/sw.js', root), 'utf8'), miss = names.filter(n => !fs.existsSync(new URL(`public/comics/${n}.webp`, root)) || !sw.includes(`"comics/${n}.webp"`) || !fs.existsSync(new URL(`assets/comics/${n}.webp`, root)));
  ok('комиксы: все 25 кадров лежат в сборке и в списке хранилища файлов (sw.js)', names.length === 25 && miss.length === 0 && fs.readdirSync(new URL('public/comics/', root)).length === 25, 'нет: ' + miss.join(', ')); }
const errs = [...errs1, ...errs2, ...errs3].filter(l => !l.includes('GPU stall'));
ok('в консоли нет ошибок', errs.length === 0, errs.slice(0, 3).join(' ; '));
const plural = (n, a, b, c) => (n % 10 === 1 && n % 100 !== 11 ? a : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? b : c);
console.log(res.join('\n')); console.log(fail ? `\nСбоев: ${fail}` : `\n${plural(res.length, 'Пройдена', 'Пройдены', 'Пройдено')} ${res.length} ${plural(res.length, 'проверка', 'проверки', 'проверок')} из ${res.length}`);
process.exit(fail ? 1 : 0);
