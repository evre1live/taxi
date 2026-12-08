// Западный берег (этап 10.3): земля, тротуары кварталов любой формы, набережная с балюстрадой, мосты, разметка,
// пальмы и фонари вдоль улиц под любыми углами. План (улицы, кварталы, суша) — в west.js, граф — в map.js.
import * as THREE from 'three';
import { WB, WBRIDGES, SPURS, VIA, RT, nodes, edges, armOffsets, edgePoint, CURB, WATER_Y, SW, BW, addSeg, addCircle, pois, XF, WPOI } from './map.js';
import { C } from './config.js';
import { rng, shade, WXF } from './geom.js';
import { flat } from './ground.js';
import { palmPit, lampAt } from './street.js';
import { PROTO, bougainvillea } from './props.js';
import { norm, cumOf, atS, inPoly } from './west.js';
import { building, STYLES, SHOPS } from './buildings.js';
import { gardenStrip } from './city.js';

const RS = 1 / 12, TS = 1 / 8, PS = 1 / 8;
const cen = P => P.reduce((a, p) => [a[0] + p[0] / P.length, a[1] + p[1] / P.length], [0, 0]);
// мостик в порт или аэропорт (этап 10.5) режет набережную только у своего берега: у северного — порт, у южного — аэропорт
export const spurSide = S => S.to === 'port' ? (p => p[1] < S.z1 + 40) : (p => p[1] > S.z0 - 40);

// многоугольник с дырами — треугольниками в текстурный слой (нормаль вверх, uv из мировых координат)
export function fill(batch, contour, holes, y, sc, col) {
  const V = p => new THREE.Vector2(p[0], p[1]);
  const idx = THREE.ShapeUtils.triangulateShape(contour.map(V), holes.map(h => h.map(V)));
  const all = contour.concat(...holes);
  for (const [i, j, k] of idx) {
    let a = all[i], b = all[j], c = all[k];
    if ((b[1] - a[1]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[1] - a[1]) < 0) [b, c] = [c, b];
    for (const p of [a, b, c]) batch.v(p[0], y, p[1], 0, 1, 0, p[0] * sc, p[1] * sc, col);
  }
}
// вертикальная грань (бордюр, стенка набережной) вдоль a→b лицом в сторону n
export function face(b, a, c, y0, y1, n, col) {
  const A = [a[0], y0, a[1]], B = [c[0], y0, c[1]], Cc = [c[0], y1, c[1]], D = [a[0], y1, a[1]];
  const ux = c[0] - a[0], uz = c[1] - a[1];
  if (-uz * n[0] + ux * n[1] > 0) b.qn(A, B, Cc, D, n[0], 0, n[1], col, 0, 0); else b.qn(B, A, D, Cc, n[0], 0, n[1], col, 0, 0);
}
// бордюр по ломаной: грань к дороге и светлая полоса камня сверху; out — нормаль к дороге у каждой точки
function curbLine(world, P, outN, closed) {
  const n = P.length, m = closed ? n : n - 1;
  for (let i = 0; i < m; i++) {
    const a = P[i], c = P[(i + 1) % n], o = norm(outN[i][0] + outN[(i + 1) % n][0], outN[i][1] + outN[(i + 1) % n][1]);
    if (Math.hypot(c[0] - a[0], c[1] - a[1]) < 0.02) continue;
    const ch = world.at((a[0] + c[0]) / 2, (a[1] + c[1]) / 2), w = 0.28;
    face(ch.main, a, c, 0, CURB, o, C.curbSide);
    flat(ch.main, a, c, [c[0] - o[0] * w, c[1] - o[1] * w], [a[0] - o[0] * w, a[1] - o[1] * w], CURB + 0.004, C.curb);
  }
}
// нормали ломаной вправо по ходу (для обхода против часовой — наружу)
function rightN(P, closed) {
  const n = P.length;
  return P.map((p, i) => { const a = P[closed ? (i - 1 + n) % n : Math.max(0, i - 1)], b = P[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], d = norm(b[0] - a[0], b[1] - a[1]); return [d[1], -d[0]]; });
}
// отрезать многоугольник полуплоскостью: оставить точки, где f(p) >= 0
export function clip(P, f) {
  const out = [];
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], fa = f(a), fb = f(b);
    if (fa >= 0) out.push(a);
    if ((fa >= 0) !== (fb >= 0)) { const t = fa / (fa - fb); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); }
  }
  return out;
}

