// Западный берег (этап 10.3): материк за рекой к западу от Центра и Нового города.
// Только геометрия, без зависимостей от остальной игры: map.js берёт отсюда узлы, рёбра, сушу и кварталы.
//
// Кольцо — бульвар вдоль реки (изгибается вместе с берегом) и окружная по краю материка.
// Внутри: три улицы с мостов через реку (на z = −38, 38 и 245,4 — продолжения улиц Центра и Нового города),
// диагональный проспект, две сетки улиц, повёрнутые на разные углы, и кривые улочки на юге.
// Все линии пересекаются как есть: точки пересечения становятся перекрёстками, лишние хвосты отрезаются,
// слишком близкие перекрёстки сливаются в один, грани получившегося графа — кварталы любой формы.

// ---------- геометрия ----------
const hyp = Math.hypot;
export function catmull(P, step = 4, closed = false) {
  const n = P.length, out = [], get = (i) => closed ? P[(i + n) % n] : P[Math.max(0, Math.min(n - 1, i))];
  const segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) {
    const a = get(i - 1), b = get(i), c = get(i + 1), d = get(i + 2), L = hyp(c[0] - b[0], c[1] - b[1]), k = Math.max(2, Math.ceil(L / step));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(q => 0.5 * (2 * b[q] + (-a[q] + c[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (-a[q] + 3 * b[q] - 3 * c[q] + d[q]) * t3)));
    }
  }
  if (!closed) out.push(P[n - 1].slice());
  return out;
}
export function area(P) { let A = 0; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; A += a[0] * b[1] - b[0] * a[1]; } return A / 2; }
export function inPoly(P, x, z) {
  let c = false;
  for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[i], b = P[j]; if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) c = !c; }
  return c;
}
export const cumOf = (P) => { const c = [0]; for (let i = 1; i < P.length; i++) c.push(c[i - 1] + hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return c; };
// точка ломаной на расстоянии s
export function atS(P, C, s) {
  let i = 0; while (i < P.length - 2 && C[i + 1] < s) i++;
  const L = C[i + 1] - C[i] || 1, k = Math.max(0, Math.min(1, (s - C[i]) / L));
  return [P[i][0] + (P[i + 1][0] - P[i][0]) * k, P[i][1] + (P[i + 1][1] - P[i][1]) * k];
}
function sub(P, C, s0, s1) { // кусок ломаной от s0 до s1
  const out = [atS(P, C, s0)];
  for (let i = 1; i < P.length - 1; i++) if (C[i] > s0 + 0.05 && C[i] < s1 - 0.05) out.push(P[i].slice());
  out.push(atS(P, C, s1)); return out;
}
export function norm(x, z) { const l = hyp(x, z) || 1; return [x / l, z / l]; }
// сдвиг ломаной влево по ходу (в осях x, z: поворот направления на +90°) на d; closed — замкнутая
export function offsetLine(P, d, closed = false) {
  const n = P.length, out = [];
  for (let i = 0; i < n; i++) {
    const p = P[i];
    const a = closed ? P[(i - 1 + n) % n] : P[Math.max(0, i - 1)], b = closed ? P[(i + 1) % n] : P[Math.min(n - 1, i + 1)];
    const d1 = norm(p[0] - a[0], p[1] - a[1]), d2 = norm(b[0] - p[0], b[1] - p[1]);
    let nx, nz;
    if (!closed && i === 0) { nx = -d2[1]; nz = d2[0]; }
    else if (!closed && i === n - 1) { nx = -d1[1]; nz = d1[0]; }
    else { const m = norm(d1[0] + d2[0], d1[1] + d2[1]), c = Math.max(0.35, d1[0] * m[0] + d1[1] * m[1]); nx = -m[1] / c; nz = m[0] / c; }
    out.push([p[0] + nx * d, p[1] + nz * d]);
  }
  return out;
}
export function segX(a, b, c, d) { // пересечение отрезков ab и cd: [t, u] или null
  const rx = b[0] - a[0], rz = b[1] - a[1], sx = d[0] - c[0], sz = d[1] - c[1], den = rx * sz - rz * sx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c[0] - a[0]) * sz - (c[1] - a[1]) * sx) / den, u = ((c[0] - a[0]) * rz - (c[1] - a[1]) * rx) / den;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? [t, u] : null;
}
function lineX(p, d, q, e) { // пересечение прямых p + t·d и q + u·e: t или null
  const den = d[0] * e[1] - d[1] * e[0]; if (Math.abs(den) < 1e-6) return null;
  return ((q[0] - p[0]) * e[1] - (q[1] - p[1]) * e[0]) / den;
}
// направление ребра от узла внутрь (по точке не ближе 3 м)
export function armDir(pts, fromA) {
  const P = fromA ? pts : pts.slice().reverse(); let k = 1; while (k < P.length - 1 && hyp(P[k][0] - P[0][0], P[k][1] - P[0][1]) < 3) k++;
  return norm(P[k][0] - P[0][0], P[k][1] - P[0][1]);
}
// Перекрёсток под любыми углами. Для плеча i и соседнего по кругу плеча j (угол θ между ними, со стороны без других плеч):
// бордюры (на hw от осей) сходятся на расстоянии (hw_j + hw_i·cosθ)/sinθ вдоль плеча i — это край перекрёстка (box);
// «зебра» начинается там, где кончается тротуар соседней улицы: (hw_j + SW + hw_i·cosθ)/sinθ. Почти прямые продолжения не считаются.
export function junction(arms, SW) {
  arms.sort((a, b) => a.ang - b.ang);
  const n = arms.length;
  for (let i = 0; i < n; i++) {
    const A = arms[i]; let box = 2, cr = 0;
    if (n > 1) for (const [j, side] of [[(i + 1) % n, 1], [(i - 1 + n) % n, -1]]) {
      const B = arms[j];
      const gap = (((B.ang - A.ang) * side) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) || 2 * Math.PI;
      if (gap >= 2.8) continue;
      const s = Math.max(0.25, Math.sin(gap)), c = Math.cos(gap);
      box = Math.max(box, (B.hw + A.hw * c) / s); cr = Math.max(cr, (B.hw + SW + A.hw * c) / s);
    }
    A.box = Math.min(28, box); A.cross = Math.min(34, Math.max(A.box + SW, cr) + 2);
  }
  return arms;
}

