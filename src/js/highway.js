// Приморское шоссе (этап 10.2): полотно над морем, отбойники, разделитель, разметка, опоры, фонари; съезды с углов островов.
// Граф дорог — в map.js (HWY): здесь только то, что видно, и отбойники для столкновений.
import { HWY, VIA, WBRIDGES, nodes, edges, WATER_Y, addSeg, addCircle, islandAt, armOffsets, ISLANDS } from './map.js';
import { C } from './config.js';
import { flat, ROAD_SCALE } from './ground.js';
import { lampAt } from './street.js';

const DECK = 0.6;            // полотно шире проезжей части: на краю стоит отбойник
const BAR_H = 0.85, BAR_W = 0.4, MED_H = 0.72, MED_W = 0.5, SLAB = 1.0;
const COL = { side: 0xe2c3b3, sideD: 0xc99f8f, bar: 0xf7e8dc, barTop: 0xfff5ec, stripe: 0xff8fa8, pier: 0xdcb6a6, pierD: 0xbf9787, med: 0xf2e2d4, asph: 0x8e625e };
const Y = 0.012;

// станции вдоль ребра от s0 до s1: точка, касательная (сглаженная в изломах ломаной), s
function stations(e, s0, s1, step = 3) {
  const P = e.pts, C0 = e.cum, out = [];
  const tan = (i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
  const Ys = e.y, yAt = (i, f) => Ys ? Ys[i] + (Ys[i + 1] - Ys[i]) * f : 0; // высота полотна (эстакада)
  const push = (x, z, tx, tz, s, y) => { const l = out[out.length - 1]; if (!l || s - l.s > 0.05) out.push({ x, z, tx, tz, s, y }); };
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1], L = C0[i + 1] - C0[i]; if (C0[i + 1] < s0 || C0[i] > s1 || L < 1e-6) continue;
    const ta = tan(i), tb = tan(i + 1), sx = (b[0] - a[0]) / L, sz = (b[1] - a[1]) / L;
    const u0 = Math.max(0, s0 - C0[i]), u1 = Math.min(L, s1 - C0[i]), n = Math.max(1, Math.ceil((u1 - u0) / step));
    for (let k = 0; k <= n; k++) {
      const u = u0 + (u1 - u0) * k / n, f = u / L;
      // у вершин ломаной касательная — средняя по соседним отрезкам (края полотна без щелей), на прямом куске — сам отрезок
      const w = P.length > 2 ? f : 0.5, tx = P.length > 2 ? ta[0] * (1 - w) + tb[0] * w : sx, tz = P.length > 2 ? ta[1] * (1 - w) + tb[1] * w : sz, l = Math.hypot(tx, tz) || 1;
      push(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, tx / l, tz / l, C0[i] + u, yAt(i, f));
    }
  }
  return out;
}
const side = (p, l) => [p.x - p.tz * l, p.z + p.tx * l]; // точка сбоку: l > 0 — справа по ходу