export function buildWest(world) {
  const R = rng(7310), T = { t0: performance.now() }, mark = (k) => { const t = performance.now(); T[k] = Math.round(t - T.t0); T.t0 = t; };
  const land = WB.land, rc = WB.ringCurb, ring = WB.ring;
  // основа — асфальт под всей сушей: видна там, где нет тротуаров и кварталов (улицы и перекрёстки)
  fill(world.at(...cen(land)).road, land, [], 0, RS, C.asphalt);
  // ---------- кварталы ----------
  for (const b of WB.blocks) {
    if (!b.curb) continue;
    const ch = world.at(...cen(b.curb));
    if (b.lot) { fill(ch.tile, b.curb, [b.lot], CURB, TS, C.walk); fill(ch.pave, b.lot, [], CURB, PS, C.plaza); }
    else fill(ch.tile, b.curb, [], CURB, TS, C.prom); // маленький клин между улицами — площадь, вся в плитке
    curbLine(world, b.curb, rightN(b.curb, true), true);
  }
  // ---------- набережная: между внешним бордюром кольца и краем суши; мосты режут её проезжей частью ----------
  // полоса проезда: k — ось поперёк проезда (1 — мост вдоль x режет набережную по z, 0 — мостик вдоль z режет по x), lo…hi; on(p) — у того ли берега
  const bands = [...WBRIDGES.map(B => ({ k: 1, lo: B.z - B.hw, hi: B.z + B.hw, on: p => p[0] > B.x0 - 30 })), ...SPURS.map(S => ({ k: 0, lo: S.x - S.hw, hi: S.x + S.hw, on: spurSide(S) }))];
  const inBand = (p, k = 0) => bands.some(q => p[q.k] > q.lo - k && p[q.k] < q.hi + k && q.on(p));
  const n = ring.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    let Q = [rc[i], rc[j], land[j], land[i]];
    for (const q of bands) if (Q.some(q.on) && Q.some(p => p[q.k] > q.lo) && Q.some(p => p[q.k] < q.hi)) {
      // кусок набережной пересекает проезд моста: оставить части по обе стороны проезда
      const A = clip(Q, p => q.lo - p[q.k]), B2 = clip(Q, p => p[q.k] - q.hi);
      for (const part of [A, B2]) if (part.length > 2) { const ch = world.at(...cen(part)); fill(ch.tile, part, [], CURB, TS, C.prom); }
      // бордюры вдоль проезда моста
      for (const [vv, s] of [[q.lo, 1], [q.hi, -1]]) {
        const us = []; for (let k = 0; k < 4; k++) { const a = Q[k], c = Q[(k + 1) % 4]; if ((a[q.k] - vv) * (c[q.k] - vv) < 0) us.push(a[1 - q.k] + (c[1 - q.k] - a[1 - q.k]) * (vv - a[q.k]) / (c[q.k] - a[q.k])); }
        if (us.length !== 2) continue;
        const P0 = q.k ? [us[0], vv] : [vv, us[0]], P1 = q.k ? [us[1], vv] : [vv, us[1]], n = q.k ? [0, s] : [s, 0], ch = world.at((P0[0] + P1[0]) / 2, (P0[1] + P1[1]) / 2);
        face(ch.main, P0, P1, 0, CURB, n, C.curbSide); flat(ch.main, P0, P1, [P1[0] - n[0] * 0.28, P1[1] - n[1] * 0.28], [P0[0] - n[0] * 0.28, P0[1] - n[1] * 0.28], CURB + 0.004, C.curb);
      }
      Q = null; break;
    }
    if (Q) { const ch = world.at(...cen(Q)); fill(ch.tile, Q, [], CURB, TS, C.prom); }
  }
  { // бордюр кольца со стороны набережной (лицом к дороге — к оси кольца), кроме проездов мостов
    const toAxis = rc.map((p, i) => norm(ring[i][0] - p[0], ring[i][1] - p[1]));
    for (let i = 0; i < n; i++) {
      const a = rc[i], c = rc[(i + 1) % n]; if (inBand(a) || inBand(c)) continue;
      curbLine(world, [a, c], [toAxis[i], toAxis[(i + 1) % n]], false);
    }
  }
  // ---------- стенка набережной и балюстрада: у мостов — разрыв точно по краю моста ----------
  {
    const toWater = land.map((p, i) => norm(p[0] - rc[i][0], p[1] - rc[i][1]));
    const cutters = [...WBRIDGES.map(B => ({ k: 1, lo: B.z - B.half - 0.3, hi: B.z + B.half + 0.3, on: p => p[0] > B.x0 - 30 })), ...SPURS.map(S => ({ k: 0, lo: S.x - S.half - 0.3, hi: S.x + S.half + 0.3, on: spurSide(S) }))];
    const outside = (a, c) => { // куски отрезка a→c вне проездов мостов
      let segs = [[a, c]];
      for (const q of cutters) {
        const out = [];
        for (const [p, r] of segs) {
          if (!q.on(p) && !q.on(r)) { out.push([p, r]); continue; }
          const ts = [0, 1]; for (const vv of [q.lo, q.hi]) if ((p[q.k] - vv) * (r[q.k] - vv) < 0) ts.push((vv - p[q.k]) / (r[q.k] - p[q.k]));
          ts.sort((u, v) => u - v);
          for (let k = 0; k < ts.length - 1; k++) {
            const t0 = ts[k], t1 = ts[k + 1], tm = (t0 + t1) / 2, vm = p[q.k] + (r[q.k] - p[q.k]) * tm; if (t1 - t0 < 1e-4 || (vm > q.lo && vm < q.hi)) continue;
            out.push([[p[0] + (r[0] - p[0]) * t0, p[1] + (r[1] - p[1]) * t0], [p[0] + (r[0] - p[0]) * t1, p[1] + (r[1] - p[1]) * t1]]);
          }
        }
        segs = out;
      }
      return segs;
    };
    let run = [];
    const flush = () => { if (run.length > 1) rail(world, run); run = []; };
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n, o = norm(toWater[i][0] + toWater[j][0], toWater[i][1] + toWater[j][1]), ins = 0.32;
      const parts = outside(land[i], land[j]);
      for (const [a, c] of parts) {
        const b = world.at((a[0] + c[0]) / 2, (a[1] + c[1]) / 2).main, y0 = WATER_Y - 1.2, top = CURB;
        face(b, a, c, y0, top - 0.3, o, C.quay); face(b, a, c, top - 0.3, top, o, C.curb);
        face(b, [a[0] + o[0] * 0.01, a[1] + o[1] * 0.01], [c[0] + o[0] * 0.01, c[1] + o[1] * 0.01], y0, WATER_Y + 0.45, o, C.quayDark);
        flat(b, a, c, [c[0] - o[0] * 0.55, c[1] - o[1] * 0.55], [a[0] - o[0] * 0.55, a[1] - o[1] * 0.55], top + 0.005, C.curb);
        // балюстрада — в 0,32 м от края
        const pa = [a[0] - o[0] * ins, a[1] - o[1] * ins], pc = [c[0] - o[0] * ins, c[1] - o[1] * ins], last = run[run.length - 1];
        if (last && Math.hypot(last[0] - pa[0], last[1] - pa[1]) > 0.5) flush();
        if (!run.length) run.push(pa);
        run.push(pc);
      }
      if (!parts.length || parts[parts.length - 1][1] !== land[j]) flush();
    }
    flush();
  }
  mark('ground');
  // ---------- дома, сады и Ботанический сад ----------
  T.houses = lots(world, rng(7311)); mark('lots');
  // ---------- мосты ----------
  for (const B of WBRIDGES) bridge(world, B, R);
  mark('bridges');
  // ---------- разметка ----------
  for (const e of edges) if (e.gen) marks(world, e);
  mark('marks');
  // ---------- пальмы, фонари, скамейки ----------
  furniture(world, R); mark('furniture');
  delete T.t0; return T;
}

