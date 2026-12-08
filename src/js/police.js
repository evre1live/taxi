// Полиция: кто видит нарушения, требование остановиться, штраф и погоня.
// Нарушение засчитывается, только если его видели: патрульная машина (тогда — «остановитесь», а не остановился — погоня)
// или постовой (он свистит и выписывает штраф сразу). Нет свидетелей — нет штрафа.
import { nearestEdge, SW } from './map.js';
import { FINES, RUN_K, fineSum, fineText, fineRating } from './rules.js';

export const COP = { car: 46, foot: 24, stop: 7, far: 110, see: 36 }; // откуда видят машина и постовой (м); секунд на остановку; на сколько метров по дорогам надо оторваться;
// see — с какого расстояния патруль узнаёт такси с беглецом (заказ «Беглец», этап 11.4)

export class Police {
  constructor(o) {
    this.car = o.car; this.traffic = o.traffic; this.people = o.people; this.signals = o.signals; this.S = o.S; this.h = o.hooks || {};
    this.state = 'calm'; this.t = 0; this.now = 0; this.bill = []; this.pursuer = null; this.eye = false; this.on = true;
    this.stillT = 0; this.nearT = 0; this.farT = 0; this.tailT = 0; this.cool = 0; this.dist = 0; this.route = 0;
    this.prev = new Map(); this.last = {}; this.foot = []; this.footT = 0; this.pend = null; this.reds = 0; this.seen = 0;
    this.wanted = false; this.spots = 0; // wanted — в такси беглец: патруль, который его увидит, требует остановиться (задаёт main.js)
  }
  cops() { return this.traffic.cars.filter(c => c.cop); }
  // ближайший постовой не дальше r метров
  nearFoot(r) {
    const c = this.car; let best = null, bd = r;
    for (const p of this.foot) { if (p.gone || p.inCar) continue; const d = Math.hypot(p.x - c.x, p.z - c.z); if (d < bd) { bd = d; best = p; } }
    return best;
  }
  nearCar(r) {
    const c = this.car; let best = null, bd = r;
    for (const k of this.cops()) { const d = Math.hypot(k.x - c.x, k.z - c.z); if (d < bd) { bd = d; best = k; } }
    return best;
  }
  set(st) { this.state = st; this.t = 0; this.stillT = 0; this.nearT = 0; this.farT = 0; this.tailT = 0; this.h.onState && this.h.onState(st, this); }
  // нарушение: kind — 'red' | 'crash' | 'ped'. true — его видели
  report(kind) {
    if (!this.on || !FINES[kind]) return false;
    if (this.now - (this.last[kind] || -99) < 2.5) return this.state !== 'calm'; // один удар — одно нарушение
    if (this.state === 'calm' && this.cool > 0) return false;                   // только что оштрафовали — короткая передышка
    this.last[kind] = this.now;
    if (this.state !== 'calm') { this.bill.push(kind); this.h.onBill && this.h.onBill(this); return true; }
    const pc = this.nearCar(COP.car);
    if (pc) { this.seen++; this.bill = this.pend ? [...this.pend.bill.filter(k => k !== kind), kind] : [kind]; this.pend = null; this.pursuer = pc; pc.hitBy = 0; this.traffic.aim = nearestEdge(this.car.x, this.car.z); this.traffic.setHot(pc, true); pc.vHot = 12.5; this.set('stop'); return true; }
    const f = this.nearFoot(COP.foot);
    if (f) { // постовой: квитанция через секунду с небольшим — два нарушения подряд лягут в одну
      this.seen++;
      if (this.pend) { if (!this.pend.bill.includes(kind)) this.pend.bill.push(kind); } else { this.pend = { bill: [kind], t: 1.3, by: f }; this.h.onWhistle && this.h.onWhistle(f); }
      return true;
    }
    return false;
  }
  // проезд на красный: машина пересекла линию за «зеброй» со стороны плеча, которому горит красный
  redCheck() {
    const c = this.car, S = this.signals; if (!S) return;
    for (const n of S.list) {
      const dx = c.x - n.x, dz = c.z - n.z;
      if (Math.abs(dx) > 45 || Math.abs(dz) > 45) { if (this.prev.has(n.id)) this.prev.delete(n.id); continue; }
      const pv = this.prev.get(n.id);
      if (pv) for (const kind of HV) {
        const h = kind === 'h', u = h ? dx : dz, u0 = h ? pv[0] : pv[1], w = Math.abs(h ? dz : dx), D = (h ? n.bx : n.bz) + SW + 1.5, half = h ? n.bz : n.bx;
        if (w > half + 0.6 || Math.abs(u0) < D || Math.abs(u) >= D) continue;
        const vin = -(h ? c.vx : c.vz) * Math.sign(u); // скорость к середине перекрёстка
        if (vin > 2 && S.state(n, kind) === 'r' && S.redFor(n, kind) > 0.4) { this.reds++; this.lastRed = n.id; this.report('red'); }
      }
      if (pv) { pv[0] = dx; pv[1] = dz; } else this.prev.set(n.id, [dx, dz]);
    }
  }
  update(dt) {
    const c = this.car; this.now += dt; if (this.cool > 0) this.cool -= dt;
    this.footT -= dt; if (this.footT <= 0) { this.footT = 2; this.foot = this.people.list.filter(p => p.look && p.look.cop); }
    if (!this.on) { this.eye = false; return; }
    this.redCheck();
    this.eye = !!(this.nearCar(COP.car) || this.nearFoot(COP.foot));
    if (this.pend) { this.pend.t -= dt; if (this.pend.t <= 0) { const b = this.pend.bill; this.pend = null; if (this.state === 'calm') this.ticket(b, 1, 'foot'); } }
    // беглец в такси: патрульная машина рядом его узнаёт — «остановитесь» (не остановился — погоня); постовые его не знают
    if (this.wanted && this.state === 'calm' && this.cool <= 0) {
      const pc = this.nearCar(COP.see);
      if (pc) { this.seen++; this.spots++; this.bill = ['hide']; this.pend = null; this.pursuer = pc; pc.hitBy = 0; this.traffic.aim = nearestEdge(c.x, c.z); this.traffic.setHot(pc, true); pc.vHot = 12.5; this.set('stop'); this.h.onSpot && this.h.onSpot(pc); }
    }
    if (this.state === 'calm') return;
    const p = this.pursuer; this.t += dt;
    this.traffic.aim = nearestEdge(c.x, c.z);
    this.dist = Math.hypot(p.x - c.x, p.z - c.z); this.route = this.traffic.routeDist(p);
    this.stillT = c.speed < 0.8 ? this.stillT + dt : 0;
    if (this.state === 'stop') {
      p.vHot = 12.5;
      if (this.stillT > 1.1) return this.ticket(this.bill, 1, 'car');
      if (p.hitBy) { p.hitBy = 0; if (c.speed > 2.5) { this.set('chase'); return; } }
      if ((this.t > COP.stop && c.speed > 2.5) || this.t > COP.stop + 4) this.set('chase');
    } else {
      p.vHot = 15.5;
      if (this.stillT > 1.1 || p.hitBy) return this.ticket(this.bill, RUN_K, 'car');
      this.nearT = this.dist < 7.5 && c.speed < 5 ? this.nearT + dt : 0;
      if (this.nearT > 0.7) return this.ticket(this.bill, RUN_K, 'car');
      // висит на хвосте: не отрываешься — прижмут к обочине
      this.tailT = this.dist < 13 ? this.tailT + dt : Math.max(0, this.tailT - dt * 2);
      if (this.tailT > 7) return this.ticket(this.bill, RUN_K, 'car');
      // оторвался: далеко и по дорогам, и по прямой (патруль проскочил поворот — ещё не отрыв)
      this.farT = this.route > COP.far && this.dist > 55 ? this.farT + dt : 0;
      if (this.farT > 3 || (this.t > 30 && this.route > COP.far / 2 && this.dist > 40)) return this.escaped();
      if (this.t > 60) return this.dist > 40 ? this.escaped() : this.ticket(this.bill, RUN_K, 'car');
    }
  }
  // квитанция: k — множитель (попытка скрыться), by — кто выписал
  ticket(bill, k, by) {
    const S = this.S, sum = fineSum(bill, k), pay = Math.min(Math.max(0, S.money), sum), was = S.stats.rating;
    S.money -= pay; S.stats.fines = (S.stats.fines || 0) + pay; S.stats.tickets = (S.stats.tickets || 0) + 1; S.stats.rating = fineRating(was, k > 1);
    const r = this.lastTicket = { sum, pay, bill: bill.slice(), text: fineText(bill), ran: k > 1, by, rating: S.stats.rating, ratingWas: was };
    this.done(2.5); this.h.onFine && this.h.onFine(r, this);
    return r;
  }
  escaped() { this.S.stats.escapes = (this.S.stats.escapes || 0) + 1; this.done(5); this.h.onEscape && this.h.onEscape(this); }
  done(cool) {
    const p = this.pursuer;
    if (p) { this.traffic.setHot(p, false); p.bumped = Math.max(p.bumped || 0, 2.4); p.hitBy = 0; } // патруль ещё пару секунд стоит рядом
    this.pursuer = null; this.bill = []; this.pend = null; this.cool = cool; this.traffic.aim = null;
    if (this.state !== 'calm') this.set('calm');
  }
  // сброс без штрафа (игрок ушёл в меню, машину увёз буксир)
  reset() { if (this.state !== 'calm' || this.pend) this.done(0); this.prev.clear(); }
}
const HV = ['h', 'v'];
