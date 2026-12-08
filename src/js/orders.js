// Заказы: предложение → подача → посадка → поездка → высадка → оплата.
import { rides as pois, routeTo, poiDistance, poiTrip, parTime, CURB, stopAlong } from './map.js';
import { CARS } from './vehicles.js';
import { S, save } from './save.js';
import { rng } from './geom.js';
import { KINDS, pickKind, kindLook, lineFor, rateTrip, nextRating } from './talk.js';
import { castOf } from './people.js';
import { levelOf, poiOpen, perks } from './career.js';
import { NIGHT_K, CONCERT } from './events.js';
import { NYE, SNOW_LOOK } from './ny.js';
import { isFan, styleBonus } from './style.js';
// что говорит пассажир-любитель, когда водитель делает трюк (облачко, голоса нет)
const WOW = ['Вот это да!', 'Ещё! Ещё!', 'Как в кино!', 'Ух ты!', 'Красиво едешь, шеф!', 'Вот это я понимаю — такси!'];

export const KM = 2.5 / 1000; // «игровые» километры: город маленький, поэтому метры ×2,5
export const fmtKm = m => { const km = m * KM; return km >= 1 ? km.toFixed(1).replace('.', ',') + ' км' : Math.max(10, Math.round(km * 100) * 10) + ' м'; };