// балюстрада по ломаной вдоль берега: прямые куски объединяются, столбики через ~2,6 м; препятствие — отрезками
function rail(world, P) {
  const col = 0xfffaf0, h = 1.0, y = CURB;
  const C2 = cumOf(P), L = C2[C2.length - 1]; if (L < 1) return;
  const np = Math.max(1, Math.round(L / 2.6)), st = L / np;
  for (let i = 0; i < np; i++) {
    const p0 = atS(P, C2, i * st), p1 = atS(P, C2, (i + 1) * st), cx = (p0[0] + p1[0]) / 2, cz = (p0[1] + p1[1]) / 2, l = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) || st;
    const b = world.at(cx, cz).main, ang = Math.atan2(-(p1[1] - p0[1]), p1[0] - p0[0]);
    b.at(cx, y, cz, ang);
    b.box(0, h - 0.1, 0, l + 0.02, 0.12, 0.2, col); b.box(0, 0.06, 0, l, 0.1, 0.16, col);
    b.box(-l / 2, 0, 0, 0.24, h + 0.08, 0.24, col);
    if (i === np - 1) b.box(l / 2, 0, 0, 0.24, h + 0.08, 0.24, col);
    const nb = Math.max(2, Math.round(l / 0.42));
    for (let k = 1; k < nb; k++) b.box(-l / 2 + k * l / nb, 0.16, 0, 0.09, h - 0.26, 0.09, shade(col, 0.96), { f: 51 });
    b.pop();
    addSeg(p0[0], p0[1], p1[0], p1[1], 0.18, 'rail');
  }
}

