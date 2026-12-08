// Езда со стилем (этап 11.3): дрифт, проезд впритирку, прыжок с трамплина — очки стиля.
// Подряд, пока не прошло 3,5 с, — цепочка: каждый следующий трюк ×1,5, ×2, ×2,5, ×3.
// Очки за поездку — надбавка к оплате у пассажиров, которым нравится лихая езда (до +60 %); VIP, туристу и торту
// трюки не по душе — для них это рывки (orders.jolt). Без пассажира очки просто показываются.

// driftV — с какой боковой скорости занос считается дрифтом, driftS — с какой скорости машины, driftMin — сколько секунд надо продержаться;
// nearGap — зазор «впритирку», м; nearV — разница скоростей, м/с; chain — окно цепочки, с; fans — кому стиль нравится; perPt — надбавка за очко
export const STYLE = { driftV: 2.2, driftS: 6, driftMin: 0.6, nearGap: 0.85, nearV: 8.5, chain: 3.5, maxK: 0.6, perPt: 1 / 220,
  fans: ['normal', 'rush', 'gig', 'after', 'nyto', 'nyfrom', 'santa'] };
export const isFan = (kind) => STYLE.fans.includes(kind || 'normal');
export const styleBonus = (fare, pts) => Math.round(fare * Math.min(STYLE.maxK, pts * STYLE.perPt));

// расстояние от точки до отрезка и между отрезками на плоскости
function ptSeg(px, pz, ax, az, bx, bz) { const ux = bx - ax, uz = bz - az, l2 = ux * ux + uz * uz || 1, t = Math.max(0, Math.min(1, ((px - ax) * ux + (pz - az) * uz) / l2)); return Math.hypot(px - ax - ux * t, pz - az - uz * t); }
function cross(ax, az, bx, bz, cx, cz) { return (bx - ax) * (cz - az) - (bz - az) * (cx - ax); }
function segSeg(ax, az, bx, bz, cx, cz, dx, dz) {
  const d1 = cross(cx, cz, dx, dz, ax, az), d2 = cross(cx, cz, dx, dz, bx, bz), d3 = cross(ax, az, bx, bz, cx, cz), d4 = cross(ax, az, bx, bz, dx, dz);
  if (((d1 > 0) !== (d2 > 0)) && ((d3 > 0) !== (d4 > 0))) return 0;
  return Math.min(ptSeg(ax, az, cx, cz, dx, dz), ptSeg(bx, bz, cx, cz, dx, dz), ptSeg(cx, cz, ax, az, bx, bz), ptSeg(dx, dz, ax, az, bx, bz));
}
// зазор между кузовами: каждая машина — «капсула» вдоль курса (как в столкновениях car.js)
export function carGap(x1, z1, a1, len1, wid1, x2, z2, a2, len2, wid2) {
  const h1 = Math.max(0, len1 / 2 - wid1 / 2), h2 = Math.max(0, len2 / 2 - wid2 / 2), f1x = Math.sin(a1), f1z = Math.cos(a1), f2x = Math.sin(a2), f2z = Math.cos(a2);
  return segSeg(x1 - f1x * h1, z1 - f1z * h1, x1 + f1x * h1, z1 + f1z * h1, x2 - f2x * h2, z2 - f2z * h2, x2 + f2x * h2, z2 + f2z * h2) - wid1 / 2 - wid2 / 2;
}
const fmt1 = (v) => (Math.round(v * 10) / 10).toFixed(1).replace('.', ',');

export class Style {
  constructor() { this.events = []; this.chainT = 0; this.chainN = 0; this.drift = null; this.near = new Map(); this.ride = 0; this.off = false; this.count = { drift: 0, near: 0, jump: 0, pts: 0 }; this.best = { drift: 0, jump: 0 }; }
  get k() { return 1 + 0.5 * this.chainN; }
  // трюк засчитан: base — очки без цепочки; text — что показать
  award(kind, base, text) {
    if (this.off) return null;
    this.chainN = this.chainT > 0 ? Math.min(4, this.chainN + 1) : 0; this.chainT = STYLE.chain;
    const k = 1 + 0.5 * this.chainN, pts = Math.max(1, Math.round(base * k));
    this.ride += pts; this.count[kind]++; this.count.pts += pts;
    const e = { t: kind, pts, k, text }; this.events.push(e); return e;
  }
  // dt — время мира; car — своя машина; cars — поток; play — идёт игра (в меню и на паузе трюков нет)
  update(dt, car, cars, play) {
    if (this.chainT > 0) { this.chainT -= dt; if (this.chainT <= 0) this.chainN = 0; }
    if (!play || this.off) { this.drift = null; return; }
    // дрифт: машину несёт боком на скорости; кончился — очки за время и силу заноса; удар — дрифт сорван
    const lat = Math.abs(car.vl || 0), v = car.speed;
    if (!car.fly && !car.ramp && v > STYLE.driftS && lat > STYLE.driftV) { const D = this.drift || (this.drift = { t: 0, pts: 0, calm: 0 }); D.t += dt; D.pts += lat * v * dt * 0.22; D.calm = 0; }
    else if (this.drift) {
      const D = this.drift; D.calm += dt;
      if (D.calm > 0.4) { if (D.t >= STYLE.driftMin) { this.best.drift = Math.max(this.best.drift, D.t); this.award('drift', D.pts, `Дрифт ${fmt1(D.t)} с`); } this.drift = null; }
    }
    if (this.drift && car.impact > 2.5) { this.drift = null; this.chainT = 0; this.chainN = 0; this.events.push({ t: 'lost', text: 'Дрифт сорван' }); }
    // впритирку: прошёл рядом с машиной потока (зазор меньше 0,85 м) на хорошей разнице скоростей и не задел
    const el = (car.el || 0) + (car.air || 0);
    for (const c of cars) {
      if (!c.mesh) continue;
      const dx = c.x - car.x, dz = c.z - car.z; let s = this.near.get(c);
      if (dx * dx + dz * dz > 196 || Math.abs((c.y || 0) - el) > 2) { if (s) this.near.delete(c); continue; }
      if (!s) { s = { min: 9, v: 0, hit: false, cd: 0 }; this.near.set(c, s); }
      if (s.cd > 0) { s.cd -= dt; continue; }
      const gap = carGap(car.x, car.z, car.a, car.len, car.wid, c.x, c.z, c.a, c.len, c.wid);
      if (c.bumped > 0) s.hit = true;
      if (gap < s.min) s.min = gap;
      if (gap < 3) { const tv = c.v || 0, rv = Math.hypot(car.vx - Math.sin(c.a) * tv, car.vz - Math.cos(c.a) * tv); if (rv > s.v) s.v = rv; }
      if (s.min < STYLE.nearGap && gap > 2.4) {
        if (!s.hit && s.v > STYLE.nearV && v > 7) this.award('near', 6 + s.v * 0.6, 'Впритирку!');
        s.min = 9; s.v = 0; s.hit = false; s.cd = 2.5;
      }
    }
  }
  // прыжок с трамплина: e — событие посадки (car.js): время в воздухе, дальность, высота
  jump(e) {
    if (e.air < 0.45) return null;
    this.best.jump = Math.max(this.best.jump, e.dist);
    return this.award('jump', e.air * 22 + e.dist * 0.7, `Прыжок ${Math.round(e.dist)} м`);
  }
  // текущий дрифт — для строки на экране
  get live() { return this.drift && this.drift.t >= 0.35 ? { t: this.drift.t, text: `Дрифт ${fmt1(this.drift.t)} с` } : null; }
}
