// Заказы: предложение → подача → посадка → поездка → высадка → оплата.
import { pois, routeTo, poiDistance, CURB } from './map.js';
import { CARS } from './vehicles.js';
import { S, save } from './save.js';
import { rng } from './geom.js';

export const KM = 2.5 / 1000; // «игровые» километры: город маленький, поэтому метры ×2,5
export const fmtKm = m => { const km = m * KM; return km >= 1 ? km.toFixed(1).replace('.', ',') + ' км' : Math.max(10, Math.round(km * 100) * 10) + ' м'; };

export class Orders {
  constructor(people, car, hooks) {
    this.people = people; this.car = car; this.h = hooks;
    this.state = 'free'; this.t = 0; this.next = 2.5; this.R = rng((Date.now() & 0xfffff) | 1);
    this.offer = null; this.order = null; this.pax = []; this.route = null; this.routeT = 0; this.remain = 0;
    this.auto = false; this.lastFrom = null;
  }
  set(st) { this.state = st; this.t = 0; this.h.onState && this.h.onState(st, this); }
  target() { return this.state === 'toPickup' ? this.order.from : this.state === 'ride' ? this.order.to : null; }
  makeOffer() {
    const R = this.R, car = this.car, seats = CARS[S.car].seats;
    const near = pois.filter(p => p !== this.lastFrom).map(p => ({ p, d: Math.hypot(p.stop.x - car.x, p.stop.z - car.z) })).filter(o => o.d > 30).sort((a, b) => a.d - b.d).slice(0, 5);
    const from = near[Math.min(near.length - 1, Math.floor(Math.pow(R(), 1.6) * near.length))].p;
    let to = null, len = 0;
    for (let k = 0; k < 30; k++) { const c = pois[R.int(0, pois.length - 1)]; if (c === from || R() > c.weight) continue; const l = poiDistance(from, c); if (l > 165 || k > 24) { to = c; len = l; break; } }
    if (!to) { to = pois.find(p => p !== from); len = poiDistance(from, to); }
    const t = R(); let n = t < 0.52 ? 1 : t < 0.82 ? 2 : t < 0.93 ? 3 : R.int(4, 6);
    n = Math.min(n, seats);
    const lug = R() < (['pier', 'hotel', 'marina', 'villa', 'light'].includes(from.id) || ['pier', 'hotel'].includes(to.id) ? 0.65 : 0.14);
    const fare = Math.round((5 + 12.5 * len * KM) * (1 + 0.2 * (n - 1)) * (this.rain ? 1.25 : 1)); // в дождь такси нужнее — тариф на четверть выше
    this.offer = { from, to, len, n, lug, fare, rain: !!this.rain, par: len / 9.2 + 12 };
    this.set('offer'); this.h.sfx && this.h.sfx('offer');
  }
  accept() {
    if (this.state !== 'offer') return;
    const o = this.order = { ...this.offer, time: 0, crashes: 0, scares: 0 }; this.offer = null; this.lastFrom = o.from;
    // пассажиры ждут у бордюра
    const st = o.from.stop, ax = st.kind === 'h' ? 1 : 0, az = st.kind === 'h' ? 0 : 1;
    this.pax = [];
    for (let i = 0; i < o.n; i++) {
      const k = i - (o.n - 1) / 2;
      const p = this.people.add({ x: o.from.wait.x + ax * k * 0.75 + st.nx * (i % 2) * 0.5, z: o.from.wait.z + az * k * 0.75 + st.nz * (i % 2) * 0.5, y: CURB, a: Math.atan2(-st.nx, -st.nz), seed: this.R.int(1, 1e9), bag: i === 0 && o.lug ? 'suitcase' : (this.R() < 0.2 ? 'tote' : null) });
      if (p) { p.jobs = []; p.wave = 0; p.ride = { host: this.car, i: [2, 3, 1, 4, 5][this.pax.length] }; this.pax.push(p); } // в машине пассажиры сидят сзади, третий — рядом с водителем
    }
    this.routeT = 0; this.set('toPickup'); this.h.sfx && this.h.sfx('accept');
  }
  decline() { if (this.state !== 'offer') return; this.offer = null; this.next = this.R.range(2.5, 5); this.set('free'); }
  inZone(poi) {
    const st = poi.stop, c = this.car, dx = c.x - st.x, dz = c.z - st.z;
    const along = st.kind === 'h' ? dx : dz, lat = st.kind === 'h' ? dz : dx;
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
      p.jobs.push({ t: 'walk', x: o.to.wait.x + (st.kind === 'h' ? k * 0.7 : 0), z: o.to.wait.z + (st.kind === 'h' ? 0 : k * 0.7), sp: 1.7 }, { t: 'walk', x: o.to.door.x, z: o.to.door.z, sp: 1.6 }, { t: 'do', f: q => { q.gone = true; } });
    });
    this.set('alight');
  }
  pay() {
    const o = this.order, sus = S.up[S.car].susp;
    const late = Math.max(0, o.time - o.par) / o.par, speedK = Math.max(0, 1 - late);
    const comfort = Math.max(0, 1 - 0.25 * o.crashes - 0.1 * o.scares);
    const tip = Math.round(o.fare * (0.2 + 0.05 * sus) * (0.3 + 0.7 * speedK) * comfort);
    const res = this.result = { fare: o.fare, tip, total: o.fare + tip, from: o.from, to: o.to, len: o.len };
    S.money += res.total; S.stats.trips++; S.stats.earned += res.total; S.stats.tips += tip; S.stats.km += o.len * KM; save();
    this.h.onPay && this.h.onPay(res); this.h.sfx('cash');
    this.paid = true;
  }
  update(dt) {
    this.t += dt; const c = this.car, o = this.order;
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
      if (this.closing) { this.closing += dt; if (this.closing > 0.5) { this.closing = 0; c.locked = false; this.set('ride'); this.routeT = 0; } }
    } else if (this.state === 'ride') {
      o.time += dt;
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
      if (this.routeT <= 0) { this.routeT = 0.3; this.route = routeTo(c.x, c.z, Math.sin(c.a), Math.cos(c.a), tg); this.remain = this.route.len; }
    } else this.route = null;
  }
  finish() { for (const p of this.pax) this.people.remove(p); this.pax = []; this.order = null; this.result = null; this.paid = false; this.next = this.R.range(3, 6); this.set('free'); }
  cancel() { for (const p of this.pax) this.people.remove(p); this.pax = []; this.order = null; this.car.locked = false; this.car.doorTarget[0] = this.car.doorTarget[1] = 0; this.car.lidTarget = 0; this.next = 3; this.set('free'); }
  // события езды с пассажиром
  crash(v) { if (this.state === 'ride' && this.order) { this.order.crashes++; this.h.onToast && this.h.onToast(v > 7 ? 'Ай! Пассажир недоволен' : 'Аккуратнее — чаевые тают'); } }
  scare() { if (this.state === 'ride' && this.order) { this.order.scares++; } }
}
const _t = {};
