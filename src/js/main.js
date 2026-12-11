// ТАКСИ — Пальма-Бэй. Сборка мира, игровой цикл, состояния.
import * as THREE from 'three';
import { bakeAO } from './ao.js';
import { bakeLights, lightList, LMP } from './lightmap.js';
import { WET, STAMPS, rng } from './geom.js';
import { Hail, HAIL } from './hail.js';
import { Rush, RUSH } from './rush.js';
import { Race, RACE } from './race.js';
import { Flamingos, FLAM } from './collect.js';
import { Achievements, ACH } from './ach.js';
import { NY, NYE, Garlands, Fireworks, NySky, NyEve, NyShow } from './ny.js';
import { Style, STYLE } from './style.js';
import { RAMP_SPOTS, RAMP_N, buildRamps, RAMPS } from './ramps.js';
import { Engine, NIGHT } from './engine.js';
import { World } from './world.js';
import { Atlas, makeTextures, glowTexture, streakTexture, TEX, U } from './gfx.js';
import { buildGround } from './ground.js';
import { makeWater } from './water.js';
import { Weather, makeRain } from './weather.js';
import { Signals } from './signals.js';
import { Police, COP } from './police.js';
import { FUEL, CHARGE, FINES, LOOK, fuelUse, fuelCost, fuelFill, chargeCost, chargeFill, lookCost, fineSum, fineRating, repairPrice, DMG } from './rules.js';
import { KINDS, LINES, TEXT_LINES, TWO_VOICES, rateTrip, fmtRating, pickKind } from './talk.js';
import { Career, levelOf, titleOf, perks, unlocksAt, dailyBonus, makeDaily, dailyEvent, tripXp, poiOpen, DISTRICTS, LVL_MAX, TASK_POOL } from './career.js';
import { Demand, NIGHT_K, HOT_K, ZONES, Concert, CONCERT } from './events.js';
import { ConcertShow } from './concert.js';
import { Story, STORY, STORY2 } from './story.js';
import VOICE_MAN from '../../assets/audio/manifest.json';
import { makeProtos } from './props.js';
import { buildStreets, buildShores, buildWet, buildWetPersp } from './street.js';
import { buildCity, houseLot } from './city.js';
import { makeArt, laundromat, fishMarket, rioTheatre, buildPier, buildBridges } from './landmarks.js';
import { buildAnhorBridges } from './district.js';
import { buildPlan } from './landmarks2.js';
import { CARS, CAR_ORDER, PAINTS, RIMS, lookOf, stockLook } from './vehicles.js';
import { CAM, CF, CR, DEG, VIEW, CAM_MODES, CAM_NAMES } from './config.js';
import { WATER_Y, pois, VX, poiById, routeTo, poiDistance, poiTrip, parTime, queryColliders, colliders, curbPoi, surfaceR, surface, nodes, edges, PLACE_DO, VBRIDGES, ISLANDS, ANHOR, blocks, HWY, onHwy, WB, WBRIDGES, edgePoint, VIA, deckProj, PORT, AIR, SPURS } from './map.js';
import { buildHighway, hwyShoreGaps, buildViaduct } from './highway.js';
import { buildWest, westShoreGaps } from './westside.js';
import { buildFar, Planes, AIRPLAN } from './portair.js';
import { People } from './people.js';
import { loadFolk, loadClips, FOLK_IDS } from './folk.js';
import { Peds } from './peds.js';
import { PlayerCar } from './car.js';
import { Traffic, PASS } from './traffic.js';
import { Orders, fmtKm, CHASE } from './orders.js';
import { Regulars, REGS, REG_IDS, PERS, ASK } from './regulars.js';
import { Rivals, RIVALS, RIV } from './rivals.js';
import { Shift, FLEET, planOf } from './shift.js';
import { COMICS } from './season2.js';
import { preloadComic } from './comic.js';
import { Schedule, buildBusStops, BUS, BUS_ROUTES, BUS_STOPS, AMB, BIRDS, DOLPHINS } from './schedule.js';
import { StreetProps, STREET, STREET_IDS, SPR } from './streetprops.js';
import { Atmos, MIST, RAYS, BOLT, mistAt, raysAt } from './atmos.js';
import { Grime, GRIME, tipCut, washPrice, DIRTY_LINES } from './grime.js';
import { Photo, PHOTO } from './photo.js';
import { Replay, REPLAY } from './replay.js';
import { UI } from './ui.js';
import { Minimap } from './minimap.js';
import { CityBake, MapView, MapStyle, MAPZ, wayPoi, WAY_COL } from './citymap.js';
import { RouteFx, Boats, WAKE } from './fx.js';
import { DriveFx } from './drivefx.js';
import { Sound } from './audio.js';
import { Showroom } from './showroom.js';
import { Input } from './input.js';
import { S, load, save, UPG, refunds, replaceSave } from './save.js';
import { Autopilot } from './autopilot.js';
import { loadModels, loadModel, model, TAXI_MODEL, TRAFFIC_MODELS, MODELS, TEXQ, LOD, lodPick, carMat, glassMat, repaint, sigUniforms, lampGlow } from './models.js';
import { attachModel, spinSites } from './sites.js';

const frame = () => new Promise(r => requestAnimationFrame(() => r()));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DAY = 430;
const QL = ['high', 'mid', 'low', 'min']; // уровни графики, от красивого к быстрому
const LOD_PX = { high: 1, mid: 1.6, low: 3, min: 4 };
const BENCH = { views: ['iso', 'follow', 'chase', 'top'], warm: 1200, meas: 3800 }; // проверка скорости: виды, разгон и счёт, мс
const VIEW_NAME = { iso: 'Классика', follow: 'Следом', chase: 'Сзади', top: 'Сверху' };
const SITE = 'taksi-palma.onrender.com';
const AQ = { frames: 110, slow: 0.0275, skip: 50 }; // автоподбор (как до 12.1): 110 кадров, средний дольше 27,5 мс — уровнем ниже, потом 50 кадров не считаем // облегчённая сетка — когда её ошибка на экране меньше стольких точек
// часы игры: день 7:00–18:30, закат до 21:00, ночь до 5:00, рассвет до 7:00 (этап 11.11, карточка заказа)
function clockText(t) { const x = ((t % DAY) + DAY) % DAY, P = [[0, 7], [165, 18.5], [215, 21], [380, 29], [430, 31]]; let i = 0; while (i < P.length - 2 && x >= P[i + 1][0]) i++; const a = P[i], b = P[i + 1], h = (a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0])) % 24, m = Math.floor((h % 1) * 60); return `${Math.floor(h)}:${String(m).padStart(2, '0')}`; }
function nightAt(t) { const x = ((t % DAY) + DAY) % DAY; const sm = k => k * k * (3 - 2 * k); if (x < 165) return 0; if (x < 215) return sm((x - 165) / 50); if (x < 380) return 1; return 1 - sm((x - 380) / 50); }

