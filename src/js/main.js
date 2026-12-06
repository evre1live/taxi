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
import { KINDS, LINES, rateTrip, fmtRating, pickKind } from './talk.js';
import VOICE_MAN from '../../assets/audio/manifest.json';
import { makeProtos } from './props.js';
import { buildStreets, buildShores, buildWet } from './street.js';
import { buildCity } from './city.js';
import { makeArt, laundromat, fishMarket, rioTheatre, buildPier, buildBridges } from './landmarks.js';
import { buildPlan } from './landmarks2.js';
import { CARS } from './vehicles.js';
import { CAM, CF, CR } from './config.js';
import { pois, VX, poiById, routeTo, poiDistance, queryColliders, surfaceR } from './map.js';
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
  const sound = new Sound(); sound.load(); // записи звука качаются, пока строится город
  const H = {
    click: () => sound.play('click'), deny: () => sound.play('deny'),
    accept: () => { if (G.state !== 'play') return; if (orders.state === 'offer') orders.accept(); else if (G.enter) { H[G.enter.func === 'shop' ? 'shop' : 'garage'](); } },
    play: () => {
      setState('play'); sound.start(); sound.setVol(S.set.music, S.set.sfx); sound.play('engine_start'); // сначала состояние: музыка сразу включит радио, а не тему меню
      if (!S.set.seenHelp) { S.set.seenHelp = true; save(); ui.help(input.touch || coarse); G.state = 'help'; }
      else if (!G.tipRot && (input.touch || coarse) && innerHeight > innerWidth) { G.tipRot = true; ui.toast('Удобнее играть, повернув телефон горизонтально', 3.5); }
    },
    helpok: () => setState('play'),
    pause: () => { if (G.state === 'play') setState('pause'); else if (G.state === 'pause') setState('play'); else if (['settings', 'shop', 'garage'].includes(G.state)) H.back(); },
    resume: () => setState('play'), menu: () => setState('menu'),
    settings: () => { G.ret = G.state === 'pause' ? 'pause' : 'menu'; setState('settings'); },
    shop: () => { sound.start(); G.ret = G.state === 'play' ? 'play' : 'menu'; ui.shopSel = S.car; show.show('shop', S.car); setState('shop'); },
    garage: () => { sound.start(); G.ret = G.state === 'play' ? 'play' : 'menu'; const fixed = car.repair(); show.show('garage', S.car); setState('garage'); if (fixed) ui.toast('Вмятины выправили', 2.2); },
    back: () => setState(G.ret || 'menu'),
    apply: () => { save(); setState(G.ret || 'menu'); },
    shopShow: (id) => show.setCar(id), garageShow: (k) => show.setPart(k),
    buy: (id) => { const c = CARS[id]; if (S.money < c.price || S.owned.includes(id)) return; S.money -= c.price; S.owned.push(id); S.car = id; save(); sound.play('buy'); ui.setMoney(S.money); car.setModel(id, S.up[id]); ui.renderShop(); ui.toast(`${c.name} — ваша!`); },
    select: (id) => { if (!S.owned.includes(id)) return; S.car = id; save(); sound.play('accept'); car.setModel(id, S.up[id]); ui.renderShop(); },
    upgrade: (k) => { const lv = S.up[S.car][k]; if (lv >= 3) return; const price = UPG[k].price[lv]; if (S.money < price) { sound.play('deny'); return; } S.money -= price; S.up[S.car][k] = lv + 1; save(); sound.play('upgrade'); ui.setMoney(S.money); car.up = S.up[S.car]; car.recalc(); ui.renderGarage(); },
    setting: (k, v) => { if (k === 'rain') weather.on = v !== false; if (k === 'music' || k === 'sfx') sound.setVol(S.set.music, S.set.sfx); if (k === 'quality') applyQuality(); if (k === 'touch') { input.mode = v; ui.setTouch(input.touch || coarse, v); } save(); },
  };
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
  buildShores(world, { MN: pier.gaps, ME: [[28, 48], [-45.2, -30.8]], EW: [[28, 48], [-45.2, -30.8]], ...shore });
  ui.loading(0.72, 'Включаем неон…'); await frame();
  buildWet(world);
  world.finalize();
  try { G.ao = bakeAO(engine.renderer, world.group, engine.post.ok); } catch (e) { console.warn('Тени в углах не запеклись — игра идёт без них.', e && e.message); }
  engine.scene.add(world.group);
  const water = makeWater(); engine.scene.add(water);
  // погода: дождь приходит и уходит сам; ?rain=0…1 — задать силу дождя, в настройках дождь можно выключить
  const weather = new Weather(), rainFx = makeRain(); engine.scene.add(rainFx);
  { const q = new URLSearchParams(location.search).get('rain'); if (q != null && q !== '') weather.force = clamp(+q || 0, 0, 1); }
  weather.on = S.set.rain !== false;
  ui.loading(0.82, 'Выпускаем прохожих…'); await frame();
  const people = new People(engine.scene, 230), peds = new Peds(people, world);
  ui.loading(0.86, 'Выгоняем машины из гаража…'); await frame();
  await Promise.race([firstModels, new Promise(r => setTimeout(r, 9000))]); // медленная сеть — едем на машинах из кода
  const car = new PlayerCar(engine.scene); car.setModel(S.car, S.up[S.car]);
  const traffic = new Traffic(engine.scene, 17);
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
    if (TAXI_MODEL[S.car] && car.model !== TAXI_MODEL[S.car] && model(TAXI_MODEL[S.car])) car.setModel(S.car, S.up[S.car]);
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
    onState: (st) => { if (st === 'offer') ui.showOffer(orders.offer, fmtKm(orders.offer.len)); else ui.hideOffer(); if (st === 'free') ui.hideDone(); fx.setZone(orders.target()); },
    onPay: (r) => { ui.showDone(r); ui.setMoney(S.money); },
    onToast: (t) => ui.toast(t), sfx: (n) => sound.play(n),
    onSay: (l) => { ui.say(l.text, 2.6 + l.text.length * 0.035); sound.voice(l.id); }, // реплика пассажира: облачко над машиной и голос
  });
  // с какой стороны экрана источник звука: −1 слева … 1 справа
  const panOf = (x, z) => { const e = engine.camera.matrixWorld.elements; return clamp(((x - car.x) * e[0] + (z - car.z) * e[2]) / 30, -0.85, 0.85); };
  peds.onScare = (p, d) => { if (d < 2.4) { sound.play('eh', 1, p && p.x != null ? panOf(p.x, p.z) : 0); orders.scare(); } };
  { const st = poiById('laundry').stop; car.place(st.x - 2.5, st.z, st.ang); } // старт у прачечной «Фламинго»
  G.cam.x = car.x; G.cam.z = car.z;

  function applyQuality() {
    let q = S.set.quality; if (q === 'auto') q = G.autoQ || (coarse ? 'mid' : 'high');
    people.folkOk = q !== 'min'; people.folkShadow = q !== 'low'; // на самой слабой графике люди остаются фигурками из частей, на слабой — модели без теней
    if (engine.quality !== q) { engine.setQuality(q); if (G.nightInit) { world.setNight(engine.night); car.setNight(engine.night); } } // яркость огней зависит от того, включена ли обработка кадра
  }
  applyQuality();
  engine.onPostLost = () => { if (G.nightInit) { world.setNight(engine.night); car.setNight(engine.night); } console.warn('Обработка кадра выключена: видеокарта не поддерживает нужные буферы.'); };
  function setState(st) {
    G.state = st; engine.shadowDirty = true;
    sound.setScene(st === 'play' || st === 'help' || st === 'pause' || (st === 'settings' && G.ret === 'pause') ? 'drive' : 'menu');
    ui.screen(st === 'play' ? null : st === 'settings' ? 'set' : st);
    input.enabled = st === 'play';
    sound.pause(st !== 'play');
    engine.viewport = null;
    if (st === 'menu') ui.renderMenu();
    if (st === 'pause') ui.pauseInfo(orders.order && orders.state !== 'done' ? orders.order : null, orders.state === 'ride' ? 'До цели ' + fmtKm(orders.remain) : orders.state === 'toPickup' ? 'До пассажира ' + fmtKm(orders.remain) : '');
    engine.updateFrustum();
  }
  addEventListener('resize', () => { engine.resize(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') setState('pause'); });

  const pilot = new Autopilot(car, orders, traffic);
  const prj = { x: 0, y: 0 };
  let last = performance.now(), acc = 0, shownStatus = '';
  // один шаг мира
  function step(dt) {
    const st = G.state, live = st === 'play' || st === 'menu' || st === 'help';
    if (live) {
      G.time += dt; U.uTime.value = G.time;
      weather.update(dt); car.wet = weather.wet; orders.rain = weather.rain > 0.3; people.rain = weather.rain; // дождь: дорога скользкая, тариф выше, прохожие под зонтами
      boats.update(dt); traffic.update(dt, car, peds); peds.update(dt, st === 'play' ? car : null);
    }
    if (st === 'play') {
      if (G.auto) { if (orders.state === 'offer') orders.accept(); car.update(dt, pilot.input(dt), traffic.dyn); }
      else car.update(dt, input.poll(), traffic.dyn);
      orders.update(dt);
      if (car.impact > 2.2) { const k = clamp(car.impact / 9, 0.15, 1); sound.play('crash', k); G.shake = Math.max(G.shake, k * 0.5); if (car.hit) dfx.sparks(car.hit.x, car.hit.z, car.hit.nx, car.hit.nz, k); if (car.impact > 3.2) orders.crash(car.impact); }
      for (const e of car.events) { if (e.t === 'curb') { sound.play('curb', clamp(e.v / 10, 0.3, 1)); if (e.v > 4.5) orders.jolt(e.v); } else if (e.t === 'rescue') { sound.play('splash'); ui.toast('Машину вытащили на дорогу'); } } car.events.length = 0;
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
    if (Math.abs(ng - engine.night) > 0.002 || !G.nightInit) { G.nightInit = true; engine.setNight(ng); world.setNight(ng); car.setNight(ng); }
    // дождь: свет тускнеет и холоднеет, асфальт сильнее отражает огни
    if (engine.setWeather(weather.rain) || Math.abs(weather.wet - (G.wetShown || 0)) > 0.01) { G.wetShown = weather.wet; world.setNight(engine.night); }
    rainFx.visible = weather.rain > 0.02; if (rainFx.visible) { const u = rainFx.material.uniforms; u.uAspect.value = engine.aspect; u.uLayers.value = engine.quality === 'min' ? 1 : engine.quality === 'low' ? 2 : 3; }
    // лужи: на слабой графике — только потемнение и блеск; с обработкой кадра — отражения (на высокой — и на всей мокрой дороге)
    U.uWetQ.value = engine.quality === 'min' || engine.quality === 'low' ? 0 : !(engine.post.on && engine.post.depthOk) ? 1 : engine.quality === 'high' ? 3 : 2;
    for (const e of weather.events) { if (st === 'play') ui.toast(e === 'start' ? 'Пошёл дождь: дорога скользкая, тариф +25%' : 'Дождь кончился', 3.2); } weather.events.length = 0;
    if (st === 'settings') { const r = ui.previewRect(); engine.viewport = r; engine.updateFrustum(); G.zoom = S.set.zoom; G.cam.x = car.x; G.cam.z = car.z; }
    const shx = G.shake > 0.003 ? (Math.sin(now * 0.071) + Math.sin(now * 0.113)) * G.shake * 0.5 : 0;
    engine.look(G.cam.x + shx, G.cam.z + shx * 0.6, G.zoom);
    dfx.update(st === 'play' ? dt * n : 0, car, engine, ng, st === 'play', weather.wet);
    if (st !== 'pause') spinSites(world, dt * n, G.cam.x, G.cam.z);
    fx.update(dt * n, st === 'play' ? orders.route : null, S.set.arrows && (orders.state === 'toPickup' || orders.state === 'ride'), G.time);
    if (st === 'settings') { engine.renderer.setScissorTest(false); engine.renderer.setViewport(0, 0, engine.width, engine.height); engine.renderer.setClearColor(0x34142c, 1); engine.renderer.clear(); engine.renderer.setClearColor(0x157f78, 1); }
    people.draw(G.cam.x, G.cam.z, Math.hypot(engine.halfW, engine.halfH / Math.sin(CAM.pitch)) + 6);
    engine.render();
    window.__frames = (window.__frames || 0) + 1;
    // автоподбор качества
    if (st === 'play' && S.set.quality === 'auto' && !G.fixedDt) {
      if (G.fpsSkip > 0) G.fpsSkip--; else G.fps.push(dt);
      if (G.fps.length >= 110) { const avg = G.fps.reduce((a, b) => a + b, 0) / G.fps.length; G.fps.length = 0; const i = QL.indexOf(engine.quality); if (avg > 0.0275 && i < QL.length - 1) { G.autoQ = QL[i + 1]; G.fpsSkip = 50; applyQuality(); } }
    }
    acc += dt; if (acc > 0.05 && (st === 'play' || st === 'pause')) { acc = 0; const t = orders.target(); mini.draw(car, orders.route, orders.state === 'toPickup' && t ? t.stop : null, orders.state === 'ride' && t ? t.stop : null, S.set.mapRot, G.time); }
  }
  function hud() {
    const os = orders.state, o = orders.order;
    let text = 'Свободен', sub = '';
    if (os === 'free' && S.stats.rated > 0) sub = `Рейтинг <span class="rt">★ ${fmtRating(S.stats.rating)}</span>`;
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
    // вход в автосалон / гараж
    G.enter = null;
    if ((os === 'free' || os === 'offer') && car.speed < 0.8) for (const p of pois) if (p.func && orders.inZone(p)) G.enter = p;
    if (G.enter && os !== 'offer') ui.hint(input.touch || coarse ? `Войти: <kbd>${G.enter.name}</kbd>` : `<kbd>E</kbd> — войти: ${G.enter.name}`); else ui.hint(null);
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
  const dbgOrder = (from, to, n = 1, lug = false, kind = 'normal') => { const f = poiById(from), t = poiById(to), len = poiDistance(f, t), K = KINDS[kind]; if (orders.state !== 'free') orders.cancel(); orders.offer = { from: f, to: t, len, n, lug: lug || !!K.lug, kind, fare: Math.round((5 + 12.5 * len * 0.0025) * (1 + 0.2 * (n - 1)) * (K.fareK || 1)), par: (len / 9.2 + 12) * (K.parK || 1) }; orders.set('offer'); };
  const dbgTp = (id, back = 0) => { const st = poiById(id).stop; const ax = st.kind === 'h' ? 1 : 0, az = st.kind === 'h' ? 0 : 1; let a = st.ang; car.place(st.x - Math.sin(a) * back, st.z - Math.cos(a) * back, a); G.cam.x = car.x; G.cam.z = car.z; void ax; void az; };
  const dbgRide = (from, to, n = 1, lug = false, kind = 'normal') => { dbgOrder(from, to, n, lug, kind); orders.accept(); for (const p of orders.pax) { p.inCar = true; p.vis = false; p.dirty = true; } orders.set('ride'); orders.routeT = 0; orders.order.helloT = 0.6; orders.order.r0 = 0; };
  window.__dbg = { KINDS, LINES, rateTrip, pickKind, voiceMan: VOICE_MAN.voice, U, dfx, model, MODELS, G, engine, world, car, orders, traffic, peds, people, ui, S, show, sound, input, H, THREE, setState, sim, pilot, pois, poiById, order: dbgOrder, tp: dbgTp, ride: dbgRide, routeTo, queryColliders, surfaceR, look: (x, z, zm = 1) => { car.place(x, z, car.a); G.cam.x = x; G.cam.z = z; G.zoom = zm; }, night: (n) => { G.forceNight = n; }, weather, rain: (v) => { weather.force = v; if (v != null) { weather.rain = v; weather.wet = v > 0 ? 1 : 0; U.uRain.value = v; U.uWet.value = weather.wet; car.wet = weather.wet; orders.rain = v > 0.3; people.rain = v; } } };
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