// каменный мост через реку: тело, опоры, тротуары, парапеты с тумбами и фонарями
function bridge(world, B, R) {
  // где край суши Западного берега на широте z (самая восточная точка)
  const L = WB.land, xe = (z) => { let x = -Infinity; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length]; if ((a[1] - z) * (b[1] - z) <= 0 && a[1] !== b[1]) x = Math.max(x, a[0] + (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1])); } return x; };
  const xb = B.xs, zN = B.z - B.half, zS = B.z + B.half, stone = 0xf3c4a8, stoneD = 0xd59c88, trim = 0xfff0e2;
  const xa = Math.max(xe(zN), xe(zS), xe(B.z)) + 0.5, xMin = Math.min(xe(zN), xe(zS)) - 1.5, Lb = xb - xa;
  const np = Math.max(2, Math.round(Lb / 30)), piers = []; for (let k = 1; k < np; k++) piers.push(xa + Lb * k / np);
  // у моста бульвара Заката посреди реки — съезды-петли эстакады (этап 10.4): там нет тротуара, бордюра и парапета
  const gaps = VIA.BX && Math.abs(B.z - VIA.bz) < 1 ? [[VIA.bx - RT.st.hw - 0.9, VIA.bx + RT.st.hw + 0.9]] : [];
  const cut = (x0, x1) => { let out = [[x0, x1]]; for (const [g0, g1] of gaps) out = out.flatMap(([a, b]) => b <= g0 || a >= g1 ? [[a, b]] : [[a, Math.min(b, g0)], [Math.max(a, g1), b]].filter(([u, v]) => v - u > 0.05)); return out; };
  const underVia = (x) => Math.abs(x - VIA.vx) < RT.fwy.hw + 2.5; // под эстакадой фонарь на тумбе не нужен
  { // у берега настил — точно по краю суши (по его точкам между широтами z0 и z1), без щелей
    const chain = (z0, z1) => { const P = [[xe(z0), z0]]; for (const q of L) if (q[1] > z0 && q[1] < z1 && q[0] > B.x0 - 30) P.push(q); P.push([xe(z1), z1]); return P.sort((u, v) => u[1] - v[1]); };
    const ch = world.at(xa, B.z), zr0 = B.z - B.hw, zr1 = B.z + B.hw;
    fill(ch.road, [...chain(zr0, zr1), [xa, zr1], [xa, zr0]], [], 0, RS, C.asphaltDark);
    for (const [z0, z1] of [[zN, zr0], [zr1, zS]]) fill(ch.tile, [...chain(z0, z1), [xa, z1], [xa, z0]], [], CURB, TS, C.prom);
  }
  for (let x = xa; x < xb - 0.01; x += 12) { // настил: проезжая часть и тротуары кусками по чанкам
    const x1 = Math.min(xb, x + 12), ch = world.at((x + x1) / 2, B.z);
    ch.road.rect(x, B.z - B.hw, x1, B.z + B.hw, 0, RS, C.asphaltDark);
    for (const [u0, u1] of cut(x, x1)) for (const [z0, z1] of [[zN, B.z - B.hw], [B.z + B.hw, zS]]) ch.tile.rect(u0, z0, u1, z1, CURB, TS, C.prom);
  }
  for (const [zz, s] of [[B.z - B.hw, 1], [B.z + B.hw, -1]]) for (let x = xe(zz); x < xb - 0.01; x += 12) for (const [x0, x1] of cut(x, Math.min(xb, x + 12))) {
    const ch = world.at((x0 + x1) / 2, zz);
    face(ch.main, [x0, zz], [x1, zz], 0, CURB, [0, s], C.curbSide); flat(ch.main, [x0, zz], [x1, zz], [x1, zz - s * 0.28], [x0, zz - s * 0.28], CURB + 0.004, C.curb);
    for (const g of gaps) for (const gx of g) if (gx > x0 - 0.06 && gx < x1 + 0.06 && Math.abs(gx - (gx === g[0] ? x1 : x0)) < 0.06) face(ch.main, [gx, zz], [gx, zz - s * (B.half - B.hw)], 0, CURB, [gx === g[0] ? 1 : -1, 0], C.curbSide); // торец тротуара у съезда
  }
  for (let x = xMin; x < xb - 0.01; x += 12) { // тело моста (у берега уходит под сушу)
    const x1 = Math.min(xb, x + 12), b = world.at((x + x1) / 2, B.z).main;
    b.box2(x, -1.25, zN, x1, -0.03, zS, stone, { f: 59 });
    for (const [za, zb] of [[zN - 0.02, zN + 0.3], [zS - 0.3, zS + 0.02]]) b.box2(Math.max(x, xa - 0.5), CURB - 0.5, za, x1, CURB - 0.01, zb, shade(stone, 1.05), { f: 51 });
  }
  for (const px of piers) { const b = world.at(px, B.z).main; b.box2(px - 1.8, WATER_Y - 1, zN - 1.2, px + 1.8, -1.2, zS + 1.2, stone, {}); b.box2(px - 2.1, WATER_Y - 1, zN - 1.5, px + 2.1, WATER_Y + 0.5, zS + 1.5, stoneD, {}); }
  for (const [zz, s] of [[zN + 0.25, -1], [zS - 0.25, 1]]) {
    const x0 = xe(zz) + 0.3;
    for (let x = x0; x < xb - 0.01; x += 12) for (const [u0, u1] of cut(x, Math.min(xb, x + 12))) { const b = world.at((u0 + u1) / 2, zz).main; b.box2(u0, CURB, zz - 0.25, u1, CURB + 0.95, zz + 0.25, stone, { top: shade(stone, 1.1) }); b.box2(u0, CURB + 0.95, zz - 0.32, u1, CURB + 1.07, zz + 0.32, trim, {}); }
    for (const [u0, u1] of cut(x0, xb)) addSeg(u0, zz, u1, zz, 0.3, 'rail');
    const cols = [x0 + 0.5, ...piers.filter(px => cut(px - 0.8, px + 0.8).length === 1 && cut(px - 0.8, px + 0.8)[0][1] - cut(px - 0.8, px + 0.8)[0][0] > 1.55), ...gaps.flat().map((gx, k) => gx + (k % 2 ? 0.65 : -0.65)), xb - 0.8].sort((a, b) => a - b);
    cols.forEach((px, i) => {
      const b = world.at(px, zz).main;
      b.box(px, CURB, zz, 1.3, 1.5, 1.0, shade(stone, 0.96), { top: trim }); b.box(px, CURB + 1.5, zz, 1.5, 0.14, 1.2, trim);
      if (i === 0 || i === cols.length - 1) { b.box(px, CURB + 1.64, zz, 1.0, 0.36, 0.8, 0xd9694a, { top: 0x5a3a2c }); bougainvillea(b, px, CURB + 2.0, zz, 1.1, 0.6, 0.9, 3950 + i + Math.round(B.z), { dens: 1.6, hang: 2 }); }
      else if (!underVia(px)) lampAt(world, px, zz, 0, -s, { collide: false, y: CURB + 1.64 });
      addCircle(px, zz, 0.75, 'pier');
    });
  }
  void R;
}

