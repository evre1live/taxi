// ТАКСИ — Пальма-Бэй. Сборка мира, игровой цикл, состояния.
import * as THREE from 'three';
import { bakeAO } from './ao.js';
import { WET } from './geom.js';
import { Engine } from './engine.js';
import { World } from './world.js';
import { Atlas, makeTextures, glowTexture, streakTexture, TEX, U } from './gfx.js';
import { buildGround } from './ground.js';
import { makeWater } from './water.js';
import { Weather, makeRain } from './weather.js';
import { Signals } from './signals.js';
import { Police, COP } from './police.js';
import { FUEL, FINES, fuelUse, fuelCost, fuelFill, fineSum, repairPrice, DMG } from './rules.js';
import { KINDS, LINES, rateTrip, fmtRating, pickKind } from './talk.js';
import { Career, levelOf, titleOf, perks, unlocksAt, dailyBonus, makeDaily, dailyEvent, tripXp, poiOpen, DISTRICTS, LVL_MAX } from './career.js';
import { Demand, NIGHT_K, HOT_K, ZONES } from './events.js';
import VOICE_MAN from '../../assets/audio/manifest.json';
import { makeProtos } from './props.js';
import { buildStreets, buildShores, buildWet } from './street.js';
import { buildCity } from './city.js';
import { makeArt, laundromat, fishMarket, rioTheatre, buildPier, buildBridges } from './landmarks.js';
import { buildPlan } from './landmarks2.js';
import { CARS } from './vehicles.js';
import { CAM, CF, CR } from './config.js';
import { pois, VX, poiById, routeTo, poiDistance, poiTrip, parTime, queryColliders, surfaceR, nodes, edges } from './map.js';
import { People } from './people.js';
import { loadFolk, loadClips, FOLK_IDS } from './folk.js';
import { Peds } from './peds.js';
import { PlayerCar } from './car.js';
import { Traffic } from './traffic.js';
import { Orders, fmtKm } from './orders.js';
import { UI } from './ui.js';
import { Minimap } from './minimap.js';
import { RouteFx, Boats } from './fx.js';
import { DriveFx } from './drivefx.js';
import { Sound } from './audio.js';
import { Showroom } from './showroom.js';
import { Input } from './input.js';
import { S, load, save, UPG } from './save.js';
import { Autopilot } from './autopilot.js';
import { loadModels, loadModel, model, TAXI_MODEL, TRAFFIC_MODELS, MODELS, TEXQ } from './models.js';
import { attachModel, spinSites } from './sites.js';

const frame = () => new Promise(r => requestAnimationFrame(() => r()));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DAY = 430;
const QL = ['high', 'mid', 'low', 'min']; // уровни графики, от красивого к быстрому
function nightAt(t) { const x = ((t % DAY) + DAY) % DAY; const sm = k => k * k * (3 - 2 * k); if (x < 165) return 0; if (x < 215) return sm((x - 165) / 50); if (x < 380) return 1; return 1 - sm((x - 380) / 50); }

