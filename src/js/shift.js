// Смены и свой автопарк (этап 11.7).
//
// Смена — игровые сутки, от рассвета до рассвета (рассвет — на 395-й секунде суток из 430). На рассвете — «Итог смены»: поездки,
// заработок, чаевые, лучший заказ, средняя оценка, штрафы, пробег, доход автопарка, место среди таксистов и план смены
// (заработать $60 + $15 за уровень — премия $15). Смена без поездок проходит молча.
//
// Автопарк: на купленные машины, на которых водитель сам не ездит, можно нанять водителей (в автосалоне). Каждая такая машина
// приносит деньги за смену (уже за вычетом платы водителю) и ездит по городу среди потока — со своими цветами и шашкой.
// Сел сам в машину из автопарка — её водитель отдыхает.
import { S, save } from './save.js';
import { CARS, CAR_ORDER } from './vehicles.js';

export const SHIFT = { dawn: 395, planBase: 60, planLvl: 15, planPay: 15 };
// доход машины автопарка за смену (уже без платы водителю): чем дороже машина, тем больше
export const FLEET = { net: { palma: 20, marina: 30, costa: 38, noche: 46, canela: 52, bahia: 58 }, max: 3, lvl: 3 };
export const planOf = (lvl) => SHIFT.planBase + SHIFT.planLvl * lvl;
export const fleetRate = (id, DAY) => (FLEET.net[id] || 20) / DAY; // долларов в игровую секунду

export class Shift {
  constructor(DAY) {
    this.DAY = DAY; this.cur = null; this.off = false; this.lastX = null;
    if (!S.shiftN) S.shiftN = 0;
    if (!Array.isArray(S.fleet)) S.fleet = [];
    if (!Number.isFinite(S.fleetBank)) S.fleetBank = 0;
  }
  // начало смены: что было на счётчиках
  begin(t, lvl) {
    const st = S.stats;
    this.cur = { t0: t, n: (S.shiftN || 0) + 1, trips0: st.trips, earned0: st.earned, tips0: st.tips, km0: st.km, fines0: st.fines || 0, tickets0: st.tickets || 0,
      stars: [], best: null, plan: planOf(lvl), planDone: false, bank0: S.fleetBank || 0 };
  }
  // поездка в этой смене (итог из orders.pay)
  trip(r) {
    const c = this.cur; if (!c) return;
    c.stars.push(r.stars || 5);
    if (!c.best || r.total > c.best.total) c.best = { total: r.total, from: r.from ? r.from.short : '', to: r.to ? r.to.short : '' };
    const earned = S.stats.earned - c.earned0;
    if (!c.planDone && earned >= c.plan) { c.planDone = true; return { plan: c.plan, pay: SHIFT.planPay }; } // план выполнен — премия
    return null;
  }
  earned() { return this.cur ? S.stats.earned - this.cur.earned0 : 0; }
  // автопарк: кто работает; доход капает в копилку, выдаётся на рассвете
  hired() { return S.fleet.filter(id => S.owned.includes(id) && id !== S.car); }
  canHire(lvl) { return lvl >= FLEET.lvl; }
  hire(id, lvl) {
    if (!S.owned.includes(id) || id === S.car || S.fleet.includes(id) || !this.canHire(lvl) || this.hired().length >= FLEET.max) return false;
    S.fleet.push(id); save(); return true;
  }
  fire(id) { const i = S.fleet.indexOf(id); if (i < 0) return false; S.fleet.splice(i, 1); save(); return true; }
  // dt — игровые секунды; t — время игры; tod — секунда суток. Возвращает итог смены на рассвете (или null)
  update(dt, t, lvl) {
    if (!this.cur) this.begin(t, lvl);
    for (const id of this.hired()) S.fleetBank = (S.fleetBank || 0) + fleetRate(id, this.DAY) * dt;
    const x = ((t % this.DAY) + this.DAY) % this.DAY, was = this.lastX; this.lastX = x;
    if (was == null || this.off) return null;
    const crossed = was < SHIFT.dawn && x >= SHIFT.dawn; // рассвет
    if (!crossed) return null;
    return this.close(t, lvl);
  }
  // закрыть смену: итог (если были поездки или доход автопарка) и начать новую
  close(t, lvl) {
    const c = this.cur, st = S.stats; if (!c) { this.begin(t, lvl); return null; }
    const fleet = Math.floor(S.fleetBank || 0); S.fleetBank = (S.fleetBank || 0) - fleet; // копилка автопарка: целые доллары — на руки
    const trips = st.trips - c.trips0;
    let res = null;
    if (trips > 0 || fleet > 0) {
      S.money += fleet; S.shiftN = (S.shiftN || 0) + 1;
      const earned = st.earned - c.earned0;
      res = { n: c.n, trips, earned, tips: st.tips - c.tips0, km: Math.round((st.km - c.km0) * 10) / 10, fines: (st.fines || 0) - c.fines0, tickets: (st.tickets || 0) - c.tickets0,
        stars: c.stars.length ? Math.round(c.stars.reduce((a, b) => a + b, 0) / c.stars.length * 10) / 10 : 0, best: c.best, plan: c.plan, planDone: c.planDone,
        fleet, fleetCars: this.hired().map(id => CARS[id].name) };
      if (!S.shiftBest || earned > S.shiftBest) { res.record = !!S.shiftBest; S.shiftBest = earned; }
      save();
    }
    this.begin(t, lvl);
    return res;
  }
  // для паузы: номер смены, сколько заработано из плана, сколько до рассвета
  info(t) {
    const c = this.cur; if (!c) return null;
    const x = ((t % this.DAY) + this.DAY) % this.DAY, left = x < SHIFT.dawn ? SHIFT.dawn - x : this.DAY - x + SHIFT.dawn;
    return { n: c.n, earned: this.earned(), plan: c.plan, done: c.planDone, left: Math.ceil(left), fleet: this.hired().length, bank: Math.floor(S.fleetBank || 0) };
  }
}
export const fleetIds = () => CAR_ORDER.filter(id => S.fleet && S.fleet.includes(id));