// разметка улицы под любым углом: двойная жёлтая, пунктир полос, стоп-линии, «зебры»
function marks(world, e) {
  const Y = 0.012, a = nodes[e.a], bn = nodes[e.b], oa = armOffsets(a, e), ob = armOffsets(bn, e), L = e.len, pp = {};
  const P = (s, l) => { const p = edgePoint(e, e.a, s, pp); return [p.x - p.dz * l, p.z + p.dx * l]; };
  // полоса от s0 до s1 между смещениями l0 и l1 (вправо по ходу a→b), кусками не длиннее 3 м — чтобы ложилась на изгибы
  const strip = (s0, s1, l0, l1, col) => {
    const k = Math.max(1, Math.ceil((s1 - s0) / 3));
    for (let i = 0; i < k; i++) {
      const u0 = s0 + (s1 - s0) * i / k, u1 = s0 + (s1 - s0) * (i + 1) / k, m = P((u0 + u1) / 2, (l0 + l1) / 2);
      flat(world.at(m[0], m[1]).main, P(u0, l0), P(u1, l0), P(u1, l1), P(u0, l1), Y, col);
    }
  };
  const room = L - oa.cross - ob.cross >= 6; // есть место для «зебр» с обеих сторон
  const deadA = a.out.length === 1, deadB = bn.out.length === 1; // тупик с разворотом (порт, аэропорт): ни стоп-линии, ни «зебры»
  const sA = deadA ? oa.box + 10 : (room ? oa.stop : oa.box + 1.5) + 0.5, sB = deadB ? L - ob.box - 10 : L - (room ? ob.stop : ob.box + 1.5) - 0.5;
  if (sB - sA > 2) {
    for (let s = sA; s < sB - 0.01; s += 18) { const s1 = Math.min(s + 18, sB); strip(s, s1, 0.1, 0.24, C.lineY); strip(s, s1, -0.24, -0.1, C.lineY); }
    if (e.lanes === 2) for (let s = sA + 1.2; s < sB - 2.6; s += 6.4) { strip(s, s + 2.6, e.lw - 0.07, e.lw + 0.07, C.lineW); strip(s, s + 2.6, -e.lw - 0.07, -e.lw + 0.07, C.lineW); }
    if (!deadA) strip(sA - 0.55, sA - 0.1, -e.hw + 0.3, -0.35, C.lineW);
    if (!deadB) strip(sB + 0.1, sB + 0.55, 0.35, e.hw - 0.3, C.lineW);
  }
  if (room) for (const [s, dead] of [[oa.cross, deadA], [L - ob.cross, deadB]]) if (!dead) for (let l = -e.hw + 0.45; l < e.hw - 0.9; l += 1.15) strip(s - 1.55, s + 1.55, l, l + 0.6, C.lineW);
}