// полоса вдоль станций между смещениями l0 и l1 на высоте y (кусками — по клеткам мира)
function ribbon(world, S, l0, l1, y, col, layer = 'hwy') {
  for (let i = 0; i < S.length - 1; i++) {
    const a = S[i], b = S[i + 1], q = [side(a, l0), side(b, l0), side(b, l1), side(a, l1)];
    const m = side({ x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, tx: a.tx, tz: a.tz }, (l0 + l1) / 2), ch = world.at(m[0], m[1]);
    if (!a.y && !b.y) { if (layer === 'main') flat(ch.main, q[0], q[1], q[2], q[3], y, col); else ch[layer].fan(q, y, ROAD_SCALE, col); continue; }
    // на эстакаде — с наклоном: высоты у начала и конца куска свои
    const P = [[q[0][0], y + a.y, q[0][1]], [q[1][0], y + b.y, q[1][1]], [q[2][0], y + b.y, q[2][1]], [q[3][0], y + a.y, q[3][1]]];
    const cr = (q[1][1] - q[0][1]) * (q[2][0] - q[0][0]) - (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]), Q = cr >= 0 ? P : [P[3], P[2], P[1], P[0]];
    if (layer === 'main') { const ux = Q[1][0] - Q[0][0], uy = Q[1][1] - Q[0][1], uz = Q[1][2] - Q[0][2], vx = Q[3][0] - Q[0][0], vy = Q[3][1] - Q[0][1], vz = Q[3][2] - Q[0][2]; let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz) || 1; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; } ch.main.qn(Q[0], Q[1], Q[2], Q[3], nx / l, ny / l, nz / l, col, 0, 0); }
    else { const uv = p => [p[0] * ROAD_SCALE, p[2] * ROAD_SCALE]; ch[layer].quad(Q[0], Q[1], Q[2], Q[3], uv(Q[0]), uv(Q[1]), uv(Q[2]), uv(Q[3]), col); }
  }
}
// вертикальная грань вдоль станций на смещении l, от y0 до y1; out — наружу (вправо по ходу, если l > 0)
function wall(world, S, l, y0, y1, col, outward) {
  for (let i = 0; i < S.length - 1; i++) {
    const a = S[i], b = S[i + 1], A = side(a, l), B = side(b, l), mx = (A[0] + B[0]) / 2, mz = (A[1] + B[1]) / 2;
    let nx = -(a.tz + b.tz) / 2, nz = (a.tx + b.tx) / 2; const nl = Math.hypot(nx, nz) || 1; nx /= nl; nz /= nl;
    const s = outward ? 1 : -1, bb = world.at(mx, mz).main;
    const ya = a.y || 0, yb = b.y || 0;
    if (s > 0) bb.qn([A[0], y0 + ya, A[1]], [B[0], y0 + yb, B[1]], [B[0], y1 + yb, B[1]], [A[0], y1 + ya, A[1]], nx, 0, nz, col, 0, 0);
    else bb.qn([B[0], y0 + yb, B[1]], [A[0], y0 + ya, A[1]], [A[0], y1 + ya, A[1]], [B[0], y1 + yb, B[1]], -nx, 0, -nz, col, 0, 0);
  }
}
// бетонный отбойник на краю: внутренняя грань, верх, наружная грань с розовой полосой; столкновения — отрезками
function barrier(world, S, l, sg) {
  const li = l - Math.sign(l) * BAR_W, lo = l;
  wall(world, S, li, 0, BAR_H, COL.bar, l < 0);
  ribbon(world, S, Math.min(li, lo), Math.max(li, lo), BAR_H, COL.barTop, 'main');
  wall(world, S, lo, -SLAB, BAR_H, COL.side, l > 0);
  wall(world, S, lo + Math.sign(l) * 0.01, 0.18, 0.42, COL.stripe, l > 0);
  for (let i = 0; i < S.length - 1; i++) {
    const a = S[i], b = S[i + 1], A = side(a, (li + lo) / 2), B = side(b, (li + lo) / 2);
    if (!a.y && !b.y) addSeg(A[0], A[1], B[0], B[1], BAR_W / 2, sg || 'rail');
    else addSeg(A[0], A[1], B[0], B[1], BAR_W / 2, sg || 'rail', Math.min(a.y, b.y) - 0.6, Math.max(a.y, b.y) + BAR_H + 0.4); // на эстакаде — только на своей высоте
  }
}
// пунктир вдоль станций: штрих dash, шаг gap
function dashes(world, S, l, w, dash, gap, col) {
  if (S.length < 2) return; const s0 = S[0].s, s1 = S[S.length - 1].s;
  for (let s = s0 + gap / 2; s + dash < s1; s += dash + gap) {
    const sub = S.filter(p => p.s >= s && p.s <= s + dash); const a = at(S, s), b = at(S, s + dash);
    ribbon(world, [a, ...sub, b], l - w / 2, l + w / 2, Y, col, 'main');
  }
}
function at(S, s) {
  let i = 0; while (i < S.length - 2 && S[i + 1].s < s) i++;
  const a = S[i], b = S[i + 1], k = Math.max(0, Math.min(1, (s - a.s) / ((b.s - a.s) || 1)));
  const tx = a.tx + (b.tx - a.tx) * k, tz = a.tz + (b.tz - a.tz) * k, l = Math.hypot(tx, tz) || 1;
  return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, tx: tx / l, tz: tz / l, s, y: (a.y || 0) + ((b.y || 0) - (a.y || 0)) * k };
}
// опора: ригель поперёк и две колонны до дна
function pier(world, p, hw, two = true) {
  const b = world.at(p.x, p.z).main, y = p.y || 0, top = y - SLAB - 0.55, r = y > 2 ? 0.95 : 0.62; // на эстакаде колонны толще и до самого полотна
  b.at(p.x, 0, p.z, Math.atan2(p.tx, p.tz));
  b.box(0, top, 0, 2 * hw - 1.2, 0.55, 1.6, COL.pierD, { top: COL.pier }); // ригель уже полотна: снаружи его не видно
  for (const l of two ? [-hw + 2.4, hw - 2.4] : [0]) b.cyl(l, WATER_Y - 1.4, 0, r, r, top - (WATER_Y - 1.4), y > 2 ? 12 : 10, COL.pier, { cap: false });
  b.pop();
  if (y > 2) for (const l of two ? [-hw + 2.4, hw - 2.4] : [0]) addCircle(p.x - p.tz * l, p.z + p.tx * l, r + 0.1, 'pier', -3, top); // колонна — препятствие внизу
}