// ---------- план ----------
export const WEST = { ring: null, land: null };
export function westPlan(RT, grid, K = {}) {
  const SW = K.SW ?? 4.6, G = K.G ?? 70; // тротуар; шаг сеток
  const nO = K.nO || [-410, -96], sO = K.sO || [-406, 152];
  // кольцо: восток — бульвар вдоль реки, дальше окружная по краю материка
  const ringCP = [[-252, -194], [-258, -150], [-272, -100], [-296, -52], [-306, -2], [-292, 46], [-270, 92], [-268, 140], [-288, 190], [-312, 240],
    [-314, 292], [-300, 338], [-316, 370], [-376, 378], [-440, 376], [-468, 350], [-474, 280], [-472, 180], [-476, 80], [-472, -20], [-468, -120], [-458, -178], [-414, -200], [-336, -204], [-284, -204]];
  let ring = catmull(ringCP, 4, true);
  { // начало кольца — у моста на бульваре Заката (z = 38): там всё равно перекрёсток, и у кольца не будет лишнего узла
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length];
      if (a[0] > -340 && (a[1] - 38) * (b[1] - 38) <= 0 && a[1] !== b[1]) {
        const k = (38 - a[1]) / (b[1] - a[1]), P = [a[0] + (b[0] - a[0]) * k, 38];
        ring = [P, ...ring.slice(i + 1), ...ring.slice(0, i + 1)].filter((q, j) => j === 0 || hyp(q[0] - P[0], q[1] - P[1]) > 0.5); break;
      }
    }
  }
  const ccw = area(ring) > 0;
  const D = K.D ?? 19; // от оси окружной до края суши: полдороги и широкая набережная
  const land = offsetLine(ring, ccw ? -D : D, true);
  const L = [];
  const st = (pts, type, name, o = {}) => L.push({ pts, type, name, ...o });
  st(ring.concat([ring[0]]), 'ave', 'бульвар Залива', { ring: true });
  // улицы с мостов: от узла острова на запад, за окружную (хвост потом срежется)
  for (const [z, type, name, gi] of [[-38, 'st', 'ул. Лимонная', grid[0]], [38, 'ave', 'бульвар Заката', grid[1]], [245.4, 'ave', 'проспект Навои', grid[2]]])
    st([[-150, z], [-500, z]], type, name, { bridge: true, anchor: gi });
  // подъезды за протоками (этап 10.5): от узла снаружи (порт, аэропорт) прямо к кольцу; внутри кольца хвост срежется
  for (const sp of K.spurs || []) st([[sp.x, sp.z], [sp.x, sp.z < 0 ? -120 : 300]], 'st', sp.name, { spur: true, anchor: sp.anchor });
  // северная сетка повёрнута на 17° (вдоль бульвара и поперёк него), южная средняя — на −16°: «ёлочка»
  const rot = (deg) => { const a = deg * Math.PI / 180; return [Math.cos(a), Math.sin(a)]; };
  const lines = (O, ang, ka, kb, len, zone, names) => {
    const u = rot(ang), v = [-u[1], u[0]];
    for (const k of ka) { const c = [O[0] + v[0] * k * G, O[1] + v[1] * k * G]; st([[c[0] - u[0] * len, c[1] - u[1] * len], [c[0] + u[0] * len, c[1] + u[1] * len]], 'st', names[0], { zone }); }
    for (const k of kb) { const c = [O[0] + u[0] * k * G, O[1] + u[1] * k * G]; st([[c[0] - v[0] * len, c[1] - v[1] * len], [c[0] + v[0] * len, c[1] + v[1] * len]], 'st', names[1], { zone }); }
    return { u, v };
  };
  lines(nO, K.nT ?? 17, K.nA || [-3, -2, -1, 0, 1, 2, 3], K.nB || [-3, -2, -1, 0, 1, 2, 3], 400, 'N', ['ул. Манго', 'ул. Гуавы']);
  // южная средняя сетка: повёрнута на −16°, между бульваром Заката и проспектом Навои
  lines(sO, K.sT ?? -16, K.sA || [-3, -2, -1, 0, 1, 2, 3], K.sB || [-3, -2, -1, 0, 1, 2, 3], 400, 'M', ['ул. Папайи', 'ул. Ананасов']);
  // кривые улочки на юге
  st(catmull([[-334, 232], [-336, 270], [-368, 306], [-418, 330], [-452, 372], [-460, 392]], 3), 'st', 'ул. Ракушек', { zone: 'S' });
  st(catmull([[-420, 232], [-400, 268], [-352, 300], [-318, 336], [-300, 392]], 3), 'st', 'ул. Кораллов', { zone: 'S' });

  // ---------- пересечения ----------
  for (const l of L) l.cum = cumOf(l.pts);
  const cuts = L.map(() => []);
  for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
    const A = L[i], B = L[j];
    for (let a = 0; a < A.pts.length - 1; a++) {
      const p = A.pts[a], q = A.pts[a + 1], ax0 = Math.min(p[0], q[0]), ax1 = Math.max(p[0], q[0]), az0 = Math.min(p[1], q[1]), az1 = Math.max(p[1], q[1]);
      for (let b = 0; b < B.pts.length - 1; b++) {
        const r = B.pts[b], s = B.pts[b + 1];
        if (Math.max(r[0], s[0]) < ax0 || Math.min(r[0], s[0]) > ax1 || Math.max(r[1], s[1]) < az0 || Math.min(r[1], s[1]) > az1) continue;
        const x = segX(p, q, r, s); if (!x) continue;
        const P = [p[0] + (q[0] - p[0]) * x[0], p[1] + (q[1] - p[1]) * x[0]];
        if (!A.ring && !B.ring && !inPoly(ring, P[0], P[1])) continue; // за кольцом (над водой) пересечения не нужны
        cuts[i].push({ s: A.cum[a] + hyp(q[0] - p[0], q[1] - p[1]) * x[0], P }); cuts[j].push({ s: B.cum[b] + hyp(s[0] - r[0], s[1] - r[1]) * x[1], P });
      }
    }
  }
  const nodes = [];
  const nodeAt = (P) => { for (const n of nodes) if (hyp(n.x - P[0], n.z - P[1]) < 2.0) return n; const n = { id: nodes.length, x: P[0], z: P[1] }; nodes.push(n); return n; };
  let pieces = [];
  L.forEach((l, i) => {
    const c = cuts[i].sort((a, b) => a.s - b.s), len = l.cum[l.cum.length - 1];
    const marks = [{ s: 0, P: l.pts[0] }, ...c, { s: len, P: l.pts[l.pts.length - 1] }];
    for (let k = 0; k < marks.length - 1; k++) {
      const m0 = marks[k], m1 = marks[k + 1]; if (m1.s - m0.s < 0.5) continue;
      const a = nodeAt(m0.P), b = nodeAt(m1.P); if (a === b) continue;
      if (k === 0 && l.anchor !== undefined) a.anchor = l.anchor;
      pieces.push({ a: a.id, b: b.id, s0: m0.s, s1: m1.s, type: l.type, name: l.name, line: l, ring: !!l.ring });
    }
  });
  const ptsOf = (p) => { const P = sub(p.line.pts, p.line.cum, p.s0, p.s1); P[0] = [nodes[p.a].x, nodes[p.a].z]; P[P.length - 1] = [nodes[p.b].x, nodes[p.b].z]; return P; };
  // что оставить: улицы сеток — только в своей полосе; всё, кроме мостов, — внутри кольца
  const inRing = (P) => inPoly(ring, P[0], P[1]);
  const mid = (p) => atS(p.line.pts, p.line.cum, (p.s0 + p.s1) / 2);
  pieces = pieces.filter(p => {
    if (p.ring) return true;
    const M = mid(p), zone = p.line.zone;
    if (p.line.bridge && !inRing(M)) return M[0] > -300; // мост: от острова до бульвара (за окружной — хвост)
    if (p.line.spur) return !inRing(M); // подъезд: только снаружи кольца
    if (!inRing(M)) return false;
    if (zone === 'N') return M[1] < (K.nZ ?? -38) - 2;
    if (zone === 'M') return M[1] > 38 + 2 && M[1] < 245.4 - 2;
    if (zone === 'S') return M[1] > 245.4 + 2;
    return true;
  });
  for (const p of pieces) if (p.line.bridge && !inRing(mid(p))) { p.bridge = true; nodes[p.b].fixed = true; }
  for (const p of pieces) if (p.line.spur) { p.spur = true; nodes[p.b].fixed = true; }
  for (const n of nodes) if (n.anchor !== undefined) n.fixed = true;
  // хвосты: куски, которые кончаются ни с чем не соединённым концом
  for (let guard = 0; guard < 60; guard++) {
    const deg = new Map(); for (const p of pieces) for (const k of [p.a, p.b]) deg.set(k, (deg.get(k) || 0) + 1);
    const before = pieces.length;
    pieces = pieces.filter(p => !([p.a, p.b].some(k => deg.get(k) === 1 && nodes[k].anchor === undefined)));
    if (pieces.length === before) break;
  }
  // склейка: два куска одной линии в узле без других дорог — один кусок
  const glue = () => {
    for (let guard = 0; guard < 400; guard++) {
      const at = new Map(); for (const p of pieces) for (const k of [p.a, p.b]) { if (!at.has(k)) at.set(k, []); at.get(k).push(p); }
      let done = true;
      for (const [k, ps] of at) {
        if (ps.length !== 2 || nodes[k].fixed || ps[0].line !== ps[1].line || ps[0].bridge || ps[1].bridge || ps[0].spur || ps[1].spur) continue;
        const [p, q] = ps[0].s0 < ps[1].s0 ? ps : [ps[1], ps[0]];
        if (p.b !== k || q.a !== k) continue; // стык замкнутого кольца через начало линии остаётся узлом
        pieces = pieces.filter(x => x !== p && x !== q);
        pieces.push({ ...p, b: q.b, s1: q.s1 });
        done = false; break;
      }
      if (done) break;
    }
  };
  glue();
  // перекрёстки, стоящие слишком близко (между ними должна встать машина, не задевая ни один из них) или под слишком острым углом: улица-«виновница» убирается,
  // соседние кварталы сливаются в один (форма у них любая). Главные дороги (кольцо, проспекты, мосты) остаются.
  const lenOf = (p) => { const P = ptsOf(p); let l = 0; for (let i = 1; i < P.length; i++) l += hyp(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]); return l; };
  const minor = (p) => !p.ring && !p.bridge && !p.spur && p.type === 'st';
  let removed = 0;
  for (let guard = 0; guard < 120; guard++) {
    const at = new Map();
    pieces.forEach((p, id) => { p.id = id; const P = ptsOf(p); for (const [k, fa] of [[p.a, true], [p.b, false]]) { if (!at.has(k)) at.set(k, []); const d = armDir(P, fa); at.get(k).push({ p, fa, ang: Math.atan2(d[1], d[0]), hw: RT[p.type].hw }); } });
    const B = new Map(); let kill = null;
    for (const arms of at.values()) {
      junction(arms, SW); for (const a of arms) B.set(a.p.id + (a.fa ? 'a' : 'b'), a.box);
      // острый клин между соседними плечами
      for (let i = 0; i < arms.length && !kill && arms.length > 2; i++) {
        const a = arms[i], b = arms[(i + 1) % arms.length], gap = ((b.ang - a.ang) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI);
        if (gap < (K.sharp ?? 0.56)) kill = minor(a.p) ? (minor(b.p) && lenOf(b.p) < lenOf(a.p) ? b.p : a.p) : minor(b.p) ? b.p : null;
      }
    }
    if (!kill) {
      let wv = 0;
      for (const p of pieces) {
        if (p.bridge || p.spur) continue; const v = lenOf(p) - B.get(p.id + 'a') - B.get(p.id + 'b') - (K.gap ?? 13); if (v >= wv) continue;
        let c = minor(p) ? p : null;
        if (!c) for (const k of [p.a, p.b]) for (const a of at.get(k)) if (a.p !== p && minor(a.p) && (!c || lenOf(a.p) < lenOf(c))) c = a.p;
        if (c) { wv = v; kill = c; }
      }
    }
    if (!kill) break;
    pieces = pieces.filter(q => q !== kill); removed++;
    for (let g2 = 0; g2 < 60; g2++) { // тупики, что остались после удаления
      const deg = new Map(); for (const p of pieces) for (const k of [p.a, p.b]) deg.set(k, (deg.get(k) || 0) + 1);
      const before = pieces.length; pieces = pieces.filter(p => !([p.a, p.b].some(k => deg.get(k) === 1 && nodes[k].anchor === undefined))); if (pieces.length === before) break;
    }
    glue();
  }
  const merges = removed;
  // нумерация узлов заново (только используемые)
  const used = new Map(), N = [];
  for (const p of pieces) for (const k of [p.a, p.b]) if (!used.has(k)) { used.set(k, N.length); const n = nodes[k]; N.push({ id: N.length, x: n.x, z: n.z, anchor: n.anchor, fixed: !!n.fixed, out: [] }); }
  const E = pieces.map((p, i) => {
    const e = { id: i, a: used.get(p.a), b: used.get(p.b), pts: ptsOf(p), type: p.type, name: p.name, ring: p.ring, bridge: !!p.bridge, spur: !!p.spur, hw: RT[p.type].hw };
    N[e.a].out.push(i); N[e.b].out.push(i); return e;
  });
  // плечи перекрёстков: размеры и порядок по кругу
  for (const n of N) {
    n.arms = junction(n.out.map(i => { const e = E[i], d = armDir(e.pts, e.a === n.id); return { e: i, fa: e.a === n.id, ang: Math.atan2(d[1], d[0]), d, hw: e.hw }; }), SW);
    n.r = Math.max(...n.arms.map(a => a.box));
  }

  // ---------- грани: кварталы ----------
  const usedHE = new Set(), faces = [];
  for (const e of E) for (const fwd of [true, false]) {
    const key0 = e.id * 2 + (fwd ? 0 : 1); if (usedHE.has(key0)) continue;
    const runs = []; let ce = e, f = fwd, ok = true;
    for (let guard = 0; guard < 400; guard++) {
      const key = ce.id * 2 + (f ? 0 : 1); if (usedHE.has(key)) { ok = key === key0; break; }
      usedHE.add(key); runs.push({ e: ce, fwd: f });
      const v = f ? ce.b : ce.a, list = N[v].arms, idx = list.findIndex(o => o.e === ce.id && o.fa === !f);
      const nx = list[(idx - 1 + list.length) % list.length]; f = nx.fa; ce = E[nx.e];
    }
    if (!ok || runs.length < 2) continue;
    const poly = []; for (const r of runs) { const P = r.fwd ? r.e.pts : r.e.pts.slice().reverse(); for (let k = 0; k < P.length - 1; k++) poly.push(P[k]); }
    faces.push({ runs, poly, A: area(poly) });
  }
  const outer = faces.reduce((m, f) => Math.abs(f.A) > Math.abs(m.A) ? f : m, faces[0]);
  const blocks = faces.filter(f => f !== outer && Math.sign(f.A) !== Math.sign(outer.A) && !f.runs.some(r => r.e.bridge || r.e.spur));
  for (const b of blocks) Object.assign(b, blockShape(b, SW));
  WEST.ring = ring; WEST.land = land; WEST.ccw = ccw;
  return { ring, land, ccw, nodes: N, edges: E, blocks, D, merges };
}

