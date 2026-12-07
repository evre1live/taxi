// События города. Зоны спроса: время от времени в одном месте города такси нужнее —
// заказы оттуда приходят чаще и стоят дороже. Ночной тариф считает orders.js по времени суток.
import { rng } from './geom.js';
import { poiById } from './map.js';

export const NIGHT_K = 1.2;   // ночной тариф
export const HOT_K = 1.5;     // тариф в зоне спроса
// lvl — с какого уровня водителя зона может выпасть (её адреса должны быть открыты, см. career.js)
export const ZONES = [
  { id: 'center', name: 'в центре', short: 'центр', lvl: 1, pois: ['hall', 'laundry', 'cafe', 'park', 'market'] },
  { id: 'harbor', name: 'в гавани', short: 'гавань', lvl: 2, pois: ['pier', 'marina', 'hotel', 'villa'] },
  { id: 'lights', name: 'у казино и «Рио»', short: 'казино и «Рио»', lvl: 3, pois: ['casino', 'rio', 'club'] },
  { id: 'shore', name: 'на пляже и у маяка', short: 'пляж', lvl: 3, pois: ['beach', 'light'] },
];

export class Demand {
  constructor(seed = 4177) {
    this.R = rng(seed); this.zone = null; this.last = null; this.off = false;
    this.next = 50 + this.R() * 40;   // первая зона — через минуту-полторы после старта
    this.events = [];                 // { t: 'start' | 'end', zone } — для подсказки игроку
  }
  // lvl — уровень водителя
  update(dt, lvl = 1) {
    if (this.off) { if (this.zone) { this.zone = null; } return; }
    const Z = this.zone;
    if (Z) { Z.left -= dt; if (Z.left <= 0) { this.events.push({ t: 'end', zone: Z }); this.zone = null; this.next = 110 + this.R() * 90; } }
    else { this.next -= dt; if (this.next <= 0) this.start(lvl); }
  }
  start(lvl = 1, id = null) {
    const pool = ZONES.filter(z => z.lvl <= lvl && (id ? z.id === id : z.id !== this.last));
    const z = pool.length ? pool[this.R.int(0, pool.length - 1)] : ZONES[0];
    const st = z.pois.map(p => poiById(p).stop), x = st.reduce((s, q) => s + q.x, 0) / st.length, zz = st.reduce((s, q) => s + q.z, 0) / st.length;
    const dur = 85 + this.R() * 45;
    this.zone = { ...z, k: HOT_K, x, z: zz, r: Math.max(...st.map(q => Math.hypot(q.x - x, q.z - zz))) + 34, left: dur, dur };
    this.last = z.id; this.events.push({ t: 'start', zone: this.zone });
    return this.zone;
  }
  // во сколько раз дороже заказ с этого адреса
  boost(poi) { return this.zone && poi && this.zone.pois.includes(poi.id) ? this.zone.k : 1; }
}

// Концерт у «Рио». Раз в два вечера у театра собирается публика: сперва зрители едут туда со всего города
// (заказы «На концерт»), потом идёт сам концерт — толпа, огни и музыка, — а после него публика разъезжается (заказы «С концерта»).
// at — на какой секунде суток объявляют концерт; soon, show, out — сколько длится каждая часть; inK, outK — доля заказов на концерт и с него
export const CONCERT = { poi: 'rio', lvl: 3, at: 150, soon: 45, show: 130, out: 60, every: 2, inK: 0.5, outK: 0.75 };
export class Concert {
  constructor() { this.phase = 'none'; this.left = 0; this.dur = 0; this.off = false; this.events = []; this.eve = -1; this.count = 0; this.n = 0; }
  get on() { return this.phase !== 'none'; }
  // t — игровое время, day — длина суток, lvl — уровень водителя (концерты начинаются, когда открыт Восточный остров)
  update(dt, t, day, lvl = 1) {
    if (this.off) { if (this.phase !== 'none') this.set('none'); return; }
    if (this.phase === 'none') {
      const eve = Math.floor(t / day), x = t - eve * day;
      if (eve !== this.eve && x >= CONCERT.at && x < CONCERT.at + 20 && lvl >= CONCERT.lvl) { this.eve = eve; if (this.count++ % CONCERT.every === 0) this.set('soon'); }
      return;
    }
    this.left -= dt;
    if (this.left <= 0) this.set(this.phase === 'soon' ? 'show' : this.phase === 'show' ? 'out' : 'none');
  }
  set(ph, dur) { this.phase = ph; this.dur = this.left = ph === 'none' ? 0 : (dur || CONCERT[ph]); if (ph === 'show') this.n++; this.events.push({ t: ph }); }
  start(ph = 'show', dur) { this.set(ph, dur); return this; } // для проверок: сразу нужная часть
  // какой заказ подбросит концерт: 'gig' — зритель едет на концерт (пока тот не перевалил за середину), 'after' — с концерта, null — обычный
  orderKind(R) {
    const p = this.phase;
    if (p === 'soon' || (p === 'show' && this.left > this.dur * 0.45)) return R() < CONCERT.inK ? 'gig' : null;
    if (p === 'out') return R() < CONCERT.outK ? 'after' : null;
    return null;
  }
}