// где съезд пересекает берег острова: s от узла на острове до края суши
function coastS(e) {
  const a = nodes[e.a], d = e.da, I = islandAt(a.x, a.z);
  if (!I) return 0;
  const edge = d[0] > 0 ? I.x1 - a.x : d[0] < 0 ? a.x - I.x0 : d[1] > 0 ? I.z1 - a.z : a.z - I.z0;
  return edge;
}

export function buildHighway(world) {
  // шоссе: полотно, края, отбойники, разделитель, разметка, опоры, фонари
  for (const e of HWY.edges) {
    const A = nodes[e.a], B = nodes[e.b], sA = armOffsets(A, e).box, sB = e.len - armOffsets(B, e).box, hw = e.hw;
    const S = stations(e, sA, sB, 3);
    ribbon(world, S, -hw - DECK, hw + DECK, 0, COL.asph);
    for (const l of [-hw - DECK, hw + DECK]) barrier(world, S, l);
    wall(world, S, -hw - DECK + 0.02, -SLAB, -SLAB + 0.25, COL.sideD, false); wall(world, S, hw + DECK - 0.02, -SLAB, -SLAB + 0.25, COL.sideD, true);
    // разделитель — кроме подъездов к узлам: там развороты и повороты на съезды
    const M = stations(e, sA + 16, sB - 16, 3);
    if (M.length > 1) {
      for (const l of [-MED_W / 2, MED_W / 2]) wall(world, M, l, 0, MED_H, COL.med, l > 0);
      ribbon(world, M, -MED_W / 2, MED_W / 2, MED_H, COL.barTop, 'main');
      for (let i = 0; i < M.length - 1; i++) addSeg(M[i].x, M[i].z, M[i + 1].x, M[i + 1].z, MED_W / 2, 'median');
    }
    // разметка: сплошные по краям, пунктир между полосами, жёлтые у разделителя
    for (const s of [-1, 1]) {
      ribbon(world, S, s * (hw - 0.55) - 0.08, s * (hw - 0.55) + 0.08, Y, C.lineW, 'main');
      dashes(world, S, s * (e.med + e.lw), 0.15, 3.2, 6.4, C.lineW);
      ribbon(world, S, s * (e.med + 0.14) - 0.06, s * (e.med + 0.14) + 0.06, Y, C.lineY, 'main');
    }
    // опоры через 24 м, фонари на разделителе через 48 м
    for (let s = sA + 10; s < sB - 6; s += 24) pier(world, at(S, s), hw + DECK);
    for (let s = sA + 22, k = 0; s < sB - 18; s += 32, k++) { const p = at(S, s), n = [-p.tz, p.tx]; for (const q of [-1, 1]) lampAt(world, p.x, p.z, n[0] * q, n[1] * q, { y: MED_H, collide: false }); }
  }
  // съезды: от берега до узла шоссе
  for (const e of HWY.ramps) {
    const B = nodes[e.b], s0 = coastS(e), s1 = e.len - armOffsets(B, e).box, hw = e.hw;
    const S = stations(e, s0, s1, 3);
    ribbon(world, S, -hw - DECK, hw + DECK, 0, COL.asph);
    for (const l of [-hw - DECK, hw + DECK]) barrier(world, S, l);
    for (let s = s0 + 8; s < s1 - 4; s += 20) pier(world, at(S, s), hw + DECK, false);
    // разметка на всём съезде: двойная жёлтая посередине, белые края; у перекрёстка на острове — «зебра» и стоп-линия
    const A = nodes[e.a], oa = armOffsets(A, e), L = stations(e, oa.stop + 0.5, s1, 3);
    for (const s of [-1, 1]) { ribbon(world, L, s * 0.17 - 0.07, s * 0.17 + 0.07, Y, C.lineY, 'main'); ribbon(world, stations(e, s0, s1, 3), s * (hw - 0.45) - 0.08, s * (hw - 0.45) + 0.08, Y, C.lineW, 'main'); }
    const zc = oa.box + 3.0, Z = stations(e, zc - 1.55, zc + 1.55, 4); // посреди набережной (она шириной 6 м)
    for (let l = -hw + 0.45; l < hw - 0.9; l += 1.15) ribbon(world, Z, l, l + 0.6, Y, C.lineW, 'main');
    ribbon(world, stations(e, oa.stop - 0.05, oa.stop + 0.4, 1), -hw + 0.3, -0.35, Y, C.lineW, 'main');
  }
  // узлы шоссе: площадка, края и отбойники по сторонам без примыкающих дорог
  for (const n of HWY.nodes) {
    const ch = world.at(n.x, n.z), x0 = n.x - n.bx - DECK, x1 = n.x + n.bx + DECK, z0 = n.z - n.bz - DECK, z1 = n.z + n.bz + DECK;
    ch.hwy.rect(x0, z0, x1, z1, 0, ROAD_SCALE, COL.asph);
    const arms = n.out.map(i => { const e = edges[i]; return e.a === n.id ? e.da : e.db; });
    const has = (dx, dz) => arms.some(d => d[0] === dx && d[1] === dz);
    // сторона без примыкающей дороги — отбойник: внешняя грань по краю площадки, внутренняя — к середине узла
    const sides = [[0, -1, [x0, z0], [x1, z0]], [1, 0, [x1, z0], [x1, z1]], [0, 1, [x1, z1], [x0, z1]], [-1, 0, [x0, z1], [x0, z0]]];
    for (const [dx, dz, p, q] of sides) {
      if (has(dx, dz)) continue;
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]), tx = (q[0] - p[0]) / len, tz = (q[1] - p[1]) / len;
      const S = [{ x: p[0], z: p[1], tx, tz, s: 0 }, { x: q[0], z: q[1], tx, tz, s: len }];
      barrier(world, S, (-tz * dx + tx * dz) > 0 ? 1e-4 : -1e-4, 'rail'); // справа по ходу наружу — смещение «+»
      if (!n.lit) { n.lit = true; const mx = (p[0] + q[0]) / 2 - dx * 0.3, mz = (p[1] + q[1]) / 2 - dz * 0.3; lampAt(world, mx, mz, -dx, -dz, { y: 0, collide: false }); }
    }
  }
}