export class Orders {
  constructor(people, car, hooks) {
    this.people = people; this.car = car; this.h = hooks;
    this.state = 'free'; this.t = 0; this.next = 2.5; this.R = rng((Date.now() & 0xfffff) | 1);
    this.offer = null; this.order = null; this.pax = []; this.route = null; this.routeT = 0; this.remain = 0;
    this.auto = false; this.lastFrom = null;
    this.night = false; this.demand = null; // ночной тариф и зоны спроса (events.js) — задаёт main.js
  }
  set(st) { this.state = st; this.t = 0; this.h.onState && this.h.onState(st, this); }
  target() { return this.state === 'toPickup' ? this.order.from : this.state === 'ride' ? this.order.to : null; }
  makeOffer() {
    const R = this.R, car = this.car, seats = CARS[S.car].seats, lvl = levelOf(S.xp).lvl;
    // адреса открытых районов (career.js): чем выше уровень водителя, тем больше город
    const open = pois.filter(p => poiOpen(p.id, lvl));
    const cand = open.filter(p => p !== this.lastFrom).map(p => ({ p, d: Math.hypot(p.stop.x - car.x, p.stop.z - car.z) })).filter(o => o.d > 30).sort((a, b) => a.d - b.d);
    // зона спроса: рядом с ней два заказа из трёх приходят оттуда; издалека — каждый третий (ехать далеко, решать игроку)
    const Z = this.demand && this.demand.zone; let from = null;
    // концерт у «Рио»: до начала зрители едут туда, после — оттуда (events.js). forceKind — для проверок — сильнее
    const gigPoi = this.concert && !this.forceKind && lvl >= CONCERT.lvl ? pois.find(p => p.id === CONCERT.poi) : null;
    const gig = gigPoi ? this.concert.orderKind(R) : null;
    // новогодняя ночь у ёлки (ny.js): к ёлке и с праздника — так же, как зрители концерта; концерт главнее
    const nyPoi = !gig && this.nyEve && this.nyEve.on && !this.forceKind ? pois.find(p => p.id === NYE.poi) : null, nyk = nyPoi ? this.nyEve.orderKind(R) : null;
    const evPoi = gig ? gigPoi : nyPoi; let ev = gig ? (gig === 'gig' ? 'in' : 'out') : nyk ? (nyk === 'nyto' ? 'in' : 'out') : null;
    if (ev === 'out') from = evPoi; // после концерта у театра (после праздника — у мэрии) ждут такси — даже если оно уже стоит у входа
    if (!from && Z && R() < (Math.hypot(Z.x - car.x, Z.z - car.z) < Z.r + 160 ? 0.66 : 0.3)) { const hot = cand.filter(o => Z.pois.includes(o.p.id)); if (hot.length) from = hot[R.int(0, Math.min(1, hot.length - 1))].p; }
    if (ev === 'in') { const far = cand.filter(o => o.p !== evPoi && poiDistance(o.p, evPoi) > 140).slice(0, 5); if (far.length) from = far[Math.min(far.length - 1, Math.floor(Math.pow(R(), 1.6) * far.length))].p; else ev = null; }
    if (!from) { const near = cand.slice(0, 5); from = near[Math.min(near.length - 1, Math.floor(Math.pow(R(), 1.6) * near.length))].p; }
    let to = null, len = 0;
    if (ev === 'in') { to = evPoi; len = poiDistance(from, to); }
    // глава сюжета (story.js): свои адреса, вид поездки и пассажир; концерт и зона спроса её не трогают
    const ch = this.story && !this.forceKind ? this.story.next(lvl) : null, P = (id) => pois.find(p => p.id === id);
    if (ch && P(ch.from) && P(ch.to)) { from = P(ch.from); to = P(ch.to); len = poiDistance(from, to); ev = null; this.story.offered(); }
    for (let k = 0; k < 30 && !to; k++) { const c = open[R.int(0, open.length - 1)]; if (c === from || R() > c.weight) continue; const l = poiDistance(from, c); if (l > 165 || k > 24) { to = c; len = l; break; } }
    if (!to) { to = open.find(p => p !== from); len = poiDistance(from, to); }
    const t = R(); let n = t < 0.52 ? 1 : t < 0.82 ? 2 : t < 0.93 ? 3 : R.int(4, 6);
    let lug = R() < (['pier', 'hotel', 'marina', 'villa', 'light'].includes(from.id) || ['pier', 'hotel'].includes(to.id) ? 0.65 : 0.14);
    // пассажир с характером: спешит, турист, VIP или хрупкий груз (talk.js); forceKind — для проверок
    const st = ch && to.id === ch.to && from.id === ch.from ? ch : null;
    const kind = st ? st.kind : (ev ? gig || nyk : null) || this.forceKind || pickKind(R, S.stats.rating, from, lvl), K = KINDS[kind];
    if (K.n) n = R.int(K.n[0], K.n[1]);
    if (K.lug) lug = true; else if (kind === 'rush' || kind === 'vip' || K.nolug) lug = false;
    if (st) { n = st.n || 1; lug = !!st.lug; }
    n = Math.min(n, seats);
    // в дождь такси нужнее — тариф на четверть выше; ночью — на пятую часть; из зоны спроса — в полтора раза
    const hot = this.demand && !ev && !st ? this.demand.boost(from) : 1, night = !!this.night; // у зрителей концерта своя надбавка — со спросом она не складывается
    const fare = Math.round((5 + 12.5 * len * KM) * (1 + 0.2 * (n - 1)) * (this.rain ? 1.25 : 1) * (K.fareK || 1) * (night ? NIGHT_K : 1) * hot);
    const sig = poiTrip(from, to).sig; // светофоры на пути: на каждый — запас времени
    this.offer = { from, to, len, n, lug, fare, rain: !!this.rain, night, hot, kind, sig, par: parTime(len, sig) * (K.parK || 1), story: st };
    this.set('offer'); this.h.sfx && this.h.sfx('offer');
  }
  accept() {
    if (this.state !== 'offer') return;
    const o = this.order = { kind: 'normal', ...this.offer, time: 0, crashes: 0, scares: 0, jolts: 0, cargo: 5, said: {}, joltCd: 0, style: 0 }; // style — очки езды со стилем за поездку this.offer = null; this.lastFrom = o.from; this.sayCd = 0;
    // пассажиры ждут у бордюра
    const st = o.from.stop, [ax, az] = stopAlong(st);
    this.pax = [];
    for (let i = 0; i < o.n; i++) {
      const k = i - (o.n - 1) / 2;
      const p = this.people.add({ x: o.from.wait.x + ax * k * 0.75 + st.nx * (i % 2) * 0.5, z: o.from.wait.z + az * k * 0.75 + st.nz * (i % 2) * 0.5, y: CURB, a: Math.atan2(-st.nx, -st.nz), seed: this.R.int(1, 1e9), bag: i === 0 && o.lug ? 'suitcase' : (this.R() < 0.2 ? 'tote' : null),
        ...(i === 0 ? (o.story && o.story.look ? o.story.look : kindLook(o.kind, this.R)) : o.kind === 'tourist' ? { hat: this.R() < 0.5 ? 'cap' : null, legs: this.R() < 0.5 ? 'shorts' : 'skirt' } : o.kind === 'santa' && i === 1 ? SNOW_LOOK : null) }); // с Дедом Морозом — Снегурочка
      if (p) { p.jobs = []; p.wave = 0; p.ride = { host: this.car, i: [2, 3, 1, 4, 5][this.pax.length] }; this.pax.push(p); } // в машине пассажиры сидят сзади, третий — рядом с водителем
    }
    // чьим голосом говорит обычный пассажир — по тому, кто пришёл первым
    o.female = o.story ? !!o.story.female : o.kind === 'vip' || (o.kind === 'normal' && !!this.pax[0] && ['girl', 'lady', 'beachF'].includes(castOf(this.pax[0].look)));
    if (o.story) this.h.onStory && this.h.onStory('accept', o.story);
    this.routeT = 0; this.set('toPickup'); this.h.sfx && this.h.sfx('accept');
  }
  decline() { if (this.state !== 'offer') return; this.offer = null; this.next = this.R.range(2.5, 5); this.set('free'); }
  inZone(poi) {
    const st = poi.stop, c = this.car, dx = c.x - st.x, dz = c.z - st.z;
    const [ux, uz] = stopAlong(st), along = dx * ux + dz * uz, lat = -dx * uz + dz * ux;
    return Math.abs(along) < 3.9 && Math.abs(lat) < 2.1;
  }
  side(pt) { const c = this.car, lx = Math.cos(c.a), lz = -Math.sin(c.a); return ((pt.x - c.x) * lx + (pt.z - c.z) * lz) >= 0 ? 1 : -1; }
  // маленький планировщик действий пассажира
  runJobs(p, dt) {
    const j = p.jobs && p.jobs[0]; if (!j) { p.moving = false; return true; }
    if (j.t === 'walk') {
      const tx = typeof j.x === 'function' ? j.x() : j.x, tz = typeof j.z === 'function' ? j.z() : j.z;
      const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz), sp = j.sp || 2.0;
      if (d < 0.14 || d < sp * dt) { p.x = tx; p.z = tz; p.moving = false; p.jobs.shift(); }
      else { p.x += dx / d * sp * dt; p.z += dz / d * sp * dt; p.a = Math.atan2(dx, dz); p.moving = true; p.speed = sp; }
    } else if (j.t === 'wait') { p.moving = false; j.d -= dt; if (j.d <= 0) p.jobs.shift(); }
    else if (j.t === 'do') { j.f(p); p.jobs.shift(); }
    return false;
  }
  startBoarding() {
    const o = this.order, c = this.car; c.locked = true;
    const sd = this.sd = this.side(o.from.wait), di = sd > 0 ? 0 : 1;
    this.pax.forEach((p, i) => {
      p.wave = 0; p.jobs = [{ t: 'wait', d: 0.4 + i * 0.5 }];
      if (i === 0 && o.lug) {
        p.jobs.push({ t: 'do', f: () => { c.lidTarget = 1; this.h.sfx('trunk_open'); } }, { t: 'walk', x: () => c.trunkPoint(_t).x, z: () => c.trunkPoint(_t).z, sp: 1.6 }, { t: 'wait', d: 0.35 },
          { t: 'do', f: q => { q.look.bag = null; q.dirty = true; } }, { t: 'wait', d: 0.25 }, { t: 'do', f: () => { c.lidTarget = 0; this.h.sfx('trunk_close'); } });
      }
      p.jobs.push({ t: 'do', f: () => { if (!c.doorTarget[di]) { c.doorTarget[di] = 1; this.h.sfx('door_open'); } } }, { t: 'walk', x: () => c.doorPoint(sd, _t).x, z: () => c.doorPoint(sd, _t).z, sp: 1.6 }, { t: 'wait', d: 0.22 }, { t: 'do', f: q => { q.vis = false; q.dirty = true; q.inCar = true; } });
    });
    this.set('boarding');
  }
  startAlight() {
    const o = this.order, c = this.car; c.locked = true;
    const sd = this.sd = this.side(o.to.wait), di = sd > 0 ? 0 : 1;
    c.doorTarget[di] = 1; this.h.sfx('door_open');
    const st = o.to.stop;
    this.pax.forEach((p, i) => {
      const dp = c.doorPoint(sd, {}), k = i - (o.n - 1) / 2;
      p.jobs = [{ t: 'wait', d: 0.45 + i * 0.5 }, { t: 'do', f: q => { q.x = dp.x; q.z = dp.z; q.vis = true; q.inCar = false; q.dirty = true; q.a = Math.atan2(st.nx, st.nz); if (i === 0) this.pay(); } }];
      if (i === 0 && o.lug) p.jobs.push({ t: 'do', f: () => { c.lidTarget = 1; this.h.sfx('trunk_open'); } }, { t: 'walk', x: c.trunkPoint({}).x, z: c.trunkPoint({}).z }, { t: 'wait', d: 0.3 }, { t: 'do', f: q => { q.look.bag = 'suitcase'; q.dirty = true; } }, { t: 'do', f: () => { c.lidTarget = 0; this.h.sfx('trunk_close'); } });
      const [ux, uz] = stopAlong(st);
      p.jobs.push({ t: 'walk', x: o.to.wait.x + ux * k * 0.7, z: o.to.wait.z + uz * k * 0.7, sp: 1.7 }, { t: 'walk', x: o.to.door.x, z: o.to.door.z, sp: 1.6 }, { t: 'do', f: q => { q.gone = true; } });
    });
    this.set('alight');
  }
  // реплика пассажира: облачко над машиной и голос. Между репликами — пауза, чтобы не тараторили (force — без неё)
  say(key, i = 0, force = false) {
    const o = this.order; if (!o || (!force && this.sayCd > 0)) return null;
    const l = lineFor(o, key, i); if (!l) return null;
    this.sayCd = 4.5; o.said[key + i] = true; this.lastLine = l; this.h.onSay && this.h.onSay(l, o);
    return l;
  }
  pay() {
    const o = this.order, sus = S.up[S.car].susp, was = S.stats.rating;
    o.dmg = this.car.damage || 0; // на побитой машине чаевых меньше
    o.perkTip = perks(levelOf(S.xp).lvl).tip; // опытному водителю чаевых дают больше
    const r = rateTrip(o, sus, was);
    const sty = isFan(o.kind) && !o.story ? styleBonus(o.fare, o.style || 0) : 0; // надбавка за езду со стилем (этап 11.3) — тем, кому она нравится
    const total = Math.max(0, o.fare + r.tip + r.bonus - r.cut + sty);
    S.stats.rating = nextRating(was, r.stars); S.stats.rated = (S.stats.rated || 0) + 1;
    const line = this.say(r.good ? 'good' : 'bad', 0, true);
    const res = this.result = { fare: o.fare, tip: r.tip, bonus: r.bonus, cut: r.cut, total, stars: r.stars, rating: S.stats.rating, ratingWas: was, kind: o.kind, cargo: o.cargo, line: line ? line.text : '', from: o.from, to: o.to, len: o.len,
      night: !!o.night, rain: !!o.rain, hot: o.hot || 1, clean: !o.crashes && !o.scares && !o.fined, style: sty, stylePts: o.style || 0 }; // clean — без аварий, испуганных пешеходов и штрафов
    // сюжет: довезённая глава засчитана (премия — если поездка не хуже трёх звёзд); обычная поездка приближает следующую главу
    if (this.story) { if (o.story) { res.story = this.story.complete(o.story.idx, r.stars); if (res.story) { res.total += res.story.pay; res.chapter = res.story.pay; } } else this.story.trip(); }
    S.money += res.total; S.stats.trips++; S.stats.earned += res.total; S.stats.tips += r.tip; S.stats.km += o.len * KM; save();
    this.h.onPay && this.h.onPay(res); this.h.sfx('cash');
    this.paid = true;
  }
  update(dt) {
    this.t += dt; const c = this.car, o = this.order;
    if (this.sayCd > 0) this.sayCd -= dt;
    for (const p of this.pax) p.t = (p.t || 0) + dt;
    if (this.state === 'free') { this.next -= dt; if (this.next <= 0) this.makeOffer(); }
    else if (this.state === 'offer') { if (this.t > 14) this.decline(); }
    else if (this.state === 'toPickup') {
      o.wait = (o.wait || 0) + dt;
      const d = Math.hypot(c.x - o.from.stop.x, c.z - o.from.stop.z);
      for (const p of this.pax) { p.wave = d < 26 && d > 7 ? 1 : 0; if (d < 30) p.a = Math.atan2(c.x - p.x, c.z - p.z); p.dirty = true; }
      if (this.inZone(o.from) && c.speed < 0.7) this.startBoarding();
      else if (o.wait > 120) { this.h.onToast && this.h.onToast('Пассажир не дождался'); this.cancel(); }
    } else if (this.state === 'boarding') {
      let all = true; for (const p of this.pax) { if (!p.inCar) { this.runJobs(p, dt); all = false; } }
      if (all && !this.closing) { this.closing = 0.001; c.doorTarget[0] = c.doorTarget[1] = 0; this.h.sfx('door_close'); }
      if (this.closing) { this.closing += dt; if (this.closing > 0.5) { this.closing = 0; c.locked = false; this.set('ride'); this.routeT = 0; o.helloT = 0.6; o.r0 = 0; } }
    } else if (this.state === 'ride') {
      o.time += dt;
      if (o.helloT > 0) { o.helloT -= dt; if (o.helloT <= 0) this.say('hello', 0, true); }
      // разговор в пути: фраза ближе к середине дороги, у туриста ещё одна; спешащий торопит, если едем медленно
      if (!o.r0 && this.remain > 1) o.r0 = this.remain;
      const prog = o.r0 ? 1 - Math.min(1, this.remain / o.r0) : 0;
      if (prog > 0.4 && !o.said.mid0 && o.time > 6) this.say('mid', 0);
      if ((o.story ? o.story.lines.mid && o.story.lines.mid.length > 1 : o.kind === 'tourist') && prog > 0.72 && !o.said.mid1) this.say('mid', 1);
      if (o.kind === 'rush' && !o.said.slow0 && o.time > o.par * 0.55 && prog < 0.5) this.say('slow', 0);
      // рывки: занос дольше трети секунды (бордюры приходят событием машины — jolt)
      if (o.joltCd > 0) o.joltCd -= dt;
      if (c.skid > 3.6 && c.speed > 4) { o.skidT = (o.skidT || 0) + dt; if (o.skidT > 0.35) { o.skidT = 0; this.jolt(c.skid); } } else o.skidT = 0;
      if (this.inZone(o.to) && c.speed < 0.7) this.startAlight();
    } else if (this.state === 'alight') {
      let away = true;
      for (const p of this.pax) { if (!p.gone) this.runJobs(p, dt); if (p.inCar !== false || Math.hypot(p.x - c.x, p.z - c.z) < 2.0 && !p.gone) away = false; }
      if (away && c.locked) { c.doorTarget[0] = c.doorTarget[1] = 0; c.lidTarget = 0; c.locked = false; this.h.sfx('door_close'); this.doneT = 0; this.set('done'); }
    } else if (this.state === 'done') {
      this.doneT += dt;
      let left = 0; for (const p of this.pax) { if (!p.gone) { this.runJobs(p, dt); left++; } }
      if (left === 0 && this.pax.length) { for (const p of this.pax) this.people.remove(p); this.pax = []; }
      if (this.doneT > 5.2) { this.finish(); }
    }
    // маршрут
    const tg = this.target();
    if (tg) {
      this.routeT -= dt;
      if (this.routeT <= 0) { this.routeT = 0.3; this.route = routeTo(c.x, c.z, Math.sin(c.a), Math.cos(c.a), tg, c.deck); this.remain = this.route.len; }
    } else this.route = null;
  }
  finish() { for (const p of this.pax) this.people.remove(p); this.pax = []; this.order = null; this.result = null; this.paid = false; this.next = this.R.range(3, 6); this.set('free'); }
  // заказ сорван по вине водителя (кончился бензин): пассажир уходит, рейтинг падает
  fail(text, stars = 1) {
    if (!this.order || this.state === 'done' || this.state === 'free' || this.state === 'offer') return false;
    const was = S.stats.rating; S.stats.rating = nextRating(was, stars); S.stats.rated = (S.stats.rated || 0) + 1; save();
    this.cancel(); this.h.onToast && this.h.onToast(text, 'bad');
    return true;
  }
  cancel() { for (const p of this.pax) this.people.remove(p); this.pax = []; this.order = null; this.car.locked = false; this.car.doorTarget[0] = this.car.doorTarget[1] = 0; this.car.lidTarget = 0; this.next = 3; this.set('free'); }
  // события езды с пассажиром
  crash(v) {
    const o = this.order; if (this.state !== 'ride' || !o) return;
    o.crashes++;
    if (o.kind === 'fragile') this.spoil(v > 7 ? 2 : 1);
    if (!this.say('crash') && o.kind !== 'fragile') this.h.onToast && this.h.onToast(v > 7 ? 'Ай! Пассажир недоволен' : 'Аккуратнее — чаевые тают');
  }
  scare() { const o = this.order; if (this.state === 'ride' && o) { o.scares++; this.say('crash'); } }
  // трюк в пути (style.js): любителю — очки к надбавке и радость, остальным — рывок
  stunt(pts) {
    const o = this.order; if (this.state !== 'ride' || !o) return;
    if (!isFan(o.kind) || o.story) { this.jolt(8); return; }
    o.style = (o.style || 0) + pts;
    if (this.sayCd > 0) return; this.sayCd = 3.5; const l = this.lastLine = { id: null, text: WOW[(Math.random() * WOW.length) | 0], set: 'wow', key: 'wow' }; this.h.onSay && this.h.onSay(l, o);
  }
  // рывок: бордюр на скорости или занос. Обычному пассажиру всё равно; туристу и VIP — минус к чаевым, торту — вмятина
  jolt(v = 0) {
    const o = this.order; if (this.state !== 'ride' || !o || o.joltCd > 0 || !(o.kind === 'tourist' || o.kind === 'vip' || o.kind === 'fragile')) return;
    o.joltCd = 2.5; o.jolts++;
    if (o.kind === 'fragile') this.spoil(1);
    this.say('crash');
  }
  spoil(n) { const o = this.order; if (o.cargo <= 0) return; o.cargo = Math.max(0, o.cargo - n); this.h.onToast && this.h.onToast(o.cargo > 0 ? `Торт помят: цел на ${o.cargo} из 5` : 'Торт всмятку'); }
}
const _t = {};