// пальмы, фонари, скамейки и урны вдоль улиц Западного берега; на набережной — скамейки лицом к воде
function furniture(world, R) {
  const near = (x, z, r) => pois.some(p => Math.hypot(p.stop.x - x, p.stop.z - z) < r);
  const pp = {};
  for (const e of edges) {
    if (!e.gen || e.spur || e.far) continue; // мостики и дороги порта и аэропорта обставлены в portair.js
    const a = nodes[e.a], bn = nodes[e.b], oa = armOffsets(a, e), ob = armOffsets(bn, e);
    const s0 = oa.stop + 2.2, s1 = e.len - ob.stop - 2.2; if (s1 - s0 < 4) continue;
    for (const side of [-1, 1]) {
      const n = Math.max(1, Math.round((s1 - s0) / 8)), step = (s1 - s0) / n;
      let k = side > 0 ? 0 : 2;
      for (let i = 0; i <= n; i++, k++) {
        const s = s0 + i * step, p = edgePoint(e, e.a, s, pp), off = side * (e.hw + 1.0);
        const x = p.x - p.dz * off, z = p.z + p.dx * off, vx = side * p.dz, vz = -side * p.dx; // к оси дороги
        const m = k % 4, stopNear = near(x, z, 6.8);
        if (m === 0 || m === 2) { if (!stopNear) palmPit(world, x, z, R); }
        else if (m === 1) lampAt(world, x, z, vx, vz);
        else if (!stopNear) {
          const b = world.at(x, z).main, t = R(), ang = Math.atan2(-vx, -vz);
          if (t < 0.25) { b.stamp(PROTO.bench, x, CURB, z, ang); addCircle(x, z, 0.7, 'bench'); }
          else if (t < 0.42) { b.stamp(PROTO.bin, x, CURB, z, 0); addCircle(x, z, 0.32, 'bin'); }
          else if (t < 0.7) { b.stamp(PROTO.plants[R.int(4, 6)], x, CURB, z, R() * 6, R.range(0.95, 1.25)); addCircle(x, z, 0.5, 'pot'); }
        }
      }
    }
  }
  // набережная: скамейки лицом к воде и пальмы в ряд между ними
  const land = WB.land, rc = WB.ringCurb, C2 = cumOf(land.concat([land[0]])), L = C2[C2.length - 1];
  const bad = q => WBRIDGES.some(B => Math.abs(q[1] - B.z) < B.half + 3 && q[0] > B.x0 - 30) || SPURS.some(S => Math.abs(q[0] - S.x) < S.half + 3 && spurSide(S)(q));
  for (let s = 6; s < L - 6; s += 15) {
    const i = C2.findIndex(c => c > s) - 1, k = Math.max(0, i), mid = [(land[k][0] * 0.62 + rc[k][0] * 0.38), (land[k][1] * 0.62 + rc[k][1] * 0.38)];
    if (bad(mid)) continue;
    const o = norm(land[k][0] - rc[k][0], land[k][1] - rc[k][1]); // к воде
    if (Math.round(s / 15) % 2) { const b = world.at(mid[0], mid[1]).main; b.stamp(PROTO.benchW, mid[0], CURB, mid[1], Math.atan2(o[0], o[1])); addCircle(mid[0], mid[1], 0.7, 'bench'); }
    else { const q = [(land[k][0] * 0.3 + rc[k][0] * 0.7), (land[k][1] * 0.3 + rc[k][1] * 0.7)]; if (!bad(q)) palmPit(world, q[0], q[1], R); }
  }
}

// ---------- дома под любым углом ----------
// Дом строится обычным building() в своей системе координат: начало — на линии фасада, +z — к улице.
// Слои чанка на это время получают поворот (Batch — через push, TBatch — через base), препятствия и огни — через XF/WXF.
const TB = ['road', 'hwy', 'tile', 'pave', 'grain', 'grass', 'roof', 'wood', 'sign', 'decal', 'neon', 'nglow', 'halo', 'wet'];
export function rotated(world, o, ang, fn) {
  const M = new THREE.Matrix4().makeRotationY(ang).setPosition(o[0], 0, o[1]), e = M.elements, armed = [];
  const proxy = Object.create(world);
  proxy.at = (x, z) => {
    const ch = world.at(e[0] * x + e[8] * z + e[12], e[2] * x + e[10] * z + e[14]);
    if (!ch._xf) { ch._xf = true; ch.main.push(M); for (const k of TB) if (ch[k]) { ch[k].base = M; ch[k].m = M; } armed.push(ch); }
    return ch;
  };
  XF.m = M; WXF.m = M;
  try { fn(proxy); } finally { for (const ch of armed) { ch.main.pop(); for (const k of TB) if (ch[k]) { ch[k].base = null; ch[k].m = null; } ch._xf = false; } XF.m = null; WXF.m = null; }
}
// пересекаются ли два выпуклых многоугольника (проверка разделяющих осей)
function overlap(P, Q) {
  for (const S of [P, Q]) for (let i = 0; i < S.length; i++) {
    const a = S[i], b = S[(i + 1) % S.length], ax = -(b[1] - a[1]), az = b[0] - a[0];
    let p0 = Infinity, p1 = -Infinity, q0 = Infinity, q1 = -Infinity;
    for (const p of P) { const v = p[0] * ax + p[1] * az; p0 = Math.min(p0, v); p1 = Math.max(p1, v); }
    for (const q of Q) { const v = q[0] * ax + q[1] * az; q0 = Math.min(q0, v); q1 = Math.max(q1, v); }
    if (p1 <= q0 + 1e-3 || q1 <= p0 + 1e-3) return false;
  }
  return true;
}
// прямоугольник у линии фасада A→B (участок слева, обход против часовой) глубиной до d: влезает в участок и не задевает соседей?
function fit(lot, taken, A, B, d, dMin = 6) {
  const t = norm(B[0] - A[0], B[1] - A[1]), out = [t[1], -t[0]], ins = 0.35;
  const A1 = [A[0] - out[0] * ins, A[1] - out[1] * ins], B1 = [B[0] - out[0] * ins, B[1] - out[1] * ins];
  for (let dd = d; dd >= dMin; dd -= 1.5) {
    const Q = [A1, B1, [B1[0] - out[0] * dd, B1[1] - out[1] * dd], [A1[0] - out[0] * dd, A1[1] - out[1] * dd]];
    const mids = Q.map((p, i) => { const q = Q[(i + 1) % 4]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; });
    if (![...Q, ...mids].every(p => inPoly(lot, p[0], p[1])) || taken.some(T => overlap(T, Q))) continue;
    return { Q, A1, B1, t, out, d: dd, w: Math.hypot(B[0] - A[0], B[1] - A[1]), ang: Math.atan2(t[1], -t[0]) };
  }
  return null;
}
// поставить дом по найденному месту: в своей системе он занимает x ∈ [0, w], z ∈ [−d, 0], фасад с витринами — к улице
function house(world, f, o) { rotated(world, f.B1, f.ang, W => building(W, 0, -f.d, f.w, 0, o)); }
const pickStyle = (R) => STYLES[R.int(0, STYLES.length - 1)];