async function boot() {
  const canvas = document.getElementById('game'), root = document.getElementById('ui');
  const G = { state: 'load', ret: 'menu', time: 60, shake: 0, zoom: 1, cam: { x: 0, z: 0 }, camYaw: 0, camD: 1, auto: false, speedMul: 1, enter: null };
  load(); if (refunds.length) save(); // деньги за снятые с продажи машины — сразу в сохранение
  for (const c of Object.values(CARS)) if (c.base && TAXI_MODEL[c.base]) TAXI_MODEL[c.id] = TAXI_MODEL[c.base]; // версии (электро, гибрид) ездят в кузове базовой машины
  const look = (id) => lookOf(id, S.paint[id], S.rims[id]); // краска и диски машины: выбранные игроком или заводские для её версии
  const career = new Career(S, save, Object.values(CARS)); career.ensureDay(); // уровень водителя и задания на сегодня
  const shift = new Shift(DAY); // смены с итогом на рассвете и свой автопарк (этап 11.7)
  const demand = new Demand(((Date.now() >>> 3) & 0xffff) | 1);                 // зоны спроса
  const concert = new Concert();                                                 // концерт у «Рио»
  const nyEve = new NyEve();                                                     // новогодняя ночь у ёлки (в праздник)
  const style = new Style();                                                     // езда со стилем: дрифт, впритирку, прыжки
  const story = new Story(S, save);                                              // сюжет: главы-поездки
  const sound = new Sound(); let openVoice = null; sound.gate = new Promise(r => { openVoice = r; }); // голоса пассажиров качаются после моделей (этап 12.1)
  setTimeout(() => openVoice(), 25000);
  sound.load(); // записи звука качаются, пока строится город
  const H = {
    click: () => sound.play('click'), deny: () => sound.play('deny'),
    reply: (i) => { if (G.state === 'play' && orders.reply(i)) sound.play('click'); }, hearts: (id) => regulars.hearts(id), rival: (id) => RIVALS.find(q => q.id === id), // ответ пассажиру, сердечки знакомого (этап 11.5)
    accept: () => { openVoice(); if (G.state === 'comic') { comicStep(); return; } if (G.state !== 'play') return; if (orders.state === 'offer') orders.accept(); else if (G.fueling) refuel(); else if (G.enter) { const f = G.enter.func; if (f === 'fuel' || f === 'charge') refuel(f); else if (f === 'shop') H.shop(G.enter); else H.garage(f, G.enter); } },
    play: () => {
      setState('play'); sound.start(); sound.setVol(S.set.music, S.set.sfx); sound.play('engine_start'); // сначала состояние: музыка сразу включит радио, а не тему меню
      if (!S.set.seenHelp) { S.set.seenHelp = true; save(); ui.help(input.touch || coarse); G.state = 'help'; }
      else { if (!G.tipRot && (input.touch || coarse) && innerHeight > innerWidth) { G.tipRot = true; ui.toastLater('Удобнее играть, повернув телефон горизонтально', 3.5); } dayHello(); }
      for (const r of refunds.splice(0)) ui.toastLater(`${r.name} снята с продажи — $${r.sum} вернули на счёт`, 4.5, 'good');
    },
    helpok: () => { setState('play'); dayHello(); },
    update: () => { save(); location.reload(); }, // кнопка «Обновить»: вышла новая версия игры (этап 12.2)
    pause: () => { if (G.bench) { benchEnd(true); return; } if (G.state === 'ach') { H.achBack(); return; } if (G.state === 'comic') { comicEnd(); return; } if (G.state === 'map') closeMap(); else if (G.state === 'play') setState('pause'); else if (G.state === 'pause') setState('play'); else if (['settings', 'shop', 'garage'].includes(G.state)) H.back(); },
    resume: () => setState('play'), menu: () => setState('menu'),
    // «Безумная смена» (этап 12.2): из меню или паузы; с пассажиром — после него
    rush: () => {
      if (rush.on) return;
      if (orders.state === 'toPickup' || orders.state === 'ride' || orders.state === 'boarding' || orders.state === 'errand' || orders.state === 'alight') { ui.toast('Сначала довезите пассажира', 2.6); return; }
      if (race.on) race.stop('rush');
      ui.hideShift(); if (orders.state === 'offer') orders.decline(); if (orders.state === 'done') orders.finish();
      if (G.state === 'menu' || G.state === 'settings') H.play(); else if (G.state !== 'play') setState('play');
      if (G.state !== 'play' && G.state !== 'help') return;
      rush.start(); ui.rush(true); orders.rush = true; orders.next = 0.4;
    },
    rushStop: () => { if (rush.on) rush.end(true); },
    ach: () => { G.achRet = G.state; ui.renderAch(ach.list(achCount()), ach.count(), ACH.length, { flam: (S.flam || []).length, flamOf: FLAM.spots.length, ramps: (S.ramps || []).length, rampsOf: RAMP_N, rush: S.rushBest }); setState('ach'); },
    achBack: () => setState(G.achRet === 'pause' ? 'pause' : 'menu'),
    // вкладка «Телефон» (этап 12.1): проверка скорости, установка на экран «Домой», перенос сохранения
    bench: () => { const r = benchStart(); if (r !== 'ok') { G.phoneMsg = { bench: r === 'game' ? 'сначала закончите смену на время или гонку' : r === 'ride' ? 'сначала довезите пассажира' : r === 'route' ? 'нет дороги для проверки — отъедьте от края города' : '' }; ui.renderSettings(); } },
    benchStop: () => { if (G.bench) benchEnd(true); },
    install: () => { const e = G.installEv; if (!e) return; G.installEv = null; try { e.prompt(); e.userChoice.then(c => { if (c && c.outcome === 'accepted') G.installed = true; if (G.state === 'settings') ui.renderSettings(); }).catch(() => {}); } catch (err) { /* браузер не дал */ } },
    saveCopy: () => { const code = saveCode(); const done = (ok) => { G.phoneMsg = { save: ok ? 'код скопирован — в установленной игре «Вставить»' : 'не вышло скопировать' }; ui.renderSettings(); };
      try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(() => done(true), () => done(!!prompt('Скопируйте код сохранения', code))); else done(!!prompt('Скопируйте код сохранения', code)); } catch (e) { done(false); } },
    savePaste: () => { const use = (t) => { const o = readSaveCode(t); G.pasted = o ? t.trim() : null; G.phoneMsg = { save: o ? `код подходит: уровень ${o.lvl}, $${o.money} — «Заменить»` : t ? 'это не код сохранения' : '' }; ui.renderSettings(); };
      try { if (navigator.clipboard && navigator.clipboard.readText) navigator.clipboard.readText().then(use, () => use(prompt('Вставьте код сохранения') || '')); else use(prompt('Вставьте код сохранения') || ''); } catch (e) { use(''); } },
    saveApply: () => { const o = G.pasted && readSaveCode(G.pasted); if (!o) return; replaceSave(o.json); location.reload(); },
    phoneInfo: () => ({ bench: S.set.bench || null, msg: G.phoneMsg || {}, install: installMode(), gpu: gpuName(), pasted: !!G.pasted, fps: G.fpsNow || 0, q: engine.quality, scale: engine.scale, auto: S.set.quality === 'auto', site: SITE }),
    map: () => { if (G.state === 'map') closeMap(); else openMap(); }, mapClose: () => closeMap(), mapZin: () => H.mapZoom(1), mapZout: () => H.mapZoom(-1),
    mapZoom: (d) => { const V = mapv.view(); mapv.zoomTo(mapv.zoom * (d > 0 ? 1.45 : 1 / 1.45), V.w / 2, V.h / 2); },
    mapMe: () => { mapv.x = car.x; mapv.z = car.z; mapv.clampView(); mapv.dirty = true; }, mapClear: () => { clearWay(); ui.mapInfo('', false); mapv.dirty = true; },
    settings: () => { G.ret = G.state === 'pause' ? 'pause' : 'menu'; setState('settings'); },
    // открываются только на местах в городе (place — у какого остановился, его имя — в заголовке); без места — для проверок
    shop: (place = null) => { if (busyCop()) return; sound.start(); G.ret = G.state === 'play' ? 'play' : 'menu'; ui.place = place; ui.shopSel = S.car; show.show('shop', S.car); setState('shop'); },
    // mode: 'service' — автосервис: улучшения, 'detail' — детейлинг: ремонт кузова и покраска, 'all' — всё (без места, для проверок)
    garage: (mode = 'all', place = null) => {
      if (busyCop()) return; sound.start(); G.ret = G.state === 'play' ? 'play' : 'menu'; ui.garMode = mode; ui.place = place;
      if (mode === 'detail') ui.garSel = car.dents.length ? 'repair' : 'look'; // с вмятинами — сразу к ремонту
      else if (mode === 'service') { if (!UPG[ui.garSel]) ui.garSel = 'tires'; }
      else if (car.dents.length) ui.garSel = 'repair'; // ремонт платный — сам собой кузов не выправляется
      show.show('garage', S.car); show.setDirt(S.car, grime.get(S.car)); show.setPart(ui.garSel); setState('garage');
    },
    repair: () => { const n = car.dents.length, price = repairPrice(car.damage, n, perks(career.lvl).repair); if (!n) return; if (S.money < price) { sound.play('deny'); return; } S.money -= price; car.repair(); S.dents[S.car] = []; save(); sound.play('repair'); sound.voice('fix_done', 1, 1.6); ui.setMoney(S.money); ui.renderGarage(); },
    clock: () => clockText(G.time), // часы в карточке заказа (этап 11.11)
    // фоторежим (этап 11.11): из паузы или клавишей F; время суток и фильтр — только на время съёмки
    photo: () => { if (G.state === 'play') H.pause(); if (G.state !== 'pause') return; photo.start(car, G.time); engine.post.fx.filter = 0; ui.photoHide(); ui.photoLabels(PHOTO.filters[0][0], PHOTO.times[0][0]); setState('photo'); },
    photoExit: () => { if (G.state !== 'photo') return; G.time = photo.stop(); engine.post.fx.filter = 0; atmos.update(0, G.time, DAY, weather.rain, G.forceNight != null); ui.photoHide(); setState('pause'); },
    photoFilter: () => { const f = photo.nextFilter(); engine.post.fx.filter = f[1]; ui.photoLabels(f[0], PHOTO.times[photo.time][0]); },
    photoTime: () => { const t = photo.nextTime(); G.time = t[1] == null ? photo.time0 : Math.floor(photo.time0 / DAY) * DAY + t[1]; atmos.update(0, G.time, DAY, weather.rain, G.forceNight != null); ui.photoLabels(PHOTO.filters[photo.filter][0], t[0]); },
    photoShot: () => { if (G.state === 'photo') { G.snap = true; sound.play('click'); } },
    photoShare: () => { const b = photo.blob; if (!b || !navigator.share) return; try { navigator.share({ files: [new File([b], 'palma-bay.png', { type: 'image/png' })], title: 'Пальма-Бэй' }).catch(() => {}); } catch (e) { /* не поделиться */ } },
    photoBack: () => ui.photoHide(),
    // повтор лучшего момента (этап 11.11): кнопка после трюка или клавиша R; во время повтора мир стоит
    replay: () => { if (G.state !== 'play' || !replay.offer) return; if (replay.start(car, replay.offer.at)) { ui.replayOffer(false); setState('replay'); } },
    replayExit: () => { if (G.state !== 'replay') return; replay.stop(car); setState('play'); },
    // мойка (этап 11.11): в детейлинге; цена — по грязи
    wash: () => { const d = grime.get(S.car), price = washPrice(d); if (!price) return; if (S.money < price) { sound.play('deny'); return; } S.money -= price; grime.wash(S.car); grime.events.length = 0; S.stats.washes = (S.stats.washes || 0) + 1; car.setDirt(0); show.setDirt(S.car, 0); save(); sound.play('repair'); ui.setMoney(S.money); ui.renderGarage(); ui.toast('Машина сияет!', 2.6, 'good'); },
    washInfo: () => { const d = grime.get(S.car); return { d, pct: Math.round(d * 100), price: washPrice(d), tips: Math.round(tipCut(d) * 100) }; },
    repairInfo: () => ({ n: car.dents.length, damage: car.damage, price: repairPrice(car.damage, car.dents.length, perks(career.lvl).repair), speed: Math.round(DMG.speed * car.damage * 100), tips: Math.round(DMG.tips * car.damage * 100) }),
    // развитие для интерфейса: уровень, шкала опыта, что откроет следующий уровень, задания дня
    career: () => { const L = career.level, D = S.daily, nx = L.lvl < LVL_MAX ? unlocksAt(L.lvl + 1, career.cars) : []; return { lvl: L.lvl, title: titleOf(L.lvl), cur: L.cur, need: L.need, k: L.k, next: nx.length ? nx.join(', ') : L.lvl < LVL_MAX ? 'премия $' + (20 + 10 * (L.lvl + 1)) : '', daily: career.off ? null : D, bonusPay: D ? dailyBonus(D) : 0, story: story.off ? null : story.info(L.lvl), regs: regulars.list(), rivals: rivals.off || L.lvl < RIV.lvl ? null : rivals.table(), shift: shift.off ? null : shift.info(G.time), city: sched.info() }; },
    back: () => { if (ui.lookSel) { ui.lookSel = null; show.setLook(S.car); } setState(G.ret || 'menu'); }, // примерил краску и ушёл — машина как была
    // покраска и диски: что сейчас стоит, сколько стоит замена; примерка на машине в гараже; покупка
    lookInfo: () => ({ cur: { paint: S.paint[S.car], rim: S.rims[S.car] }, stock: stockLook(S.car), prices: LOOK, cost: (p, r) => lookCost(S.paint[S.car], S.rims[S.car], p, r) }),
    lookPreview: (p, r) => { if (p === undefined) show.setLook(S.car); else { const L = lookOf(S.car, p, r); show.setLook(S.car, L.body, L.rim); } },
    lookApply: (p, r) => {
      const p0 = S.paint[S.car], r0 = S.rims[S.car]; if (!PAINTS.some(q => q.id === p) || !RIMS.some(q => q.id === r) || (p === p0 && r === r0)) return;
      const cost = lookCost(p0, r0, p, r); if (S.money < cost) { sound.play('deny'); return; }
      S.money -= cost; S.paint[S.car] = p; S.rims[S.car] = r; save();
      setCar(S.car); show.setLook(S.car); try { ui.thumbs = show.thumbs(); } catch (e) { console.warn('миниатюры', e); }
      sound.play('upgrade'); ui.setMoney(S.money); ui.lookSel = null; ui.renderGarage();
    },
    apply: () => { save(); setState(G.ret || 'menu'); },
    shopShow: (id) => show.setCar(id), garageShow: (k) => show.setPart(k),
    // автопарк (этап 11.7): нанять или снять водителя; что показать на кнопке в автосалоне
    fleet: (id) => { if (S.fleet.includes(id)) { shift.fire(id); ui.toast(`${CARS[id].name}: водитель снят`, 2.4); } else if (shift.hire(id, career.lvl)) { ui.toast(`${CARS[id].name}: водитель нанят — машина работает в автопарке`, 3, 'good'); sound.play('upgrade'); } else { sound.play('deny'); return; } fleetSync(); },
    fleetInfo: (id) => { const on = S.fleet.includes(id) && S.car !== id, n = shift.hired().length; return { on, net: FLEET.net[id] || 20, can: shift.canHire(career.lvl) && n < FLEET.max, why: !shift.canHire(career.lvl) ? `Автопарк — с уровня ${FLEET.lvl}` : `В автопарке уже ${FLEET.max} машины` }; },
    buy: (id) => { const c = CARS[id]; if (S.money < c.price || S.owned.includes(id) || (c.lvl && career.lvl < c.lvl)) return; S.money -= c.price; S.owned.push(id); S.car = id; save(); sound.play('buy'); ui.setMoney(S.money); setCar(id); ui.renderShop(); ui.toast(`${c.name} — ваша!`); if (c.bat) ui.toastLater(c.tank ? 'Батарею заряжают на станциях с молнией, бак — на заправке' : 'Заряжается на станциях с молнией — они на карте', 4.2); },
    select: (id) => { if (!S.owned.includes(id)) return; const was = S.fleet.includes(id); if (was) shift.fire(id); S.car = id; save(); sound.play('accept'); setCar(id); ui.renderShop(); if (was) { ui.toast(`${CARS[id].name} — ваша, водитель отдыхает`, 2.6); fleetSync(); } }, // сел сам в машину автопарка
    upgrade: (k) => { const lv = S.up[S.car][k]; if (lv >= 3) return; const price = UPG[k].price[lv]; if (S.money < price) { sound.play('deny'); return; } S.money -= price; S.up[S.car][k] = lv + 1; save(); sound.play('upgrade'); ui.setMoney(S.money); car.up = S.up[S.car]; car.recalc(); ui.renderGarage(); },
    // сменить вид камеры: классика → следом → сзади → сверху → классика
    cam: (to) => { if (G.state !== 'play' && G.state !== 'pause' && G.state !== 'settings') return; const i = CAM_MODES.indexOf(S.set.cam || 'iso'); S.set.cam = to || CAM_MODES[(i + 1) % CAM_MODES.length]; G.camSnap = true; save(); sound.play('click'); if (G.state === 'play') ui.toast('Камера: ' + CAM_NAMES[S.set.cam], 1.4); ui.setCam && ui.setCam(S.set.cam); },
    setting: (k, v) => { if (k === 'fps') ui.showFps(!!v); if (k === 'cam') G.camSnap = true; if (k === 'rain') weather.on = v !== false; if (k === 'music' || k === 'sfx') sound.setVol(S.set.music, S.set.sfx); if (k === 'quality') applyQuality(); if (k === 'touch') { input.mode = v; ui.setTouch(input.touch || coarse, v); } save(); },
  };
  // первый выезд за день: напомнить, где смотреть задания (один раз в день, справку не перебиваем)
  // замедление на трюке: k — во сколько раз медленнее, dur — сколько настоящих секунд
  const ambFine = () => { const F = FINES.amb, pay = Math.min(Math.max(0, S.money), F.sum); S.money -= pay; S.stats.fines = (S.stats.fines || 0) + pay; S.stats.tickets = (S.stats.tickets || 0) + 1; S.stats.rating = fineRating(S.stats.rating, false); career.fine(); if (orders.order) orders.order.fined = true; ui.setMoney(S.money); save(); sound.play('ticket'); ui.toast(`Штраф $${F.sum} с камеры скорой: ${F.name}`, 4.4, 'bad'); }; // этап 11.9
  const slowMo = (k, dur) => { if (G.auto) return; G.slowK = Math.min(G.slowK || 1, k); G.slowT = Math.max(G.slowT || 0, dur); };
  const dayHello = () => { if (NY.on && !G.nyHi && G.state === 'play') { G.nyHi = true; ui.toastLater(`С наступающим ${NY.year}! У мэрии — ёлка, ночью — салют`, 4.2, 'good'); }
    if (career.off || G.state !== 'play') return; career.ensureDay(); const D = S.daily; if (!D.told && !D.bonus) { D.told = true; save(); ui.toastLater('Задания на сегодня — в меню и на паузе', 3.4); } };
  const ui = new UI(root, H);
  const coarse = matchMedia('(pointer: coarse)').matches;
  const input = new Input(); input.mode = S.set.touch;
  input.on = { reply: () => H.reply(input.replyN - 1), map: () => H.map(), accept: H.accept, pause: () => { if (G.state === 'photo') H.photoExit(); else if (G.state === 'replay') H.replayExit(); else H.pause(); }, replay: () => H.replay(), photo: () => { if (G.state === 'photo') H.photoShot(); else H.photo(); }, cam: () => H.cam(), horn: () => { if (G.state === 'play') sound.play('horn'); }, mute: () => { const on = sound.toggleMusic(); ui.toast(on ? 'Музыка включена' : 'Музыка выключена', 1.4); } };
  input.bindTouch(ui.el('stickzone'), ui.el('stickknob'), ui.el('stickbase'), [[ui.el('tb-gas'), 'gas'], [ui.el('tb-brake'), 'brake'], [ui.el('tb-left'), 'left'], [ui.el('tb-right'), 'right'], [ui.el('tb-horn'), 'horn'], [ui.el('tb-hand'), 'hand']]);
  if (coarse) ui.setTouch(true, S.set.touch);
  ui.el('hint').addEventListener('click', () => { if (G.enter || G.fueling) H.accept(); }); // на телефоне подсказка «Войти» — это кнопка
  addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !input.touch) { input.touch = true; ui.setTouch(true, S.set.touch); } }, true);

  const engine = new Engine(canvas);
  TEXQ.small = coarse || ['mid', 'low', 'min'].includes(S.set.quality);
  // модели машин грузятся, пока строится город: своя машина и поток нужны к старту, остальные такси — позже
  const firstModels = loadModels([TAXI_MODEL[S.car], ...TRAFFIC_MODELS].filter(Boolean));
  ui.loading(0.04, 'Смешиваем краски…'); await frame();
  try { const T = 'РЫНОК Неон Taxi RIO 123'; await Promise.race([Promise.all([document.fonts.load('700 40px Oswald', T), document.fonts.load('600 40px Oswald', T), document.fonts.load('400 40px Pacifico', T), document.fonts.load("700 20px 'Fira Sans'", T), document.fonts.load("800 20px 'Fira Sans'", T)]), new Promise(r => setTimeout(r, 2500))]); } catch (e) { /* шрифты не обязательны */ }
  makeTextures(); TEX.glow = glowTexture(); TEX.streak = streakTexture(); makeProtos(); WET.on = true; // с этого места огни города записываются для отражений
  STAMPS.on = NY.on; STAMPS.list.length = 0; // в Новый год пальмы записываются — на них повесят гирлянды
  const atlas = new Atlas(2048, 3072), world = new World(atlas); // вывесок стало больше, чем помещалось в 2048 × 2048 (этап 10.6)
  ui.loading(0.12, 'Кладём асфальт…'); await frame();
  buildGround(world);
  const A = makeArt(atlas);
  ui.loading(0.22, 'Строим мосты и причалы…'); await frame();
  const pier = buildPier(world, A); buildBridges(world); buildAnhorBridges(world); buildHighway(world); buildViaduct(world); { const t0 = performance.now(); G.westParts = buildWest(world); G.westMs = Math.round(performance.now() - t0); } // время стройки Западного берега — для проверки
  { const t0 = performance.now(); buildFar(world); G.farMs = Math.round(performance.now() - t0); } // порт и аэропорт (этап 10.5)
  const { plan, shore } = buildPlan(world, A);
  ui.loading(0.36, 'Возводим кварталы…'); await frame();
  buildCity(world, { ...plan, M20: { ov: { ...plan.M20.ov, SW: laundromat(world, A), NE: houseLot('tw-mirror', 1) } }, M30: { ov: { SE: fishMarket(world, A), SW: houseLot('hs-blue', 0), NE: houseLot('tw-radio', 1) } }, E01: { ov: { SE: rioTheatre(world, A), NE: houseLot('hs-coral', 1) } } }); // M30 SW и E01 NE — дома моделями из Tripo (этап 11.12)
  ui.loading(0.6, 'Сажаем пальмы…'); await frame();
  buildStreets(world); buildBusStops(world); // павильоны автобусных остановок (этап 11.9)
  buildRamps(world); // ещё восемь трамплинов по городу (этап 12.2)
  const signals = new Signals(); signals.build(world); // светофоры: мачты — в общую геометрию, лампы и стоп-линии — живые сетки
  const anhor = VBRIDGES.map(B => [B.x - B.half - 0.3, B.x + B.half + 0.3]); // мосты через Анхор — разрывы в ограждении берегов
  const gaps = { MN: pier.gaps, ME: [[28, 48], [-45.2, -30.8]], EW: [[28, 48], [-45.2, -30.8]], MS: anhor, SN: anhor, ...shore };
  for (const [k, v] of Object.entries(hwyShoreGaps())) gaps[k] = [...(gaps[k] || []), ...v]; // съезды на шоссе — разрывы в ограждении
  for (const [k, v] of Object.entries(westShoreGaps())) gaps[k] = [...(gaps[k] || []), ...v]; // мосты на Западный берег
  buildShores(world, gaps);
  ui.loading(0.72, 'Включаем неон…'); await frame();
  buildWet(world);
  world.finalize(); STAMPS.on = false;
  const wetP = buildWetPersp(world.mats.wet); engine.scene.add(wetP); // отражения огней для видов с перспективой (этап 12.2)
  // Новый год: гирлянды на пальмах и ёлке, салют
  const garlands = NY.on ? new Garlands(engine.scene, STAMPS.list, NY.tree) : null;
  const fireworks = NY.on ? new Fireworks(engine.scene) : null, nySky = fireworks ? new NySky(fireworks, NY.tree) : null;
  try { G.ao = bakeAO(engine.renderer, world.group, engine.post.ok); } catch (e) { console.warn('Тени в углах не запеклись — игра идёт без них.', e && e.message); }
  const reLights = () => { try { const old = G.lm; G.lm = bakeLights(engine.renderer, world.group, engine.post.ok); if (old) old.rt.dispose(); } catch (e) { console.warn('Ночной свет не запёкся — ночью город будет без пятен света.', e && e.message); } };
  reLights(); // огни моделей зданий записаны при разметке города, поэтому карта света снимается один раз
  engine.scene.add(world.group);
  const water = makeWater(); engine.scene.add(water);
  engine.scene.add(signals.meshes());
  // погода: дождь приходит и уходит сам; ?rain=0…1 — задать силу дождя, в настройках дождь можно выключить
  const weather = new Weather(), rainFx = makeRain(); engine.scene.add(rainFx);
  const atmos = new Atmos(); // свет и жизнь в кадре (этап 11.10): ветер, молнии, утренний туман, лучи на закате
  const photo = new Photo(), replay = new Replay(); // фоторежим и повторы лучших моментов (этап 11.11)
  { const q = new URLSearchParams(location.search).get('rain'); if (q != null && q !== '') weather.force = clamp(+q || 0, 0, 1); }
  weather.on = S.set.rain !== false;
  ui.loading(0.82, 'Выпускаем прохожих…'); await frame();
  const people = new People(engine.scene, 460), peds = new Peds(people, world); // на Западном береге гуляют ещё человек семьдесят; +40 мест — люди на автобусных остановках (этап 11.9)
  ui.loading(0.86, 'Выгоняем машины из гаража…'); await frame();
  await Promise.race([firstModels, new Promise(r => setTimeout(r, 9000))]); // медленная сеть — едем на машинах из кода
  const car = new PlayerCar(engine.scene);
  // машина игрока: кузов, улучшения, вмятины, краска и диски
  const grime = new Grime(S); // грязь и мойка (этап 11.11)
  const setCar = (id) => { const L = look(id); car.setLook(L.body, L.rim); car.setDirt(grime.get(id)); car.setModel(id, S.up[id], S.dents[id]); };
  setCar(S.car);
  const traffic = new Traffic(engine.scene, 35); traffic.signals = signals; // на шоссе и Западном береге тоже нужен поток
  const rivals = new Rivals(traffic); // соперники-таксисты: две машины потока с шашками (этап 11.6)
  // люди в машинах: таксист за рулём своей машины и водители потока
  car.driver = people.addRider(car, 0, { seed: 31337, cast: 'guy', top: 0xfff6ea, bottom: 0x3a4a6a, hair: 0x2a1c1c, skin: 0xd09a74 }); traffic.addRiders(people);
  const sprops = new StreetProps(engine.scene); // мелочи улиц и пляжа моделями из Tripo — когда придут (этап 11.9)
  const sched = new Schedule({ traffic, people, scene: engine.scene, day: DAY }); // город по расписанию: автобусы, скорая, пеликаны, дельфины (этап 11.9)
  peds.carNear = (x, z) => traffic.near(x, z, 11) || (car.speed > 1.5 && Math.hypot(car.x - x, car.z - z) < 12);
  const dfx = new DriveFx(engine.scene);
  const fx = new RouteFx(engine.scene), boats = new Boats(engine.scene, water), planes = new Planes(engine.scene), mini = new Minimap(ui.el('minimap'));
  // карта: снимок города в 2,5D для мини-карты (готовится по куску за кадр, когда пришли модели) и карта на весь экран
  const keepVis = new Set([world.group, water, signals.group]);
  // спрятать подвижное (машины, люди, стрелки, дождь, катера) — для карты и снимка; возвращает «показать снова»
  const hideMoving = () => { const off = []; for (const o of engine.scene.children) if (!o.isLight && o.type !== 'Object3D' && !keepVis.has(o) && o.visible) { o.visible = false; off.push(o); } return () => { for (const o of off) o.visible = true; }; };
  // оформление карты (как мини-карта GTA 6): свои материалы у города, днём светлая, ночью тёмно-синяя
  const mapStyle = new MapStyle(world, water, signals);
  // снимок в оформлении карты: v = 0 — днём, 1 — ночью (горят фонари и неон); подвижное спрятано
  // В видах с перспективой дальние куски города спрятаны (world.lodPass): на время снимка показываем всё, иначе на мини-карте
  // остался бы только город вокруг машины (так и было: в видах «Следом» и «Сзади» дальние районы на мини-карте пропадали)
  const bakePrep = (v) => {
    const undo = hideMoving(), n0 = engine.night, w0 = U.uWet.value, was = mapStyle.on, wn = mapStyle.uN.value, swap = Math.abs(v - n0) > 0.01, lod = world.lodOn;
    world.lodPass(null); U.uWet.value = 0; mapStyle.set(true, v); if (swap) world.setNight(v);
    return () => { if (swap) world.setNight(n0); if (was) mapStyle.set(true, wn); else mapStyle.set(false); U.uWet.value = w0; undo(); if (lod) world.lodPass(engine.camera, engine.persp.far, engine.night); };
  };
  const bake = new CityBake(engine); mini.setBake(bake);
  // своя точка: G.way = { poi } — адрес или место у бордюра; путь к ней пересчитывается, пока едешь
  const setWay = (x, z, poi) => { const P = poi || wayPoi(x, z); G.way = { poi: P }; G.wayT = 0.4; G.wayRoute = routeTo(car.x, car.z, Math.sin(car.a), Math.cos(car.a), P, car.deck); sound.play('click'); };
  const wayText = () => G.way ? `${G.way.poi.way ? 'Точка на карте' : G.way.poi.name} · ${fmtKm(G.wayRoute ? G.wayRoute.len : 0)}` : '';
  const clearWay = () => { G.way = null; G.wayRoute = null; };
  const mapv = new MapView(engine, ui.el('map-ov'), { onTap: (x, z, poi) => { setWay(x, z, poi); ui.mapInfo(wayText(), true); }, onClear: () => { clearWay(); ui.mapInfo('', false); } });
  const openMap = () => {
    if (G.state !== 'play' && G.state !== 'pause') return;
    G.mapRet = G.state; mapv.open(car.x, car.z); setState('map'); G.mapUndo = hideMoving(); G.mapStill = 0; mapStyle.set(true, engine.night);
    G.mapPost = [engine.post.vig, engine.post.aoK]; engine.post.vig = 0; engine.post.aoK = 0; // карта: без затемнения краёв и теней в углах. Цветокоррекция остаётся — раньше её здесь выключали, но до шейдера это не доходило (см. post.js), и цвета карты подбирались с ней
    engine.setView('iso'); const c = engine.ortho; c.near = 5; c.far = 2500; c.updateProjectionMatrix(); ui.mapInfo(wayText(), !!G.way); // карта — всегда в изометрии
  };
  const closeMap = () => {
    if (G.state !== 'map') return; mapStyle.set(false); if (G.mapUndo) { G.mapUndo(); G.mapUndo = null; } if (G.mapPost) { [engine.post.vig, engine.post.aoK] = G.mapPost; G.mapPost = null; }
    engine.mode = ''; // вид камеры — заново со следующего кадра: карта открывалась в изометрии, а прятала и вернула небо и отражения того вида, что был до неё
    const c = engine.ortho; c.near = 120; c.far = 520; c.updateProjectionMatrix(); mapv.close(); setState(G.mapRet === 'pause' ? 'pause' : 'play');
  };
  ui.loading(0.92, 'Готовим автосалон…'); await frame();
  const show = new Showroom(engine); show.lookOf = look; show.setCar(S.car);
  show.useModels();
  try { ui.thumbs = show.thumbs(); } catch (e) { console.warn('миниатюры', e); }
  // остальные такси (и всё, что не успело к старту) подставляются, когда придут
  // машины автопарка в потоке: у кого нанят водитель — та и ездит (модель приходит с остальными машинами)
  function fleetSync() { const want = shift.hired(); for (const c of [...traffic.cars]) if (c.fleet && !want.includes(c.fleet)) traffic.removeFleet(c.fleet); for (const id of want) { const m = model(TAXI_MODEL[id]); if (m && !traffic.cars.some(c => c.fleet === id)) traffic.addFleet(id, m, car); } }
  const lateCars = loadModels(Object.keys(MODELS).filter(id => MODELS[id].kind !== 'prop' && MODELS[id].kind !== 'folk')).then(() => {
    try { fleetSync(); } catch (e) { console.warn('автопарк', e); }
    if (TAXI_MODEL[S.car] && car.model !== TAXI_MODEL[S.car] && model(TAXI_MODEL[S.car])) setCar(S.car);
    if (show.useModels()) { try { ui.thumbs = show.thumbs(); if (G.state === 'shop') ui.renderShop(); } catch (e) { console.warn('миниатюры', e); } }
  });
  // знаковые места: модели зданий встают на свои места по мере загрузки, ближние к машине — первыми (по две сразу);
  // тени в углах после этого снимаются заново — у модели другие очертания, чем у заглушки
  const reAO = () => { clearTimeout(G.aoT); G.aoT = setTimeout(() => { if (!G.ao) return; try { const old = G.ao, t0 = performance.now(); G.ao = bakeAO(engine.renderer, world.group, engine.post.ok); G.aoN = (G.aoN || 1) + 1; G.aoAt = performance.now(); G.aoMs = G.aoAt - t0; if (old.rt) old.rt.dispose(); } catch (e) { console.warn('Тени в углах не пересняты.', e && e.message); } }, Math.max(250, 4000 - (performance.now() - (G.aoAt || -1e9)))); }; // не чаще раза в четыре секунды: на медленной сети модели приходят по одной
  const siteQ = [...world.sites].sort((a, b) => Math.hypot(a.x - car.x, a.z - car.z) - Math.hypot(b.x - car.x, b.z - car.z));
  const siteRun = async () => { for (let S; (S = siteQ.shift());) { const m = await loadModel(S.id); if (attachModel(world, S, m)) reAO(); if (S.id === 'ap-plane') planes.useModel(m); } }; // самолёт над полосой — та же модель, что у выходов
  // люди-модели: сетки и движения приходят после старта; до тех пор (и на самой слабой графике) люди — фигурки из частей.
  // ?folk=0 — оставить фигурки
  const folkLoad = new URLSearchParams(location.search).get('folk') === '0' ? Promise.resolve() :
    Promise.all([loadClips(), ...FOLK_IDS.map(id => loadFolk(id, TEXQ.small, 160))]).then(([ok, ...types]) => { if (ok) people.setFolk(types); });
  // животные, птицы и лодки — модели из «Рыбака», павильон остановки — из Tripo (этап 11.9): приходят — фигурки из кода меняются на них
  const faunaLoad = loadModels(Object.keys(MODELS).filter(id => MODELS[id].group === 'fauna' || MODELS[id].group === 'boat' || id === 'pr-busstop' || STREET_IDS.includes(id))).then(() => {
    try { sched.useModels(model); boats.useModels(model); } catch (e) { console.warn('модели из «Рыбака»', e); }
    try { if (sprops.useModels(model)) world.hideProps(); } catch (e) { console.warn('мелочи улиц', e); } // скамейки, фонари, зонты… — модели вместо версий из кода
  });
  Promise.all([lateCars, siteRun(), siteRun(), folkLoad, faunaLoad]).then(() => { G.modelsDone = true; openVoice(); });
  const GR = rng(20261208); // случайные числа новинок 12.2 (голосующие, гонки) — свои: от чисел заказов зависит, какие заказы придут
  const orders = new Orders(people, car, {
    onState: (st) => { if (st === 'offer') ui.showOffer(orders.offer, fmtKm(orders.offer.len)); else ui.hideOffer(); if (st === 'free') ui.hideDone(); },
    onPay: (r) => { // опыт за поездку, задания дня, новые уровни — и только потом карточка итога
      if (r.night) S.stats.night = (S.stats.night || 0) + 1; if (r.street) S.stats.street = (S.stats.street || 0) + 1; // для достижений (этап 12.2)
      if (r.rush && rush.on) { const add = rush.done(r, r.fast); ui.rushAdd(add); }
      { const pl = shift.trip(r); if (pl) { S.money += pl.pay; S.stats.bonus = (S.stats.bonus || 0) + pl.pay; save(); ui.setMoney(S.money); ui.toastLater(`План смены $${pl.plan} выполнен! +$${pl.pay}`, 3.4, 'good'); } } // этап 11.7
      rivals.earned(r.total); if (r.beat) ui.toastLater(`Обогнали: ${r.beat.name} не успел${r.beat.id === 'bianca' ? 'а' : ''} · +$${r.beat.sum}`, 3, 'good'); // соперники (этап 11.6)
      const g = career.trip(r); r.xp = g.xp; r.levels = g.levels; G.lastCareer = g;
      ui.showDone(r); ui.setMoney(S.money);
      if (r.story) { // глава сюжета пройдена; певица зовёт на свой концерт — он начнётся этим же вечером
        ui.toastLater(r.story.season === 2 ? (r.story.end ? 'Сезон 2 пройден: вы — лучший таксист Пальма-Бэй!' : `Сезон 2: глава ${r.story.n} из ${r.story.total} пройдена`) : r.story.end ? 'Сюжет пройден: город теперь ваш' : `Сюжет: глава ${r.story.n} из ${r.story.total} пройдена`, 3.6, 'good');
        if (r.story.season === 2 && COMICS[r.story.id]) { G.comicQ = COMICS[r.story.id].out; preloadComic([G.comicQ]); } // развязка — когда карточка итога уйдёт (её картинки грузятся уже сейчас)
        if (r.story.then === 'concert' && !concert.off && !concert.on) concert.start('soon');
      }
      if (r.reg && r.reg.gift) ui.toastLater(`${r.reg.short}: «${r.reg.line}» Подарок +$${r.reg.gift}`, 4.2, 'good'); // пятое сердечко (этап 11.5)
      for (const t of g.tasks) ui.toastLater(`Задание выполнено: ${t.text.charAt(0).toLowerCase() + t.text.slice(1)} · +$${t.pay}`, 3.4, 'good');
      if (g.all) ui.toastLater(`Все задания дня выполнены! +$${g.all.pay}${g.all.streak > 1 ? ' · дней подряд: ' + g.all.streak : ''}`, 3.8, 'good');
      for (const L of g.levels) ui.toastLater(`Уровень ${L.lvl} · ${L.title}${L.unlocks.length ? '. Открыто: ' + L.unlocks.join(', ') : ''}`, 4.6, 'good');
      if (g.levels.length) sound.play('buy'); else if (g.tasks.length || g.all) sound.play('upgrade');
    },
    onToast: (t, cls) => ui.toast(t, cls ? 3.2 : 2.6, cls), sfx: (n) => sound.play(n), dirt: () => grime.get(S.car), // грязная машина — чаевых меньше (этап 11.11)
    onStory: (ev, ch) => { if (ev === 'accept' && ch.storm) weather.storm(150); // «Маяк погас»: на время поездки начинается ливень
      if (ev === 'accept' && ch.season === 2 && COMICS[ch.id]) { const list = []; if (!S.story.seen) { S.story.seen = true; save(); list.push(COMICS.start); } list.push(COMICS[ch.id].in); playComic(list); } }, // глава второго сезона — сценка-комикс
    onSay: (l) => { ui.say(l.text, l.set === 'ask' ? 7.4 : 2.6 + l.text.length * 0.035); sound.voice(l.id); }, // реплика пассажира: облачко над машиной и голос; вопрос висит, пока ждёт ответа
    onAsk: (A) => ui.showReply(A, !(input.touch || coarse)), // ответы пассажиру: кнопки (на клавиатуре — 1, 2, 3)
  });
  const regulars = new Regulars(); // постоянные клиенты (этап 11.5)
  // этап 12.2: голосующие на тротуаре, «Безумная смена», ночные гонки, фламинго, достижения
  const hail = new Hail(people, orders), rush = new Rush(), race = new Race(rivals, traffic), flams = new Flamingos(engine.scene), ach = new Achievements();
  // счётчики для достижений — из сохранения и того, что видно сейчас
  const achCount = () => ({ trips: S.stats.trips || 0, night: S.stats.night || 0, street: S.stats.street || 0, rushBest: S.rushBest ? S.rushBest.n : 0, raceWins: S.stats.raceWins || 0,
    raceBeat: Object.keys(S.stats.raceBeat || {}).length, ramps: (S.ramps || []).length, jumpBest: S.stats.jumpBest || 0, driftBest: S.stats.driftBest || 0, chainBest: S.stats.chainBest || 0,
    flam: (S.flam || []).length, hearts: Math.max(0, ...Object.values(S.regs || {}).map(r => r.hearts || 0)), fleet: (S.fleet || []).length, washes: S.stats.washes || 0, photos: S.stats.photos || 0,
    km: S.stats.km || 0, s2: S.story ? S.story.s2 || 0 : 0 });
  orders.demand = demand; orders.concert = concert; orders.story = story; orders.nyEve = nyEve; orders.traffic = traffic; orders.regs = regulars; orders.rivals = rivals; // traffic — для «За той машиной!»
  // с какой стороны экрана источник звука: −1 слева … 1 справа
  const panOf = (x, z) => { const e = engine.camera.matrixWorld.elements; return clamp(((x - car.x) * e[0] + (z - car.z) * e[2]) / 30, -0.85, 0.85); };
  // полиция: видит нарушения, требует остановиться, штрафует, гонится
  const police = new Police({ car, traffic, people, signals, S, hooks: {
    onState: (st) => { if (st === 'stop') sound.voice(Math.random() < 0.5 ? 'cop_stop' : 'cop_stop2'); else if (st === 'chase') sound.voice('cop_chase'); }, // что делать, говорит плашка вверху экрана
    onFine: (r) => { const fled = r.bill.includes('hide') && !!orders.order && orders.order.kind === 'fugitive' && orders.flee(); career.fine(); if (orders.order) orders.order.fined = true; ui.setMoney(S.money); save(); sound.play('ticket'); sound.voice(r.ran ? 'cop_run' : 'cop_ticket'); ui.toast(`Штраф $${r.sum}: ${r.text}${r.ran ? ' · за попытку скрыться ×2' : ''}${fled ? ' · беглец сбежал' : ''}`, 4.4, 'bad'); }, // с беглецом в машине: он выскакивает и убегает (этап 11.4)
    onEscape: () => { save(); ui.toast('Оторвались от погони', 3, 'good'); const o = orders.order; if (o && o.kind === 'fugitive' && orders.state === 'ride') { o.escapes = (o.escapes || 0) + 1; orders.say('free', 0, true); } },
    onSpot: () => { const o = orders.order; if (o && o.kind === 'fugitive') orders.say('seen', 0, true); }, // патруль узнал такси с беглецом
    onWhistle: (p) => sound.play('whistle', 1, panOf(p.x, p.z)),
  } });
  peds.signals = signals;
  const busyCop = () => { if (police.state === 'calm') return false; ui.toast('Сначала разберитесь с полицией', 2, 'bad'); return true; };
  peds.onScare = (p, d) => { if (d < 2.4) { sound.play('eh', 1, p && p.x != null ? panOf(p.x, p.z) : 0); orders.scare(); police.report('ped'); } };
  // публика концерта у «Рио»: места — где нет столбиков, пальм и людей из постоянной очереди у входа
  const gigPoi = poiById(CONCERT.poi), gigSite = world.sites.find(s => s.meta && s.meta.poi === CONCERT.poi);
  const gig = gigSite ? new ConcertShow(engine.scene, people, gigSite, gigPoi, (x, z) => queryColliders(x, z, 1.5, []).some(c => (c.t === 1 ? Math.hypot(c.x - x, c.z - z) < c.r + 0.45 : x > c.x0 - 0.4 && x < c.x1 + 0.4 && z > c.z0 - 0.4 && z < c.z1 + 0.4)) || people.list.some(p => Math.hypot(p.x - x, p.z - z) < 0.8)) : null;
  if (gig) gig.onScare = (p, d) => peds.onScare(p, d);
  // новогодняя ночь: публика у ёлки, Дед Мороз и Снегурочка; салют слышно издалека, гром разрыва — позже вспышки
  const nyShow = NY.on && NY.tree ? new NyShow(people, NY.tree, poiById(NYE.poi), (x, z) => queryColliders(x, z, 1.5, []).some(c => (c.t === 1 ? Math.hypot(c.x - x, c.z - z) < c.r + 0.45 : c.t === 0 ? x > c.x0 - 0.4 && x < c.x1 + 0.4 && z > c.z0 - 0.4 && z < c.z1 + 0.4 : false)) || people.list.some(p => Math.hypot(p.x - x, p.z - z) < 0.9)) : null;
  if (nyShow) nyShow.onScare = (p, d) => peds.onScare(p, d);
  if (fireworks) fireworks.onSound = (name, x, y, z) => { if (G.state !== 'play') return; const d = Math.hypot(x - car.x, z - car.z), k = Math.pow(clamp(1 - d / (name === 'fw_launch' ? 260 : 560), 0, 1), 1.4); sound.fw(name, k, panOf(x, z), name === 'fw_launch' ? 0 : Math.hypot(d, y) / 340); };
  const nyView = { iso: true, f: VIEW.f, r: VIEW.r, cx: 0, cz: 0, ok: (x, y, z) => { engine.project(x, y, z, prj); return !prj.behind && prj.x > 50 && prj.x < engine.width - 50 && prj.y > 40 && prj.y < engine.height * 0.72; } };
  // топливо: доля бака, заправка у колонки, буксир при пустом баке
  // энергия: бензин в баке и заряд батареи, заправки и зарядные станции, буксир, когда кончилось всё
  const fuelStops = pois.filter(p => p.func === 'fuel'), chargeStops = pois.filter(p => p.func === 'charge');
  const spec = () => CARS[S.car];
  const fuelShare = () => (spec().tank ? S.fuel[S.car] / spec().tank : 0), batShare = () => (spec().bat ? S.bat[S.car] / spec().bat : 0);
  const fuelK = () => (spec().energy === 'ev' ? batShare() : fuelShare()); // главная шкала указателя: у электромобиля — батарея, у остальных — бак
  // пора пополнять? у гибрида — когда батарея села и бензина мало
  const energyLow = (lim = FUEL.low) => (spec().energy === 'hybrid' ? S.bat[S.car] <= 0 && fuelShare() < lim : fuelK() < lim);
  const energyStops = () => (spec().energy === 'ev' ? chargeStops : fuelStops);
  const onBattery = () => spec().bat > 0 && S.bat[S.car] > 0;
  const fuelStopsXZ = fuelStops.map(p => p.stop), chargeStopsXZ = chargeStops.map(p => p.stop), copCars = traffic.cars.filter(c => c.cop);
  // kind: 'fuel' — колонка, 'charge' — зарядная станция; без него — «хватит» во время зарядки
  function refuel(kind = 'fuel') {
    if (G.state !== 'play') return;
    if (G.fueling) { if (G.fueling.key === 'bat' && G.fueling.t > 0.6) endFueling(); return; } // зарядку можно прервать: платишь за то, что успело зарядиться
    if (busyCop()) return;
    const E = spec(), pk = perks(career.lvl).fuel;
    if (kind === 'charge') {
      if (!E.bat) { sound.play('deny'); ui.toast('У этой машины нет батареи — ей нужна заправка', 2.6); return; }
      const have = S.bat[S.car], kwh = chargeFill(have, E.bat, S.money, pk);
      if (E.bat - have < 0.3) { ui.toast('Батарея заряжена', 1.6); return; }
      if (kwh < 0.5) { sound.play('deny'); ui.toast('Не хватает денег на зарядку', 2.4, 'bad'); return; }
      G.fueling = { key: 'bat', from: have, to: have + kwh, t: 0, dur: Math.max(1.5, kwh / CHARGE.rate), pk };
      sound.play('ev_plug'); sound.charge(true);
      return;
    }
    if (!E.tank) { sound.play('deny'); ui.toast('Электромобилю бензин не нужен — ищите зарядку: молния на карте', 3); return; }
    const have = S.fuel[S.car], lit = fuelFill(have, E.tank, S.money, pk);
    if (E.tank - have < 0.5) { ui.toast('Бак полон', 1.6); return; }
    if (lit < 1) { sound.play('deny'); ui.toast('Не хватает денег на бензин', 2.4, 'bad'); return; }
    G.fueling = { key: 'fuel', from: have, to: have + lit, t: 0, dur: Math.max(1.3, lit / FUEL.rate), cost: fuelCost(lit, pk) };
    sound.play('nozzle'); sound.pump(true); sound.voice('gas_hello');
  }
  // колонка или зарядка закончили (или зарядку прервали): расчёт
  function endFueling() {
    const F = G.fueling; if (!F) return; G.fueling = null;
    if (F.key === 'bat') { sound.charge(false); sound.play('ev_plug'); if (S.bat[S.car] >= F.to - 0.05) sound.play('ev_charged'); } // разъём вынули; дозарядили до конца — «заряжено»
    else { sound.pump(false); sound.play('pump_ding'); }
    if (F.key === 'bat') { const got = Math.max(0, S.bat[S.car] - F.from), cost = got > 0.05 ? Math.min(Math.max(0, S.money), chargeCost(got, F.pk)) : 0; S.money -= cost; ui.toast(`Заряжено ${Math.round(got)} кВт·ч · −$${cost}`, 2.8, 'good'); }
    else { S.money -= F.cost; sound.voice('gas_done'); ui.toast(`Залито ${Math.round(F.to - F.from)} л · −$${F.cost}`, 2.8, 'good'); }
    ui.setMoney(S.money); save();
  }
  function tow() {
    const E = spec(), ev = E.energy === 'ev';
    let best = null; for (const p of energyStops()) { const d = Math.hypot(p.stop.x - car.x, p.stop.z - car.z); if (!best || d < best.d) best = { p, d }; }
    if (orders.state === 'ride' || orders.state === 'toPickup') orders.fail(ev ? 'Заказ сорван: села батарея' : 'Заказ сорван: кончился бензин', orders.state === 'ride' ? 1 : 2);
    police.reset();
    const cost = Math.min(Math.max(0, S.money), FUEL.tow), st = best.p.stop;
    S.money -= cost; if (ev) S.bat[S.car] = Math.max(S.bat[S.car], E.bat * FUEL.towShare); else S.fuel[S.car] = Math.max(S.fuel[S.car], E.tank * FUEL.towShare);
    S.stats.tows = (S.stats.tows || 0) + 1; save();
    car.place(st.x, st.z, st.ang); car.noFuel = false; G.cam.x = car.x; G.cam.z = car.z; G.dryT = 0; G.towed = (G.towed || 0) + 1;
    ui.setMoney(S.money); sound.play('tow'); ui.toast(cost ? `Буксир до ${ev ? 'зарядки' : 'заправки'}: −$${cost}` : `Буксир до ${ev ? 'зарядки' : 'заправки'} — в долг`, 3.8, 'bad');
  }
  { const st = poiById('laundry').stop; car.place(st.x - 2.5, st.z, st.ang); } // старт у прачечной «Фламинго»
  G.cam.x = car.x; G.cam.z = car.z;

  function applyQuality() {
    let q = S.set.quality; if (q === 'auto') q = G.autoQ || (coarse ? 'mid' : 'high');
    people.folkOk = q !== 'min'; people.folkShadow = q !== 'low'; // на самой слабой графике люди остаются фигурками из частей, на слабой — модели без теней
    LOD.px = LOD_PX[q] || 1.6; // облегчённые сетки: сколько точек ошибки на экране допустимо (этап 12.1)
    if (engine.quality !== q) { engine.setQuality(q); if (G.nightInit) { world.setNight(engine.night); car.setNight(engine.night); signals.setNight(engine.night); } } // яркость огней зависит от того, включена ли обработка кадра
  }
  applyQuality();
  engine.onPostLost = () => { if (G.nightInit) { world.setNight(engine.night); car.setNight(engine.night); signals.setNight(engine.night); } console.warn('Обработка кадра выключена: видеокарта не поддерживает нужные буферы.'); };
  function setState(st) {
    G.state = st; engine.shadowDirty = true;
    sound.setScene(st === 'play' || st === 'help' || st === 'pause' || st === 'comic' || (st === 'settings' && G.ret === 'pause') ? 'drive' : 'menu');
    ui.screen(st === 'play' ? null : st === 'settings' ? 'set' : st);
    input.enabled = st === 'play';
    sound.pause(st !== 'play');
    engine.viewport = null;
    if (st === 'menu') { if (rush.on) rush.end(true); if (race.on) race.stop('menu'); hail.reset(); ui.renderMenu(); police.reset(); if (G.fueling) { if (G.fueling.key === 'bat') endFueling(); else { G.fueling = null; sound.pump(false); } } }
    if (st !== 'play') sound.siren(0);
    if (st === 'pause') ui.pauseInfo(orders.order && orders.state !== 'done' ? orders.order : null, orders.state === 'ride' ? 'До цели ' + fmtKm(orders.remain) : orders.state === 'toPickup' ? 'До пассажира ' + fmtKm(orders.remain) : '');
    engine.updateFrustum();
  }
  addEventListener('resize', () => { engine.resize(); });
  // фоторежим (этап 11.11): тянуть — повернуть камеру вокруг машины, колесо или два пальца — ближе и дальше
  { const P = new Map(); let pd = 0;
    addEventListener('pointerdown', (e) => { if (G.state !== 'photo' || (e.target.closest && e.target.closest('button,a,img'))) return; P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 2) { const [a, b] = [...P.values()]; pd = Math.hypot(a[0] - b[0], a[1] - b[1]); } });
    addEventListener('pointermove', (e) => { if (G.state !== 'photo' || !P.has(e.pointerId)) return; const p = P.get(e.pointerId);
      if (P.size === 1) photo.drag((e.clientX - p[0]) / Math.max(1, innerWidth), (e.clientY - p[1]) / Math.max(1, innerHeight));
      P.set(e.pointerId, [e.clientX, e.clientY]); if (P.size === 2) { const [a, b] = [...P.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pd > 0 && d > 0) photo.zoom(pd / d); pd = d; } });
    const up = (e) => { P.delete(e.pointerId); pd = 0; }; addEventListener('pointerup', up); addEventListener('pointercancel', up);
    addEventListener('wheel', (e) => { if (G.state === 'photo') photo.zoom(e.deltaY > 0 ? 1.1 : 1 / 1.1); }, { passive: true }); }
  // сценки-комиксы (этап 11.8): игра стоит, панели появляются по касанию; после последней — назад к игре
  function playComic(list) { list = list.filter(Boolean); if (!list.length) return; preloadComic(list); G.comic = { list, i: 0 }; ui.showComic(list[0]); setState('comic'); sound.play('click'); }
  function comicStep() { const C = G.comic; if (!C) return; if (ui.comicNext()) { sound.play('click'); return; } if (++C.i < C.list.length) { ui.showComic(C.list[C.i]); sound.play('click'); return; } comicEnd(); }
  function comicEnd() { G.comic = null; if (G.state === 'comic') setState('play'); }
  ui.el('s-comic').addEventListener('click', () => comicStep());
  document.addEventListener('visibilitychange', () => { if (document.hidden && G.state === 'play') setState('pause'); });

  const pilot = new Autopilot(car, orders, traffic); pilot.signals = signals; pilot.police = police;
  const prj = { x: 0, y: 0 }, HOLD = { thr: 0, steer: 0, hand: true, abs: null };
  let last = performance.now(), acc = 0, shownStatus = '';
  // один шаг мира
  function step(dt) {
    const st = G.state, live = st === 'play' || st === 'menu' || st === 'help';
    if (live) {
      G.time += dt; U.uTime.value = G.time;
      atmos.update(dt, G.time, DAY, weather.rain, G.forceNight != null);
      signals.update(dt);
      weather.update(dt); car.wet = weather.wet; orders.rain = weather.rain > 0.3; people.rain = weather.rain; // дождь: дорога скользкая, тариф выше, прохожие под зонтами
      boats.update(dt); planes.update(dt); traffic.update(dt, car, peds); peds.update(dt, st === 'play' ? car : null); sched.update(dt, G.time, st === 'play' ? car : null);
      if (st === 'play') replay.rec(dt, G.time, car, traffic.cars); // последние секунды — для повтора (этап 11.11)
      if (gig) gig.update(dt, concert, G.time, G.forceNight != null ? G.forceNight : nightAt(G.time), st === 'play' ? car : null, Math.hypot(G.cam.x - gig.x, G.cam.z - gig.z) > 150);
      if (nyShow) nyShow.update(dt, nyEve, st === 'play' ? car : null, Math.hypot(G.cam.x - nyShow.x, G.cam.z - nyShow.z) > 150);
      if (fireworks) fireworks.update(dt);
    }
    if (st === 'play') {
      // ночной тариф и зоны спроса
      orders.night = (G.forceNight != null ? G.forceNight : nightAt(G.time)) > 0.6; demand.update(dt, career.lvl); concert.update(dt, G.time, DAY, career.lvl); nyEve.update(dt, G.time, DAY);
      // мало топлива и нет заказа — маршрут к ближайшей заправке (автопилот из проверок едет заправляться раньше)
      const fk = fuelK(), os0 = orders.state;
      if (energyLow(G.auto ? 0.3 : FUEL.low) && (os0 === 'free' || os0 === 'offer') && !G.fueling) {
        G.navT = (G.navT || 0) - dt;
        if (G.navT <= 0 || !G.nav) { G.navT = 0.4; let best = null; for (const p of energyStops()) { const r = routeTo(car.x, car.z, Math.sin(car.a), Math.cos(car.a), p, car.deck); if (!best || r.len < best.route.len) best = { poi: p, route: r }; } G.nav = best; }
      } else G.nav = null;
      pilot.nav = G.nav ? G.nav.route : null;
      // своя точка на карте: путь к ней пересчитывается, пока едешь; доехал — точка снята
      if (G.way) {
        G.wayT = (G.wayT || 0) - dt;
        if (G.wayT <= 0) { G.wayT = 0.4; G.wayRoute = routeTo(car.x, car.z, Math.sin(car.a), Math.cos(car.a), G.way.poi, car.deck); }
        const w = G.way.poi.stop; if (!G.way.race && Math.hypot(car.x - w.x, car.z - w.z) < 9) { clearWay(); ui.toastLater('Вы у точки на карте', 3, 'good'); sound.play('pump_ding'); }
      }
      if (G.fueling) car.update(dt, HOLD, traffic.dyn); // колонка работает — стоим на ручнике
      else if (G.auto) { if (orders.state === 'offer' && fk > 0.22) orders.accept(); car.update(dt, pilot.input(dt), traffic.dyn); }
      else car.update(dt, input.poll(), traffic.dyn);
      // грязь (этап 11.11): такси пачкается в пути — в дождь (брызги) и не по асфальту быстрее
      { G.surfT = (G.surfT || 0) - dt; if (G.surfT <= 0) { G.surfT = 0.25; G.offRoad = !car.fly && surfaceR(car.x, car.z) === 'block'; }
        const dr = grime.update(S.car, Math.abs(car.speed) * dt, weather.wet, G.offRoad); if (Math.abs(dr - (car.dirt || 0)) > 0.002) car.setDirt(dr);
        for (const e of grime.events) if (e.t === 'dirty' && st === 'play') ui.toastLater('Машина грязная — чаевых меньше. Помыть можно в детейлинге', 4.2); grime.events.length = 0;
        const o = orders.order; if (orders.state === 'ride' && o && !o.dirtSaid && dr >= GRIME.warn) { o.dirtT = (o.dirtT || 0) + dt; if (o.dirtT > 2.5) { o.dirtSaid = true; ui.say(DIRTY_LINES[Math.floor(Math.random() * DIRTY_LINES.length)], 2.8); } } }
      // смена: на рассвете — итог (покажется, когда освободится место для карточки) (этап 11.7)
      { const sr = shift.update(dt, G.time, career.lvl); if (sr && !rush.on) { G.shiftCard = sr; ui.setMoney(S.money); } }
      // этап 12.2: голосующий у тротуара, «Безумная смена», ночная гонка, фламинго, достижения
      { const nightNow = (G.forceNight != null ? G.forceNight : nightAt(G.time)) > 0.6, freeNow = orders.state === 'free' || orders.state === 'offer';
        if (!G.auto && !G.bench && !race.on) hail.update(dt, car, career.lvl, GR); else if (hail.p && race.on) hail.drop('race');
        for (const e of hail.events) { if (e.t === 'spawn' && !S.stats.street && !G.hailTold) { G.hailTold = true; ui.toastLater('Впереди у тротуара голосуют — остановитесь рядом', 3.6, 'good'); } else if (e.t === 'board') { ui.toastLater('Пассажир с улицы: без приложения — тариф +15 %', 3.2, 'good'); sound.play(Math.random() < 0.5 ? 'hey_man' : 'hey_woman'); } } hail.events.length = 0;
        if (rush.on) { rush.update(dt); orders.rush = true; if (orders.state === 'offer') orders.accept(); else if (orders.state === 'free' && orders.next > RUSH.gap) orders.next = RUSH.gap; }
        for (const e of rush.events) rushEvent(e); rush.events.length = 0;
        if (!G.auto && !G.bench && !rush.on) race.update(dt, car, { night: nightNow, lvl: career.lvl, free: freeNow, R: GR });
        for (const e of race.events) raceEvent(e); race.events.length = 0;
        flams.update(dt, car);
        for (const e of flams.events) { S.money += e.pay; ui.setMoney(S.money); ui.toastLater(e.all ? `Все ${e.of} фламинго найдены! +$${e.pay}` : `Розовый фламинго: ${e.n} из ${e.of} · +$${e.pay}`, 3.4, 'good'); sound.play(e.all ? 'fanfare' : 'cash'); save(); } flams.events.length = 0;
        G.achT = (G.achT || 0) - dt; if (G.achT <= 0) { G.achT = 1; S.stats.jumpBest = Math.max(S.stats.jumpBest || 0, Math.round(style.best.jump || 0)); S.stats.driftBest = Math.max(S.stats.driftBest || 0, Math.round((style.best.drift || 0) * 10) / 10); ach.check(achCount()); }
        for (const e of ach.events) { ui.achPop(e.a.name, e.a.desc); sound.play('fanfare'); } ach.events.length = 0; }
      // соперники-таксисты: доехал до пассажира — если это наш заказ и посадки ещё не было, пассажир уходит к нему (этап 11.6)
      for (const e of rivals.update(dt, car, career.lvl)) { const r = e.r, of = orders.offer, o = orders.order;
        const mine = (orders.state === 'offer' && of && of.rival === r.id && of.from === r.poi) || (orders.state === 'toPickup' && o && o.rival === r.id && o.from === r.poi);
        const fare = mine ? (orders.state === 'offer' ? of : o).fare : 12, wait = mine ? orders.snatch(r) : 0; rivals.took(r, fare, mine, wait || 0); }
      for (const e of sched.events) { // город по расписанию (этап 11.9): пропустил скорую — премия, загородил — штраф с камеры; дельфины у пляжа
        if (e.t === 'yield') { S.money += e.sum; S.stats.bonus = (S.stats.bonus || 0) + e.sum; ui.setMoney(S.money); save(); ui.toastLater(`Пропустили скорую · +$${e.sum}`, 3, 'good'); sound.play('cash'); }
        else if (e.t === 'block') ambFine();
        else if (e.t === 'dolphins') ui.toastLater('У пляжа резвятся дельфины!', 3.6, 'good');
      }
      orders.copHot = police.state !== 'calm'; // беглец не выходит, пока полиция на хвосте
      orders.update(dt);
      police.wanted = orders.state === 'ride' && !!orders.order && orders.order.kind === 'fugitive'; // в такси беглец (этап 11.4)
      police.update(dt);
      style.update(dt, car, traffic.cars, !G.auto); // автопилот проверок трюков не делает
      if (car.impact > 2.2) { const k = clamp(car.impact / 9, 0.15, 1); sound.play('crash', k); G.shake = Math.max(G.shake, k * 0.5); if (car.hit) dfx.sparks(car.hit.x, car.hit.z, car.hit.nx, car.hit.nz, k, car.el || 0); if (car.impact > 3.2) { orders.crash(car.impact); if (car.impactTag === 'car') police.report('crash'); } }
      for (const e of car.events) { if (e.t === 'takeoff') { if (e.v > 12) slowMo(0.45, 0.55); if (e.ramp && !G.auto && !(S.ramps || []).includes(e.ramp)) { (S.ramps || (S.ramps = [])).push(e.ramp); S.money += 20; ui.setMoney(S.money); save(); ui.toastLater(`Новый трамплин: ${S.ramps.length} из ${RAMP_N} · +$20`, 3, 'good'); } continue; } if (e.t === 'land') { sound.stunt('land', clamp(e.v / 8, 0.3, 1)); G.shake = Math.max(G.shake, clamp(e.v / 14, 0.15, 0.45)); if (!G.auto) style.jump(e); if (orders.order && orders.order.kind === 'fragile' && orders.state === 'ride') orders.spoil(e.v > 6 ? 2 : 1); continue; } if (e.t === 'curb') { sound.play('curb', clamp(e.v / 10, 0.3, 1)); if (e.v > 4.5) orders.jolt(e.v); } else if (e.t === 'rescue') { sound.play('splash'); ui.toast('Машину вытащили на дорогу'); } else if (e.t === 'dent') { S.dents[S.car] = car.dents.map(q => ({ x: q.x, z: q.z, nx: q.nx, nz: q.nz, depth: q.depth })); save(); if (car.damage > 0.6 && !G.dmgTold) { G.dmgTold = true; ui.toast('Машина побита: едет медленнее, чаевых меньше. Ремонт — в гараже', 4, 'bad'); } } } car.events.length = 0;
      // топливо: уходит с дорогой и газом; кончилось — машина глохнет, а встала — её увозит буксир
      { const E = spec(); let f = S.fuel[S.car], bt = S.bat[S.car];
        if (G.fueling) { const F = G.fueling; F.t += dt; const k = Math.min(1, F.t / F.dur), v = F.from + (F.to - F.from) * k; if (F.key === 'bat') bt = S.bat[S.car] = v; else f = S.fuel[S.car] = v; if (k >= 1) endFueling(); }
        else {
          // сначала тратится батарея (если она есть и не села), потом бензин
          const m = car.speed * dt, was = car.noFuel;
          if (E.bat && bt > 0) { bt = S.bat[S.car] = Math.max(0, bt - fuelUse(m, car.inThr, E.bat, E.erange)); if (bt <= 0 && E.tank && f > 0) ui.toast('Батарея села — дальше на бензине', 3.2); }
          else if (E.tank && f > 0) f = S.fuel[S.car] = Math.max(0, f - fuelUse(m, car.inThr, E.tank, E.range));
          const empty = (!E.bat || bt <= 0) && (!E.tank || f <= 0), ev = E.energy === 'ev';
          if (empty && !was) { sound.play('stall'); ui.toast(ev ? 'Батарея села!' : 'Бак пуст!', 3, 'bad'); G.dryT = 0; }
          else if (!empty && energyLow() && !G.lowTold) { G.lowTold = true; ui.toast(ev ? 'Батарея садится — зарядка отмечена на карте' : 'Мало топлива — заправка отмечена на карте', 3.6, 'bad'); }
        }
        if (!energyLow(FUEL.low + 0.05)) G.lowTold = false;
        car.noFuel = (!E.bat || bt <= 0) && (!E.tank || f <= 0);
        if (car.noFuel) { G.dryT = (G.dryT || 0) + (car.speed < 0.5 ? dt : 0); if (G.dryT > 2.2 && orders.state !== 'boarding' && orders.state !== 'alight') tow(); }
        G.fuelSave = (G.fuelSave || 0) + dt; if (G.fuelSave > 6) { G.fuelSave = 0; save(); } }
      // у какого места стоим: салон и гараж — без заказа, колонка — в любой момент, кроме посадки и высадки
      G.enter = null;
      if (car.speed < 0.8 && !G.fueling) { const os = orders.state; for (const p of pois) if (p.func && orders.inZone(p) && (p.func === 'fuel' || p.func === 'charge' ? os !== 'boarding' && os !== 'alight' : os === 'free' || os === 'offer')) G.enter = p; }
      if (G.auto && G.enter && G.enter.func === (spec().energy === 'ev' ? 'charge' : 'fuel') && fuelK() < 0.85 && S.money >= 4) refuel(G.enter.func);
      for (const e of traffic.events) { const d = Math.hypot(e.x - car.x, e.z - car.z); if (d < 45) sound.play('honk', clamp(1 - d / 50, 0.1, 1), panOf(e.x, e.z)); } traffic.events.length = 0;
    } else if (st === 'menu' || st === 'help') { car.update(dt, { thr: 0, steer: 0, hand: true, abs: null }, traffic.dyn); traffic.events.length = 0; car.events.length = 0; }
    sched.events.length = 0;
    people.update(dt);
    // камера
    const sf = clamp(car.speed / 18, 0, 1), fxv = Math.sin(car.a), fzv = Math.cos(car.a);
    let tx = car.x + fxv * clamp(car.vf * 0.5, -2.5, 8), tz = car.z + fzv * clamp(car.vf * 0.5, -2.5, 8), zm = S.set.zoom / (1 + 0.24 * sf);
    if (st === 'menu') { const port = engine.height > engine.width; tx = car.x + (port ? CF.x * -9 : CR.x * -9 + CF.x * 1.5); tz = car.z + (port ? CF.z * -9 : CR.z * -9 + CF.z * 1.5); zm = 1.08; }
    if (G.camAt) { tx = G.camAt.x; tz = G.camAt.z; if (G.camAt.zoom) zm = G.camAt.zoom; } // для проверок и снимков: камера смотрит в заданную точку, машина остаётся где была
    const k = 1 - Math.exp(-dt * (st === 'play' ? 4.2 : 3)); G.cam.x += (tx - G.cam.x) * k; G.cam.z += (tz - G.cam.z) * k; G.cam.y = (G.cam.y || 0) + ((car.el || 0) - (G.cam.y || 0)) * k; // на эстакаде камера поднимается вместе с машиной G.zoom += (zm - G.zoom) * (1 - Math.exp(-dt * 2.2));
    G.shake *= Math.exp(-dt * 7);
    // виды «следом» и «сзади»: камера разворачивается за машиной (задним ходом — почти не разворачивается); вне игры — сразу за ней
    { const want = car.a + Math.PI; let d = want - G.camYaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      if (G.camSnap || (st !== 'play' && st !== 'pause')) { G.camYaw = want; G.camSnap = false; G.camD = 1; }
      else G.camYaw += d * (1 - Math.exp(-dt * (S.set.cam === 'chase' ? 3.4 : 2.4) * (car.vf < -0.5 ? 0.12 : 1))); }
  }
  // ---- вид камеры (этап 11.1): классика — изометрия; «следом», «сзади», «сверху» — камера с перспективой ----
  const camQ = [], _e = new THREE.Vector3(), _t = new THREE.Vector3(), _sc = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), NORTH = new THREE.Vector3(0, 0, -1);
  const setBasis = (yaw) => { VIEW.yaw = yaw; VIEW.f.x = -Math.sin(yaw); VIEW.f.z = -Math.cos(yaw); VIEW.r.x = Math.cos(yaw); VIEW.r.z = -Math.sin(yaw); };
  // луч от машины к камере «сзади»: доля пути до первой стены (дом, штабель контейнеров) — камера встаёт перед ней, а не в доме
  const camRay = (ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, L = Math.hypot(dx, dz); if (L < 0.01) return 1;
    let tm = 1; queryColliders((ax + bx) / 2, (az + bz) / 2, L / 2 + 2, camQ);
    for (const o of camQ) {
      if ((o.tag !== 'b' && o.tag !== 'cont') || o.y1 !== undefined) continue;
      let t = 2;
      if (o.t === 0) { // прямоугольник: отрезок входит в обе полосы — по x и по z
        let t0 = 0, t1 = 1; const m = 0.35;
        for (const [a, d, lo, hi] of [[ax, dx, o.x0 - m, o.x1 + m], [az, dz, o.z0 - m, o.z1 + m]]) {
          if (Math.abs(d) < 1e-9) { if (a < lo || a > hi) { t0 = 2; break; } continue; }
          let ta = (lo - a) / d, tb = (hi - a) / d; if (ta > tb) { const q = ta; ta = tb; tb = q; } t0 = Math.max(t0, ta); t1 = Math.min(t1, tb); if (t0 > t1) { t0 = 2; break; }
        }
        t = t0;
      } else if (o.t === 1) { // круг
        const fx = ax - o.x, fz = az - o.z, r = o.r + 0.35, A = dx * dx + dz * dz, B = 2 * (fx * dx + fz * dz), Cq = fx * fx + fz * fz - r * r, D = B * B - 4 * A * Cq;
        if (D >= 0) { const s = (-B - Math.sqrt(D)) / (2 * A); if (s >= 0 && s <= 1) t = s; }
      } else { // отрезок (стены домов Западного берега)
        const ex = o.x1 - o.x0, ez = o.z1 - o.z0, den = dx * ez - dz * ex;
        if (Math.abs(den) > 1e-9) { const s = ((o.x0 - ax) * ez - (o.z0 - az) * ex) / den, u = ((o.x0 - ax) * dz - (o.z0 - az) * dx) / den; if (s >= 0 && s <= 1 && u >= 0 && u <= 1) t = s; }
      }
      if (t < tm) tm = t;
    }
    return tm;
  };
  // отражения на машинах (этап 13): панорама города вокруг машины игрока — по грани за кадр; сама машина и люди на время съёмки прячутся
  // (водитель сидит как раз в точке съёмки)
  const envHide = [];
  function envStep() {
    envHide.length = 0; envHide.push(car.group); for (const t of people.types) envHide.push(t.mesh);
    engine.env.update(engine.scene, car.x, (car.el || 0) + (car.air || 0) + 1.05, car.z, envHide, engine.night, weather.rain, !!engine.sun.shadow.map || !engine.sun.castShadow);
  }
  function aimCamera(st, shx, dt) {
    const mode = st === 'photo' || st === 'replay' ? 'chase' : st === 'map' || !(st === 'play' || st === 'pause' || st === 'settings' || st === 'comic') ? 'iso' : (CAM_MODES.includes(S.set.cam) ? S.set.cam : 'iso');
    const far = engine.quality === 'high' ? 300 : engine.quality === 'mid' ? 230 : 170; // дальность вида «сзади»: дальше — дымка
    if (mode !== engine.mode || (mode === 'chase' && engine.persp.far !== far)) { engine.setView(mode, far); if (world.mats) world.mats.wet.visible = mode === 'iso'; wetP.visible = mode !== 'iso'; signals.faceCam(mode === 'iso' ? null : engine.camera); } // отражения огней в асфальте нарисованы под изометрию
    VIEW.mode = mode;
    sprops.group.visible = st !== 'map'; // на карте мелочи не нужны
    if (st === 'map') { engine.look(mapv.x, mapv.z, mapv.zoom); setBasis(CAM.yaw); if (world.lodOn) { world.lodPass(null); for (const c of traffic.cars) if (c.mesh) c.mesh.visible = true; } return; }
    if (mode === 'iso') { engine.look(G.cam.x + shx, G.cam.z + shx * 0.6, G.zoom, G.cam.y || 0); sprops.update(G.cam.x + shx, G.cam.z + shx * 0.6, SPR.iso / G.zoom + SPR.isoPad); setBasis(CAM.yaw); G.viewC = null; if (world.lodOn) { world.lodPass(null); for (const c of traffic.cars) if (c.mesh) c.mesh.visible = true; } return; }
    const y0 = G.cam.y || 0, zf = G.zoom;
    if (mode === 'top') { // сверху: север вверху
      const h = 50 / zf; _t.set(G.cam.x + shx, y0, G.cam.z + shx * 0.6); _e.set(_t.x, y0 + h, _t.z + 0.001);
      engine.lookPersp(_e, _t, NORTH, 50, _t, h * 1.7); setBasis(0); G.viewC = { x: _t.x, z: _t.z, r: h * 0.95 };
    } else if (mode === 'follow') { // следом: сверху сзади, машина едет «вверх» экрана
      const yaw = G.camYaw, Fx = -Math.sin(yaw), Fz = -Math.cos(yaw), d = 46 / zf, p = 54 * DEG;
      _t.set(G.cam.x + shx, y0, G.cam.z + shx * 0.6); _e.set(_t.x - Fx * d * Math.cos(p), y0 + d * Math.sin(p), _t.z - Fz * d * Math.cos(p));
      _sc.set(_t.x + Fx * d * 0.12, y0, _t.z + Fz * d * 0.12);
      engine.lookPersp(_e, _t, UP, 46, _sc, d * 1.6); setBasis(yaw); G.viewC = { x: _sc.x, z: _sc.z, r: d * 0.95 };
    } else if (st === 'photo' || st === 'replay') { // фоторежим и повтор (этап 11.11): облёт вокруг машины
      (st === 'photo' ? photo : replay).eye(car, _e, _t); _sc.set(_t.x, (car.el || 0), _t.z);
      engine.lookPersp(_e, _t, UP, st === 'photo' ? photo.fov : 50, _sc, 90); setBasis(Math.atan2(_t.x - _e.x, _t.z - _e.z)); G.viewC = { x: _t.x, z: _t.z, r: 72 };
    } else { // сзади, от третьего лица; если сзади стена — камера ближе к машине и чуть выше
      const yaw = G.camYaw, Fx = -Math.sin(yaw), Fz = -Math.cos(yaw), sf = clamp(car.speed / 18, 0, 1), zk = clamp(S.set.zoom, 0.7, 1.5);
      const pk = engine.aspect < 1 ? 1 / Math.sqrt(Math.max(0.35, engine.aspect)) : 1; // телефон стоя: экран узкий — камера дальше, машина не во всю ширину
      const dist = (8.2 + 2.4 * sf) * pk / zk, hgt = Math.min(3.3, (2.6 + 0.5 * sf) * Math.sqrt(pk) / Math.sqrt(zk)), cy = (car.el || 0) + (G.camAir || 0); // ниже светофоров (их лампы — от 3,7 м); в прыжке камера чуть поднимается следом
      const want = Math.max(0.28, camRay(car.x, car.z, car.x - Fx * dist, car.z - Fz * dist) - 0.06);
      G.camD += (want - G.camD) * (1 - Math.exp(-dt * (want < G.camD ? 30 : 2.5)));
      const dd = dist * G.camD;
      _e.set(car.x - Fx * dd + shx, cy + hgt + (1 - G.camD) * 1.6, car.z - Fz * dd + shx * 0.6);
      _t.set(car.x + Fx * 6, cy + 1.15, car.z + Fz * 6);
      _sc.set(car.x + Fx * far * 0.17, cy, car.z + Fz * far * 0.17);
      engine.lookPersp(_e, _t, UP, 56 + 9 * sf, _sc, far >= 300 ? 120 : 92); setBasis(yaw); G.viewC = { x: car.x + Fx * 40, z: car.z + Fz * 40, r: 72 };
    }
    signals.faceCam(engine.camera);
    { const f = engine.scene.fog, w = wetP.material.uniforms; w.uFog.value.set(f.near, f.far); w.uFar.value = engine.persp.far; } // отражения огней гаснут вместе с дымкой
    // дальнее прячется: куски города по слоям (world.lodPass), машины потока — дальше 0,55 дальности
    world.lodPass(engine.camera, engine.persp.far, engine.night);
    { const v = G.viewC || car; sprops.update(v.x, v.z, SPR.persp * engine.persp.far); } // мелочи улиц моделями — только ближние
    const cf = engine.persp.far * 0.55, cpx = engine.camera.position.x, cpz = engine.camera.position.z;
    for (const c of traffic.cars) if (c.mesh) c.mesh.visible = Math.hypot(c.x - cpx, c.z - cpz) < cf;
  }
  // ---------- этап 12.2: события «Безумной смены» и ночной гонки ----------
  function rushEvent(e) {
    if (e.t === 'start') { ui.rush(true); ui.toastLater(`Безумная смена: ${RUSH.start / 60} минуты на часах, каждый пассажир — ещё секунды!`, 3.6, 'good'); sound.play('horn'); }
    else if (e.t === 'end') {
      orders.rush = false; if (orders.state !== 'free' && orders.state !== 'done') orders.cancel(); orders.next = 6; ui.rush(false);
      ui.showRush(e); sound.play(e.rec ? 'fanfare' : 'whistle'); ui.setMoney(S.money);
    }
  }
  function raceEvent(e) {
    if (e.t === 'invite') { G.wayRace = G.way && !G.way.race ? G.way : null; G.way = { poi: e.start, race: true }; G.wayT = 0; ui.toastLater(`${e.r.name}: «Гонка до места «${e.fin.short}»? Жду у «${e.start.short}»!»`, 4.6, 'good'); sound.play('honk'); }
    else if (e.t === 'start') { G.way = null; G.wayRoute = null; if (orders.state === 'offer') orders.decline(); G.raceNext = orders.next; orders.next = 1e9; ui.countdown('3'); sound.play('ui_click'); }
    else if (e.t === 'count') { ui.countdown(String(e.n)); sound.play('ui_click'); }
    else if (e.t === 'go') { ui.countdown('Марш!'); sound.play('horn'); G.way = { poi: race.fin, race: true }; G.wayT = 0; }
    else if (e.t === 'end') {
      if (e.win) { S.money += e.prize; S.stats.raceWins = (S.stats.raceWins || 0) + 1; (S.stats.raceBeat || (S.stats.raceBeat = {}))[e.r.id] = 1; ui.setMoney(S.money); save(); ui.toastLater(`Победа! ${e.r.name} позади · +$${e.prize}`, 3.8, 'good'); sound.play('fanfare'); }
      else { ui.toastLater(`${e.r.name} у финиша ${e.r.id === 'jorge' ? 'первым' : 'первой'} — в другой раз!`, 3.6, 'bad'); sound.play('whistle'); }
    }
    else if (e.t === 'off') { if (e.why === 'late') ui.toastLater('Гонка не состоялась', 2.6); }
    if (e.t === 'end' || e.t === 'off') { G.way = G.wayRace || null; G.wayRace = null; G.wayRoute = null; G.wayT = 0; if (G.raceNext != null) { orders.next = G.raceNext; G.raceNext = null; } } // заказы снова — как были до старта
  }
  // ---------- проверка скорости (этап 12.1) ----------
  // автопилот везёт такси ~1 км по городу, камера по очереди во всех четырёх видах; в каждом: 1,2 с разгон, 3,8 с счёт кадров.
  // Потом всё как было: машина на месте, деньги, топливо, грязь, время суток; итог — во вкладке «Телефон»
  function benchStart() {
    if (G.bench) return 'busy';
    if (rush.on || race.on) return 'game';
    if (orders.state === 'toPickup' || orders.state === 'ride') return 'ride';
    if (orders.state === 'offer') orders.decline();
    const back = { ret: G.ret, x: car.x, z: car.z, a: car.a, cam: S.set.cam || 'iso', auto: G.auto, next: orders.next, money: S.money, fuel: S.fuel[S.car], bat: S.bat[S.car], dirt: grime.get(S.car), time: G.time, stats: JSON.stringify(S.stats) };
    const sn = Math.sin(car.a), cs = Math.cos(car.a); let best = null;
    const cand = pois.filter(p => p.stop).map(p => ({ p, d: Math.hypot(p.stop.x - car.x, p.stop.z - car.z) })).filter(q => q.d > 450 && q.d < 1200).sort((a, b) => Math.abs(a.d - 800) - Math.abs(b.d - 800)).slice(0, 6);
    for (const q of cand) { const r = routeTo(car.x, car.z, sn, cs, q.p, car.deck); if (r && r.pts && r.pts.length > 1 && (!best || Math.abs(r.len - 1000) < Math.abs(best.len - 1000))) best = r; }
    if (!best) return 'route';
    G.bench = { i: -1, t0: 0, n: 0, res: [], back, route: best }; G.phoneMsg = null;
    G.auto = true; orders.next = 1e9; G.nav = null;
    setState('play'); ui.bench(true); benchNext(performance.now());
    return 'ok';
  }
  function benchNext(now) {
    const B = G.bench; B.i++;
    if (B.i >= BENCH.views.length) { benchEnd(false); return; }
    S.set.cam = BENCH.views[B.i]; G.camSnap = true; B.t0 = now; B.n = 0; B.m0 = 0;
    ui.benchStep(B.i, BENCH.views.length, VIEW_NAME[S.set.cam]);
  }
  function benchTick(now) {
    const B = G.bench; if (G.state !== 'play') { benchEnd(true); return; }
    const el = now - B.t0; ui.benchProg((B.i + Math.min(1, el / (BENCH.warm + BENCH.meas))) / BENCH.views.length);
    if (el < BENCH.warm) return;
    if (!B.m0) { B.m0 = now; B.n = 0; return; }
    B.n++;
    if (now - B.m0 >= BENCH.meas) { B.res.push(Math.round(B.n * 1000 / (now - B.m0))); benchNext(now); }
  }
  function benchEnd(cancel) {
    const B = G.bench; if (!B) return; G.bench = null; const b = B.back;
    G.auto = b.auto; orders.next = b.next; S.set.cam = b.cam; G.camSnap = true;
    car.place(b.x, b.z, b.a); S.money = b.money; S.fuel[S.car] = b.fuel; S.bat[S.car] = b.bat; grime.set(S.car, b.dirt); car.setDirt(b.dirt); G.time = b.time; Object.assign(S.stats, JSON.parse(b.stats));
    ui.bench(false);
    if (!cancel && B.res.length === BENCH.views.length) {
      const lo = Math.min(...B.res), i = QL.indexOf(engine.quality);
      // совет: где-то меньше 30 кадров — уровнем ниже; везде больше 55 — уровнем выше (не выше «высокой»)
      const rec = lo < 30 && i < QL.length - 1 ? QL[i + 1] : lo >= 55 && i > 0 ? QL[i - 1] : engine.quality;
      S.set.bench = { fps: B.res, q: engine.quality, rec, at: Date.now() };
      if (S.set.quality === 'auto' && rec !== engine.quality) { G.autoQ = rec; engine.scale = 1; applyQuality(); }
    }
    G.ret = b.ret; setState('settings'); ui.tab = 'phone'; ui.renderSettings(); save();
  }
  // установка на экран «Домой»: уже стоит; браузер даст кнопку; iPhone — через «Поделиться»; окно внутри другой страницы — только с сайта
  function installMode() {
    const mm = (q) => { try { return matchMedia(q).matches; } catch (e) { return false; } };
    if (G.installed || mm('(display-mode: standalone)') || mm('(display-mode: fullscreen)') || navigator.standalone === true) return 'done';
    if (window.top !== window) return 'frame';
    if (G.installEv) return 'prompt';
    if (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)) return 'ios';
    return 'other';
  }
  function gpuName() { if (G.gpu != null) return G.gpu; let n = ''; try { const gl = engine.renderer.getContext(), x = gl.getExtension('WEBGL_debug_renderer_info'); n = String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || ''); } catch (e) { n = ''; } return (G.gpu = n.replace(/^ANGLE \((.*)\)$/, '$1').slice(0, 60)); }
  // код сохранения: «PALMA1:» и сохранение в base64 (UTF-8) — переносит игру между браузером и игрой на экране «Домой» (у iPhone они хранят отдельно)
  function saveCode() { const u = new TextEncoder().encode(JSON.stringify(S)); let b = ''; for (let i = 0; i < u.length; i += 0x8000) b += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return 'PALMA1:' + btoa(b); }
  function readSaveCode(t) {
    const m = /PALMA1:([A-Za-z0-9+/=\s]+)/.exec(t || ''); if (!m) return null;
    try { const bin = atob(m[1].replace(/\s+/g, '')), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      const json = new TextDecoder().decode(u), o = JSON.parse(json);
      if (!o || typeof o !== 'object' || typeof o.money !== 'number' || !Array.isArray(o.owned)) return null;
      return { json, money: Math.round(o.money), lvl: (levelOf(o.xp || 0) || {}).lvl || 1 };
    } catch (e) { return null; }
  }
  // автоподбор качества — как до этапа 12.1 (владелец 8 декабря: «модели стали плоскими и дешёвыми»): средний кадр за 110 кадров
  // дольше 27,5 мс — уровнем графики ниже; чёткость кадра не трогаем
  function autoQ(now) {
    const A = G.aq || (G.aq = { last: now, list: [], skip: 0 });
    const dt = Math.min(0.05, (now - A.last) / 1000); A.last = now; if (dt <= 0) return;
    if (A.skip > 0) { A.skip--; return; }
    A.list.push(dt); if (A.list.length < 110) return;
    const avg = A.list.reduce((a, b) => a + b, 0) / A.list.length; A.list.length = 0; G.fpsAvg = Math.round(1 / avg);
    const i = QL.indexOf(engine.quality); if (avg > 0.0275 && i < QL.length - 1) { G.autoQ = QL[i + 1]; applyQuality(); A.skip = 50; }
  }
  // облегчённые сетки (этап 12.1): у каждого дома-модели, машины потока и лодки — своя по расстоянию до камеры;
  // у прохожих одна сетка на вид (все копии одного вида рисуются разом) — по расстоянию от камеры до машины
  function lodFrame(st) {
    const cam = engine.camera, Hp = (engine.viewport ? engine.viewport.h : engine.height) * engine.renderer.getPixelRatio(), persp = !cam.isOrthographicCamera;
    LOD.off = !G.lodOn || st === 'photo' || !!G.lodForce; LOD.iso = !persp; // облегчённые сетки выключены (владелец: «модели стали плоскими»); G.lodOn — только для сравнения
    if (persp) { LOD.f = Hp * cam.projectionMatrix.elements[5] / 2; LOD.cx = cam.position.x; LOD.cy = cam.position.y; LOD.cz = cam.position.z; }
    else LOD.ppm = Hp / Math.max(1e-3, cam.top - cam.bottom);
    let n = 0;
    for (const S of world.sites) if (S.mesh && lodPick(S.mesh, S.x, S.cy || S.y, S.z)) n++;
    for (const c of traffic.cars) if (c.mesh && c.mesh.visible && lodPick(c.mesh, c.x, (c.el || 0) + 0.8, c.z)) n++;
    for (const b of boats.list) if (b.model && lodPick(b.m, b.m.position.x, b.m.position.y + 1, b.m.position.z)) n++;
    const dp = persp ? Math.max(3, Math.hypot(cam.position.x - car.x, cam.position.y - 1, cam.position.z - car.z)) : 0;
    for (const t of people.types) if (t.geoLo) { const lo = !LOD.off && t.lodE * (persp ? LOD.f / dp : LOD.ppm) < LOD.px; const g = lo ? t.geoLo : t.geo; if (t.mesh.geometry !== g) t.mesh.geometry = g; if (lo) n++; }
    LOD.n = n;
  }
  function loop(now) {
    requestAnimationFrame(loop);
    let dt = Math.min(0.05, (now - last) / 1000); last = now; if (dt <= 0) return;
    if (G.fixedDt) dt = G.fixedDt;
    if (G.budget != null) { if (G.budget > 0) G.budget--; else dt = 1e-6; } // для съёмки роликов: ровно один шаг на кадр
    const st = G.state;
    ui.tick(dt);
    if (st === 'shop' || st === 'garage') { sound.ambient(st === 'garage' ? 1 : 0.35, 0, st, weather.rain); show.update(dt); show.render(); window.__frames = (window.__frames || 0) + 1; return; }
    if (st === 'play' && G.slowT > 0) G.slowT -= dt; else if (st !== 'play') G.slowT = 0;
    { const want = G.slowT > 0 ? G.slowK : 1; if (!(G.slowT > 0)) G.slowK = 1; G.ts = (G.ts || 1) + (want - (G.ts || 1)) * Math.min(1, dt * 12); }
    const n = G.steps || 1; for (let i = 0; i < n; i++) step(dt * G.ts); // замедление трюка (езда со стилем)
    if (st === 'replay' && !replay.step(dt, car)) H.replayExit(); // повтор кончился — снова игра
    if (replay.offer && (st !== 'play' || G.time > replay.offer.until)) { if (st === 'play' || st === 'menu') replay.offer = null; ui.replayOffer(false); } else if (replay.offer && st === 'play') ui.replayOffer(true);
    if (st === 'play') { sound.ev = onBattery(); sound.engine(car.speed / car.P.vmax, G.auto ? 0.5 : input.abs ? input.abs.mag : (Math.abs(car.speed) < 1 || input.thr * car.speed > 0 ? Math.abs(input.thr) : 0), car.skid, true); hud(dt); }
    if (st !== 'load') sound.tick();
    const ng = G.forceNight != null ? G.forceNight : nightAt(G.time);
    // море слышно, когда вода рядом: считаем долю воды вокруг машины три раза в секунду
    G.seaT = (G.seaT || 0) - dt;
    if (G.seaT <= 0) { G.seaT = 0.33; let w = 0; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, cx = Math.cos(a), sz = Math.sin(a); if (surfaceR(car.x + cx * 15, car.z + sz * 15) === 'water') w += 1.5; if (surfaceR(car.x + cx * 30, car.z + sz * 30) === 'water') w += 1; } G.seaK = Math.min(1, w / 8); }
    if (st !== 'load') sound.ambient(ng, G.seaK || 0, 'city', weather.rain);
    if (Math.abs(ng - engine.night) > 0.002 || !G.nightInit) { G.nightInit = true; engine.setNight(ng); world.setNight(ng); car.setNight(ng); signals.setNight(ng); }
    // дождь: свет тускнеет и холоднеет, асфальт сильнее отражает огни
    if (engine.setWeather(weather.rain) || Math.abs(weather.wet - (G.wetShown || 0)) > 0.01) { G.wetShown = weather.wet; world.setNight(engine.night); }
    rainFx.visible = weather.rain > 0.02 && st !== 'map'; if (rainFx.visible) { const u = rainFx.material.uniforms; u.uAspect.value = engine.aspect; u.uLayers.value = engine.quality === 'min' ? 1 : engine.quality === 'low' ? 2 : 3; }
    // лужи: на слабой графике — только потемнение и блеск; с обработкой кадра — отражения (на высокой — и на всей мокрой дороге)
    U.uWetQ.value = engine.quality === 'min' || engine.quality === 'low' ? 0 : !(engine.post.on && engine.post.depthOk) ? 1 : engine.quality === 'high' ? 3 : 2;
    for (const e of weather.events) { if (e === 'thunder') { if (st === 'play' || st === 'menu') atmos.strike(atmos.nextDist != null ? { dist: atmos.nextDist } : null); } else if (st === 'play') ui.toast(e === 'start' ? 'Пошёл дождь: дорога скользкая, тариф +25%' : 'Дождь кончился', 3.2); } weather.events.length = 0;
    // молния и гром (этап 11.10): вспышка — сразу, гром — когда дойдёт звук (дальняя молния — тише)
    for (const e of atmos.events) if (e.t === 'thunder' && (st === 'play' || st === 'menu')) sound.play('thunder', 0.3 + 0.7 * e.k, Math.random() * 1.4 - 0.7); atmos.events.length = 0;
    engine.setFlash(atmos.flash); engine.sky.bolt(atmos.bolt);
    { const F = engine.post.fx, n = engine.night; F.flash = atmos.flash; F.mist = atmos.mist; F.rays = atmos.rays; F.sun.copy(engine.sunDir);
      F.mistCol.setRGB(0.82 + (0.1 - 0.82) * n, 0.74 + (0.09 - 0.74) * n, 0.75 + (0.15 - 0.75) * n); F.rayCol.setRGB(0.95, 0.56, 0.28).multiplyScalar(0.3 * (1 - 0.6 * n));
      engine.setMist(atmos.mist, F.mistCol); }
    // зона спроса открылась — сказать игроку, где и насколько дороже
    for (const e of demand.events) if (e.t === 'start' && st === 'play') { ui.toastLater(`Высокий спрос ${e.zone.name}: тариф ×${String(e.zone.k).replace('.', ',')}`, 4, 'good'); sound.play('offer'); } demand.events.length = 0;
    for (const e of concert.events) if (st === 'play') {
      if (e.t === 'soon') { ui.toastLater('Скоро концерт у «Рио»: зрители едут туда', 4.2, 'good'); sound.play('offer'); }
      else if (e.t === 'show') ui.toastLater('Концерт у «Рио» начался', 3.2, 'good');
      else if (e.t === 'out') { ui.toastLater('Концерт кончился — у «Рио» ждут такси', 4.2, 'good'); sound.play('offer'); }
    } concert.events.length = 0;
    for (const e of style.events) if (st === 'play') {
      if (e.t === 'lost') { ui.stylePop(e.text, 0, 1, 'lost'); continue; }
      ui.stylePop(e.text, e.pts, e.k, e.t); sound.stunt('chime', 1 + 0.1 * (e.k - 1) * 2); if (e.k > (S.stats.chainBest || 0)) S.stats.chainBest = e.k;
      if (replay.worthy(e)) replay.propose(G.time, e); // яркий трюк — можно посмотреть повтор (этап 11.11)
      if (e.t === 'near') { sound.stunt('whoosh'); G.shake = Math.max(G.shake, 0.18); slowMo(0.4, 0.35); }
      orders.stunt(e.pts);
    } style.events.length = 0;
    if (st === 'play') { const L = style.live; if (L) ui.stylePop(L.text, 0, 1, 'drift', true);
      if (!G.rampTold) for (const r of RAMPS) if (Math.hypot(car.x - r.x, car.z - r.z) < 70) { G.rampTold = true; ui.toastLater('Трамплин у причала! Разгонись вдоль кранов — и в полёт', 4, 'good'); break; } }
    ui.styleTick(dt);
    for (const e of nyEve.events) if (st === 'play') {
      if (e.t === 'soon') { ui.toastLater('Новогодняя ночь! Город едет к ёлке у мэрии — тариф ×1,3', 4.4, 'good'); sound.play('offer'); }
      else if (e.t === 'show') ui.toastLater('Куранты бьют двенадцать!', 3, 'good');
      else if (e.t === 'midnight') ui.toastLater(`С Новым ${NY.year} годом! Салют над мэрией`, 4.2, 'good');
      else if (e.t === 'out') { ui.toastLater('Праздник кончился — у мэрии ждут такси, тариф ×1,6', 4.2, 'good'); sound.play('offer'); }
      else if (e.t === 'strike' && NY.tree) { sound.fw('bell', clamp(1.15 - Math.hypot(car.x - NY.tree.x, car.z - NY.tree.z) / 420, 0.15, 1), panOf(NY.tree.x, NY.tree.z)); if (garlands) garlands.flash = 1; }
    } nyEve.events.length = 0;
    sound.concert(st === 'play' && gig && concert.phase === 'show' ? Math.pow(clamp(1 - (Math.hypot(car.x - gig.x, car.z - gig.z) - 20) / 160, 0, 1), 1.6) : 0);
    if (st === 'play') { const pc = police.pursuer, pl = pc ? clamp(1.2 - police.dist / 90, 0.18, 1) : 0, al = sched.amb.siren(car), ac = sched.amb.c; sound.siren(Math.max(pl, al), pl >= al ? (pc ? panOf(pc.x, pc.z) : 0) : panOf(ac.x, ac.z)); sound.wetRoad(weather.wet * clamp((car.speed - 2) / 11, 0, 1) * (car.onWalk ? 0.3 : 1)); } else sound.wetRoad(0);
    if (st === 'settings') { const r = ui.previewRect(); engine.viewport = r; engine.updateFrustum(); G.zoom = S.set.zoom; G.cam.x = car.x; G.cam.z = car.z; }
    G.camAir = (G.camAir || 0) + ((car.air || 0) * 0.6 - (G.camAir || 0)) * Math.min(1, dt * 5); // камера «сзади» плавно следует за машиной в прыжке
    const shx = G.shake > 0.003 ? (Math.sin(now * 0.071) + Math.sin(now * 0.113)) * G.shake * 0.5 : 0;
    aimCamera(st, shx, dt);
    dfx.update(st === 'play' ? dt * n : 0, car, engine, ng, st === 'play', weather.wet);
    if (garlands || fireworks) {
      const cam = engine.camera, Hp = (engine.viewport ? engine.viewport.h : engine.height) * engine.pixelRatio, persp = !cam.isOrthographicCamera;
      const px = persp ? Hp * cam.projectionMatrix.elements[5] / 2 : Hp / Math.max(1e-3, cam.top - cam.bottom); // точек на метр, как у искр
      if (garlands) garlands.flush(dt, px, persp, engine.quality === 'low' || engine.quality === 'min');
      if (nySky && (st === 'play' || st === 'menu')) { nyView.iso = !persp; nyView.cx = G.cam.x; nyView.cz = G.cam.z; nySky.update(dt * n, ng, nyEve, nyView); }
      if (fireworks) fireworks.flush(px, persp);
    }
    if (st !== 'pause') spinSites(world, dt * n, G.cam.x, G.cam.z);
    { const nav = st === 'play' && !orders.route && G.nav ? G.nav : null, way = st === 'play' && !orders.route && !nav && G.way ? G.way : null;
      const ot = orders.target(), zp = (ot && ot.chase ? null : ot) || (nav ? nav.poi : null) || (way ? way.poi : null) || (hail.poi && (orders.state === 'free' || orders.state === 'offer') ? hail.poi : null); // за машиной — без зоны, пока она едет; голосующий — круг у бордюра (этап 12.2)
      if (zp !== G.zoneP) { G.zoneP = zp; fx.setZone(zp); }
      // цвет стрелок: к пассажиру и адресу — мятные, к заправке — янтарные, к своей точке на карте — сиреневые
      const tint = nav ? 0xffc24a : way ? WAY_COL : 0x62eeae; if (tint !== G.tint) { G.tint = tint; fx.setTint(tint); }
      fx.update(st === 'pause' || st === 'map' ? 0 : dt * n, st === 'play' ? (orders.route || (nav && nav.route) || (way && G.wayRoute)) : null, S.set.arrows && (orders.state === 'toPickup' || orders.state === 'ride' || !!nav || !!way), G.time); }
    if (st === 'settings') { engine.renderer.setScissorTest(false); engine.renderer.setViewport(0, 0, engine.width, engine.height); engine.renderer.setClearColor(0x34142c, 1); engine.renderer.clear(); engine.renderer.setClearColor(0x157f78, 1); }
    if (st !== 'map') { const vc = G.viewC; if (vc) people.draw(vc.x, vc.z, vc.r); else people.draw(G.cam.x, G.cam.z, Math.hypot(engine.halfW, engine.halfH / Math.sin(CAM.pitch)) + 6); }
    lodFrame(st);
    // карта на весь экран: город рисуется, только когда вид сдвинули (и пару кадров после — тени и свечение), слой с подписями — каждый кадр
    if (st === 'map') {
      if (Math.abs(mapStyle.uN.value - engine.night) > 0.002) { mapStyle.set(true, engine.night); mapv.dirty = true; } // время суток сменилось — карта тоже
      if (mapv.dirty) { mapv.dirty = false; G.mapStill = 0; }
      if (G.mapStill++ < 3) engine.render();
      const t = orders.target(); mapv.draw({ t: G.time, car, route: orders.route || (G.nav && G.nav.route), routeCol: orders.route ? '#ff4fc4' : '#ffc24a', way: G.way && G.way.poi, wayRoute: G.wayRoute,
        target: t && t.stop, targetId: t && t.id, kind: orders.state === 'ride' ? 'dest' : 'pick', zone: demand.zone, lvl: career.lvl, night: engine.night });
    } else { envStep(); engine.render(); }
    if (G.snap) { G.snap = false; try { canvas.toBlob((b) => { if (!b) return; photo.blob = b; photo.shots++; S.stats.photos = (S.stats.photos || 0) + 1; if (photo.url) URL.revokeObjectURL(photo.url); photo.url = URL.createObjectURL(b); ui.photoPreview(photo.url, !!(navigator.canShare && navigator.canShare({ files: [new File([b], 'p.png', { type: 'image/png' })] }))); }, 'image/png'); } catch (e) { console.warn('снимок', e); } } // фоторежим (этап 11.11)
    window.__frames = (window.__frames || 0) + 1;
    // снимок города для мини-карты — по куску за кадр, после основного кадра (тени вернутся к своей коробке в следующем)
    // снимок — когда придут модели зданий и животных; на медленной сети не ждём дольше 20 с игры (тогда, с моделями, — ещё раз)
    if (st === 'play' && !G.bakeStarted) G.bakeWait = (G.bakeWait || 0) + dt;
    if (!bake.busy && st !== 'load' && st !== 'map' && ((!G.bakeStarted && (G.modelsDone || G.bakeWait > 20)) || (G.bakeStarted && G.modelsDone && !G.bakeFull))) { G.bakeFull = !!G.modelsDone; G.bakeStarted = true; bake.start(); }
    // кусок не снялся (на части телефонов — из-за сглаживания в буфере снимка): снимаем заново без сглаживания, второй раз — бросаем
    if (bake.busy && st !== 'map') { try { bake.step(engine.scene, bakePrep); } catch (e) { console.warn('снимок карты', e); if (bake.ms !== false) { bake.ms = false; if (bake.rt) { bake.rt.dispose(); bake.rt = null; } bake.start(); } else bake.queue = null; } }
    // счётчик кадров (этап 12.1): раз в полсекунды — по настоящему времени, а не по шагу игры
    { const F = G.fc || (G.fc = { t0: now, n: 0 }); F.n++; const el = now - F.t0; if (el >= 500) { G.fpsNow = el > 2000 ? 0 : Math.round(F.n * 1000 / el); F.t0 = now; F.n = 0; if (S.set.fps) ui.setFps(G.fpsNow, engine.quality, engine.scale, S.set.quality === 'auto'); } }
    if (G.bench) benchTick(now);
    // автоподбор качества
    if (st === 'play' && S.set.quality === 'auto' && !G.fixedDt && !G.bench) autoQ(now); else if (G.aq) G.aq.last = now;
    acc += dt; if (acc > 0.05 && (st === 'play' || st === 'pause')) { acc = 0; const t = orders.target(); mini.draw(car, orders.route, orders.state === 'toPickup' && t ? t.stop : null, orders.state === 'ride' && t ? t.stop : null, S.set.mapRot, G.time, { fuel: fuelStopsXZ, charge: chargeStopsXZ, low: energyLow() ? (spec().energy === 'ev' ? 'charge' : 'fuel') : '', cops: copCars, chase: orders.chaseCar(), rivals: rivals.list, amb: sched.amb.c && sched.amb.st !== 'idle' ? sched.amb.c : null, buses: sched.off ? null : sched.buses.list, fleet: traffic.cars.filter(c => c.fleet), hail: hail.p && (orders.state === 'free' || orders.state === 'offer') ? hail.p : null, flams: flams.near(car, G.flamNear || (G.flamNear = [])), nav: G.nav && !orders.route ? G.nav.route : null, way: G.way && G.way.poi, wayRoute: G.wayRoute, night: engine.night, dist: orders.route ? fmtKm(orders.remain) : G.nav && G.nav.route ? fmtKm(G.nav.route.len) : G.way && G.wayRoute ? fmtKm(G.wayRoute.len) : '', zone: demand.zone, viewF: VIEW.mode === 'iso' || (VIEW.mode === 'top' && S.set.mapRot) ? null : VIEW.f, gig: concert.on ? { x: gigPoi.stop.x, z: gigPoi.stop.z, show: concert.phase === 'show' } : null }); }
  }
  function hud(dt = 0) {
    const os = orders.state, o = orders.order;
    let text = 'Свободен', sub = '';
    if (os === 'free') { // свободен: уровень и рейтинг; пока открыта зона спроса — она и сколько ей осталось
      const Z = demand.zone, cl = Math.max(0, Math.ceil(concert.left)), mmss = (n) => `${Math.floor(n / 60)}:${String(n % 60).padStart(2, '0')}`;
      const nl = Math.max(0, Math.ceil(nyEve.left));
      if (nyEve.on && !Z && !(concert.on && career.lvl >= CONCERT.lvl)) sub = nyEve.phase === 'soon' ? `<span class="ny">Новогодняя ночь</span> · куранты через <b>${mmss(nl)}</b>` : nyEve.phase === 'show' ? `<span class="ny">Новогодняя ночь</span> · у ёлки · <b>${mmss(nl)}</b>` : `<span class="ny">С праздника ×1,6</span> мэрия · <b>${mmss(nl)}</b>`;
      else if (concert.on && !Z && career.lvl >= CONCERT.lvl) sub = concert.phase === 'soon' ? `<span class="gg">Концерт у «Рио»</span> · через <b>${mmss(cl)}</b>` : concert.phase === 'show' ? `<span class="gg">Концерт у «Рио»</span> · идёт · <b>${mmss(cl)}</b>` : `<span class="gg">С концерта ×1,6</span> «Рио» · <b>${mmss(cl)}</b>`;
      else if (Z) { const left = Math.max(0, Math.ceil(Z.left)); sub = `<span class="dm">Спрос ×${String(Z.k).replace('.', ',')}</span> ${Z.short} · <b>${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}</b>`; }
      else sub = `<span class="lv">Ур. ${career.lvl}</span>${S.stats.rated > 0 ? ` · <span class="rt">★ ${fmtRating(S.stats.rating)}</span>` : ' · ' + titleOf(career.lvl)}`;
    }
    if (os === 'toPickup') { text = 'К пассажиру'; sub = `${o.from.short} · <b>${fmtKm(orders.remain)}</b>`; const rv = o.rival && rivals.by(o.rival); if (rv && rv.st === 'go') sub += ` · <span class="riv" style="color:${rv.col}">${rv.name} ${fmtKm(rivals.left(rv))}</span>`; } // соперник тоже едет (этап 11.6)
    else if (os === 'boarding') text = 'Посадка';
    else if (os === 'ride') {
      text = o.story ? o.story.title : o.reg && REGS[o.reg] ? REGS[o.reg].name : KINDS[o.kind] && KINDS[o.kind].name ? KINDS[o.kind].name : 'В пути';
      const five = (cls, n, tip) => `<span class="${cls}" title="${tip}">${[0, 1, 2, 3, 4].map(i => `<i class="${i < n ? '' : 'off'}"></i>`).join('')}</span>`;
      let tail;
      if (o.kind === 'rush' || (o.kind === 'flight' && !o.gone)) { const left = Math.ceil(o.par - o.time), a = Math.abs(left); tail = `<span class="clock${left < 0 ? ' late' : ''}" title="Осталось времени">${left < 0 ? '−' : ''}${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}</span>`; }
      else if (o.kind === 'flight') tail = '<span class="clock late" title="Опоздали к посадке">рейс улетел</span>';
      else if (o.kind === 'fragile' || o.kind === 'cargo') tail = five(o.kind === 'cargo' ? 'cargo crate' : 'cargo', o.cargo, 'Груз цел');
      else { const late = o.kind === 'tourist' ? 0 : Math.max(0, o.time - o.par) / o.par, soft = o.kind === 'tourist' || o.kind === 'vip' ? 0.12 * o.jolts : 0;
        const kk = (o.kind === 'vip' && o.crashes ? 0 : Math.max(0, 1 - 0.25 * o.crashes - 0.1 * o.scares - soft)) * (0.3 + 0.7 * Math.max(0, 1 - late)); tail = five('tips', Math.round(kk * 5), 'Чаевые'); }
      const ch = o.chase && !o.chase.end ? o.chase : null; // за машиной: сколько до неё и сколько продержались рядом
      if (ch) sub = ch.car ? `не упусти · <span class="chase${ch.d > CHASE.near ? ' far' : ''}" title="До машины">${Math.round(ch.d)} м</span>${five('follow', Math.min(5, Math.floor(5 * ch.t / ch.need)), 'Сколько продержались рядом')}` : 'высматриваем машину…';
      else sub = `${o.via && !o.viaDone ? 'заезд: ' + o.via.short : o.to.short} · <b>${fmtKm(orders.remain)}</b>${tail}`;
    } else if (os === 'errand') { text = 'С заездом'; sub = 'пассажир вышел по делу — ждём'; }
    else if (os === 'alight' || (os === 'done' && !orders.paid)) text = 'Высадка';
    // ночная гонка (этап 12.2): старт, отсчёт, до финиша — у вас и у соперника
    if (race.on && (os === 'free' || os === 'offer')) {
      const r = race.r; text = 'Гонка';
      if (race.st === 'invite') sub = `старт у «${race.start.short}» · <b>${fmtKm(G.wayRoute ? G.wayRoute.len : Math.hypot(car.x - race.start.stop.x, car.z - race.start.stop.z))}</b> · <span class="riv" style="color:${r.col}">${r.name}</span>`;
      else if (race.st === 'count') sub = 'на старте — отсчёт';
      else { const f = race.fin.stop; sub = `до финиша <b>${fmtKm(G.wayRoute ? G.wayRoute.len : Math.hypot(car.x - f.x, car.z - f.z))}</b> · <span class="riv" style="color:${r.col}">${r.name} ${fmtKm(traffic.goalLeft(r.c))}</span>`; }
    }
    if (rush.on) ui.rushTime(rush.t, rush.n, rush.sum);
    const key = text + '|' + sub;
    if (key !== shownStatus) { shownStatus = key; ui.setStatus(text, sub); }
    if (os === 'offer') ui.offerTime(1 - orders.t / 14);
    if (orders.ask) ui.replyTime(orders.ask.t / orders.ask.T); else if (ui.replyOn) ui.showReply(null);
    // итог смены — когда нет карточки заказа; сам прячется через 11 с (или по касанию)
    if (G.comicQ && G.state === 'play' && os === 'free' && ui.el('done').classList.contains('hide')) { const q = G.comicQ; G.comicQ = null; playComic([q]); return; } // развязка главы второго сезона
    if (G.shiftCard && G.state === 'play' && (os === 'free' || os === 'toPickup' || os === 'ride') && ui.el('done').classList.contains('hide')) { const tb = rivals.off || career.lvl < RIV.lvl ? null : rivals.table(), pl = tb ? tb.findIndex(q => q.id === 'me') + 1 : 0; ui.showShift(G.shiftCard, pl ? `${pl}-е из ${tb.length}` : ''); G.shiftCard = null; sound.play('upgrade'); }
    if (ui.shiftT > 0) { ui.shiftT -= dt; if (ui.shiftT <= 0) ui.hideShift(); }
    // топливо, полиция
    { const E0 = spec(); ui.setFuel(fuelK(), energyLow(), E0.energy, E0.energy === 'hybrid' ? batShare() : 0); }
    ui.setDirt(grime.get(S.car), GRIME.tipFrom); // грязь (этап 11.11)
    ui.setCop(police.state !== 'calm' ? 'hot' : police.eye ? 'near' : '');
    if (police.state === 'stop') ui.wanted('Полиция: остановитесь!', 1 - police.t / COP.stop);
    else if (police.state === 'chase') ui.wanted(police.t < 3.2 ? 'Погоня! Остановитесь или оторвитесь' : `Погоня · до отрыва ${Math.max(0, Math.ceil((COP.far - police.route) / 5) * 5)} м`, 1 - clamp(police.route / COP.far, 0, 1));
    else if (sched.amb.behind) ui.wanted('Скорая сзади — уступите дорогу', 1 - clamp(((sched.amb.c && sched.amb.c.blockT) || 0) / AMB.block, 0, 1), 'amb'); // этап 11.9
    else ui.wanted(null);
    // вход в автосалон и гараж, заправка у колонки (место считает шаг мира)
    const en = G.enter, tch = input.touch || coarse;
    if (orders.ask && !G.fueling) ui.hint(null); // пока пассажир ждёт ответа, внизу — его кнопки (подсказка «Войти» вернётся после)
    else if (G.fueling) ui.hint(G.fueling.key === 'bat' ? (tch ? `Зарядка… ${Math.round(S.bat[S.car])} кВт·ч · <kbd>хватит</kbd>` : `Зарядка… ${Math.round(S.bat[S.car])} кВт·ч · <kbd>E</kbd> — хватит`) : `Заправка… <kbd>${Math.round(S.fuel[S.car])} л</kbd>`);
    else if (en && en.func === 'fuel' && os !== 'offer') { const E = spec(), pk = perks(career.lvl).fuel, lit = fuelFill(S.fuel[S.car], E.tank, S.money, pk), full = E.tank - S.fuel[S.car] < 0.5;
      ui.hint(!E.tank ? 'Здесь бензин — электромобилю нужна зарядка' : full ? 'Бак полон' : lit < 1 ? 'Не хватает денег на бензин' : tch ? `Заправить: <kbd>$${fuelCost(lit, pk)}</kbd>` : `<kbd>E</kbd> — заправить: $${fuelCost(lit, pk)}`); }
    else if (en && en.func === 'charge' && os !== 'offer') { const E = spec(), pk = perks(career.lvl).fuel, kwh = chargeFill(S.bat[S.car], E.bat, S.money, pk), full = E.bat - S.bat[S.car] < 0.3;
      ui.hint(!E.bat ? 'Зарядка — для электромобилей и гибридов' : full ? 'Батарея заряжена' : kwh < 0.5 ? 'Не хватает денег на зарядку' : tch ? `Зарядить: <kbd>$${chargeCost(kwh, pk)}</kbd>` : `<kbd>E</kbd> — зарядить: $${chargeCost(kwh, pk)}`); }
    else if (en && os !== 'offer') { const what = PLACE_DO[en.func] ? ` · ${PLACE_DO[en.func]}` : ''; ui.hint(tch ? `Войти: <kbd>${en.name}</kbd>${what}` : `<kbd>E</kbd> — войти: ${en.name}${what}`); } else ui.hint(null);
    // маркеры
    const tg = orders.target();
    if (tg && (os === 'toPickup' || os === 'ride')) {
      const wx = os === 'toPickup' ? tg.wait.x : tg.stop.x, wz = os === 'toPickup' ? tg.wait.z : tg.stop.z, chs = tg.chase ? orders.chaseCar() : null; // chs — машина, за которой едем
      engine.project(wx, chs ? (chs.y || 0) + 2.6 : os === 'toPickup' ? 2.7 : 2.9, wz, prj);
      const m = 44 * ui.hs + 14, W = engine.width, Hh = engine.height;
      if (prj.x < m || prj.x > W - m || prj.y < m + 70 * ui.hs || prj.y > Hh - m) {
        const cx = W / 2, cy = Hh / 2, dx = prj.x - cx, dy = prj.y - cy, f = Math.max(Math.abs(dx) / (cx - m), Math.abs(dy) / (cy - m - 30 * ui.hs));
        ui.mark('t', chs ? 'arrowR' : 'arrow', cx + dx / f, cy + dy / f, Math.atan2(dx, -dy), false);
      } else ui.mark('t', chs ? 'target' : os === 'toPickup' ? 'person' : 'dest', prj.x, prj.y, 0, !chs);
    } else ui.mark('t', null);
    // соперник, который едет за нашим пассажиром: значок над его машиной (этап 11.6)
    { const cur = os === 'offer' ? orders.offer : os === 'toPickup' ? o : null, rv = cur && cur.rival ? rivals.by(cur.rival) : null;
      if (rv && rv.st === 'go') { const k = rv.c; engine.project(k.x, (k.y || 0) + 2.7, k.z, prj); const m = 40 * ui.hs; if (prj.x < m || prj.x > engine.width - m || prj.y < m + 60 * ui.hs || prj.y > engine.height - m) ui.mark('rv', null); else ui.mark('rv', 'riv_' + rv.id, prj.x, prj.y, 0, true); } else ui.mark('rv', null); }
    // зона спроса: значок над каждым её адресом, пока он в кадре (когда везёшь пассажира — не до того)
    { const Z = demand.zone, show = Z && (os === 'free' || os === 'offer');
      for (let i = 0; i < 5; i++) { const id = show && Z.pois[i]; if (!id) { ui.mark('z' + i, null); continue; } const P = poiById(id);
        engine.project(P.wait.x, 3.4, P.wait.z, prj); const m = 40 * ui.hs;
        if (prj.x < m || prj.x > engine.width - m || prj.y < m + 60 * ui.hs || prj.y > engine.height - m) ui.mark('z' + i, null); else ui.mark('z' + i, 'hot', prj.x, prj.y, 0, true); } }
    // концерт: нота над театром (над огоньком спроса, если он там же)
    if (concert.on && (os === 'free' || os === 'offer')) { const P = poiById(CONCERT.poi), up = demand.zone && demand.zone.pois.includes(P.id) ? 54 * ui.hs : 0; engine.project(P.wait.x, 3.4, P.wait.z, prj); const m = 40 * ui.hs;
      if (prj.x < m || prj.x > engine.width - m || prj.y < m + 60 * ui.hs || prj.y > engine.height - m) ui.mark('g', null); else ui.mark('g', 'gig', prj.x, prj.y - up, 0, true); } else ui.mark('g', null);
    // этап 12.2: голосующий — рука над ним; ночная гонка — флажок над стартом, потом над финишем
    { const p = hail.p && (os === 'free' || os === 'offer') ? hail.p : null; const m = 40 * ui.hs;
      if (p) { engine.project(p.x, 2.9, p.z, prj); if (prj.x < m || prj.x > engine.width - m || prj.y < m + 60 * ui.hs || prj.y > engine.height - m) ui.mark('hl', null); else ui.mark('hl', 'hand', prj.x, prj.y, 0, true); } else ui.mark('hl', null);
      const P = race.st === 'invite' ? race.start : race.st === 'go' ? race.fin : null;
      if (P) { const w = P.wait || P.stop; engine.project(w.x, 3.6, w.z, prj); if (prj.x < m || prj.x > engine.width - m || prj.y < m + 60 * ui.hs || prj.y > engine.height - m) ui.mark('rc', null); else ui.mark('rc', 'flag', prj.x, prj.y, 0, true); } else ui.mark('rc', null); }
    if (nyEve.on && NY.tree && (os === 'free' || os === 'offer')) { engine.project(NY.tree.x, NY.tree.top + 1.5, NY.tree.z, prj); const m = 40 * ui.hs;
      if (prj.behind || prj.x < m || prj.x > engine.width - m || prj.y < m + 60 * ui.hs || prj.y > engine.height - m) ui.mark('n', null); else ui.mark('n', 'nytree', prj.x, prj.y, 0, true); } else ui.mark('n', null);
    // табло автобусных остановок рядом с такси: номер маршрута, остановка, когда автобус (этап 11.9)
    { let k = 0; if (G.state === 'play' && !sched.off) for (const B of BUS_STOPS) { if (k >= 2) break; if (Math.hypot(B.sx - car.x, B.sz - car.z) > BUS.near) continue; engine.project(B.sx, 3.6, B.sz, prj); const m = 30 * ui.hs;
        if (prj.behind || prj.x < m || prj.x > engine.width - m || prj.y < m + 50 * ui.hs || prj.y > engine.height - m) continue; ui.tag('bus' + k, `<b style="background:${B.r.css}">${B.r.id}</b>${B.name} <em>${sched.buses.etaText(B)}</em>`, prj.x, prj.y); k++; }
      for (; k < 2; k++) ui.tag('bus' + k, null); }
    // облачко с репликой держится над машиной
    if (ui.sayT > 0) { engine.project(car.x, 2.5, car.z, prj); const hw = Math.max(120 * ui.hs, (ui.sayW || 0) / 2 + 8); ui.sayAt(clamp(prj.x, hw, engine.width - hw), Math.max(prj.y, 150 * ui.hs)); }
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
  const dbgOrder = (from, to, n = 1, lug = false, kind = 'normal', via = null) => { const f = poiById(from), t = poiById(to), K = KINDS[kind], v = via ? poiById(via) : null; if (orders.state !== 'free') orders.cancel();
    const A = v ? poiTrip(f, v) : null, B = v ? poiTrip(v, t) : null, len = v ? A.len + B.len : poiDistance(f, t), sig = v ? A.sig + B.sig : poiTrip(f, t).sig, par = (v ? parTime(A.len, A.sig) + parTime(B.len, B.sig) : parTime(len, sig)) * (K.parK || 1); // via — остановка по пути («С заездом»)
    orders.offer = { from: f, to: t, len, n, lug: lug || !!K.lug, kind, sig, via: v, fare: Math.round((5 + 12.5 * len * 0.0025) * (1 + 0.2 * (n - 1)) * (K.fareK || 1)), par }; orders.set('offer'); };
  const dbgTp = (id, back = 0) => { const st = poiById(id).stop; const ax = st.kind === 'h' ? 1 : 0, az = st.kind === 'h' ? 0 : 1; let a = st.ang; car.place(st.x - Math.sin(a) * back, st.z - Math.cos(a) * back, a); G.cam.x = car.x; G.cam.z = car.z; void ax; void az; };
  const dbgRide = (from, to, n = 1, lug = false, kind = 'normal', via = null) => { dbgOrder(from, to, n, lug, kind, via); orders.accept(); for (const p of orders.pax) { p.inCar = true; p.vis = false; p.dirty = true; } orders.set('ride'); orders.routeT = 0; orders.order.helloT = 0.6; orders.order.r0 = 0; };
  // новая версия игры на сайте (этап 12.2): номер сборки — в ссылке на app.js; вернулись к игре (или прошло 10 минут) — сверяем
  // со страницей на сайте; там новее — кнопка «Обновить». Иначе открытая вкладка так и показывает прошлую версию
  const BUILD = (/[?&]v=([0-9a-f]{6,})/.exec((document.querySelector('script[src*="app.js"]') || {}).src || '') || [])[1] || '';
  let verT = 0;
  const verCheck = async (html) => {
    if (!BUILD || G.newBuild) return G.newBuild || null;
    if (html == null) { const now = Date.now(); if (now - verT < 60000) return null; verT = now; try { const r = await fetch('index.html', { cache: 'no-store' }); if (!r.ok) return null; html = await r.text(); } catch (e) { return null; } }
    const m = /app\.js\?v=([0-9a-f]{6,})/.exec(html || ''); if (m && m[1] !== BUILD) { G.newBuild = m[1]; ui.newVersion(true); }
    return G.newBuild || null;
  };
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') verCheck(); });
  setInterval(() => { if (document.visibilityState === 'visible') verCheck(); }, 600000);
  // машина модели целиком (кузов и стекло) — для снимков моделей в проверках и сравнениях (этап 12.5)
  // для проверки моделей: машина сама по себе, как в потоке — color перекрашивает (null — заводской цвет), огни слушаются g.userData.sig (тормоз, поворотники)
  const previewCar = async (id, color = null) => { const m = await loadModel(id); if (!m) return null; const g = new THREE.Group(), sig = sigUniforms(m.meta), b = new THREE.Mesh(m.geo, carMat(repaint(m.tex, m.meta.paint, color), {}, null, -1, sig)); b.castShadow = true; b.receiveShadow = true; g.add(b, lampGlow(m.meta.L0, m.meta.L1, m.meta.W, sig, 0.85, m.meta.lampH)); if (m.glassGeo) g.add(new THREE.Mesh(m.glassGeo, glassMat())); g.userData.sig = sig.uSig.value; return g; };
  window.__dbg = { U, previewCar, wetP, verCheck, BUILD, hud, hail, HAIL, rush, RUSH, race, RACE, flams, FLAM, ach, ACH, achCount, RAMP_SPOTS, RAMP_N, GR, colliders, curbPoi, LOD, lodPick, lodFrame, AQ, autoQ, applyQuality, BENCH, benchStart, benchEnd, installMode, saveCode, readSaveCode, photo, PHOTO, replay, REPLAY, grime, GRIME, tipCut, washPrice, atmos, MIST, RAYS, BOLT, mistAt, raysAt, WAKE, WATER_Y, sprops, STREET, SPR, sched, BUS, BUS_ROUTES, BUS_STOPS, AMB, BIRDS, DOLPHINS, ambFine, STORY2, COMICS, playComic, comicStep, comicEnd, shift, FLEET, planOf, fleetSync, rivals, RIVALS, RIV, regulars, REGS, REG_IDS, PERS, ASK, TWO_VOICES, TASK_POOL, CHASE, style, STYLE, RAMPS, slowMo, VIEW, NY, NYE, nyEve, nyShow, nySky, garlands, fireworks, STAMPS, mapInfo: { ISLANDS, ANHOR, VBRIDGES, surface, blocks, HWY, onHwy, WB, WBRIDGES, edgePoint, VIA, deckProj, PORT, AIR, SPURS, AIRPLAN }, boats, planes, surface, bakeLights, lightList, reLights, LMP, NIGHT, mapStyle, water, mini, mapv, bake, setWay, clearWay, openMap, closeMap, wayPoi, MAPZ, fx, UPG, refunds, CAR_ORDER, PASS, story, STORY, concert, gig, CONCERT, TEXT_LINES, PAINTS, RIMS, LOOK, lookCost, lookOf, stockLook, carLook: look, setCar, CHARGE, chargeCost, chargeFill, energyLow, onBattery, endFueling, career, demand, levelOf, titleOf, perks, unlocksAt, makeDaily, dailyEvent, dailyBonus, tripXp, poiOpen, DISTRICTS, ZONES, NIGHT_K, HOT_K, nodes, edges, signals, police, COP, FUEL, FINES, fineSum, fuelK, refuel, tow, repairPrice, CARS, KINDS, LINES, rateTrip, pickKind, voiceMan: VOICE_MAN.voice, U, dfx, model, MODELS, G, engine, world, car, orders, traffic, peds, people, ui, S, show, sound, input, H, THREE, setState, sim, pilot, pois, poiById, order: dbgOrder, tp: dbgTp, ride: dbgRide, routeTo, queryColliders, surfaceR, look: (x, z, zm = 1) => { car.place(x, z, car.a); G.cam.x = x; G.cam.z = z; G.zoom = zm; }, night: (n) => { G.forceNight = n; }, weather, rain: (v) => { weather.force = v; if (v != null) { weather.rain = v; weather.wet = v > 0 ? 1 : 0; U.uRain.value = v; U.uWet.value = weather.wet; car.wet = weather.wet; orders.rain = v > 0.3; people.rain = v; } } };
  ui.loading(1, 'Поехали!'); await frame();
  setState('menu');
  requestAnimationFrame(loop);
  // установка на экран «Домой» (этап 12.1): браузер предлагает — держим предложение для кнопки во вкладке «Телефон»
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); G.installEv = e; if (G.state === 'settings') ui.renderSettings(); });
  addEventListener('appinstalled', () => { G.installed = true; G.installEv = null; if (G.state === 'settings') ui.renderSettings(); });
  if (S.set.fps) ui.showFps(true);
  // хранилище файлов игры в телефоне (sw.js): второй запуск — без скачивания; только на самом сайте, не внутри чужой страницы и не в проверках
  const swOk = 'serviceWorker' in navigator && location.protocol === 'https:' && window.top === window && !navigator.webdriver;
  if (swOk) setTimeout(() => { navigator.serviceWorker.register('sw.js').catch(e => console.warn('Хранилище файлов игры не включилось', e && e.message)); }, 4000);
}
boot().catch(e => {
  console.error(e);
  const t = document.getElementById('l-txt'), m = String(e && e.message ? e.message : e);
  if (t) t.textContent = /webgl/i.test(m) ? 'Браузер не дал включить 3D-графику (WebGL). Обновите браузер или откройте игру в другом.' : 'Не удалось запустить игру: ' + m;
});
void CAM;
