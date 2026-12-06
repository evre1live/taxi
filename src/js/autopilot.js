// Автопилот для проверок: ведёт машину по маршруту заказа, объезжает заторы задним ходом.
// Законопослушный: стоит на красный, останавливается по требованию полиции, без заказа едет на заправку (маршрут даёт nav).
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export class Autopilot {
  constructor(car, orders, traffic) { this.car = car; this.orders = orders; this.traffic = traffic; this.rev = 0; this.revSt = 0; this.stuck = 0; this.wait = 0; this.tries = 0; this.bias = 0; this.biasT = 0; this.vmax = 10.5; this.out = { thr: 0, steer: 0, hand: false, abs: null }; }
  input(dt) {
    const car = this.car, o = this.out; o.thr = 0; o.steer = 0; o.hand = false; o.abs = null;
    const r = this.orders.route || this.nav;
    if (!r || r.pts.length < 2 || car.locked) { o.hand = true; return o; }
    // полиция требует остановиться — встаём и ждём квитанцию
    if (this.police && this.police.state !== 'calm') { o.thr = car.vf > 0.4 ? -1 : 0; o.hand = car.speed < 0.6; this.noProg = 0; this.stuck = 0; return o; }
    const P = r.pts, look = 4.2 + car.speed * 0.5;
    let acc = 0, tx = P[P.length - 1][0], tz = P[P.length - 1][1];
    for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (acc + L >= look) { const k = (look - acc) / (L || 1); tx = a[0] + (b[0] - a[0]) * k; tz = a[1] + (b[1] - a[1]) * k; break; } acc += L; }
    let e = Math.atan2(tx - car.x, tz - car.z) - car.a; while (e > Math.PI) e -= 2 * Math.PI; while (e < -Math.PI) e += 2 * Math.PI;
    // кружим на месте и не приближаемся — сдаём назад
    if (this.ord !== this.orders.order || this.st !== this.orders.state) { this.ord = this.orders.order; this.st = this.orders.state; this.bestLen = 1e9; this.noProg = 0; }
    if (r.len < this.bestLen - 2) { this.bestLen = r.len; this.noProg = 0; if (this.biasT <= 0) this.tries = 0; } else { this.noProg += dt; if (this.noProg > 9) { this.noProg = 0; this.bestLen = 1e9; this.rev = 1.7; this.revSt = e > 0 ? 1 : -1; } }
    if (this.rev > 0) { this.rev -= dt; o.thr = -0.8; o.steer = this.revSt; return o; }
    // после отъезда назад какое-то время правим в сторону: иначе снова упрёмся в тот же столб
    if (this.biasT > 0) { this.biasT -= dt; e += this.bias; }
    const ae = Math.abs(e);
    let vmax = Math.min(this.vmax, this.vmax - Math.min(this.vmax - 3, ae * 8), Math.max(1.4, Math.sqrt(2 * 3.0 * Math.max(0, r.len - 2.0))));
    // светофор впереди: на красный — встать носом у стоп-линии; на жёлтый — тоже, если успеваем затормозить
    if (this.signals && !this.runReds) {
      const sg = this.signals.ahead(car.x, car.z, Math.sin(car.a), Math.cos(car.a), 48), d = sg ? sg.d - car.len / 2 - 0.7 : 0;
      if (sg && d > -1.2 && (sg.state === 'r' || (sg.state === 'y' && d > car.vf * car.vf / 9))) {
        this.noProg = 0; this.stuck = 0;
        if (d < 0.5) { o.steer = clamp(-e * 2.2, -1, 1); o.thr = car.vf > 0.3 ? -1 : 0; o.hand = car.speed < 0.5; this.redWait = (this.redWait || 0) + dt; return o; }
        vmax = Math.min(vmax, Math.max(1.2, Math.sqrt(2 * 3.4 * d)));
      }
    }
    if (ae > 1.7) vmax = 3;
    o.steer = clamp(-e * 2.2, -1, 1);
    if (r.len < 1.5) { o.thr = car.vf > 0.4 ? -1 : 0; o.hand = car.speed < 0.6; this.stuck = 0; return o; }
    const fx = Math.sin(car.a), fz = Math.cos(car.a);
    let block = false;
    for (const c of this.traffic.cars) { const rx = c.x - car.x, rz = c.z - car.z, f = rx * fx + rz * fz, l = Math.abs(rx * fz - rz * fx); if (f > 1 && f < 6.5 + car.speed * 0.9 && l < 1.9) { block = true; break; } }
    if (block) {
      o.thr = car.vf > 0.5 ? -1 : 0; this.wait += dt;
      // очередь перед красным — не затор: стоим и ждём, объезжать не надо
      if (this.signals) { const q = this.signals.ahead(car.x, car.z, fx, fz, 50); if (q && q.state !== 'g') { this.wait = 0; this.noProg = 0; } }
      if (this.wait > 7) { this.wait = 0; this.rev = 1.2; this.revSt = 0.6; }
      return o;
    }
    this.wait = 0;
    o.thr = car.vf < vmax ? 1 : car.vf > vmax + 0.8 ? -1 : 0;
    if (o.thr > 0 && car.speed < 0.3) { this.stuck += dt; if (this.stuck > 0.9) { this.stuck = 0; const n = this.tries++, side = (e > 0 ? 1 : -1) * (n % 2 ? -1 : 1); this.rev = Math.min(3, 1.3 + 0.4 * n); this.revSt = side; this.bias = -side * Math.min(0.9, 0.45 + 0.15 * n); this.biasT = this.rev + 1.6; } } else this.stuck = 0;
    return o;
  }
}
