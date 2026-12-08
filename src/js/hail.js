// Голосующие на тротуаре (этап 12.2): пока такси свободно, изредка впереди у бордюра человек поднимает руку.
// Остановитесь рядом — сядет без приложения (orders.street): куда скажет, тариф на 15 % выше. Не дождался или уехали далеко — уходит.
import { curbPoi, surface, CURB } from './map.js';

export const HAIL = { lvl: 1, first: [14, 24], every: [26, 48], ahead: [70, 150], wait: 70, far: 330, reach: 9.5, fareK: 1.15 };

export class Hail {
  constructor(people, orders) { this.people = people; this.orders = orders; this.p = null; this.poi = null; this.t = 0; this.next = -1; this.off = false; this.events = []; this.n = 0; }
  get free() { const s = this.orders.state; return s === 'free' || s === 'offer'; }
  // R — случайные числа игры (не заказов: от тех зависит, какие заказы придут); lvl — уровень водителя
  update(dt, car, lvl, R) {
    if (this.p) {
      const p = this.p, d = Math.hypot(car.x - p.x, car.z - p.z); this.t += dt;
      p.wave = 1; if (d < 60) p.a = Math.atan2(car.x - p.x, car.z - p.z); p.dirty = true;
      const st = this.poi.stop;
      if (this.free && Math.hypot(car.x - st.x, car.z - st.z) < HAIL.reach && Math.abs(car.speed) < 1.4) { this.board(); return; }
      if (this.t > HAIL.wait || d > HAIL.far || (!this.free && d > 60)) this.drop('gone');
      return;
    }
    if (this.off || lvl < HAIL.lvl || !this.free || Math.abs(car.speed) < 3 || car.fly) return;
    if (this.next < 0) this.next = R.range(HAIL.first[0], HAIL.first[1]);
    this.next -= dt; if (this.next > 0) return;
    this.next = R.range(HAIL.every[0], HAIL.every[1]);
    this.spawn(car, R);
  }
  // человек у бордюра впереди по ходу машины (на тротуаре, не ближе 40 м — успеть затормозить)
  spawn(car, R) {
    const fx = Math.sin(car.a), fz = Math.cos(car.a), D = R.range(HAIL.ahead[0], HAIL.ahead[1]);
    let poi = null; try { poi = curbPoi(car.x + fx * D, car.z + fz * D, fx, fz, 0, 'Тротуар'); } catch (e) { poi = null; }
    if (!poi || !poi.wait) return false;
    const w = poi.wait, st = poi.stop;
    if (surface(w.x, w.z) !== 'walk' || Math.hypot(st.x - car.x, st.z - car.z) < 40) return false;
    const p = this.people.add({ x: w.x, z: w.z, y: CURB, a: Math.atan2(-st.nx, -st.nz), seed: R.int(1, 1e9) });
    if (!p) return false;
    p.jobs = []; p.wave = 1; p.hail = true; this.p = p; this.poi = poi; this.t = 0;
    this.events.push({ t: 'spawn', poi });
    return true;
  }
  drop(why = 'gone') { if (this.p) this.people.remove(this.p); this.p = null; this.poi = null; this.events.push({ t: why }); }
  board() {
    const p = this.p, poi = this.poi; this.p = null; this.poi = null; p.hail = false;
    if (this.orders.street(poi, p, HAIL.fareK)) { this.n++; this.events.push({ t: 'board', poi }); }
    else this.people.remove(p);
  }
  reset() { if (this.p) this.drop('reset'); this.next = -1; }
}