function lots(world, R) {
  const taken = []; let houses = 0;
  // вывески у адресов
  const SIGN = { gallery: 'ГАЛЕРЕЯ «ЗАКАТ»', college: 'КОЛЛЕДЖ ИСКУССТВ', cinema: 'КИНО «РИВЬЕРА»', mall: 'ТЦ «РАКУШКА»' };
  const garden = WB.blocks.find(b => b.lot && inPoly(b.lot, -380, 0));
  // адреса — первыми: большой дом точно напротив остановки
  for (const p of WPOI) {
    if (p.id === 'garden') continue;
    const st = p.stop, back = [p.door.x + st.nx * 6, p.door.z + st.nz * 6], blk = WB.blocks.find(b => b.lot && inPoly(b.lot, back[0], back[1])); if (!blk) continue;
    const P = blk.lot.concat([blk.lot[0]]), C = cumOf(P), L = C[C.length - 1];
    let bs = 0, bd = Infinity; for (let s = 0; s < L; s += 0.5) { const q = atS(P, C, s), dd = Math.hypot(q[0] - p.door.x, q[1] - p.door.z); if (dd < bd) { bd = dd; bs = s; } }
    for (const hw of [11, 9, 7.5]) {
      const f = fit(blk.lot, taken, atS(P, C, bs - hw), atS(P, C, bs + hw), 18, 9); if (!f) continue;
      taken.push(f.Q); blk.poiHouse = true;
      house(world, f, { seed: R.int(1, 1e6), style: pickStyle(R), floors: p.id === 'mall' ? 3 : 2, gh: 5.2, shopS: true, shopE: false, facE: false, roof: 'flat', fin: true, round: 2.5, sign: SIGN[p.id], signStyle: 2, awnKind: 0 });
      break;
    }
  }
  for (const blk of WB.blocks) {
    if (!blk.lot) continue;
    if (blk === garden) { botanic(world, blk, R); continue; }
    const P = blk.lot.concat(blk.lot, [blk.lot[0]]), C = cumOf(P), L = C[blk.lot.length], mine = [];
    // вдоль всего края участка: дома разной ширины и высоты, где-то — сад с изгородью
    let s = R.range(0, 5);
    while (s < L - 6) {
      const w = R.range(13, 22), A = atS(P, C, s), B = atS(P, C, s + w);
      // край участка здесь почти прямой?
      let dev = 0; for (let k = 1; k < 4; k++) { const q = atS(P, C, s + w * k / 4), t = norm(B[0] - A[0], B[1] - A[1]); dev = Math.max(dev, Math.abs((q[0] - A[0]) * -t[1] + (q[1] - A[1]) * t[0])); }
      if (dev > 1.0 || s + w > L + 2) { s += 2.5; continue; }
      if (R() < 0.27) { // сад вдоль улицы
        const f = fit(blk.lot, taken, A, B, 3.4, 3.4);
        if (f) { taken.push(f.Q); rotated(world, f.B1, f.ang, W => gardenStrip(W, 0.3, -3.2, f.w - 0.3, -0.3, R)); }
        s += w + R.range(0.5, 2); continue;
      }
      const f = fit(blk.lot, taken, A, B, R.range(12, 19));
      if (f) {
        taken.push(f.Q); mine.push(f.Q);
        const shop = R() < 0.62;
        house(world, f, { seed: R.int(1, 1e6), style: pickStyle(R), floors: R.pick([1, 2, 2, 2, 3, 3, 4]), shopS: shop, shopE: false, facE: false, roof: R() < 0.4 ? 'hip' : 'flat', fin: R() < 0.3, sign: shop ? SHOPS[R.int(0, SHOPS.length - 1)] : undefined, round: R() < 0.25 ? 2.6 : 0 });
        s += w + (R() < 0.4 ? 0.05 : R.range(1.5, 4.5));
      } else s += 3;
    }
    // во дворе — пальмы
    yardPalms(world, blk.lot, taken, R, 5);
    houses += mine.length;
  }
  return houses;
}
// пальмы на свободном месте участка
function yardPalms(world, lot, taken, R, max) {
  const xs = lot.map(p => p[0]), zs = lot.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  let n = 0;
  for (let k = 0; k < 60 && n < max; k++) {
    const x = R.range(x0, x1), z = R.range(z0, z1); if (!inPoly(lot, x, z)) continue;
    const box = [[x - 1.8, z - 1.8], [x + 1.8, z - 1.8], [x + 1.8, z + 1.8], [x - 1.8, z + 1.8]];
    if (!box.every(p => inPoly(lot, p[0], p[1])) || taken.some(T => overlap(T, box))) continue;
    taken.push(box); palmPit(world, x, z, R); n++;
  }
}
// Ботанический сад: газон, дорожки крестом, пруд, оранжерея-купол, пальмы и скамейки
function botanic(world, blk, R) {
  const lot = blk.lot, c = cen(lot), ch = world.at(c[0], c[1]);
  fill(ch.grass, lot, [], CURB + 0.03, 1 / 5, C.grass);
  const xs = lot.map(p => p[0]), zs = lot.map(p => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
  // дорожки: вдоль и поперёк через середину
  for (const [a, b] of [[[x0, c[1] - 2], [x1, c[1] + 2]], [[c[0] - 2, z0], [c[0] + 2, z1]]]) {
    const Q = [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]];
    const part = clip(clip(clip(clip(Q, p => p[0] - x0 - 0.5), p => x1 - 0.5 - p[0]), p => p[1] - z0 - 0.5), p => z1 - 0.5 - p[1]);
    const inside = part.filter(p => inPoly(lot, p[0], p[1])); if (inside.length > 2) fill(world.at(c[0], c[1]).pave, inside, [], CURB + 0.05, PS, C.plaza);
  }
  const b = ch.main;
  // пруд с каменным бортиком
  const px = c[0] - (x1 - x0) * 0.25, pz = c[1] + 1;
  b.cyl(px, CURB, pz, 9.6, 9.6, 0.42, 40, C.curb, { cap: false }); b.disc(px, CURB + 0.38, pz, 9.3, 40, 0x5fc4c9);
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; b.disc(px + Math.cos(a) * 5.5, CURB + 0.4, pz + Math.sin(a) * 5.5, 0.9, 10, 0x8fcf6f); }
  addCircle(px, pz, 9.8, 'pond');
  // оранжерея: стеклянный купол на белом основании
  const gx = c[0] + (x1 - x0) * 0.24, gz = c[1] - 4;
  b.cyl(gx, CURB, gz, 9.5, 9.5, 1.2, 36, 0xfff6ea, {});
  b.ball(gx, CURB + 1.2, gz, 9.0, 8.0, 9.0, 0xbfe9ef, { ws: 24, hs: 10, s: 0.9, hemi: true });
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, pts = []; for (let j = 0; j <= 8; j++) { const t = j / 8 * Math.PI / 2; pts.push([gx + Math.cos(a) * Math.cos(t) * 9.05, CURB + 1.2 + Math.sin(t) * 8.05, gz + Math.sin(a) * Math.cos(t) * 9.05]); } b.tube(pts, 0.09, 4, 0xfff6ea); }
  addCircle(gx, gz, 9.6, 'b');
  // пальмы и кусты по газону, скамейки у дорожек
  const taken = [[[px - 10.5, pz - 10.5], [px + 10.5, pz - 10.5], [px + 10.5, pz + 10.5], [px - 10.5, pz + 10.5]], [[gx - 10.5, gz - 10.5], [gx + 10.5, gz - 10.5], [gx + 10.5, gz + 10.5], [gx - 10.5, gz + 10.5]],
    [[x0, c[1] - 3], [x1, c[1] - 3], [x1, c[1] + 3], [x0, c[1] + 3]], [[c[0] - 3, z0], [c[0] + 3, z0], [c[0] + 3, z1], [c[0] - 3, z1]]];
  yardPalms(world, lot, taken, R, 26);
  // скамейки вдоль дорожки; у пруда их нет — раньше пара стояла прямо на воде
  for (let k = 0; k < 8; k++) { const x = x0 + (x1 - x0) * (k + 0.5) / 8; if (Math.abs(x - c[0]) < 5) continue; for (const s of [-1, 1]) { const z = c[1] + s * 3.4; if (!inPoly(lot, x, z) || Math.hypot(x - px, z - pz) < 10.8) continue; world.at(x, z).main.stamp(PROTO.bench, x, CURB, z, s > 0 ? 0 : Math.PI); addCircle(x, z, 0.7, 'bench'); } }
  blk.park = true;
}

// разрывы в ограждении западного берега острова у мостов
export function westShoreGaps() {
  const g = { MW: [], SW: [] };
  for (const B of WBRIDGES) (B.z > 160 ? g.SW : g.MW).push([B.z - B.half - 0.3, B.z + B.half + 0.3]);
  return g;
}
void SW; void BW;
