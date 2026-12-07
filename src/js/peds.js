// Пешеходы: гуляют вокруг кварталов и по набережным, переходят по «зебрам», отскакивают от машины.
import { blocks, CURB, ISLANDS, BRIDGES, VBRIDGES, CANAL, ANHOR, PW, VX, HZ, RT, VT, HT, BW, nodes, HWY, WB, WBRIDGES, SW, VIA, SPURS, PORT, AIR } from './map.js';
import { offsetLine, cumOf } from './west.js';
import { rng } from './geom.js';
import { randomLook } from './people.js';

const O = 2.5;

export class Peds {
  constructor(people, world) {
    this.people = people; this.walkers = []; this.paths = [];
    this.R = rng(9091);
    this.onScare = null; this.carNear = null;
    this.build();
    // неподвижные люди из мира
    for (const s of world.statics) people.add({ ...s, static: true, y: s.y !== undefined ? s.y : CURB, seed: Math.floor(Math.abs(s.x * 131 + s.z * 17)) + 3 });
  }
  build() {
    const P = this.paths, R = this.R;
    const loops = new Map();
    for (const b of blocks) {
      const X0 = b.x0 - O, X1 = b.x1 + O, Z0 = b.z0 - O, Z1 = b.z1 + O;
      const p = { closed: true, pts: [[X0, Z0], [X1, Z0], [X1, Z1], [X0, Z1]], w: X1 - X0, d: Z1 - Z0, links: [], b };
      p.len = 2 * (p.w + p.d); loops.set(b.id, p); P.push(p);
    }
    const sN = (p, x) => x - p.pts[0][0], sE = (p, z) => p.w + (z - p.pts[0][1]), sS = (p, x) => p.w + p.d + (p.pts[1][0] - x), sW = (p, z) => 2 * p.w + p.d + (p.pts[2][1] - z);
    for (const a of blocks) for (const c of blocks) {
      const A = loops.get(a.id), B = loops.get(c.id);
      if (c.j === a.j && c.i === a.i + 1) for (const zc of [a.z0 + 2.0, a.z1 - 2.0]) { // сосед с востока
        A.links.push({ s: sE(A, zc), to: B, toS: sW(B, zc), ax: a.x1 + O, az: zc, bx: c.x0 - O, bz: zc });
        B.links.push({ s: sW(B, zc), to: A, toS: sE(A, zc), ax: c.x0 - O, az: zc, bx: a.x1 + O, bz: zc });
      }
      if (c.i === a.i && c.j === a.j + 1) for (const xc of [a.x0 + 2.0, a.x1 - 2.0]) { // сосед с юга
        A.links.push({ s: sS(A, xc), to: B, toS: sN(B, xc), ax: xc, az: a.z1 + O, bx: xc, bz: c.z0 - O });
        B.links.push({ s: sN(B, xc), to: A, toS: sS(A, xc), ax: xc, az: c.z0 - O, bx: xc, bz: a.z1 + O });
      }
    }
    // переход у светофора: какой это узел и какую улицу человек пересекает ('v' — идёт вдоль x, значит, поперёк вертикальной)
    for (const p of P) for (const l of p.links) {
      const mx = (l.ax + l.bx) / 2, mz = (l.az + l.bz) / 2; let best = null, bd = 30;
      for (const n of nodes) { const d = Math.hypot(n.x - mx, n.z - mz); if (d < bd) { bd = d; best = n; } }
      l.node = best; l.kind = Math.abs(l.bx - l.ax) > Math.abs(l.bz - l.az) ? 'v' : 'h';
    }
    // набережные
    // набережная: прямая линия; там, где её пересекает съезд на шоссе, линия рвётся (люди не гуляют по проезжей части)
    const cuts = HWY.ramps.map(e => ({ a: e.pts[0], b: e.pts[e.pts.length - 1], w: e.hw + 2.2 }));
    for (const B of WBRIDGES) cuts.push({ a: [B.x0, B.z], b: [B.x1 + 4, B.z], w: B.hw + 2.2 }); // мосты на Западный берег режут набережную острова
    const line1 = (x0, z0, x1, z1) => { if (Math.hypot(x1 - x0, z1 - z0) < 4) return; const p = { closed: false, pts: [[x0, z0], [x1, z1]], len: Math.hypot(x1 - x0, z1 - z0), links: [] }; P.push(p); return p; };
    const line = (x0, z0, x1, z1) => {
      const hz = Math.abs(z1 - z0) < 1e-6;
      for (const c of cuts) {
        const rv = Math.abs(c.a[0] - c.b[0]) < 1e-6; // съезд вдоль z — режет горизонтальную линию, и наоборот
        if (hz && rv && z0 > Math.min(c.a[1], c.b[1]) && z0 < Math.max(c.a[1], c.b[1]) && c.a[0] > Math.min(x0, x1) && c.a[0] < Math.max(x0, x1)) { const s = Math.sign(x1 - x0); line(x0, z0, c.a[0] - s * c.w, z1); line(c.a[0] + s * c.w, z0, x1, z1); return; }
        if (!hz && !rv && x0 > Math.min(c.a[0], c.b[0]) && x0 < Math.max(c.a[0], c.b[0]) && c.a[1] > Math.min(z0, z1) && c.a[1] < Math.max(z0, z1)) { const s = Math.sign(z1 - z0); line(x0, z0, x1, c.a[1] - s * c.w); line(x0, c.a[1] + s * c.w, x1, z1); return; }
      }
      return line1(x0, z0, x1, z1);
    };
    const hv = i => RT[VT[i]].hw, hh = j => RT[HT[j]].hw;
    for (const isl of ISLANDS) {
      const m = PW * 0.55, { i0, i1, j0, j1 } = isl;
      line(isl.x0 + 8, HZ[j0] - hh(j0) - m, isl.x1 - 8, HZ[j0] - hh(j0) - m); line(isl.x0 + 8, HZ[j1] + hh(j1) + m, isl.x1 - 8, HZ[j1] + hh(j1) + m);
      line(VX[i0] - hv(i0) - m, isl.z0 + 8, VX[i0] - hv(i0) - m, isl.z1 - 8); line(VX[i1] + hv(i1) + m, isl.z0 + 8, VX[i1] + hv(i1) + m, isl.z1 - 8);
    }
    for (const B of BRIDGES) for (const s of [-1, 1]) line(CANAL.x0 - 4, B.z + s * (B.hw + BW * 0.5), CANAL.x1 + 4, B.z + s * (B.hw + BW * 0.5));
    for (const B of VBRIDGES) for (const s of [-1, 1]) line(B.x + s * (B.hw + BW * 0.5), ANHOR.z0 - 4, B.x + s * (B.hw + BW * 0.5), ANHOR.z1 + 4); // мосты через Анхор
    // Западный берег: по тротуару вокруг каждого квартала (по середине тротуара), по набережной и по мостам
    for (const B of WBRIDGES) for (const s of [-1, 1]) { const zz = B.z + s * (B.hw + BW * 0.5); if (VIA.BX && Math.abs(B.z - VIA.bz) < 1) { line1(B.x0 - 4, zz, VIA.bx - 6.5, zz); line1(VIA.bx + 6.5, zz, B.xs + 4, zz); } else line1(B.x0 - 4, zz, B.xs + 4, zz); } // у съездов-петель эстакады тротуар прерывается
    const poly = (pts, closed) => { const C = cumOf(closed ? pts.concat([pts[0]]) : pts), p = { closed, pts, cum: C, len: C[C.length - 1], links: [], few: true }; if (p.len > 8) P.push(p); return p; };
    for (const b of WB.blocks) if (b.curb) poly(b.lot ? offsetLine(b.curb, SW * 0.5, true) : b.curb.map(q => q.slice()), true);
    { // набережная вдоль кольца — посередине между бордюром и краем суши; мосты рвут её на куски
      const mid = WB.ringCurb.map((q, i) => [(q[0] + WB.land[i][0]) / 2, (q[1] + WB.land[i][1]) / 2]);
      const cut = q => WBRIDGES.some(B => Math.abs(q[1] - B.z) < B.hw + 2.2 && q[0] > B.x0 - 30) || SPURS.some(S => Math.abs(q[0] - S.x) < S.hw + 2.2 && (S.to === 'port' ? q[1] < S.z1 + 40 : q[1] > S.z0 - 40));
      let start = mid.findIndex(cut); if (start < 0) start = 0;
      let run = [];
      for (let k = 1; k <= mid.length; k++) { const q = mid[(start + k) % mid.length]; if (cut(q)) { if (run.length > 3) poly(run, false); run = []; } else run.push(q); }
      if (run.length > 3) poly(run, false);
    }
    // порт и аэропорт (этап 10.5): по тротуарам мостиков, вдоль причальной улицы и у терминала
    for (const S of SPURS) for (const s of [-1, 1]) { const x = S.x + s * (S.hw + BW * 0.5); if (S.to === 'port') line1(x, PORT.PN.z + RT.st.hw + SW * 0.5, x, S.z1 + 3); else line1(x, S.z0 - 3, x, S.z1 - 0.6); }
    { const zz = PORT.PN.z + RT.st.hw + SW * 0.5, x = PORT.PN.x, w = RT.st.hw + 1.2; line1(PORT.x0 + 4, zz, x - w, zz); line1(x + w, zz, PORT.x1 - 4, zz); }
    { const zz = AIR.curbZ + RT.ave.hw + 2.05; line1(AIR.x0 + 6, zz, AIR.x1 - 6, zz); }
    // расселить
    for (const p of P) {
      const n = p.few ? Math.max(1, Math.round(p.len / (p.closed ? 120 : 90))) : p.closed ? 3 + (R() < 0.5 ? 1 : 0) : Math.max(1, Math.round(p.len / 75));
      for (let k = 0; k < n; k++) this.spawn(p, R() * p.len);
    }
  }
  spawn(path, s) {
    const R = this.R;
    const pr = this.people.add({ seed: R.int(1, 1e9), y: CURB, cop: this.walkers.length % 23 === 11 }); // изредка среди прохожих — патрульный
    if (!pr) return;
    pr.moving = true;
    this.walkers.push({ p: pr, path, s, dir: R() < 0.5 ? 1 : -1, sp: R.range(1.0, 1.55), lat: R.range(-0.55, 0.55), st: 'walk', t: 0, ox: 0, oz: 0, cool: R() * 6, link: null, k: 0 });
  }
  at(path, s, out) {
    if (path.cum) { // ломаная (Западный берег): замкнутая или открытая
      const C = path.cum, L = path.len, P = path.pts, n = P.length; s = path.closed ? ((s % L) + L) % L : Math.max(0, Math.min(L, s));
      let lo = 0, hi = C.length - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (C[m] <= s) lo = m; else hi = m - 1; }
      const a = P[lo % n], b = P[(lo + 1) % n], l = C[lo + 1] - C[lo] || 1, k = (s - C[lo]) / l;
      out.x = a[0] + (b[0] - a[0]) * k; out.z = a[1] + (b[1] - a[1]) * k; out.dx = (b[0] - a[0]) / l; out.dz = (b[1] - a[1]) / l;
      return out;
    }
    if (path.closed) {
      const w = path.w, d = path.d, L = path.len; s = ((s % L) + L) % L;
      const [X0, Z0] = path.pts[0];
      if (s < w) { out.x = X0 + s; out.z = Z0; out.dx = 1; out.dz = 0; }
      else if (s < w + d) { out.x = X0 + w; out.z = Z0 + (s - w); out.dx = 0; out.dz = 1; }
      else if (s < 2 * w + d) { out.x = X0 + w - (s - w - d); out.z = Z0 + d; out.dx = -1; out.dz = 0; }
      else { out.x = X0; out.z = Z0 + d - (s - 2 * w - d); out.dx = 0; out.dz = -1; }
    } else {
      const [a, b] = path.pts, t = Math.max(0, Math.min(1, s / path.len));
      out.x = a[0] + (b[0] - a[0]) * t; out.z = a[1] + (b[1] - a[1]) * t; out.dx = (b[0] - a[0]) / path.len; out.dz = (b[1] - a[1]) / path.len;
    }
    return out;
  }
  update(dt, car) {
    const o = _o;
    for (const w of this.walkers) {
      const p = w.p; w.cool -= dt; w.t += dt;
      // отскок от машины игрока
      if (car) {
        const rx = p.x - car.x, rz = p.z - car.z, d2 = rx * rx + rz * rz;
        if (d2 < 60 && car.speed > 2.2 && w.st !== 'dodge') {
          const fx = Math.sin(car.a), fz = Math.cos(car.a);
          const ahead = rx * fx + rz * fz, side = rx * fz - rz * fx;
          if (ahead > -1 && ahead < 1.6 + car.speed * 0.55 && Math.abs(side) < 1.55) {
            const sg = side >= 0 ? 1 : -1;
            w.jx = fz * sg * 1.9; w.jz = -fx * sg * 1.9; w.st0 = w.st === 'dodge' ? w.st0 : w.st; w.st = 'dodge'; w.t = 0; p.hop = 1;
            p.a = Math.atan2(-rx, -rz);
            if (this.onScare) this.onScare(p, Math.sqrt(d2));
          }
        }
      }
      if (w.st === 'dodge') {
        const k = Math.min(1, w.t / 0.32);
        w.ox += (w.jx * k - w.ox) * Math.min(1, dt * 14); w.oz += (w.jz * k - w.oz) * Math.min(1, dt * 14);
        p.moving = false;
        if (w.t > 1.25) { w.st = w.st0 || 'walk'; w.t = 0; p.moving = true; }
      } else { const dec = Math.exp(-dt * 1.4); w.ox *= dec; w.oz *= dec; }
      if (w.st === 'walk') {
        const s0 = w.s; w.s += w.dir * w.sp * dt;
        const path = w.path;
        if (path.closed) {
          if (w.cool < 0) for (const l of path.links) {
            const a = Math.min(s0, w.s), b = Math.max(s0, w.s);
            if (l.s >= a && l.s < b) { w.cool = 9; if (this.R() < 0.42) { w.link = l; w.st = 'wait'; w.t = 0; w.s = l.s; break; } }
          }
          if (w.s < 0) w.s += path.len; else if (w.s >= path.len) w.s -= path.len;
        } else if (w.s < 0 || w.s > path.len) { w.dir = -w.dir; w.s = Math.max(0, Math.min(path.len, w.s)); }
        this.at(path, w.s, o);
        p.x = o.x - o.dz * w.lat * (path.closed ? 1 : 1.6) + w.ox; p.z = o.z + o.dx * w.lat * (path.closed ? 1 : 1.6) + w.oz;
        const ta = Math.atan2(o.dx * w.dir, o.dz * w.dir); p.a = turn(p.a, ta, dt * 7); p.speed = w.sp; p.moving = true;
      } else if (w.st === 'wait') {
        // ждём у бордюра, пока рядом едет машина
        const l = w.link; p.moving = false; p.x = l.ax + w.ox; p.z = l.az + w.oz; p.a = turn(p.a, Math.atan2(l.bx - l.ax, l.bz - l.az), dt * 6);
        // у светофора — ждём, пока поперечной улице загорится красный (и только в его начале, чтобы успеть перейти); без светофора — пока нет машин
        const sg = this.signals && l.node && l.node.sig ? this.signals : null;
        const go = sg ? (sg.state(l.node, l.kind) === 'r' && sg.redFor(l.node, l.kind) < 4.5) || w.t > 26 : w.t > 6 || !this.carNear || !this.carNear((l.ax + l.bx) / 2, (l.az + l.bz) / 2);
        if (w.t > 0.6 && go) { w.st = 'cross'; w.k = 0; w.t = 0; }
      } else if (w.st === 'cross') {
        const l = w.link, L = Math.hypot(l.bx - l.ax, l.bz - l.az);
        w.k += w.sp * 1.25 * dt / L;
        p.x = l.ax + (l.bx - l.ax) * w.k + w.ox; p.z = l.az + (l.bz - l.az) * w.k + w.oz; p.a = Math.atan2(l.bx - l.ax, l.bz - l.az); p.speed = w.sp * 1.25; p.moving = true;
        if (w.k >= 1) { w.path = l.to; w.s = l.toS; w.dir = this.R() < 0.5 ? 1 : -1; w.st = 'walk'; w.cool = 10; w.link = null; }
      }
    }
  }
  // есть ли пешеход на переходе рядом с точкой (для машин)
  crossingNear(x, z, r) {
    for (const w of this.walkers) if (w.st === 'cross' || w.st === 'dodge') { const dx = w.p.x - x, dz = w.p.z - z; if (dx * dx + dz * dz < r * r) return true; }
    return false;
  }
}
const _o = { x: 0, z: 0, dx: 0, dz: 0 };
export function turn(a, b, k) { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return a + d * Math.min(1, k); }
void randomLook;
