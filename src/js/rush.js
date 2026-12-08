// «Безумная смена» (этап 12.2): игра на время. Две минуты на часах, заказы приходят сразу и рядом, сами принимаются;
// каждый довезённый — плюс секунды (быстро довёз — ещё). Время вышло — итог: пассажиры, деньги, рекорд (S.rushBest).
import { S, save } from './save.js';

export const RUSH = { start: 120, add: 10, perUsd: 0.25, fast: 6, max: 28, gap: 0.6, near: 4, dist: [180, 720] };

export class Rush {
  constructor() { this.on = false; this.t = 0; this.n = 0; this.sum = 0; this.T = 0; this.events = []; }
  start() { this.on = true; this.t = RUSH.start; this.n = 0; this.sum = 0; this.T = 0; this.events.push({ t: 'start' }); }
  // довезли: сколько секунд прибавить (за поездку, за цену, за скорость — успел быстрее, чем положено)
  done(res, fast) {
    if (!this.on) return 0;
    this.n++; this.sum += res.total || 0;
    const add = Math.round(Math.min(RUSH.max, RUSH.add + (res.fare || 0) * RUSH.perUsd + (fast ? RUSH.fast : 0)));
    this.t += add; this.events.push({ t: 'add', s: add });
    return add;
  }
  update(dt) { if (!this.on) return; this.t -= dt; this.T += dt; if (this.t <= 0) { this.t = 0; this.end(); } }
  end(quit = false) {
    if (!this.on) return;
    this.on = false;
    const best = S.rushBest || { n: 0, sum: 0 }, rec = !quit && this.n > 0 && (this.n > best.n || (this.n === best.n && this.sum > best.sum));
    if (rec) S.rushBest = { n: this.n, sum: this.sum };
    this.events.push({ t: 'end', n: this.n, sum: this.sum, rec, best: S.rushBest || null, quit });
    save();
  }
}