// ---------- контуры квартала ----------
// Бордюр — оси улиц по кругу квартала, сдвинутые внутрь на полширины каждой улицы и сведённые в углах; углы скруглены.
// Участок под дома — то же со сдвигом на полширины + тротуар, углы острые.
function runOffset(face, extra, fillet) {
  const sgn = face.A > 0 ? 1 : -1; // внутренность — слева по обходу, если обход против часовой (в осях x, z)
  const parts = face.runs.map(r => { const P = r.fwd ? r.e.pts : r.e.pts.slice().reverse(); return offsetLine(P, sgn * (r.e.hw + extra)); });
  for (let i = 0; i < parts.length; i++) {
    const A = parts[i], B = parts[(i + 1) % parts.length];
    // где сходятся: пересечение концов кусков (до 40 м назад и вперёд), иначе — продолжения крайних отрезков
    let hit = null;
    const cA = cumOf(A.slice().reverse()), cB = cumOf(B);
    for (let a = A.length - 1; a > 0 && !hit && cA[A.length - 1 - a] < 40; a--) for (let b = 0; b < B.length - 1 && cB[b] < 40; b++) {
      const x = segX(A[a - 1], A[a], B[b], B[b + 1]); if (x) { hit = { a, b, P: [A[a - 1][0] + (A[a][0] - A[a - 1][0]) * x[0], A[a - 1][1] + (A[a][1] - A[a - 1][1]) * x[0]] }; break; }
    }
    if (!hit) {
      const p = A[A.length - 1], d = norm(p[0] - A[A.length - 2][0], p[1] - A[A.length - 2][1]), q = B[0], e = norm(B[1][0] - q[0], B[1][1] - q[1]);
      const t = lineX(p, d, q, e);
      const P = t !== null && Math.abs(t) < 30 ? [p[0] + d[0] * t, p[1] + d[1] * t] : [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      hit = { a: A.length, b: 0, P, ext: true };
    }
    A.cutEnd = hit; B.cutStart = hit;
  }
  const out = [];
  for (const P of parts) {
    const s = P.cutStart, e = P.cutEnd;
    out.push({ P: s.P.slice(), corner: true });
    for (let k = s.b + 1; k <= e.a - 1; k++) out.push({ P: P[k].slice() });
  }
  const pts = []; for (const o of out) { const l = pts[pts.length - 1]; if (!l || hyp(o.P[0] - l.P[0], o.P[1] - l.P[1]) > 0.3) pts.push(o); }
  if (pts.length > 2 && hyp(pts[0].P[0] - pts[pts.length - 1].P[0], pts[0].P[1] - pts[pts.length - 1].P[1]) < 0.3) pts.pop();
  if (!fillet) return pts.map(o => o.P);
  // скругление выпуклых углов
  const res = [];
  for (let i = 0; i < pts.length; i++) {
    const o = pts[i]; if (!o.corner) { res.push(o.P); continue; }
    const pv = pts[(i - 1 + pts.length) % pts.length].P, nx = pts[(i + 1) % pts.length].P, p = o.P;
    const d1 = norm(p[0] - pv[0], p[1] - pv[1]), d2 = norm(nx[0] - p[0], nx[1] - p[1]), cr = (d1[0] * d2[1] - d1[1] * d2[0]) * sgn;
    const turn = Math.acos(Math.max(-1, Math.min(1, d1[0] * d2[0] + d1[1] * d2[1])));
    if (cr <= 0 || turn < 0.15) { res.push(p); continue; }
    const l1 = hyp(p[0] - pv[0], p[1] - pv[1]), l2 = hyp(nx[0] - p[0], nx[1] - p[1]);
    let r = fillet, t = r * Math.tan(turn / 2); const tm = Math.min(l1, l2) * 0.45; if (t > tm) { t = tm; r = t / Math.tan(turn / 2); }
    const a = [p[0] - d1[0] * t, p[1] - d1[1] * t], b = [p[0] + d2[0] * t, p[1] + d2[1] * t];
    const nrm = [-d1[1] * sgn, d1[0] * sgn], c = [a[0] + nrm[0] * r, a[1] + nrm[1] * r];
    const a0 = Math.atan2(a[1] - c[1], a[0] - c[0]), a1 = Math.atan2(b[1] - c[1], b[0] - c[0]);
    let da = a1 - a0; while (da > Math.PI) da -= 2 * Math.PI; while (da < -Math.PI) da += 2 * Math.PI;
    const k = Math.max(2, Math.ceil(Math.abs(da) / 0.2));
    for (let j = 0; j <= k; j++) { const t2 = a0 + da * j / k; res.push([c[0] + r * Math.cos(t2), c[1] + r * Math.sin(t2)]); }
  }
  return res;
}
// простой (без самопересечений) многоугольник
export function simple(P) {
  const n = P.length; if (n < 3) return false;
  for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
    if (i === 0 && j === n - 1) continue;
    if (segX(P[i], P[(i + 1) % n], P[j], P[(j + 1) % n])) return false;
  }
  return true;
}
export function blockShape(face, SW, dbg) {
  const sgn = face.A > 0 ? 1 : -1;
  let curb = runOffset(face, 0, 3.2), lot = runOffset(face, SW, 0);
  const okCurb = curb.length > 2 && simple(curb) && area(curb) * sgn > 30;
  if (dbg) dbg.push({ curb, lot, cs: curb.length > 2 && simple(curb), ca: area(curb) * sgn, ls: lot.length > 2 && simple(lot), la: area(lot) * sgn, lin: lot.every(p => inPoly(curb, p[0], p[1])) });
  const okLot = okCurb && lot.length > 2 && simple(lot) && area(lot) * sgn > 120 && lot.every(p => inPoly(curb, p[0], p[1]));
  if (!okCurb) curb = null;
  if (!okLot) lot = null;
  // обход против часовой (в осях x, z: площадь > 0)
  if (sgn < 0) { if (curb) curb.reverse(); if (lot) lot.reverse(); }
  return { curb, lot, plaza: !!curb && !lot };
}