// разрывы в ограждениях берегов там, где съезды уходят в море: { MN: [[x0, x1]], ES: [...], SE: [[z0, z1]] … }
export function hwyShoreGaps() {
  const g = {};
  for (const e of HWY.ramps) {
    const a = nodes[e.a], I = ISLANDS.find(q => a.x >= q.x0 && a.x <= q.x1 && a.z >= q.z0 && a.z <= q.z1); if (!I) continue;
    const d = e.da, key = I.id + (d[1] < 0 ? 'N' : d[1] > 0 ? 'S' : d[0] > 0 ? 'E' : 'W'), c = d[0] === 0 ? a.x : a.z, w = e.hw + DECK + 0.4;
    (g[key] || (g[key] = [])).push([c - w, c + w]);
  }
  return g;
}

// ---------- эстакада и петли (этап 10.4) ----------
// Полотно, отбойники, разделитель и разметка — как у шоссе, только на высоте (у станций есть y); опоры — колонны до полотна,
// кроме мест над мостами. Узлы эстакады — площадка на высоте с отбойниками по сторонам без дорог.
const overBridge = (x, z, m = 3) => WBRIDGES.some(B => Math.abs(z - B.z) < B.half + m && x > B.x0 - 2 && x < B.xs + 2)
  || (x > -194 && x < -156 && Math.abs(z) < 30); // и над причалами Марины: там пролёт без опор
