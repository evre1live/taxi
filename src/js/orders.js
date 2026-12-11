// Заказы: предложение → подача → посадка → поездка → высадка → оплата.
import { rides as pois, routeTo, poiDistance, poiTrip, parTime, CURB, stopAlong, curbPoi, edgePoint } from './map.js';
import { tipCut } from './grime.js';
import { CARS } from './vehicles.js';
import { S, save } from './save.js';
import { rng } from './geom.js';
import { KINDS, pickKind, kindLook, lineFor, plainPax, rateTrip, nextRating } from './talk.js';
import { castOf } from './people.js';
import { levelOf, poiOpen, perks } from './career.js';
import { NIGHT_K, CONCERT } from './events.js';
import { NYE, SNOW_LOOK } from './ny.js';
import { isFan, styleBonus } from './style.js';
import { REGS, persOf, pickAsk, replyFx, reactPick, TALK } from './regulars.js';
import { RIV } from './rivals.js';
// что говорит пассажир-любитель, когда водитель делает трюк (облачко, голоса нет)
const WOW = ['Вот это да!', 'Ещё! Ещё!', 'Как в кино!', 'Ух ты!', 'Красиво едешь, шеф!', 'Вот это я понимаю — такси!'];
// «За той машиной!» (этап 11.4): pick — где искать машину, м; near — держаться ближе; дальше lose дольше loseT секунд или дальше gone — упустил;
// need — сколько секунд продержаться рядом, пока она не встанет; k — во сколько раз она быстрее обычного; max — предел погони (×need);
// stopR — как близко к вставшей машине затормозить, чтобы пассажир вышел; free — через сколько секунд она уедет, если не подъехали
export const CHASE = { pick: 160, near: 60, lose: 95, loseT: 6, gone: 170, need: [38, 52], k: 1.42, max: 2.6, stopR: 16, free: 25 };
const CHASE_TO = { id: 'chase', name: 'За той машиной', short: 'за машиной', chase: true };
const ERRAND = 4.5; // «С заездом»: сколько секунд пассажир занят на остановке по пути
// «адрес» машины потока — для маршрута за ней: ребро, доля пути и бок, с которого подъезжать (сзади, по её полосе)
const _ep = {};
function carPoi(c, out) {
  const turn = c.st === 'turn' && c.next, e = turn ? c.next : c.e, fromA = (turn ? c.to : c.from) === e.a, s = turn ? 0.5 : c.s;
  const sA = Math.max(0, Math.min(e.len, fromA ? s : e.len - s)), p = edgePoint(e, e.a, sA, _ep), side = fromA ? 1 : -1;
  out.id = 'chase'; out.chase = true; out.short = out.name = 'за машиной'; out.edge = e.id; out.t = sA / e.len; out.tdx = p.dx; out.tdz = p.dz;
  const st = out.stop || (out.stop = { kind: 'g' });
  st.x = c.x; st.z = c.z; st.nx = -p.dz * side; st.nz = p.dx * side; st.tdx = p.dx; st.tdz = p.dz; st.ang = Math.atan2(p.dx * side, p.dz * side);
  out.wait = out.door = st;
  return out;
}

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
  target() {
    const o = this.order; if (this.state === 'toPickup') return o.from; if (this.state !== 'ride') return null;
    if (o.chase && !o.chase.end) return o.chase.p; // за машиной: адрес — сама машина (пока её не выбрали — никуда)
    return o.via && !o.viaDone ? o.via : o.to;      // с заездом — сперва остановка по пути
  }
  // машина, за которой едем (пока не встала и не упущена)
  chaseCar() { const o = this.order, ch = o && o.chase; return this.state === 'ride' && ch && !ch.end ? ch.car : null; }
  makeOffer() {
    if (this.rush) { this.rushOffer(); return; }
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
    // постоянный клиент (этап 11.5): иногда звонит знакомый — из своих мест к своим (forceReg — для проверок)
    const rg = !ch && !ev && !this.forceKind && this.regs && (this.forceReg || R() < this.regs.chance()) ? this.regs.pick(R, lvl, car, this.forceReg) : null;
    if (rg) { from = rg.from; to = rg.to; len = poiDistance(from, to); }
    const t = R(); let n = t < 0.52 ? 1 : t < 0.82 ? 2 : t < 0.93 ? 3 : R.int(4, 6);
    let lug = R() < (['pier', 'hotel', 'marina', 'villa', 'light'].includes(from.id) || ['pier', 'hotel'].includes(to.id) ? 0.65 : 0.14);
    // пассажир с характером: спешит, турист, VIP или хрупкий груз (talk.js); forceKind — для проверок
    const st = ch && to.id === ch.to && from.id === ch.from ? ch : null;
    let kind = st ? st.kind : rg ? 'reg' : (ev ? gig || nyk : null) || this.forceKind || pickKind(R, S.stats.rating, from, lvl, !!this.night), K = KINDS[kind];
    // свои адреса у новых заказов (этап 11.4): на рейс — в аэропорт, груз — в лавки и кафе, с заездом — остановка по пути, за машиной — куда она поедет
    let via = null, legs = null;
    if (!st && !ev) {
      if (K.to) { const T = pois.find(p => p.id === K.to); if (T && T !== from && (poiOpen(T.id, lvl) || this.forceKind)) { to = T; len = poiDistance(from, to); } else { kind = 'normal'; K = KINDS.normal; } }
      if (K.dests) { const ds = open.filter(p => p !== from && K.dests.includes(p.id)); if (ds.length) { to = ds[R.int(0, ds.length - 1)]; len = poiDistance(from, to); } }
      if (kind === 'multi') { legs = this.viaFor(from, to, open); if (legs) { via = legs.via; len = legs.a.len + legs.b.len; } else { kind = 'normal'; K = KINDS.normal; } }
      if (kind === 'chase') { len = R.range(480, 700); to = CHASE_TO; }
    }
    if (K.n) n = R.int(K.n[0], K.n[1]);
    if (K.lug) lug = true; else if (kind === 'rush' || kind === 'vip' || K.nolug) lug = false;
    if (st) { n = st.n || 1; lug = !!st.lug; }
    if (rg) lug = !!REGS[rg.id].lug;
    n = Math.min(n, seats);
    // в дождь такси нужнее — тариф на четверть выше; ночью — на пятую часть; из зоны спроса — в полтора раза
    const hot = this.demand && !ev && !st ? this.demand.boost(from) : 1, night = !!this.night; // у зрителей концерта своя надбавка — со спросом она не складывается
    const fare = Math.round((5 + 12.5 * len * KM) * (1 + 0.2 * (n - 1)) * (this.rain ? 1.25 : 1) * (K.fareK || 1) * (night ? NIGHT_K : 1) * hot);
    const sig = kind === 'chase' ? 0 : legs ? legs.a.sig + legs.b.sig : poiTrip(from, to).sig; // светофоры на пути: на каждый — запас времени
    const par = (legs ? parTime(legs.a.len, legs.a.sig) + parTime(legs.b.len, legs.b.sig) : parTime(len, sig)) * (K.parK || 1);
    this.offer = { from, to, len, n, lug, fare, rain: !!this.rain, night, hot, kind, sig, par, story: st, via, reg: rg ? rg.id : null };
    // соперник-таксист рядом может поехать за тем же пассажиром (этап 11.6)
    if (this.rivals && !this.forceKind) { const rv = this.rivals.contest(this.offer, lvl, R); if (rv) this.offer.rival = rv.id; }
    this.set('offer'); this.h.sfx && this.h.sfx('offer');
  }
  // «Безумная смена» (этап 12.2): пассажир у одного из ближних адресов, ехать недалеко; без сюжета, знакомых, соперников и спроса
  rushOffer() {
    const R = this.R, car = this.car, seats = CARS[S.car].seats, lvl = levelOf(S.xp).lvl, open = pois.filter(p => poiOpen(p.id, lvl));
    const near = open.filter(p => p !== this.lastFrom).map(p => ({ p, d: Math.hypot(p.stop.x - car.x, p.stop.z - car.z) })).filter(q => q.d > 25).sort((a, b) => a.d - b.d).slice(0, 4);
    if (!near.length) return;
    const from = near[R.int(0, near.length - 1)].p, dd = this.rushDist || [180, 720];
    let to = null; for (let k = 0; k < 40 && !to; k++) { const c = open[R.int(0, open.length - 1)], d = Math.hypot(c.stop.x - from.stop.x, c.stop.z - from.stop.z); if (c !== from && d > dd[0] && d < dd[1]) to = c; }
    if (!to) to = open.find(p => p !== from);
    const tr = poiTrip(from, to), len = tr.len, n = Math.min(seats, R() < 0.7 ? 1 : 2);
    const fare = Math.round((5 + 12.5 * len * KM) * (1 + 0.2 * (n - 1)) * (this.rain ? 1.25 : 1) * (this.night ? NIGHT_K : 1));
    this.offer = { from, to, len, n, lug: false, fare, rain: !!this.rain, night: !!this.night, hot: 1, kind: 'normal', sig: tr.sig, par: parTime(len, tr.sig), story: null, via: null, reg: null, rush: true };
    this.set('offer'); this.h.sfx && this.h.sfx('offer');
  }
  // голосующий с тротуара (этап 12.2): заказ без приложения — куда скажет; person — тот, кто уже стоит у бордюра (сядет он же)
  street(from, person, k = 1.15) {
    if (this.state !== 'free' && this.state !== 'offer') return false;
    const R = this.R, lvl = levelOf(S.xp).lvl, open = pois.filter(p => poiOpen(p.id, lvl));
    let to = null; for (let i = 0; i < 40 && !to; i++) { const c = open[R.int(0, open.length - 1)], d = Math.hypot(c.stop.x - from.stop.x, c.stop.z - from.stop.z); if (d > 220 && d < 950) to = c; }
    if (!to) to = open[0];
    const tr = poiTrip(from, to), len = tr.len;
    const fare = Math.round((5 + 12.5 * len * KM) * (this.rain ? 1.25 : 1) * (this.night ? NIGHT_K : 1) * k);
    if (this.state === 'offer') this.offer = null;
    this.offer = { from, to, len, n: 1, lug: false, fare, rain: !!this.rain, night: !!this.night, hot: 1, kind: 'normal', sig: tr.sig, par: parTime(len, tr.sig), story: null, via: null, reg: null, street: true, hailP: person };
    this.state = 'offer'; // без карточки заказа: остановился — значит, взял
    this.accept();
    return true;
  }
  // остановка по пути для «С заездом»: по прямой почти не в сторону, не у самого начала и не у конца; плечи — по дорогам
  viaFor(from, to, open) {
    const R = this.R, h = (p, q) => Math.hypot(p.stop.x - q.stop.x, p.stop.z - q.stop.z), d0 = h(from, to);
    const vs = open.filter(p => p !== from && p !== to && h(from, p) > 70 && h(p, to) > 70).map(p => ({ p, x: h(from, p) + h(p, to) - d0 })).sort((u, v) => u.x - v.x).slice(0, 3);
    if (!vs.length) return null;
    const via = vs[R.int(0, vs.length - 1)].p;
    return { via, a: poiTrip(from, via), b: poiTrip(via, to) };
  }
  accept() {
    if (this.state !== 'offer') return;
    const o = this.order = { kind: 'normal', ...this.offer, time: 0, crashes: 0, scares: 0, jolts: 0, cargo: 5, said: {}, joltCd: 0, style: 0 }; this.offer = null; const hailP = o.hailP; delete o.hailP; this.lastFrom = o.from; this.sayCd = 0; // style — очки езды со стилем за поездку
    // за машиной: куда ехать, станет ясно в пути; с заездом — остановка ещё впереди
    if (o.kind === 'chase') { o.to = { ...CHASE_TO }; o.chase = { car: null, p: null, t: 0, T: 0, far: 0, d: 0, look: 0, need: this.R.range(CHASE.need[0], CHASE.need[1]), end: null, wait: 0 }; }
    if (o.via) o.viaDone = false;
    // разговор (этап 11.5): характер пассажира и настроение поездки; у постоянного клиента — сердечки и было ли знакомство
    o.pers = persOf(o, this.R); o.mood = 0; o.hearts = o.reg && this.regs ? this.regs.hearts(o.reg) : 0; o.metBefore = !o.reg || !!(this.regs && this.regs.info(o.reg));
    // пассажиры ждут у бордюра
    const st = o.from.stop, [ax, az] = stopAlong(st);
    this.pax = [];
    for (let i = 0; i < o.n; i++) {
      const k = i - (o.n - 1) / 2;
      const p = i === 0 && hailP ? hailP : this.people.add({ x: o.from.wait.x + ax * k * 0.75 + st.nx * (i % 2) * 0.5, z: o.from.wait.z + az * k * 0.75 + st.nz * (i % 2) * 0.5, y: CURB, a: Math.atan2(-st.nx, -st.nz), seed: this.R.int(1, 1e9), bag: i === 0 && o.lug ? 'suitcase' : (this.R() < 0.2 ? 'tote' : null),
        ...(i === 0 ? (o.story && o.story.look ? o.story.look : o.reg && REGS[o.reg] ? REGS[o.reg].look : kindLook(o.kind, this.R)) : o.kind === 'tourist' ? { hat: this.R() < 0.5 ? 'cap' : null, legs: this.R() < 0.5 ? 'shorts' : 'skirt' } : o.kind === 'santa' && i === 1 ? SNOW_LOOK : null) }); // с Дедом Морозом — Снегурочка
      if (p) { p.jobs = []; p.wave = 0; p.ride = { host: this.car, i: [2, 3, 1, 4, 5][this.pax.length] }; this.pax.push(p); } // в машине пассажиры сидят сзади, третий — рядом с водителем
    }
    // чьим голосом говорит обычный пассажир — по тому, кто пришёл первым
    o.female = o.story ? !!o.story.female : o.kind === 'vip' || (o.kind === 'normal' && !!this.pax[0] && ['girl', 'lady', 'beachF'].includes(castOf(this.pax[0].look)));
    o.fem = o.story ? !!o.story.female : !!this.pax[0] && ['girl', 'lady', 'beachF'].includes(castOf(this.pax[0].look)); // первой села женщина: её голосом звучат реплики заказов с двумя записями (talk.js, TWO_VOICES), вопросы и ответы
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
    if (o.rival && this.rivals) { const r = this.rivals.by(o.rival); if (r && r.st === 'go' && r.poi === o.from) { o.beat = r.id; this.rivals.free(r); } } // успели раньше соперника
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
    this.closeAsk(); const o = this.order, c = this.car; c.locked = true;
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
    const dirtCut = Math.round(r.tip * tipCut(this.h.dirt ? this.h.dirt() : 0)); r.tip -= dirtCut; // грязная машина — чаевых меньше (этап 11.11)
    const sty = isFan(o.kind) && !o.story ? styleBonus(o.fare, o.style || 0) : 0; // надбавка за езду со стилем (этап 11.3) — тем, кому она нравится
    const total = Math.max(0, o.fare + r.tip + r.bonus - r.cut + sty);
    S.stats.rating = nextRating(was, r.stars); S.stats.rated = (S.stats.rated || 0) + 1;
    const line = this.say(r.good ? 'good' : 'bad', 0, true);
    const res = this.result = { fare: o.fare, tip: r.tip, bonus: r.bonus, cut: r.cut, total, stars: r.stars, rating: S.stats.rating, ratingWas: was, kind: o.kind, cargo: o.cargo, line: line ? line.text : '', from: o.from, to: o.to, len: o.len,
      night: !!o.night, rain: !!o.rain, street: !!o.street, rush: !!o.rush, fast: o.time <= o.par, hot: o.hot || 1, clean: !o.crashes && !o.scares && !o.fined, dirt: dirtCut, pax: o.pax || null, style: sty, stylePts: o.style || 0, lost: !!o.lost }; // clean — без аварий, испуганных пешеходов и штрафов
    // сюжет: довезённая глава засчитана (премия — если поездка не хуже трёх звёзд); обычная поездка приближает следующую главу
    if (this.story) { if (o.story) { res.story = this.story.complete(o.story.idx, r.stars, o.story.season || 1); if (res.story) { res.total += res.story.pay; res.chapter = res.story.pay; } } else this.story.trip(); }
    // постоянный клиент: сердечко за хорошую поездку, на пятом — подарок (этап 11.5); разговор — в итоге поездки
    res.mood = o.mood || 0; res.pers = o.pers;
    if (o.reg && this.regs) { res.reg = this.regs.after(o, r.stars); if (res.reg && res.reg.gift) res.total += res.reg.gift; }
    // обогнали соперника — премия (этап 11.6)
    if (o.beat && this.rivals) { const rv = this.rivals.by(o.beat); res.beat = { id: o.beat, name: rv ? rv.name : '', sum: Math.max(3, Math.round(o.fare * RIV.bonus)) }; res.total += res.beat.sum; this.rivals.won(); }
    S.money += res.total; S.stats.trips++; S.stats.earned += res.total; S.stats.tips += r.tip; S.stats.km += o.len * KM; save();
    this.h.onPay && this.h.onPay(res); this.h.sfx('cash');
    this.paid = true;
  }
  update(dt) {
    this.t += dt; const c = this.car, o = this.order; if (this.regs) this.regs.t += dt;
    if (this.leaving && this.leaving.length) { for (const p of this.leaving) if (!p.gone) this.runJobs(p, dt); for (const p of this.leaving) if (p.gone) this.people.remove(p); this.leaving = this.leaving.filter(p => !p.gone); } // ушли к сопернику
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
      if (o.helloT > 0) { o.helloT -= dt; if (o.helloT <= 0) this.say(o.metBefore ? 'hello' : 'meet', 0, true); } // постоянный клиент при знакомстве представляется
      // разговор в пути: фраза ближе к середине дороги, у туриста ещё одна; спешащий торопит, если едем медленно
      const prog = o.r0 ? 1 - Math.min(1, this.remain / o.r0) : 0;
      if (prog > 0.4 && !o.said.mid0 && o.time > 6 && !this.ask) this.say('mid', 0);
      // вопрос пассажира (этап 11.5): обычный спрашивает в семи поездках из десяти, постоянный клиент — всегда и дважды
      if (!this.ask && !this.talkOff && !o.story && o.time > 5 && prog > 0.15 && (o.asked || 0) < (o.reg ? 2 : 1) && this.sayCd <= 0 && (o.r0 || 0) > 90 && !(o.chase && !o.chase.end) && !(o.kind === 'fugitive' && this.copHot)) {
        if (!o.askRoll) o.askRoll = o.reg || this.R() < TALK.p ? 1 : -1;
        if (o.askRoll > 0 && (!o.asked || prog > 0.55)) this.askNow();
      }
      if (this.ask) { this.ask.t -= dt; if (this.ask.t <= 0) this.reply(-1); }
      if ((o.story ? o.story.lines.mid && o.story.lines.mid.length > 1 : o.kind === 'tourist') && prog > 0.72 && !o.said.mid1) this.say('mid', 1);
      if ((o.kind === 'rush' || o.kind === 'flight') && !o.said.slow0 && o.time > o.par * 0.55 && prog < 0.5) this.say('slow', 0);
      if (o.kind === 'flight' && !o.gone && o.time > o.par) { o.gone = true; this.say('gone', 0, true); this.h.onToast && this.h.onToast('Рейс улетел: довезите хотя бы до аэропорта', 'bad'); }
      // рывки: занос дольше трети секунды (бордюры приходят событием машины — jolt)
      if (o.joltCd > 0) o.joltCd -= dt;
      if (c.skid > 3.6 && c.speed > 4) { o.skidT = (o.skidT || 0) + dt; if (o.skidT > 0.35) { o.skidT = 0; this.jolt(c.skid); } } else o.skidT = 0;
      // за машиной: держаться рядом; встала — подъехать к ней (затормозить где-то рядом — уже хорошо)
      const ch = o.chase;
      if (ch && !ch.end) this.follow(dt);
      else if (ch && ch.end === 'stop' && !ch.freed) { ch.wait += dt; if (ch.wait > CHASE.free) this.unchase(); }
      const T = this.target(), near = o.to.near;
      if (T && !T.chase && c.speed < 0.7 && (this.inZone(T) || (T === o.to && near && Math.hypot(c.x - near.x, c.z - near.z) < CHASE.stopR))) {
        if (T === o.via) this.startErrand();
        else if (o.kind === 'fugitive' && this.copHot) { if (!o.said.hide0) { o.said.hide0 = true; this.h.onToast && this.h.onToast('С полицией на хвосте он не выйдет — оторвитесь', 'bad'); } }
        else this.startAlight();
      }
    } else if (this.state === 'errand') { // заезд по пути: пассажир вышел по делу, остальные ждут в машине
      const p = this.pax[0];
      if (p && p.jobs.length) this.runJobs(p, dt);
      else if (!this.closing) { this.closing = 0.001; c.doorTarget[0] = c.doorTarget[1] = 0; this.h.sfx('door_close'); }
      if (this.closing) { this.closing += dt; if (this.closing > 0.5) { this.closing = 0; c.locked = false; o.viaDone = true; this.set('ride'); this.routeT = 0; o.r0 = 0; this.say('back', 0, true); } }
    } else if (this.state === 'alight') {
      let away = true;
      for (const p of this.pax) { if (!p.gone) this.runJobs(p, dt); if (p.inCar !== false || Math.hypot(p.x - c.x, p.z - c.z) < 2.0 && !p.gone) away = false; }
      if (away && c.locked) { this.unchase(); c.doorTarget[0] = c.doorTarget[1] = 0; c.lidTarget = 0; c.locked = false; this.h.sfx('door_close'); this.doneT = 0; this.set('done'); }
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
      if (this.routeT <= 0) { this.routeT = 0.3; if (tg.chase) carPoi(o.chase.car, tg); this.route = routeTo(c.x, c.z, Math.sin(c.a), Math.cos(c.a), tg, c.deck); this.remain = this.route.len;  if (this.state === 'ride' && o && !o.r0 && this.remain > 1) o.r0 = this.remain; } // r0 — длина пути в начале поездки: только по свежему маршруту (раньше брался остаток прошлого)
    } else this.route = null;
  }
  finish() { this.unchase(); this.closeAsk(); for (const p of this.pax) this.people.remove(p); this.pax = []; this.order = null; this.result = null; this.paid = false; this.next = this.R.range(3, 6); this.set('free'); }
  // заказ сорван по вине водителя (кончился бензин): пассажир уходит, рейтинг падает
  fail(text, stars = 1) {
    if (!this.order || this.state === 'done' || this.state === 'free' || this.state === 'offer') return false;
    const was = S.stats.rating; S.stats.rating = nextRating(was, stars); S.stats.rated = (S.stats.rated || 0) + 1; save();
    this.cancel(); this.h.onToast && this.h.onToast(text, 'bad');
    return true;
  }
  cancel() { this.unchase(); this.closeAsk(); for (const p of this.pax) this.people.remove(p); this.pax = []; this.order = null; this.car.locked = false; this.car.doorTarget[0] = this.car.doorTarget[1] = 0; this.car.lidTarget = 0; this.next = 3; this.set('free'); }
  // события езды с пассажиром
  crash(v) {
    const o = this.order; if (this.state !== 'ride' || !o) return;
    o.crashes++;
    if (o.kind === 'fragile' || o.kind === 'cargo') this.spoil(v > 7 ? 2 : 1); // торт и ящик бьются
    if (!this.say('crash') && o.kind !== 'fragile' && o.kind !== 'cargo') this.h.onToast && this.h.onToast(v > 7 ? 'Ай! Пассажир недоволен' : 'Аккуратнее — чаевые тают');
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
  spoil(n) {
    const o = this.order; if (o.cargo <= 0) return; o.cargo = Math.max(0, o.cargo - n); const box = o.kind === 'cargo';
    this.h.onToast && this.h.onToast(o.cargo > 0 ? `${box ? 'Ящик побит' : 'Торт помят'}: цел на ${o.cargo} из 5` : box ? 'Ящик разбит' : 'Торт всмятку');
  }
  // --- соперник-таксист успел к пассажиру раньше (этап 11.6): пассажиры идут к его машине, заказ пропал
  snatch(r) {
    if (this.state === 'offer') { this.offer = null; this.next = this.R.range(3, 6); this.set('free'); }
    else if (this.state === 'toPickup' && this.order) {
      const k = r.c; let far = 0; for (const p of this.pax) { far = Math.max(far, Math.hypot(k.x - p.x, k.z - p.z)); p.wave = 0; p.jobs = [{ t: 'walk', x: k.x, z: k.z, sp: 1.9 }, { t: 'do', f: q => { q.gone = true; } }]; }
      this.leaving = (this.leaving || []).concat(this.pax); this.pax = []; this.closeAsk(); this.order = null; this.next = this.R.range(4, 7); this.set('free');
      this.h.onToast && this.h.onToast(`${r.name} ${r.fem ? 'перехватила' : 'перехватил'} пассажира`, 'bad');
      return far / 1.9 + 1; // сколько сопернику ждать, пока пассажиры дойдут
    } else return false;
    this.h.onToast && this.h.onToast(`${r.name} ${r.fem ? 'перехватила' : 'перехватил'} пассажира`, 'bad');
    return 0.001;
  }
  // --- ответы пассажиру (этап 11.5)
  askNow() {
    const o = this.order, q = pickAsk(o, this.R, { rain: this.rain, night: this.night }); if (!q) { o.asked = 9; return; }
    o.asked = (o.asked || 0) + 1; (o.askIds || (o.askIds = [])).push(q.id);
    this.ask = { q, t: TALK.t, T: TALK.t };
    // голос: свой вопрос постоянного клиента — его голосом; общий вопрос обычного пассажира — общим мужским или женским (этап 12.4)
    const vid = q.own ? 'reg_' + o.reg + '_ask' : plainPax(o) && q.vk ? 'ask' + (o.fem ? 'f' : 'm') + '_' + q.vk : null;
    this.lastLine = { id: vid, text: q.text, set: 'ask', key: 'ask' }; this.sayCd = TALK.t + 0.6; this.h.onSay && this.h.onSay(this.lastLine, o);
    this.h.onAsk && this.h.onAsk(this.ask);
  }
  // ответ водителя: i — номер, −1 — промолчал. Настроение −2…+2, пассажир отвечает облачком
  reply(i) {
    const A = this.ask, o = this.order; if (!A || !o) return false;
    this.ask = null; this.h.onAsk && this.h.onAsk(null);
    const d = replyFx(A.q, i, o.pers); o.mood = Math.max(-2, Math.min(2, (o.mood || 0) + d)); o.replies = (o.replies || 0) + 1;
    const r = reactPick(o.pers, d, i, this.R);
    if (r) { this.lastLine = { id: plainPax(o) && r.vk ? 're' + (o.fem ? 'f' : 'm') + '_' + r.vk : null, text: r.text, set: 'react', key: 'react' }; this.sayCd = 3.5; this.h.onSay && this.h.onSay(this.lastLine, o); } else this.sayCd = 1.5;
    this.h.onReply && this.h.onReply(d, i);
    return true;
  }
  closeAsk() { if (this.ask) { this.ask = null; this.h.onAsk && this.h.onAsk(null); } }
  // --- «За той машиной!» (этап 11.4)
  // за кем ехать: машина потока впереди, не патруль; ближе — лучше, позади, на шоссе или на месте — хуже
  pickChase(far) {
    const T = this.traffic, c = this.car; if (!T) return null;
    const fx = Math.sin(c.a), fz = Math.cos(c.a); let best = null, bs = Infinity;
    for (const k of T.cars) {
      if (k.cop || k.hot || k.bumped > 0 || k.halt || k.pass || k.rival || k.fleet || k.bus || k.amb) continue; // соперников-таксистов, свой автопарк, автобусы и скорую не преследуем
      const dx = k.x - c.x, dz = k.z - c.z, d = Math.hypot(dx, dz); if (d < 14 || d > far) continue;
      const sc = d + ((dx * fx + dz * fz) < 0 ? 70 : 0) + (k.e.hwy ? 40 : 0) + (k.v < 2 ? 25 : 0);
      if (sc < bs) { bs = sc; best = k; }
    }
    return best;
  }
  follow(dt) {
    const o = this.order, ch = o.chase, c = this.car; ch.T += dt;
    if (!ch.car) { // цель ещё не выбрана: ближняя подходящая машина (рядом никого — любая подальше)
      ch.look -= dt; if (ch.look > 0) return; ch.look = 0.5;
      const k = this.pickChase(ch.T > 6 ? 900 : CHASE.pick); if (!k) return;
      ch.car = k; ch.k0 = k.k; k.k = CHASE.k; k.chased = true; ch.p = carPoi(k, {}); this.routeT = 0;
      return;
    }
    const k = ch.car, d = ch.d = Math.hypot(k.x - c.x, k.z - c.z);
    if (d < CHASE.near) { ch.t += dt; ch.far = 0; } else ch.far += dt;
    // упустили: далеко дольше нескольких секунд, совсем далеко или слишком долго не можем догнать
    if (d > CHASE.gone || (d > CHASE.lose && ch.far > CHASE.loseT) || (!ch.ready && ch.T > ch.need * CHASE.max + 10)) { this.chaseLost(); return; }
    // продержались — машина встаёт у тротуара: не на шоссе, мосту и эстакаде и не у самого перекрёстка (долго нет места — годится и покороче)
    if (ch.t < ch.need) return;
    ch.ready = (ch.ready || 0) + dt; const e = k.e, m = ch.ready > 20 ? 12 : 0;
    if ((k.st === 'edge' && !e.hwy && !e.via && !e.bridge && k.s > 20 - m && e.len - k.s > 34 - m) || ch.ready > 30) this.chaseStop(); // полминуты места нет (застряла) — встаёт где есть
  }
  chaseStop() {
    const o = this.order, ch = o.chase, k = ch.car, T = this.traffic;
    ch.end = 'stop'; k.halt = true; if (k.hold) { if (k.hold.lock === k) k.hold.lock = null; k.hold = null; } // перекрёсток не держит
    const edge = k.st === 'edge' && !k.e.hwy && !k.e.via && !k.e.bridge ? k.e : null;
    if (T && edge) k.park = Math.max(0, k.e.hw - T.off(k.e, k.lane) - 1.25); // прижаться к бордюру
    const to = o.to = curbPoi(k.x, k.z, k.fx, k.fz, 9, 'Рядом с ней', edge);
    to.near = { x: k.x + k.fx * 8, z: k.z + k.fz * 8 }; // где она встанет (тормозит ещё несколько метров)
    to.door = { x: to.wait.x + k.fx * 13, z: to.wait.z + k.fz * 13 }; // пассажир идёт по тротуару к ней
    this.routeT = 0; o.r0 = 0; this.say('stop', 0, true);
  }
  chaseLost() {
    const o = this.order, ch = o.chase, c = this.car, fx = Math.sin(c.a), fz = Math.cos(c.a);
    ch.end = 'lost'; o.lost = true; o.followK = Math.min(1, ch.t / ch.need); this.unchase();
    o.to = curbPoi(c.x + fx * 26, c.z + fz * 26, fx, fz, 0, 'Высадка тут');
    this.routeT = 0; o.r0 = 0; this.say('lost', 0, true);
    this.h.onToast && this.h.onToast('Упустили — пассажир выйдет у тротуара и заплатит за проеханное', 'bad');
  }
  // отпустить машину, за которой ехали: снова едет как все
  unchase() {
    const ch = this.order && this.order.chase, k = ch && ch.car; if (!k || ch.freed) return;
    ch.freed = true; k.k = ch.k0 || 1; k.halt = false; k.park = null; k.chased = false;
  }
  // --- «С заездом»: пассажир выходит у остановки по пути, заходит внутрь и возвращается (остальные ждут в машине)
  startErrand() {
    const o = this.order, c = this.car, v = o.via, p = this.pax[0]; c.locked = true; if (o.helloT > 0) o.helloT = 0; // до остановки не успел поздороваться — уже и не надо
    const sd = this.sd = this.side(v.wait), di = sd > 0 ? 0 : 1, dp = c.doorPoint(sd, {});
    c.doorTarget[di] = 1; this.h.sfx('door_open');
    p.jobs = [{ t: 'wait', d: 0.45 }, { t: 'do', f: q => { q.x = dp.x; q.z = dp.z; q.vis = true; q.inCar = false; q.dirty = true; q.a = Math.atan2(v.stop.nx, v.stop.nz); } },
      { t: 'wait', d: 0.3 }, { t: 'do', f: () => { c.doorTarget[di] = 0; this.h.sfx('door_close'); } },
      { t: 'walk', x: v.wait.x, z: v.wait.z, sp: 1.8 }, { t: 'walk', x: v.door.x, z: v.door.z, sp: 1.7 },
      { t: 'do', f: q => { q.vis = false; q.dirty = true; } }, { t: 'wait', d: ERRAND }, { t: 'do', f: q => { q.vis = true; q.dirty = true; } }, // зашёл внутрь
      { t: 'walk', x: v.wait.x, z: v.wait.z, sp: 1.9 }, { t: 'do', f: () => { c.doorTarget[di] = 1; this.h.sfx('door_open'); } },
      { t: 'walk', x: () => c.doorPoint(sd, _t).x, z: () => c.doorPoint(sd, _t).z, sp: 1.7 }, { t: 'wait', d: 0.22 },
      { t: 'do', f: q => { q.vis = false; q.dirty = true; q.inCar = true; } }];
    this.closing = 0; this.set('errand');
  }
  // --- «Беглец»: патруль остановил такси — он выскакивает и убегает. Поездка сорвана, денег нет, рейтинг вниз
  flee() {
    const o = this.order, c = this.car; if (!o || this.state !== 'ride') return false; this.closeAsk();
    const was = S.stats.rating; S.stats.rating = nextRating(was, 2); S.stats.rated = (S.stats.rated || 0) + 1; save();
    const fx = Math.sin(c.a), fz = Math.cos(c.a), cp = curbPoi(c.x, c.z, fx, fz, 0), sd = this.side(cp.wait), di = sd > 0 ? 0 : 1, dp = c.doorPoint(sd, {});
    const [ux, uz] = stopAlong(cp.stop), dir = ux * fx + uz * fz >= 0 ? 1 : -1, run = { x: cp.wait.x + ux * dir * 34, z: cp.wait.z + uz * dir * 34 };
    c.doorTarget[di] = 1; this.h.sfx('door_open');
    this.pax.forEach((p, i) => { p.jobs = [{ t: 'wait', d: 0.15 + i * 0.3 }, { t: 'do', f: q => { q.x = dp.x; q.z = dp.z; q.vis = true; q.inCar = false; q.dirty = true; } },
      { t: 'walk', x: cp.wait.x, z: cp.wait.z, sp: 4.2 }, { t: 'do', f: () => { c.doorTarget[di] = 0; } }, { t: 'walk', x: run.x, z: run.z, sp: 4.8 }, { t: 'do', f: q => { q.gone = true; } }]; });
    this.paid = true; this.result = null; this.doneT = 0; this.set('done'); // штраф и «беглец сбежал» — в квитанции (main.js)
    return true;
  }
}
const _t = {};
