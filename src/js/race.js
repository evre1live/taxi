// Ночные гонки (этап 12.2): ночью соперник-таксист зовёт на гонку. Приезжайте к старту (стрелки ведут), встаньте —
// отсчёт 3-2-1, и кто первый до финиша. Соперник едет к финишу по дорогам быстрее обычного; победа — премия.
import { pois, edges, nodes } from './map.js';
import { poiOpen } from './career.js';

export const RACE = { lvl: 3, first: [40, 70], every: [80, 150], k: 1.55, dist: [560, 1250], near: [120, 650], startR: 13, finR: 15, prize: 80, count: 3, inviteT: 150, maxT: 240,
  starts: ['club', 'casino', 'rio', 'stadium', 'market', 'pier', 'hall', 'hotel', 'park', 'bazaar', 'chimes', 'cafe'] };

export class Race {
  constructor(rivals, traffic) { this.rivals = rivals; this.traffic = traffic; this.st = 'idle'; this.next = -1; this.off = false; this.events = []; this.r = null; }
  get on() { return this.st !== 'idle'; }
  // ctx: { night, lvl, free — без заказа, R — случайные числа игры }
  update(dt, car, ctx) {
    if (this.st === 'idle') {
      if (this.off || ctx.lvl < RACE.lvl || !ctx.night || !ctx.free || !this.rivals || this.rivals.off) { if (this.next < 0 && ctx.night) this.next = ctx.R.range(RACE.first[0], RACE.first[1]); return; }
      if (this.next < 0) this.next = ctx.R.range(RACE.first[0], RACE.first[1]);
      this.next -= dt; if (this.next > 0) return;
      this.next = ctx.R.range(RACE.every[0], RACE.every[1]);
      this.invite(car, ctx);
      return;
    }
    this.t += dt;
    if (this.st === 'invite') {
      if (!ctx.free) { this.stop('busy'); return; }
      if (this.t > RACE.inviteT) { this.stop('late'); return; }
      const s = this.start.stop;
      if (Math.hypot(car.x - s.x, car.z - s.z) < RACE.startR && Math.abs(car.speed) < 1.5) this.begin(car);
    } else if (this.st === 'count') {
      this.cd -= dt; const n = Math.ceil(this.cd);
      if (n !== this.shown && n > 0) { this.shown = n; this.events.push({ t: 'count', n }); }
      if (this.cd <= 0) { this.st = 'go'; this.T = 0; const c = this.r.c; c.halt = false; c.k = RACE.k; this.traffic.setGoal(c, edges[this.fin.edge], this.fin.t); this.events.push({ t: 'go' }); }
    } else if (this.st === 'go') {
      this.T += dt;
      const f = this.fin.stop, c = this.r.c;
      if (Math.hypot(car.x - f.x, car.z - f.z) < RACE.finR) { this.end(true); return; }
      if (this.traffic.goalLeft(c) < 10 || Math.hypot(c.x - f.x, c.z - f.z) < RACE.finR - 3) { this.end(false); return; }
      if (this.T > RACE.maxT) this.end(false);
    }
  }
  // соперник свободен — старт рядом с водителем, финиш в 0,7–1,25 км от старта
  invite(car, ctx) {
    const R = ctx.R, rs = this.rivals.list.filter(r => r.st === 'roam' || r.st === 'cruise'); if (!rs.length) return false;
    const P = (id) => pois.find(p => p.id === id && p.edge != null && poiOpen(p.id, ctx.lvl));
    const starts = RACE.starts.map(P).filter(Boolean).map(p => ({ p, d: Math.hypot(p.stop.x - car.x, p.stop.z - car.z) })).filter(q => q.d > RACE.near[0] && q.d < RACE.near[1]);
    // у старта должен быть финиш на нужном расстоянии
    const finsOf = (start) => pois.filter(p => p !== start && p.edge != null && poiOpen(p.id, ctx.lvl)).map(p => ({ p, d: Math.hypot(p.stop.x - start.stop.x, p.stop.z - start.stop.z) })).filter(q => q.d > RACE.dist[0] && q.d < RACE.dist[1]);
    const ok = starts.map(q => ({ start: q.p, fins: finsOf(q.p) })).filter(q => q.fins.length);
    if (!ok.length) return false;
    const pick = ok[R.int(0, ok.length - 1)], start = pick.start, fins = pick.fins;
    this.r = rs[R.int(0, rs.length - 1)]; this.start = start; this.fin = fins[R.int(0, fins.length - 1)].p;
    // соперник едет к старту сам (пока водитель туда же); его обычные дела — в сторону
    const c = this.r.c; this.rivals.free(this.r); this.r.st = 'race'; this.k0 = c.k; this.traffic.setGoal(c, edges[start.edge], start.t);
    this.st = 'invite'; this.t = 0; this.events.push({ t: 'invite', r: this.r, start, fin: this.fin });
    return true;
  }
  // старт: соперник встаёт рядом (на том же ребре, по ходу машины водителя), отсчёт
  begin(car) {
    const r = this.r, c = r.c, T = this.traffic, e = edges[this.start.edge];
    T.clearGoal(c); c.park = null;
    // далеко от старта (застрял в пробке) — встаёт рядом сам; близко — просто ждёт отсчёта
    if (Math.hypot(c.x - car.x, c.z - car.z) > 40) {
      const A = nodes[e.a], B = nodes[e.b], fwd = (B.x - A.x) * Math.sin(car.a) + (B.z - A.z) * Math.cos(car.a) >= 0;
      const s = Math.max(2, Math.min(e.len - 2, (fwd ? this.start.t : 1 - this.start.t) * e.len + 7));
      T.put(c, e, fwd ? e.a : e.b, s);
    }
    c.halt = true; c.v = 0;
    this.st = 'count'; this.cd = RACE.count; this.shown = 0; this.t = 0;
    this.events.push({ t: 'start', r });
  }
  end(win) {
    const r = this.r; this.events.push({ t: 'end', win, r, prize: win ? RACE.prize : 0, T: this.T });
    this.stop(null);
  }
  stop(why) {
    const r = this.r;
    if (r) { const c = r.c; c.halt = false; if (this.k0) c.k = this.k0; if (r.st === 'race') this.rivals.free(r); }
    if (why) this.events.push({ t: 'off', why });
    this.st = 'idle'; this.r = null; this.start = null; this.fin = null; this.k0 = 0;
  }
}
