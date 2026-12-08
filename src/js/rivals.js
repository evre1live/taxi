// Соперники-таксисты (этап 11.6). Двое таксистов других фирм ездят по городу в потоке: лиловое такси Бьянки и мятное — Хорхе
// (машины потока № 0 и № 1 — лиловый седан и мятный хэтчбек — с шашкой на крыше). С 2-го уровня водителя они спорят за заказы:
// пришёл заказ, а соперник рядом — он тоже едет к пассажиру (по светофорам, чуть быстрее потока). Успел раньше — пассажир уезжает с ним;
// успел ты — премия «Обогнал» к тарифу. За день у каждого свой заработок: таблица дня — на паузе.
import * as THREE from 'three';
import { S, save } from './save.js';
import { dayKey, poiOpen } from './career.js';
import { rides } from './map.js';

// car — какая машина потока; col — цвет точки на мини-карте и строки; sign — цвет шашки
export const RIVALS = [
  { id: 'bianca', name: 'Бьянка', fem: true, firm: 'Лиловое такси', car: 0, col: '#c29bff', sign: 0xd9c2ff },
  { id: 'jorge', name: 'Хорхе', firm: 'Мятное такси', car: 1, col: '#62f0b4', sign: 0xa8ffd9 },
];
// range — откуда соперник берётся за заказ (м по прямой); chance — как часто берётся; k — во сколько раз быстрее обычного потока;
// reach — за сколько метров до пассажира он «успел»; pick — сколько секунд стоит, забирая; bonus — премия за обгон (доля тарифа);
// lvl — с какого уровня водителя; earn — заработок соперника в день: за свои поездки ($ в секунду) и за перехваченного пассажира
export const RIV = { range: 380, chance: 0.5, k: 1.18, reach: 8, pick: 3.5, bonus: 0.3, lvl: 2, earn: 0.07, max: 240, far: 520, near: 320, look: 18 };
// far — дальше этого от водителя соперник не катается: едет «искать пассажиров» к адресу рядом с ним (near); look — как часто проверяет (с)

// шашка такси на крышу: короткий брусок с цветом фирмы (не освещается — ночью тоже видна)
function roofSign(c, col) {
  const g = c.mesh.geometry; if (!g.boundingBox) g.computeBoundingBox();
  const bb = g.boundingBox, m = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.3, 0.42), new THREE.MeshBasicMaterial({ color: col, toneMapped: false }));
  m.position.set(0, bb.max.y + 0.13, (bb.min.z + bb.max.z) / 2 - 0.15); m.renderOrder = c.mesh.renderOrder;
  const t = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.12, 0.44), new THREE.MeshBasicMaterial({ color: 0x2a1030, toneMapped: false })); // тёмная полоса — «TAXI»
  t.position.y = 0.02; m.add(t); c.mesh.add(m);
  return m;
}