export function buildViaduct(world) {
  for (const e of [...VIA.edges, ...VIA.loops]) {
    const A = nodes[e.a], B = nodes[e.b], sA = armOffsets(A, e).box, sB = e.len - armOffsets(B, e).box, hw = e.hw, fw = e.type === 'fwy';
    const S = stations(e, sA, sB, fw ? 3 : 2);
    ribbon(world, S, -hw - DECK, hw + DECK, 0, COL.asph);
    for (const l of [-hw - DECK, hw + DECK]) barrier(world, S, l);
    wall(world, S, -hw - DECK + 0.02, -SLAB, -SLAB + 0.25, COL.sideD, false); wall(world, S, hw + DECK - 0.02, -SLAB, -SLAB + 0.25, COL.sideD, true);
    if (fw) {
      const M = stations(e, sA + 16, sB - 16, 3);
      if (M.length > 1) {
        for (const l of [-MED_W / 2, MED_W / 2]) wall(world, M, l, 0, MED_H, COL.med, l > 0);
        ribbon(world, M, -MED_W / 2, MED_W / 2, MED_H, COL.barTop, 'main');
        for (let i = 0; i < M.length - 1; i++) { const a = M[i], b = M[i + 1]; addSeg(a.x, a.z, b.x, b.z, MED_W / 2, 'median', Math.min(a.y, b.y) - 0.6, Math.max(a.y, b.y) + MED_H + 0.4); }
      }
      for (const s of [-1, 1]) {
        ribbon(world, S, s * (hw - 0.55) - 0.08, s * (hw - 0.55) + 0.08, Y, C.lineW, 'main');
        dashes(world, S, s * (e.med + e.lw), 0.15, 3.2, 6.4, C.lineW);
        ribbon(world, S, s * (e.med + 0.14) - 0.06, s * (e.med + 0.14) + 0.06, Y, C.lineY, 'main');
      }
      for (let s = sA + 22; s < sB - 18; s += 32) { const p = at(S, s), n = [-p.tz, p.tx]; for (const q of [-1, 1]) lampAt(world, p.x, p.z, n[0] * q, n[1] * q, { y: p.y + MED_H, collide: false }); }
    } else for (const s of [-1, 1]) { ribbon(world, S, s * 0.17 - 0.07, s * 0.17 + 0.07, Y, C.lineY, 'main'); ribbon(world, S, s * (hw - 0.45) - 0.08, s * (hw - 0.45) + 0.08, Y, C.lineW, 'main'); }
    // опоры: где полотно выше двух метров и не над мостом
    for (let s = sA + 8; s < sB - 4; s += fw ? 24 : 16) { const p = at(S, s); if (p.y > 2 && !overBridge(p.x, p.z)) pier(world, p, hw + DECK, fw); }
    if (!fw) for (let s = sA + 30; s < sB - 20; s += 40) { const p = at(S, s), n = [-p.tz, p.tx]; lampAt(world, p.x - n[0] * (hw + DECK - 0.5), p.z - n[1] * (hw + DECK - 0.5), n[0], n[1], { y: p.y + BAR_H, collide: false }); }
  }
  // узлы эстакады: площадка на высоте, края, отбойники с трёх сторон без дорог, фонарь
  for (const n of VIA.nodes) {
    const x0 = n.x - n.bx - DECK, x1 = n.x + n.bx + DECK, z0 = n.z - n.bz - DECK, z1 = n.z + n.bz + DECK, y = n.y, ch = world.at(n.x, n.z);
    ch.hwy.rect(x0, z0, x1, z1, y, ROAD_SCALE, COL.asph);
    const arms = n.out.map(i => { const e = edges[i]; return e.a === n.id ? e.da : e.db; }), has = (dx, dz) => arms.some(d => d[0] === dx && d[1] === dz);
    const sides = [[0, -1, [x0, z0], [x1, z0]], [1, 0, [x1, z0], [x1, z1]], [0, 1, [x1, z1], [x0, z1]], [-1, 0, [x0, z1], [x0, z0]]];
    for (const [dx, dz, p, q] of sides) {
      const len = Math.hypot(q[0] - p[0], q[1] - p[1]), tx = (q[0] - p[0]) / len, tz = (q[1] - p[1]) / len, S = [{ x: p[0], z: p[1], tx, tz, s: 0, y }, { x: q[0], z: q[1], tx, tz, s: len, y }];
      wall(world, S, (-tz * dx + tx * dz) > 0 ? 0.02 : -0.02, -SLAB, 0, COL.side, (-tz * dx + tx * dz) > 0);
      if (has(dx, dz)) continue;
      barrier(world, S, (-tz * dx + tx * dz) > 0 ? 1e-4 : -1e-4, 'rail');
      if (!n.lit) { n.lit = true; const mx = (p[0] + q[0]) / 2 - dx * 0.3, mz = (p[1] + q[1]) / 2 - dz * 0.3; lampAt(world, mx, mz, -dx, -dz, { y, collide: false }); }
    }
    if (!overBridge(n.x, n.z)) pier(world, { x: n.x, z: n.z, tx: 0, tz: 1, y }, n.bz + DECK, true);
  }
}