async function boot() {
  const canvas = document.getElementById('game'), root = document.getElementById('ui');
  const G = { state: 'load', ret: 'menu', time: 60, shake: 0, zoom: 1, cam: { x: 0, z: 0 }, fps: [], auto: false, speedMul: 1, enter: null };
  load();
  const career = new Career(S, save, Object.values(CARS)); career.ensureDay(); // уровень водителя и задания на сегодня
  const demand = new Demand(((Date.now() >>> 3) & 0xffff) | 1);                 // зоны спроса
  const sound = new Sound(); sound.load(); // записи звука качаются, пока строится город
  const H = {
    click: () => sound.play('click'), deny: () => sound.play('deny'),
    accept: () => { if (G.state !== 'play') return; if (orders.state === 'offer') orders.accept(); else if (G.enter) { if (G.enter.func === 'fuel') refuel(); else H[G.enter.func === 'shop' ? 'shop' : 'garage'](); } },
    play: () => {
      setState('play'); sound.start(); sound.setVol(S.set.music, S.set.sfx); sound.play('engine_start'); // сначала состояние: музыка сразу включит радио, а не тему меню
      if (!S.set.seenHelp) { S.set.seenHelp = true; save(); ui.help(input.touch || coarse); G.state = 'help'; }
      else { if (!G.tipRot && (input.touch || coarse) && innerHeight > innerWidth) { G.tipRot = true; ui.toastLater('Удобнее играть, повернув телефон горизонтально', 3.5); } dayHello(); }
    },
    helpok: () => { setState('play'); dayHello(); },
    pause: () => { if (G.state === 'play') setState('pause'); else if (G.state === 'pause') setState('play'); else if (['settings', 'shop', 'garage'].includes(G.state)) H.back(); },
    resume: () => setState('play'), menu: () => setState('menu'),
    settings: () => { G.ret = G.state === 'pause' ? 'pause' : 'menu'; setState('settings'); },
    shop: () => { if (busyCop()) return; sound.start(); G.ret = G.state === 'play' ? 'play' : 'menu'; ui.shopSel = S.car; show.show('shop', S.car); setState('shop'); },
    garage: () => { if (busyCop()) return; sound.start(); G.ret = G.state === 'play' ? 'play' : 'menu'; if (car.dents.length) ui.garSel = 'repair'; show.show('garage', S.car); show.setPart(ui.garSel); setState('garage'); }, // ремонт теперь платный — сам собой кузов не выправляется
    repair: () => { const n = car.dents.length, price = repairPrice(car.damage, n, perks(career.lvl).repair); if (!n) return; if (S.money < price) { sound.play('deny'); return; } S.money -= price; car.repair(); S.dents[S.car] = []; save(); sound.play('repair'); sound.voice('fix_done', 1, 1.6); ui.setMoney(S.money); ui.renderGarage(); },
    repairInfo: () => ({ n: car.dents.length, damage: car.damage, price: repairPrice(car.damage, car.dents.length, perks(career.lvl).repair), speed: Math.round(DMG.speed * car.damage * 100), tips: Math.round(DMG.tips * car.damage * 100) }),
    // развитие для интерфейса: уровень, шкала опыта, что откроет следующий уровень, задания дня
    career: () => { const L = career.level, D = S.daily, nx = L.lvl < LVL_MAX ? unlocksAt(L.lvl + 1, career.cars) : []; return { lvl: L.lvl, title: titleOf(L.lvl), cur: L.cur, need: L.need, k: L.k, next: nx.length ? nx.join(', ') : L.lvl < LVL_MAX ? 'премия $' + (20 + 10 * (L.lvl + 1)) : '', daily: career.off ? null : D, bonusPay: D ? dailyBonus(D) : 0 }; },
    back: () => setState(G.ret || 'menu'),
    apply: () => { save(); setState(G.ret || 'menu'); },
    shopShow: (id) => show.setCar(id), garageShow: (k) => show.setPart(k),
    buy: (id) => { const c = CARS[id]; if (S.money < c.price || S.owned.includes(id) || (c.lvl && career.lvl < c.lvl)) return; S.money -= c.price; S.owned.push(id); S.car = id; save(); sound.play('buy'); ui.setMoney(S.money); car.setModel(id, S.up[id], S.dents[id]); ui.renderShop(); ui.toast(`${c.name} — ваша!`); },
    select: (id) => { if (!S.owned.includes(id)) return; S.car = id; save(); sound.play('accept'); car.setModel(id, S.up[id], S.dents[id]); ui.renderShop(); },
    upgrade: (k) => { const lv = S.up[S.car][k]; if (lv >= 3) return; const price = UPG[k].price[lv]; if (S.money < price) { sound.play('deny'); return; } S.money -= price; S.up[S.car][k] = lv + 1; save(); sound.play('upgrade'); ui.setMoney(S.money); car.up = S.up[S.car]; car.recalc(); ui.renderGarage(); },
    setting: (k, v) => { if (k === 'rain') weather.on = v !== false; if (k === 'music' || k === 'sfx') sound.setVol(S.set.music, S.set.sfx); if (k === 'quality') applyQuality(); if (k === 'touch') { input.mode = v; ui.setTouch(input.touch || coarse, v); } save(); },
  };
  // первый выезд за день: напомнить, где смотреть задания (один раз в день, справку не перебиваем)
  const dayHello = () => { if (career.off || G.state !== 'play') return; career.ensureDay(); const D = S.daily; if (!D.told && !D.bonus) { D.told = true; save(); ui.toastLater('Задания на сегодня — в меню и на паузе', 3.4); } };
  const ui = new UI(root, H);
  const coarse = matchMedia('(pointer: coarse)').matches;
  const input = new Input(); input.mode = S.set.touch;
  input.on = { accept: H.accept, pause: H.pause, horn: () => { if (G.state === 'play') sound.play('horn'); }, mute: () => { const on = sound.toggleMusic(); ui.toast(on ? 'Музыка включена' : 'Музыка выключена', 1.4); } };
  input.bindTouch(ui.el('stickzone'), ui.el('stickknob'), ui.el('stickbase'), [[ui.el('tb-gas'), 'gas'], [ui.el('tb-brake'), 'brake'], [ui.el('tb-left'), 'left'], [ui.el('tb-right'), 'right'], [ui.el('tb-horn'), 'horn']]);
  if (coarse) ui.setTouch(true, S.set.touch);
  ui.el('hint').addEventListener('click', () => { if (G.enter) H.accept(); }); // на телефоне подсказка «Войти» — это кнопка
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !input.touch) { input.touch = true; ui.setTouch(true, S.set.touch); } }, true);

  const engine = new Engine(canvas);
  TEXQ.small = coarse || ['mid', 'low', 'min'].includes(S.set.quality);
  // модели машин грузятся, пока строится город: своя машина и поток нужны к старту, остальные такси — позже
  const firstModels = loadModels([TAXI_MODEL[S.car], ...TRAFFIC_MODELS].filter(Boolean));
  ui.loading(0.04, 'Смешиваем краски…'); await frame();
  try { const T = 'РЫНОК Неон Taxi RIO 123'; await Promise.race([Promise.all([document.fonts.load('700 40px Oswald', T), document.fonts.load('600 40px Oswald', T), document.fonts.load('400 40px Pacifico', T), document.fonts.load("700 20px 'Fira Sans'", T), document.fonts.load("800 20px 'Fira Sans'", T)]), new Promise(r => setTimeout(r, 2500))]); } catch (e) { /* шрифты не обязательны */ }
  makeTextures(); TEX.glow = glowTexture(); TEX.streak = streakTexture(); makeProtos(); WET.on = true; // с этого места огни города записываются для отражений
  const atlas = new Atlas(2048), world = new World(atlas);
  ui.loading(0.12, 'Кладём асфальт…'); await frame();
  buildGround(world);
  const A = makeArt(atlas);
  ui.loading(0.22, 'Строим мосты и причалы…'); await frame();
  const pier = buildPier(world, A); buildBridges(world);
  const { plan, shore } = buildPlan(world, A);
  ui.loading(0.36, 'Возводим кварталы…'); await frame();
  buildCity(world, { ...plan, M20: { ov: { SW: laundromat(world, A) } }, M30: { ov: { SE: fishMarket(world, A) } }, E01: { ov: { SE: rioTheatre(world, A) } } });
  ui.loading(0.6, 'Сажаем пальмы…'); await frame();
  buildStreets(world);
  const signals = new Signals(); signals.build(world); // светофоры: мачты — в общую геометрию, лампы и стоп-линии — живые сетки
  buildShores(world, { MN: pier.gaps, ME: [[28, 48], [-45.2, -30.8]], EW: [[28, 48], [-45.2, -30.8]], ...shore });
  ui.loading(0.72, 'Включаем неон…'); await frame();
  buildWet(world);
  world.finalize();
  try { G.ao = bakeAO(engine.renderer, world.group, engine.post.ok); } catch (e) { console.warn('Тени в углах не запеклись — игра идёт без них.', e && e.message); }
  engine.scene.add(world.group);
  const water = makeWater(); engine.scene.add(water);
  engine.scene.add(signals.meshes());
  // погода: дождь приходит и уходит сам; ?rain=0…1 — задать силу дождя, в настройках дождь можно выключить
  const weather = new Weather(), rainFx = makeRain(); engine.scene.add(rainFx);
  { const q = new URLSearchParams(location.search).get('rain'); if (q != null && q !== '') weather.force = clamp(+q || 0, 0, 1); }
  weather.on = S.set.rain !== false;
  ui.loading(0.82, 'Выпускаем прохожих…'); await frame();
  const people = new People(engine.scene, 230), peds = new Peds(people, world);
  ui.loading(0.86, 'Выгоняем машины из гаража…'); await frame();
  await Promise.race([firstModels, new Promise(r => setTimeout(r, 9000))]); // медленная сеть — едем на машинах из кода
  const car = new PlayerCar(engine.scene); car.setModel(S.car, S.up[S.car], S.dents[S.car]);
  const traffic = new Traffic(engine.scene, 17); traffic.signals = signals;
  // люди в машинах: таксист за рулём своей машины и водители потока
  car.driver = people.addRider(car, 0, { seed: 31337, cast: 'guy', top: 0xfff6ea, bottom: 0x3a4a6a, hair: 0x2a1c1c, skin: 0xd09a74 }); traffic.addRiders(people);
  peds.carNear = (x, z) => traffic.near(x, z, 11) || (car.speed > 1.5 && Math.hypot(car.x - x, car.z - z) < 12);
  const dfx = new DriveFx(engine.scene);
  const fx = new RouteFx(engine.scene), boats = new Boats(engine.scene, water), mini = new Minimap(ui.el('minimap'));
  ui.loading(0.92, 'Готовим автосалон…'); await frame();
  const show = new Showroom(engine); show.setCar(S.car);
  show.useModels();
  try { ui.thumbs = show.thumbs(); } catch (e) { console.warn('миниатюры', e); }
  // остальные такси (и всё, что не успело к старту) подставляются, когда придут
  const lateCars = loadModels(Object.keys(MODELS).filter(id => MODELS[id].kind !== 'prop' && MODELS[id].kind !== 'folk')).then(() => {
    if (TAXI_MODEL[S.car] && car.model !== TAXI_MODEL[S.car] && model(TAXI_MODEL[S.car])) car.setModel(S.car, S.up[S.car], S.dents[S.car]);
    if (show.useModels()) { try { ui.thumbs = show.thumbs(); if (G.state === 'shop') ui.renderShop(); } catch (e) { console.warn('миниатюры', e); } }
  });
  // знаковые места: модели зданий встают на свои места по мере загрузки, ближние к машине — первыми (по две сразу);
  // тени в углах после этого снимаются заново — у модели другие очертания, чем у заглушки
  const reAO = () => { clearTimeout(G.aoT); G.aoT = setTimeout(() => { if (!G.ao) return; try { const old = G.ao, t0 = performance.now(); G.ao = bakeAO(engine.renderer, world.group, engine.post.ok); G.aoN = (G.aoN || 1) + 1; G.aoAt = performance.now(); G.aoMs = G.aoAt - t0; if (old.rt) old.rt.dispose(); } catch (e) { console.warn('Тени в углах не пересняты.', e && e.message); } }, Math.max(250, 4000 - (performance.now() - (G.aoAt || -1e9)))); }; // не чаще раза в четыре секунды: на медленной сети модели приходят по одной
  const siteQ = [...world.sites].sort((a, b) => Math.hypot(a.x - car.x, a.z - car.z) - Math.hypot(b.x - car.x, b.z - car.z));
  const siteRun = async () => { for (let S; (S = siteQ.shift());) { if (attachModel(world, S, await loadModel(S.id))) reAO(); } };
  // люди-модели: сетки и движения приходят после старта; до тех пор (и на самой слабой графике) люди — фигурки из частей.
  // ?folk=0 — оставить фигурки
  const folkLoad = new URLSearchParams(location.search).get('folk') === '0' ? Promise.resolve() :
    Promise.all([loadClips(), ...FOLK_IDS.map(id => loadFolk(id, TEXQ.small, 160))]).then(([ok, ...types]) => { if (ok) people.setFolk(types); });
  Promise.all([lateCars, siteRun(), siteRun(), folkLoad]).then(() => { G.modelsDone = true; });
  const orders = new Orders(people, car, {
    onState: (st) => { if (st === 'offer') ui.showOffer(orders.offer, fmtKm(orders.offer.len)); else ui.hideOffer(); if (st === 'free') ui.hideDone(); },
    onPay: (r) => { // опыт за поездку, задания дня, новые уровни — и только потом карточка итога
      const g = career.trip(r); r.xp = g.xp; r.levels = g.levels; G.lastCareer = g;
      ui.showDone(r); ui.setMoney(S.money);
      for (const t of g.tasks) ui.toastLater(`Задание выполнено: ${t.text.charAt(0).toLowerCase() + t.text.slice(1)} · +$${t.pay}`, 3.4, 'good');
      if (g.all) ui.toastLater(`Все задания дня выполнены! +$${g.all.pay}${g.all.streak > 1 ? ' · дней подряд: ' + g.all.streak : ''}`, 3.8, 'good');
      for (const L of g.levels) ui.toastLater(`Уровень ${L.lvl} · ${L.title}${L.unlocks.length ? '. Открыто: ' + L.unlocks.join(', ') : ''}`, 4.6, 'good');
      if (g.levels.length) sound.play('buy'); else if (g.tasks.length || g.all) sound.play('upgrade');
    },
    onToast: (t, cls) => ui.toast(t, cls ? 3.2 : 2.6, cls), sfx: (n) => sound.play(n),
    onSay: (l) => { ui.say(l.text, 2.6 + l.text.length * 0.035); sound.voice(l.id); }, // реплика пассажира: облачко над машиной и голос
  });
  orders.demand = demand;
  // с какой стороны экрана источник звука: −1 слева … 1 справа
  const panOf = (x, z) => { const e = engine.camera.matrixWorld.elements; return clamp(((x - car.x) * e[0] + (z - car.z) * e[2]) / 30, -0.85, 0.85); };
  // полиция: видит нарушения, требует остановиться, штрафует, гонится
  const police = new Police({ car, traffic, people, signals, S, hooks: {
    onState: (st) => { if (st === 'stop') sound.voice(Math.random() < 0.5 ? 'cop_stop' : 'cop_stop2'); else if (st === 'chase') sound.voice('cop_chase'); }, // что делать, говорит плашка вверху экрана
    onFine: (r) => { career.fine(); if (orders.order) orders.order.fined = true; ui.setMoney(S.money); save(); sound.play('ticket'); sound.voice(r.ran ? 'cop_run' : 'cop_ticket'); ui.toast(`Штраф $${r.sum}: ${r.text}${r.ran ? ' · за попытку скрыться ×2' : ''}`, 4.4, 'bad'); },
    onEscape: () => { save(); ui.toast('Оторвались от погони', 3, 'good'); },
    onWhistle: (p) => sound.play('whistle', 1, panOf(p.x, p.z)),
  } });
  peds.signals = signals;
  const busyCop = () => { if (police.state === 'calm') return false; ui.toast('Сначала разберитесь с полицией', 2, 'bad'); return true; };
  peds.onScare = (p, d) => { if (d < 2.4) { sound.play('eh', 1, p && p.x != null ? panOf(p.x, p.z) : 0); orders.scare(); police.report('ped'); } };
  // топливо: доля бака, заправка у колонки, буксир при пустом баке
  const fuelStops = pois.filter(p => p.func === 'fuel');
  const fuelK = () => S.fuel[S.car] / CARS[S.car].tank, fuelStopsXZ = fuelStops.map(p => p.stop), copCars = traffic.cars.filter(c => c.cop);
  function refuel() {
    if (G.fueling || G.state !== 'play' || busyCop()) return;
    const E = CARS[S.car], have = S.fuel[S.car], pk = perks(career.lvl).fuel, lit = fuelFill(have, E.tank, S.money, pk);
    if (E.tank - have < 0.5) { ui.toast('Бак полон', 1.6); return; }
    if (lit < 1) { sound.play('deny'); ui.toast('Не хватает денег на бензин', 2.4, 'bad'); return; }
    G.fueling = { from: have, to: have + lit, t: 0, dur: Math.max(1.3, lit / FUEL.rate), cost: fuelCost(lit, pk) };
    sound.play('nozzle'); sound.pump(true); sound.voice('gas_hello');
  }
  function tow() {
    let best = null; for (const p of fuelStops) { const d = Math.hypot(p.stop.x - car.x, p.stop.z - car.z); if (!best || d < best.d) best = { p, d }; }
    if (orders.state === 'ride' || orders.state === 'toPickup') orders.fail('Заказ сорван: кончился бензин', orders.state === 'ride' ? 1 : 2);
    police.reset();
    const cost = Math.min(Math.max(0, S.money), FUEL.tow), E = CARS[S.car], st = best.p.stop;
    S.money -= cost; S.fuel[S.car] = Math.max(S.fuel[S.car], E.tank * FUEL.towShare); S.stats.tows = (S.stats.tows || 0) + 1; save();
    car.place(st.x, st.z, st.ang); car.noFuel = false; G.cam.x = car.x; G.cam.z = car.z; G.dryT = 0; G.towed = (G.towed || 0) + 1;
    ui.setMoney(S.money); sound.play('tow'); ui.toast(cost ? `Буксир до заправки: −$${cost}` : 'Буксир до заправки — в долг', 3.8, 'bad');
  }
  { const st = poiById('laundry').stop; car.place(st.x - 2.5, st.z, st.ang); } // старт у прачечной «Фламинго»
  G.cam.x = car.x; G.cam.z = car.z;

  function applyQuality() {
    let q = S.set.quality; if (q === 'auto') q = G.autoQ || (coarse ? 'mid' : 'high');
    people.folkOk = q !== 'min'; people.folkShadow = q !== 'low'; // на самой слабой графике люди остаются фигурками из частей, на слабой — модели без теней
    if (engine.quality !== q) { engine.setQuality(q); if (G.nightInit) { world.setNight(engine.night); car.setNight(engine.night); signals.setNight(engine.night); } } // яркость огней зависит от того, включена ли обработка кадра
  }
  applyQuality();
  engine.onPostLost = () => { if (G.nightInit) { world.setNight(engine.night); car.setNight(engine.night); signals.setNight(engine.night); } console.warn('Обработка кадра выключена: видеокарта не поддерживает нужные буферы.'); };
  function setState(st) {
    G.state = st; engine.shadowDirty = true;
    sound.setScene(st === 'play' || st === 'help' || st === 'pause' || (st === 'settings' && G.ret === 'pause') ? 'drive' : 'menu');
    ui.screen(st === 'play' ? null : st === 'settings' ? 'set' : st);
    input.enabled = st === 'play';
    sound.pause(st !== 'play');
    engine.viewport = null;
    if (st === 'menu') { ui.renderMenu(); police.reset(); if (G.fueling) { G.fueling = null; sound.pump(false); } }
    if (st !== 'play') sound.siren(0);
    if (st === 'pause') ui.pauseInfo(orders.order && orders.state !== 'done' ? orders.order : null, orders.state === 'ride' ? 'До цели ' + fmtKm(orders.remain) : orders.state === 'toPickup' ? 'До пассажира ' + fmtKm(orders.remain) : '');
    engine.updateFrustum();
  }
  addEventListener('resize', () => { engine.resize(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') setState('pause'); });

  const pilot = new Autopilot(car, orders, traffic); pilot.signals = signals; pilot.police = police;
  const prj = { x: 0, y: 0 }, HOLD = { thr: 0, steer: 0, hand: true, abs: null };
  let last = performance.now(), acc = 0, shownStatus = '';
  // один шаг мира
  function step(dt) {
    const st = G.state, live = st === 'play' || st === 'menu' || st === 'help';
    if (live) {
      G.time += dt; U.uTime.value = G.time;
      signals.update(dt);
      weather.update(dt); car.wet = weather.wet; orders.rain = weather.rain > 0.3; people.rain = weather.rain; // дождь: дорога скользкая, тариф выше, прохожие под зонтами
      boats.update(dt); traffic.update(dt, car, peds); peds.update(dt, st === 'play' ? car : null);
    }
    if (st === 'play') {
      // ночной тариф и зоны спроса
      orders.night = (G.forceNight != null ? G.forceNight : nightAt(G.time)) > 0.6; demand.update(dt, career.lvl);
      // мало топлива и нет заказа — маршрут к ближайшей заправке (автопилот из проверок едет заправляться раньше)
      const fk = fuelK(), os0 = orders.state;
      if (fk < (G.auto ? 0.3 : FUEL.low) && (os0 === 'free' || os0 === 'offer') && !G.fueling) {
        G.navT = (G.navT || 0) - dt;
        if (G.navT <= 0 || !G.nav) { G.navT = 0.4; let best = null; for (const p of fuelStops) { const r = routeTo(car.x, car.z, Math.sin(car.a), Math.cos(car.a), p); if (!best || r.len < best.route.len) best = { poi: p, route: r }; } G.nav = best; }
      } else G.nav = null;
      pilot.nav = G.nav ? G.nav.route : null;
      if (G.fueling) car.update(dt, HOLD, traffic.dyn); // колонка работает — стоим на ручнике
      else if (G.auto) { if (orders.state === 'offer' && fk > 0.22) orders.accept(); car.update(dt, pilot.input(dt), traffic.dyn); }
      else car.update(dt, input.poll(), traffic.dyn);
      orders.update(dt);
      police.update(dt);
      if (car.impact > 2.2) { const k = clamp(car.impact / 9, 0.15, 1); sound.play('crash', k); G.shake = Math.max(G.shake, k * 0.5); if (car.hit) dfx.sparks(car.hit.x, car.hit.z, car.hit.nx, car.hit.nz, k); if (car.impact > 3.2) { orders.crash(car.impact); if (car.impactTag === 'car') police.report('crash'); } }
      for (const e of car.events) { if (e.t === 'curb') { sound.play('curb', clamp(e.v / 10, 0.3, 1)); if (e.v > 4.5) orders.jolt(e.v); } else if (e.t === 'rescue') { sound.play('splash'); ui.toast('Машину вытащили на дорогу'); } else if (e.t === 'dent') { S.dents[S.car] = car.dents.map(q => ({ x: q.x, z: q.z, nx: q.nx, nz: q.nz, depth: q.depth })); save(); if (car.damage > 0.6 && !G.dmgTold) { G.dmgTold = true; ui.toast('Машина побита: едет медленнее, чаевых меньше. Ремонт — в гараже', 4, 'bad'); } } } car.events.length = 0;
      // топливо: уходит с дорогой и газом; кончилось — машина глохнет, а встала — её увозит буксир
      { const E = CARS[S.car]; let f = S.fuel[S.car];
        if (G.fueling) { const F = G.fueling; F.t += dt; const k = Math.min(1, F.t / F.dur); f = S.fuel[S.car] = F.from + (F.to - F.from) * k;
          if (k >= 1) { G.fueling = null; S.money -= F.cost; ui.setMoney(S.money); save(); sound.pump(false); sound.play('pump_ding'); sound.voice('gas_done'); ui.toast(`Залито ${Math.round(F.to - F.from)} л · −$${F.cost}`, 2.8, 'good'); } }
        else if (f > 0) { f = S.fuel[S.car] = Math.max(0, f - fuelUse(car.speed * dt, car.inThr, E.tank, E.range));
          if (f <= 0) { sound.play('stall'); ui.toast('Бак пуст!', 3, 'bad'); G.dryT = 0; }
          else if (f / E.tank < FUEL.low && !G.lowTold) { G.lowTold = true; ui.toast('Мало топлива — заправка отмечена на карте', 3.6, 'bad'); } }
        if (f / E.tank > FUEL.low + 0.05) G.lowTold = false;
        car.noFuel = f <= 0;
        if (car.noFuel) { G.dryT = (G.dryT || 0) + (car.speed < 0.5 ? dt : 0); if (G.dryT > 2.2 && orders.state !== 'boarding' && orders.state !== 'alight') tow(); }
        G.fuelSave = (G.fuelSave || 0) + dt; if (G.fuelSave > 6) { G.fuelSave = 0; save(); } }
      // у какого места стоим: салон и гараж — без заказа, колонка — в любой момент, кроме посадки и высадки
      G.enter = null;
      if (car.speed < 0.8 && !G.fueling) { const os = orders.state; for (const p of pois) if (p.func && orders.inZone(p) && (p.func === 'fuel' ? os !== 'boarding' && os !== 'alight' : os === 'free' || os === 'offer')) G.enter = p; }
      if (G.auto && G.enter && G.enter.func === 'fuel' && fuelK() < 0.85 && S.money >= 4) refuel();
      for (const e of traffic.events) { const d = Math.hypot(e.x - car.x, e.z - car.z); if (d < 45) sound.play('honk', clamp(1 - d / 50, 0.1, 1), panOf(e.x, e.z)); } traffic.events.length = 0;
    } else if (st === 'menu' || st === 'help') { car.update(dt, { thr: 0, steer: 0, hand: true, abs: null }, traffic.dyn); traffic.events.length = 0; car.events.length = 0; }
    people.update(dt);
    // камера
    const sf = clamp(car.speed / 18, 0, 1), fxv = Math.sin(car.a), fzv = Math.cos(car.a);
    let tx = car.x + fxv * clamp(car.vf * 0.5, -2.5, 8), tz = car.z + fzv * clamp(car.vf * 0.5, -2.5, 8), zm = S.set.zoom / (1 + 0.24 * sf);
    if (st === 'menu') { const port = engine.height > engine.width; tx = car.x + (port ? CF.x * -9 : CR.x * -9 + CF.x * 1.5); tz = car.z + (port ? CF.z * -9 : CR.z * -9 + CF.z * 1.5); zm = 1.08; }
    if (G.camAt) { tx = G.camAt.x; tz = G.camAt.z; if (G.camAt.zoom) zm = G.camAt.zoom; } // для проверок и снимков: камера смотрит в заданную точку, машина остаётся где была
    const k = 1 - Math.exp(-dt * (st === 'play' ? 4.2 : 3)); G.cam.x += (tx - G.cam.x) * k; G.cam.z += (tz - G.cam.z) * k; G.zoom += (zm - G.zoom) * (1 - Math.exp(-dt * 2.2));
    G.shake *= Math.exp(-dt * 7);
  }
  function loop(now) {
    requestAnimationFrame(loop);
    let dt = Math.min(0.05, (now - last) / 1000); last = now; if (dt <= 0) return;
    if (G.fixedDt) dt = G.fixedDt;
    const st = G.state;
    ui.tick(dt);
    if (st === 'shop' || st === 'garage') { sound.ambient(st === 'garage' ? 1 : 0.35, 0, st, weather.rain); show.update(dt); show.render(); window.__frames = (window.__frames || 0) + 1; return; }
    const n = G.steps || 1; for (let i = 0; i < n; i++) step(dt);
    if (st === 'play') { sound.engine(car.speed / car.P.vmax, G.auto ? 0.5 : input.abs ? input.abs.mag : (Math.abs(car.speed) < 1 || input.thr * car.speed > 0 ? Math.abs(input.thr) : 0), car.skid, true); hud(dt); }
    if (st !== 'load') sound.tick();
    const ng = G.forceNight != null ? G.forceNight : nightAt(G.time);
    // море слышно, когда вода рядом: считаем долю воды вокруг машины три раза в секунду
    G.seaT = (G.seaT || 0) - dt;
    if (G.seaT <= 0) { G.seaT = 0.33; let w = 0; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, cx = Math.cos(a), sz = Math.sin(a); if (surfaceR(car.x + cx * 15, car.z + sz * 15) === 'water') w += 1.5; if (surfaceR(car.x + cx * 30, car.z + sz * 30) === 'water') w += 1; } G.seaK = Math.min(1, w / 8); }
    if (st !== 'load') sound.ambient(ng, G.seaK || 0, 'city', weather.rain);
    if (Math.abs(ng - engine.night) > 0.002 || !G.nightInit) { G.nightInit = true; engine.setNight(ng); world.setNight(ng); car.setNight(ng); signals.setNight(ng); }
    // дождь: свет тускнеет и холоднеет, асфальт сильнее отражает огни
    if (engine.setWeather(weather.rain) || Math.abs(weather.wet - (G.wetShown || 0)) > 0.01) { G.wetShown = weather.wet; world.setNight(engine.night); }
    rainFx.visible = weather.rain > 0.02; if (rainFx.visible) { const u = rainFx.material.uniforms; u.uAspect.value = engine.aspect; u.uLayers.value = engine.quality === 'min' ? 1 : engine.quality === 'low' ? 2 : 3; }
    // лужи: на слабой графике — только потемнение и блеск; с обработкой кадра — отражения (на высокой — и на всей мокрой дороге)
    U.uWetQ.value = engine.quality === 'min' || engine.quality === 'low' ? 0 : !(engine.post.on && engine.post.depthOk) ? 1 : engine.quality === 'high' ? 3 : 2;
    for (const e of weather.events) { if (e === 'thunder') { if (st === 'play' || st === 'menu') sound.play('thunder', 0.35 + Math.random() * 0.65, Math.random() * 1.4 - 0.7); } else if (st === 'play') ui.toast(e === 'start' ? 'Пошёл дождь: дорога скользкая, тариф +25%' : 'Дождь кончился', 3.2); } weather.events.length = 0;
    // зона спроса открылась — сказать игроку, где и насколько дороже
    for (const e of demand.events) if (e.t === 'start' && st === 'play') { ui.toastLater(`Высокий спрос ${e.zone.name}: тариф ×${String(e.zone.k).replace('.', ',')}`, 4, 'good'); sound.play('offer'); } demand.events.length = 0;
    if (st === 'play') { const pc = police.pursuer; sound.siren(pc ? clamp(1.2 - police.dist / 90, 0.18, 1) : 0, pc ? panOf(pc.x, pc.z) : 0); sound.wetRoad(weather.wet * clamp((car.speed - 2) / 11, 0, 1) * (car.onWalk ? 0.3 : 1)); } else sound.wetRoad(0);
    if (st === 'settings') { const r = ui.previewRect(); engine.viewport = r; engine.updateFrustum(); G.zoom = S.set.zoom; G.cam.x = car.x; G.cam.z = car.z; }
    const shx = G.shake > 0.003 ? (Math.sin(now * 0.071) + Math.sin(now * 0.113)) * G.shake * 0.5 : 0;
    engine.look(G.cam.x + shx, G.cam.z + shx * 0.6, G.zoom);
    dfx.update(st === 'play' ? dt * n : 0, car, engine, ng, st === 'play', weather.wet);
    if (st !== 'pause') spinSites(world, dt * n, G.cam.x, G.cam.z);
    { const nav = st === 'play' && !orders.route && G.nav ? G.nav : null, zp = orders.target() || (nav ? nav.poi : null);
      if (zp !== G.zoneP) { G.zoneP = zp; fx.setZone(zp); }
      if (!!nav !== !!G.navShown) { G.navShown = !!nav; fx.mat.color.setHex(nav ? 0xffc24a : 0x62eeae); } // дорога к заправке — янтарные стрелки
      fx.update(dt * n, st === 'play' ? (orders.route || (nav && nav.route)) : null, S.set.arrows && (orders.state === 'toPickup' || orders.state === 'ride' || !!nav), G.time); }
    if (st === 'settings') { engine.renderer.setScissorTest(false); engine.renderer.setViewport(0, 0, engine.width, engine.height); engine.renderer.setClearColor(0x34142c, 1); engine.renderer.clear(); engine.renderer.setClearColor(0x157f78, 1); }
    people.draw(G.cam.x, G.cam.z, Math.hypot(engine.halfW, engine.halfH / Math.sin(CAM.pitch)) + 6);
    engine.render();
    window.__frames = (window.__frames || 0) + 1;
    // автоподбор качества
    if (st === 'play' && S.set.quality === 'auto' && !G.fixedDt) {
      if (G.fpsSkip > 0) G.fpsSkip--; else G.fps.push(dt);
      if (G.fps.length >= 110) { const avg = G.fps.reduce((a, b) => a + b, 0) / G.fps.length; G.fps.length = 0; const i = QL.indexOf(engine.quality); if (avg > 0.0275 && i < QL.length - 1) { G.autoQ = QL[i + 1]; G.fpsSkip = 50; applyQuality(); } }
    }
    acc += dt; if (acc > 0.05 && (st === 'play' || st === 'pause')) { acc = 0; const t = orders.target(); mini.draw(car, orders.route, orders.state === 'toPickup' && t ? t.stop : null, orders.state === 'ride' && t ? t.stop : null, S.set.mapRot, G.time, { fuel: fuelStopsXZ, low: fuelK() < FUEL.low, cops: copCars, nav: G.nav && !orders.route ? G.nav.route : null, zone: demand.zone }); }
  }
  function hud() {
    const os = orders.state, o = orders.order;
    let text = 'Свободен', sub = '';
    if (os === 'free') { // свободен: уровень и рейтинг; пока открыта зона спроса — она и сколько ей осталось
      const Z = demand.zone;
      if (Z) { const left = Math.max(0, Math.ceil(Z.left)); sub = `<span class="dm">Спрос ×${String(Z.k).replace('.', ',')}</span> ${Z.short} · <b>${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</b>`; }
      else sub = `<span class="lv">Ур. ${career.lvl}</span>${S.stats.rated > 0 ? ` · <span class="rt">★ ${fmtRating(S.stats.rating)}</span>` : ' · ' + titleOf(career.lvl)}`;
    }
    if (os === 'toPickup') { text = 'К пассажиру'; sub = `${o.from.short} · <b>${fmtKm(orders.remain)}</b>`; }
    else if (os === 'boarding') text = 'Посадка';
    else if (os === 'ride') {
      text = KINDS[o.kind] && KINDS[o.kind].name ? KINDS[o.kind].name : 'В пути';
      const five = (cls, n, tip) => `<span class="${cls}" title="${tip}">${[0, 1, 2, 3, 4].map(i => `<i class="${i < n ? '' : 'off'}"></i>`).join('')}</span>`;
      let tail;
      if (o.kind === 'rush') { const left = Math.ceil(o.par - o.time), a = Math.abs(left); tail = `<span class="clock${left < 0 ? ' late' : ''}" title="Осталось времени">${left < 0 ? '−' : ''}${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}</span>`; }
      else if (o.kind === 'fragile') tail = five('cargo', o.cargo, 'Груз цел');
      else { const late = o.kind === 'tourist' ? 0 : Math.max(0, o.time - o.par) / o.par, soft = o.kind === 'tourist' || o.kind === 'vip' ? 0.12 * o.jolts : 0;
        const kk = (o.kind === 'vip' && o.crashes ? 0 : Math.max(0, 1 - 0.25 * o.crashes - 0.1 * o.scares - soft)) * (0.3 + 0.7 * Math.max(0, 1 - late)); tail = five('tips', Math.round(kk * 5), 'Чаевые'); }
      sub = `${o.to.short} · <b>${fmtKm(orders.remain)}</b>${tail}`;
    } else if (os === 'alight' || (os === 'done' && !orders.paid)) text = 'Высадка';
    const key = text + '|' + sub;
    if (key !== shownStatus) { shownStatus = key; ui.setStatus(text, sub); }
    if (os === 'offer') ui.offerTime(1 - orders.t / 14);
    // топливо, полиция
    const fk = fuelK(); ui.setFuel(fk, fk < FUEL.low);
    ui.setCop(police.state !== 'calm' ? 'hot' : police.eye ? 'near' : '');
    if (police.state === 'stop') ui.wanted('Полиция: остановитесь!', 1 - police.t / COP.stop);
    else if (police.state === 'chase') ui.wanted(police.t < 3.2 ? 'Погоня! Остановитесь или оторвитесь' : `Погоня · до отрыва ${Math.max(0, Math.ceil((COP.far - police.route) / 5) * 5)} м`, 1 - clamp(police.route / COP.far, 0, 1));
    else ui.wanted(null);
    // вход в автосалон и гараж, заправка у колонки (место считает шаг мира)
    const en = G.enter, tch = input.touch || coarse;
    if (G.fueling) ui.hint(`Заправка… <kbd>${Math.round(S.fuel[S.car])} л</kbd>`);
    else if (en && en.func === 'fuel' && os !== 'offer') { const E = CARS[S.car], pk = perks(career.lvl).fuel, lit = fuelFill(S.fuel[S.car], E.tank, S.money, pk), full = E.tank - S.fuel[S.car] < 0.5;
      ui.hint(full ? 'Бак полон' : lit < 1 ? 'Не хватает денег на бензин' : tch ? `Заправить: <kbd>$${fuelCost(lit, pk)}</kbd>` : `<kbd>E</kbd> — заправить: $${fuelCost(lit, pk)}`); }
    else if (en && os !== 'offer') ui.hint(tch ? `Войти: <kbd>${en.name}</kbd>` : `<kbd>E</kbd> — войти: ${en.name}`); else ui.hint(null);
    // маркеры
    const tg = orders.target();
    if (tg && (os === 'toPickup' || os === 'ride')) {
      const wx = os === 'toPickup' ? tg.wait.x : tg.stop.x, wz = os === 'toPickup' ? tg.wait.z : tg.stop.z;
      engine.project(wx, os === 'toPickup' ? 2.7 : 2.9, wz, prj);
      const m = 44 * ui.hs + 14, W = engine.width, Hh = engine.height;
      if (prj.x < m || prj.x > W - m || prj.y < m + 70 * ui.hs || prj.y > Hh - m) {
        const cx = W / 2, cy = Hh / 2, dx = prj.x - cx, dy = prj.y - cy, f = Math.max(Math.abs(dx) / (cx - m), Math.abs(dy) / (cy - m - 30 * ui.hs));
        ui.mark('t', 'arrow', cx + dx / f, cy + dy / f, Math.atan2(dx, -dy), false);
      } else ui.mark('t', os === 'toPickup' ? 'person' : 'dest', prj.x, prj.y, 0, true);
    } else ui.mark('t', null);
    // зона спроса: значок над каждым её адресом, пока он в кадре (когда везёшь пассажира — не до того)
    { const Z = demand.zone, show = Z && (os === 'free' || os === 'offer');
      for (let i = 0; i < 5; i++) { const id = show && Z.pois[i]; if (!id) { ui.mark('z' + i, null); continue; } const P = poiById(id);
        engine.project(P.wait.x, 3.4, P.wait.z, prj); const m = 40 * ui.hs;
        if (prj.x < m || prj.x > engine.width - m || prj.y < m + 60 * ui.hs || prj.y > engine.height - m) ui.mark('z' + i, null); else ui.mark('z' + i, 'hot', prj.x, prj.y, 0, true); } }
    // облачко с репликой держится над машиной
    if (ui.sayT > 0) { engine.project(car.x, 2.5, car.z, prj); ui.sayAt(clamp(prj.x, 120 * ui.hs, engine.width - 120 * ui.hs), Math.max(prj.y, 150 * ui.hs)); }
  }

  // быстрый прогон без отрисовки: возвращает журнал смен состояний заказа
  const sim = (sec, dt = 1 / 30, every = 0) => {
    const log = []; let last = orders.state, lx = car.x, lz = car.z, still = 0; const n = Math.round(sec / dt);
    for (let i = 0; i < n; i++) {
      step(dt);
      if (orders.state !== last) { last = orders.state; const o = orders.order || orders.offer; log.push(`t=${G.time.toFixed(0)} ${last}${o ? ' ' + o.from.id + '→' + o.to.id : ''} авто(${car.x.toFixed(1)},${car.z.toFixed(1)}) ост.${Math.round(orders.remain || 0)} $${S.money}${last === 'done' && orders.result ? ' тариф ' + orders.result.fare + ' чай ' + orders.result.tip : ''}`); }
      if (every && i % Math.round(every / dt) === 0) log.push(`   · t=${G.time.toFixed(0)} ${orders.state} авто(${car.x.toFixed(1)},${car.z.toFixed(1)}) a=${car.a.toFixed(2)} v=${car.vf.toFixed(1)} ост.${Math.round(orders.remain || 0)} блок=${car.locked ? 1 : 0}`);
      if (i % 30 === 29) { const mv = Math.hypot(car.x - lx, car.z - lz); lx = car.x; lz = car.z; if (mv < 0.3 && (last === 'toPickup' || last === 'ride')) { still++; if (still === 8 || still === 30) log.push(`   стоит ${still}с: авто(${car.x.toFixed(1)},${car.z.toFixed(1)}) курс ${car.a.toFixed(2)} ост.${Math.round(orders.remain || 0)}`); } else still = 0; }
    }
    return log;
  };
  // заказ и телепорт для проверок
  const dbgOrder = (from, to, n = 1, lug = false, kind = 'normal') => { const f = poiById(from), t = poiById(to), len = poiDistance(f, t), K = KINDS[kind]; if (orders.state !== 'free') orders.cancel(); const sig = poiTrip(f, t).sig; orders.offer = { from: f, to: t, len, n, lug: lug || !!K.lug, kind, sig, fare: Math.round((5 + 12.5 * len * 0.0025) * (1 + 0.2 * (n - 1)) * (K.fareK || 1)), par: parTime(len, sig) * (K.parK || 1) }; orders.set('offer'); };
  const dbgTp = (id, back = 0) => { const st = poiById(id).stop; const ax = st.kind === 'h' ? 1 : 0, az = st.kind === 'h' ? 0 : 1; let a = st.ang; car.place(st.x - Math.sin(a) * back, st.z - Math.cos(a) * back, a); G.cam.x = car.x; G.cam.z = car.z; void ax; void az; };
  const dbgRide = (from, to, n = 1, lug = false, kind = 'normal') => { dbgOrder(from, to, n, lug, kind); orders.accept(); for (const p of orders.pax) { p.inCar = true; p.vis = false; p.dirty = true; } orders.set('ride'); orders.routeT = 0; orders.order.helloT = 0.6; orders.order.r0 = 0; };
  window.__dbg = { career, demand, levelOf, titleOf, perks, unlocksAt, makeDaily, dailyEvent, dailyBonus, tripXp, poiOpen, DISTRICTS, ZONES, NIGHT_K, HOT_K, nodes, edges, signals, police, COP, FUEL, FINES, fineSum, fuelK, refuel, tow, repairPrice, CARS, KINDS, LINES, rateTrip, pickKind, voiceMan: VOICE_MAN.voice, U, dfx, model, MODELS, G, engine, world, car, orders, traffic, peds, people, ui, S, show, sound, input, H, THREE, setState, sim, pilot, pois, poiById, order: dbgOrder, tp: dbgTp, ride: dbgRide, routeTo, queryColliders, surfaceR, look: (x, z, zm = 1) => { car.place(x, z, car.a); G.cam.x = x; G.cam.z = z; G.zoom = zm; }, night: (n) => { G.forceNight = n; }, weather, rain: (v) => { weather.force = v; if (v != null) { weather.rain = v; weather.wet = v > 0 ? 1 : 0; U.uRain.value = v; U.uWet.value = weather.wet; car.wet = weather.wet; orders.rain = v > 0.3; people.rain = v; } } };
  ui.loading(1, 'Поехали!'); await frame();
  setState('menu');
  requestAnimationFrame(loop);
}
boot().catch(e => {
  console.error(e);
  const t = document.getElementById('l-txt'), m = String(e && e.message ? e.message : e);
  if (t) t.textContent = /webgl/i.test(m) ? 'Браузер не дал включить 3D-графику (WebGL). Обновите браузер или откройте игру в другом.' : 'Не удалось запустить игру: ' + m;
});
void CAM;