export class Rivals {
  constructor(traffic) {
    this.traffic = traffic; this.off = false; this.list = [];
    for (const R of RIVALS) {
      const c = traffic.cars[R.car]; if (!c || c.cop) continue;
      c.rival = R.id; c.k = RIV.k; c.sign = roofSign(c, R.sign);
      this.list.push({ ...R, c, st: 'roam', poi: null, t: 0 });
    }
    this.day();
  }
  by(id) { return this.list.find(r => r.id === id) || null; }
  // таблица дня: заработок водителя и соперников с полуночи (по дате устройства)
  day() {
    const k = dayKey(); let D = S.rivals;
    if (!D || D.day !== k) { D = S.rivals = { day: k, me: 0, wins: D && D.day === k ? D.wins : 0, lost: 0 }; for (const R of RIVALS) D[R.id] = 0; }
    return D;
  }
  table() { const D = this.day(); return [{ id: 'me', name: 'Вы', sum: D.me }, ...RIVALS.map(R => ({ id: R.id, name: R.name, sum: Math.round(D[R.id] || 0), col: R.col }))].sort((a, b) => b.sum - a.sum); }
  earned(sum) { const D = this.day(); D.me += sum; save(); }
  won() { const D = this.day(); D.wins = (D.wins || 0) + 1; }
  // соперник забрал пассажира (своего или перехваченного): деньги ему в таблицу дня
  took(r, fare, ours, wait = 0) { const D = this.day(); D[r.id] = (D[r.id] || 0) + fare; if (ours) D.lost = (D.lost || 0) + 1; this.pick(r); r.t = Math.max(r.t, wait); } // wait — пока к нему дойдут пассажиры
  // новый заказ: ближний свободный соперник может поехать за тем же пассажиром. Возвращает соперника или null
  contest(offer, lvl, R) {
    if (this.off || lvl < RIV.lvl || !offer || offer.story) return null;
    const p = offer.from.stop; let best = null, bd = RIV.range;
    for (const r of this.list) { if (r.st !== 'roam' && r.st !== 'cruise') continue; const d = Math.hypot(r.c.x - p.x, r.c.z - p.z); if (d < bd) { bd = d; best = r; } }
    if (!best || R() > RIV.chance) return null;
    return this.go(best, offer.from);
  }
  go(r, poi) { r.st = 'go'; r.poi = poi; r.t = 0; this.traffic.setGoal(r.c, poi.edge, poi.t); return r; }
  // сколько сопернику осталось по дорогам до пассажира
  left(r) { return r && r.st === 'go' ? this.traffic.goalLeft(r.c) : Infinity; }
  // успел ли соперник к пассажиру: на ребре остановки, перед ней (или чуть проехал)
  at(r) {
    const c = r.c, g = c.goal; if (!g || c.st !== 'edge' || c.e !== g.e) return false;
    const sG = (c.from === g.e.a ? g.t : 1 - g.t) * g.e.len, ds = sG - c.s;
    return ds < RIV.reach && ds > -6;
  }
  // соперник забрал пассажира: встаёт у тротуара на несколько секунд
  pick(r) {
    const c = r.c, T = this.traffic; r.st = 'pick'; r.t = RIV.pick; T.clearGoal(c);
    c.halt = true; if (c.hold) { if (c.hold.lock === c) c.hold.lock = null; c.hold = null; }
    c.park = Math.max(0, c.e.hw - T.off(c.e, c.lane) - 1.25);
  }
  free(r) { const c = r.c; r.st = 'roam'; r.poi = null; this.traffic.clearGoal(c); c.halt = false; c.park = null; }
  // события: [{ t: 'at', r }] — соперник доехал до пассажира (чей это заказ, решает main.js). car — такси водителя; lvl — его уровень
  update(dt, car, lvl = 99) {
    const out = [], D = this.day();
    for (const r of this.list) {
      if (lvl >= RIV.lvl) D[r.id] = Math.min(RIV.max * 4, (D[r.id] || 0) + RIV.earn * dt); // соперники зарабатывают и где-то ещё
      if (r.st === 'race') continue; // ночная гонка (этап 12.2): соперником правит race.js
      if (r.st === 'go') { r.t += dt; if (this.at(r)) out.push({ t: 'at', r }); else if (r.t > 150) this.free(r); }
      else if (r.st === 'pick') { r.t -= dt; if (r.t <= 0) this.free(r); }
      else if (r.st === 'cruise') { r.t += dt; if (this.at(r) || r.t > 120) this.free(r); }
      else if (car && !this.off && lvl >= RIV.lvl) { // катается далеко от водителя — едет «искать пассажиров» поближе к нему
        r.look = (r.look || RIV.look * Math.random()) - dt;
        if (r.look <= 0) { r.look = RIV.look; if (Math.hypot(r.c.x - car.x, r.c.z - car.z) > RIV.far) { const P = this.cruiseTo(car, lvl); if (P) { this.go(r, P); r.st = 'cruise'; } } }
      }
    }
    return out;
  }
  // адрес рядом с водителем, куда соперник едет ждать пассажиров
  cruiseTo(car, lvl) {
    const c = rides.filter(p => poiOpen(p.id, lvl) && p.edge != null && Math.hypot(p.stop.x - car.x, p.stop.z - car.z) < RIV.near);
    return c.length ? c[Math.floor(Math.random() * c.length)] : null;
  }
  // ехал к пассажиру, а тот уже сел к водителю (или заказ пропал) — едет дальше как все
  giveUp(poi) { for (const r of this.list) if (r.st === 'go' && r.poi === poi) this.free(r); }
  reset() { for (const r of this.list) if (r.st !== 'roam' && r.st !== 'race') this.free(r); }
}
