// Карта Пальма-Бэй: три острова, сетка дорог, кварталы, точки посадки и высадки, граф дорог.
import { westPlan, inPoly, offsetLine, armDir, junction } from './west.js';
export const SW = 4.6;      // тротуар
export const PW = 6.0;      // набережная
export const BW = 3.4;      // тротуар на мосту
export const CURB = 0.14;
export const WATER_Y = -1.9;
// fwy — шоссе (этап 10.2): по две полосы в каждую сторону, между ними разделитель шириной med × 2
export const RT = { ave: { hw: 6.4, lanes: 2, lw: 3.2 }, st: { hw: 3.7, lanes: 1, lw: 3.7 }, fwy: { hw: 7.8, lanes: 2, lw: 3.3, med: 0.5 } };

export const VX = [-150, -75, 0, 75, 150, 214, 288, 362];
export const VT = ['st', 'st', 'ave', 'st', 'st', 'st', 'st', 'st'];
// ряды 4…6 — Новый город (этап 9.2): к югу от центра, за каналом Анхор
export const HZ = [-114, -38, 38, 114, 169.4, 245.4, 321.4];
export const HT = ['st', 'st', 'ave', 'st', 'st', 'ave', 'st'];
export const VNAME = ['Западная набережная', 'ул. Коралловая', 'Океан-драйв', 'ул. Мятная', 'Канальная наб.', 'Портовая наб.', 'ул. Рио', 'Пляжный променад'];
export const HNAME = ['Северная набережная', 'ул. Лимонная', 'бульвар Заката', 'Южная набережная', 'наб. Анхора', 'проспект Навои', 'наб. Бозсу'];

const vhw = i => RT[VT[i]].hw, hhw = j => RT[HT[j]].hw;
export const vWest = i => (i === 0 || i === 5) ? PW : SW;
export const vEast = i => (i === 4 || i === 7) ? PW : SW;
export const hNorth = j => (j === 0 || j === 4) ? PW : SW;
export const hSouth = j => (j === 3 || j === 6) ? PW : SW;

// острова: столбцы улиц i0…i1 и ряды j0…j1; суша — до края набережных
export const ISLANDS = [{ id: 'M', i0: 0, i1: 4, j0: 0, j1: 3 }, { id: 'E', i0: 5, i1: 7, j0: 0, j1: 3 }, { id: 'S', i0: 0, i1: 4, j0: 4, j1: 6 }];
for (const I of ISLANDS) Object.assign(I, { x0: VX[I.i0] - vhw(I.i0) - PW, x1: VX[I.i1] + vhw(I.i1) + PW, z0: HZ[I.j0] - hhw(I.j0) - PW, z1: HZ[I.j1] + hhw(I.j1) + PW });
export const islandOf = (i, j) => ISLANDS.find(I => i >= I.i0 && i <= I.i1 && j >= I.j0 && j <= I.j1) || null;
export const Z0 = HZ[0] - hhw(0) - PW, Z1 = HZ[3] + hhw(3) + PW;           // берега центра и восточного острова по z
export const MAIN = ISLANDS[0], EAST = ISLANDS[1], SOUTH = ISLANDS[2];
export const CANAL = { x0: MAIN.x1, x1: EAST.x0 };
export const BRIDGES = [
  { j: 1, z: HZ[1], hw: hhw(1), half: hhw(1) + BW, kind: 'stone' },
  { j: 2, z: HZ[2], hw: hhw(2), half: hhw(2) + BW, kind: 'truss' },
];
// канал Анхор между центром и Новым городом и три моста через него — по улицам 1…3 (Океан-драйв — посередине)
export const ANHOR = { x0: SOUTH.x0, x1: SOUTH.x1, z0: MAIN.z1, z1: SOUTH.z0 };
export const VBRIDGES = [1, 2, 3].map(i => ({ i, x: VX[i], hw: vhw(i), half: vhw(i) + BW, kind: i === 2 ? 'arch' : 'stone' }));
export const BEACH = { x0: EAST.x1, x1: EAST.x1 + 26, z0: Z0 + 6, z1: Z1 - 6 };
export const BOUNDS = { x0: -640, x1: 470, z0: -390, z1: 600 }; // с Западным берегом (этап 10.3), портом и аэропортом (10.5)

const sameIsland = (a, b) => (a <= 4) === (b <= 4);

// ---------- узлы и рёбра ----------
// узлы центра и восточного острова — с прежними номерами (i * 4 + j), узлы Нового города — после них
export const nodes = [];
export const edges = [];
const NODE = new Map();
const addNode = (i, j) => { const n = { id: nodes.length, i, j, x: VX[i], z: HZ[j], bx: vhw(i), bz: hhw(j), out: [] }; nodes.push(n); NODE.set(i * 16 + j, n); };
for (let i = 0; i < 8; i++) for (let j = 0; j < 4; j++) addNode(i, j);
for (let i = SOUTH.i0; i <= SOUTH.i1; i++) for (let j = SOUTH.j0; j <= SOUTH.j1; j++) addNode(i, j);
export const nodeAt = (i, j) => NODE.get(i * 16 + j);
// Ребро — ломаная pts от узла a к узлу b (у улиц сетки — две точки). На концах ребро всегда идёт вдоль одной из осей:
// da — направление от узла a внутрь ребра, db — от узла b; поэтому перекрёстки остаются прямоугольными.
// cost — «цена» ребра для маршрутов: по шоссе ехать быстрее, и метр там стоит меньше.
function addEdge(a, b, type, kind, o = {}) {
  const dx = Math.sign(b.x - a.x), dz = Math.sign(b.z - a.z);
  const e = { id: edges.length, a: a.id, b: b.id, type, kind, hw: RT[type].hw, lanes: RT[type].lanes, lw: RT[type].lw, med: RT[type].med || 0, dx, dz, len: Math.hypot(b.x - a.x, b.z - a.z), ...o };
  if (!e.pts) e.pts = [[a.x, a.z], [b.x, b.z]];
  const axis = (p, q) => { const ux = q[0] - p[0], uz = q[1] - p[1]; return Math.abs(ux) >= Math.abs(uz) ? [Math.sign(ux), 0] : [0, Math.sign(uz)]; };
  e.da = axis(e.pts[0], e.pts[1]); e.db = axis(e.pts[e.pts.length - 1], e.pts[e.pts.length - 2]);
  if (e.gen) { e.da = armDir(e.pts, true); e.db = armDir(e.pts, false); e.dx = e.da[0]; e.dz = e.da[1]; } // улицы Западного берега идут под любыми углами
  e.cum = [0]; for (let i = 1; i < e.pts.length; i++) e.cum.push(e.cum[i - 1] + Math.hypot(e.pts[i][0] - e.pts[i - 1][0], e.pts[i][1] - e.pts[i - 1][1]));
  e.len = e.cum[e.cum.length - 1]; e.cost = e.len * (type === 'fwy' ? 0.72 : 1);
  if (e.pts.length > 2) { e.dx = e.da[0]; e.dz = e.da[1]; }
  edges.push(e); a.out.push(e.id); b.out.push(e.id);
  return e;
}
for (let i = 0; i < 8; i++) for (let j = 0; j < 3; j++) addEdge(nodeAt(i, j), nodeAt(i, j + 1), VT[i], 'v', { vi: i });
for (let j = 0; j < 4; j++) for (let i = 0; i < 7; i++) {
  if (!sameIsland(i, i + 1) && (j === 0 || j === 3)) continue;
  addEdge(nodeAt(i, j), nodeAt(i + 1, j), HT[j], 'h', { hj: j, bridge: !sameIsland(i, i + 1) });
}
// Новый город: мосты через Анхор, улицы вдоль и поперёк
for (const B of VBRIDGES) B.edge = addEdge(nodeAt(B.i, 3), nodeAt(B.i, 4), VT[B.i], 'v', { vi: B.i, bridge: true }).id;
for (let i = SOUTH.i0; i <= SOUTH.i1; i++) for (let j = SOUTH.j0; j < SOUTH.j1; j++) addEdge(nodeAt(i, j), nodeAt(i, j + 1), VT[i], 'v', { vi: i });
for (let j = SOUTH.j0; j <= SOUTH.j1; j++) for (let i = SOUTH.i0; i < SOUTH.i1; i++) addEdge(nodeAt(i, j), nodeAt(i + 1, j), HT[j], 'h', { hj: j });

// ---------- Приморское шоссе (этап 10.2) ----------
// Шоссе над морем огибает острова с севера, востока и юга: от угла центра у Северной набережной до угла Нового города
// у набережной Бозсу. Изгибы — дуги и плавные волны; в узлах (съездах) шоссе идёт вдоль оси, поэтому перекрёстки прямоугольные.
// Съезды — короткие улицы с углов островов. Узлы шоссе стоят над водой (sea): там нет тротуаров и переходов.
function lineP(a, b) { return [a, b]; }
function arcP(cx, cz, r, a0, a1, step = 2.5) { const n = Math.max(2, Math.ceil(Math.abs(a1 - a0) * r / step)), o = []; for (let i = 0; i <= n; i++) { const t = a0 + (a1 - a0) * i / n; o.push([cx + r * Math.cos(t), cz + r * Math.sin(t)]); } return o; }
// волна поперёк хода: от x0 до x1 по оси x (или z), смещение amp·sin²(πt); у концов — прямые куски по 12 м
function bowP(u0, u1, base, amp, alongX, step = 3) {
  const s = Math.sign(u1 - u0), a = u0 + s * 12, b = u1 - s * 12, n = Math.max(2, Math.ceil(Math.abs(b - a) / step)), o = [];
  const at = (u, w) => alongX ? [u, w] : [w, u];
  o.push(at(u0, base));
  for (let i = 0; i <= n; i++) { const u = a + (b - a) * i / n, t = (u - a) / (b - a); o.push(at(u, base + amp * Math.sin(Math.PI * t) ** 2)); }
  o.push(at(u1, base)); return o;
}
// S-образный переход по z от z0 к z1, пока x идёт от x0 к x1 (плавный: у концов вдоль оси x)
function sZP(x0, x1, z0, z1, step = 3) {
  const s = Math.sign(x1 - x0), a = x0 + s * 12, b = x1 - s * 12, n = Math.max(2, Math.ceil(Math.abs(b - a) / step)), o = [[x0, z0]];
  for (let i = 0; i <= n; i++) { const t = i / n, k = t * t * (3 - 2 * t); o.push([a + (b - a) * t, z0 + (z1 - z0) * k]); }
  o.push([x1, z1]); return o;
}
function chain(...parts) { const o = []; for (const p of parts) for (const q of p) { const l = o[o.length - 1]; if (!l || Math.hypot(q[0] - l[0], q[1] - l[1]) > 0.05) o.push(q); } return o; }
const D2R = Math.PI / 180;
export const HWY = { nodes: [], edges: [], ramps: [] };
{
  const sea = (x, z, bx, bz, name) => { const n = { id: nodes.length, i: -1, j: -1, x, z, bx, bz, out: [], sea: true, name }; nodes.push(n); HWY.nodes.push(n); return n; };
  const F = RT.fwy.hw, Rw = RT.st.hw;
  const W1 = sea(-150, -172, Rw, F, 'W1'), N1 = sea(150, -172, Rw, F, 'N1'), N2 = sea(362, -184, Rw, F, 'N2'), S1 = sea(362, 176, Rw, F, 'S1'), E1 = sea(200, 321.4, F, Rw, 'E1'), W2 = sea(-150, 372, Rw, F, 'W2');
  const fw = (a, b, pts, name) => { const e = addEdge(a, b, 'fwy', 'c', { pts, hwy: true, sea: true, name }); HWY.edges.push(e); return e; };
  fw(W1, N1, bowP(-150, 150, -172, -9, true), 'север');
  fw(N1, N2, sZP(150, 362, -172, -184), 'север-маяк');
  fw(N2, S1, chain(lineP([362, -184], [402, -184]), arcP(402, -144, 40, -90 * D2R, 0), bowP(-144, 136, 442, 8, false), arcP(402, 136, 40, 0, 90 * D2R), lineP([402, 176], [362, 176])), 'восток');
  fw(S1, E1, chain(lineP([362, 176], [262, 176]), arcP(262, 238, 62, -90 * D2R, -180 * D2R), lineP([200, 238], [200, 321.4])), 'юго-восток');
  fw(E1, W2, chain(lineP([200, 321.4], [200, 337]), arcP(165, 337, 35, 0, 90 * D2R), bowP(165, -150, 372, 8, true)), 'юг');
  // съезды: с углов островов к шоссе
  const ramp = (a, b, name) => { const e = addEdge(a, b, 'st', a.x === b.x ? 'v' : 'h', { hwy: true, ramp: true, name }); HWY.ramps.push(e); return e; };
  ramp(nodeAt(0, 0), W1, 'съезд у Северной набережной');
  ramp(nodeAt(4, 0), N1, 'съезд у канала');
  ramp(nodeAt(7, 0), N2, 'съезд у маяка');
  ramp(nodeAt(7, 3), S1, 'съезд у пляжа');
  ramp(nodeAt(4, 6), E1, 'съезд к Новому городу');
  ramp(nodeAt(0, 6), W2, 'съезд у базара');
}
// ---------- Западный берег (этап 10.3) ----------
// Материк за рекой: план строит west.js (бульвар вдоль реки и окружная кольцом, сетки под разными углами, кривые улочки,
// кварталы любой формы). Его узлы — перекрёстки под любыми углами (gen): у каждого плеча свой размер перекрёстка (back)
// и своё место «зебры» (cross). Три моста продолжают ул. Лимонную, бульвар Заката и проспект Навои.
export const DECKS = []; // рёбра на высоте: эстакада и петли
// эстакада (этап 10.4): проходит над рекой по x = vx на высоте H; развязка с мостом бульвара Заката — узел BX на мосту в x = bx
export const VIA = { vx: -182, H: 8, bx: -206, bz: 38, R: 20, BX: null, nodes: [], edges: [], loops: [] };
// порт и аэропорт (этап 10.5): за протоками к северу и к югу от Западного берега; подъезды от кольца берега — к узлам PN и AN
export const PORT = { x0: -470, x1: -290, z0: -352, z1: -262, PN: null, nodes: [], edges: [] };
export const AIR = { x0: -600, x1: -250, z0: 432, z1: 578, AN: null, nodes: [], edges: [], curbZ: 450 };
export const SPURS = [];
const genNode = (x, z, name, o = {}) => { const n = { id: nodes.length, i: -2, j: -2, x, z, out: [], gen: true, r: 4, bx: 4, bz: 4, back: {}, cross: {}, name, ...o }; nodes.push(n); return n; };
PORT.PN = genNode(-340, -282, 'PN'); AIR.AN = genNode(-380, AIR.curbZ, 'AN');
// контора порта и кафе — севернее Причальной улицы, лицом к ней (остановки в городе — у северной стороны улиц: дом за ними не заслоняет);
// терминал аэропорта отодвинут от бордюра площадью: его крыша не закрывает остановку
PORT.office = { x0: -333, x1: -293, z1: PORT.PN.z - RT.st.hw - SW, z0: PORT.PN.z - RT.st.hw - SW - 15.5 }; AIR.termZ = AIR.curbZ + 20; // глубина участка конторы — под её модель (этап 10.6)
export const WB = westPlan(RT, [nodeAt(0, 1).id, nodeAt(0, 2).id, nodeAt(0, 5).id], { SW, spurs: [{ x: PORT.PN.x, z: PORT.PN.z, anchor: PORT.PN.id, name: 'Портовая ул.' }, { x: AIR.AN.x, z: AIR.AN.z, anchor: AIR.AN.id, name: 'ул. Аэропорт' }] });
export const WBRIDGES = [];
export const WBX = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity }; // рамка суши Западного берега
{
  const map = WB.nodes.map(n => {
    if (n.anchor !== undefined) return nodes[n.anchor];
    const g = { id: nodes.length, i: -2, j: -2, x: n.x, z: n.z, out: [], gen: true, r: n.r, bx: n.r, bz: n.r, back: {}, cross: {} };
    nodes.push(g); return g;
  });
  for (const w of WB.edges) {
    const a = map[w.a], b = map[w.b], o = { pts: w.pts.map(p => p.slice()), wb: true, name: w.name, ring: w.ring };
    if (w.bridge) { o.bridge = true; o.hj = (a.gen ? b : a).j; } else o.gen = true;
    if (w.spur) o.spur = true;
    if (w.bridge && Math.abs(w.pts[0][1] - VIA.bz) < 1) { // мост бульвара Заката: посреди реки — узел развязки с эстакадой (этап 10.4)
      const isl = a.gen ? b : a, ring = a.gen ? a : b, z = VIA.bz;
      const BX = VIA.BX = { id: nodes.length, i: -1, j: -1, x: VIA.bx, z, bx: RT.st.hw, bz: RT[w.type].hw, out: [], sea: true, name: 'BX', y: 0 };
      nodes.push(BX);
      w.gid0 = addEdge(isl, BX, w.type, 'h', { ...o, pts: [[isl.x, z], [BX.x, z]] }).id;
      w.gid = addEdge(BX, ring, w.type, 'h', { ...o, pts: [[BX.x, z], [ring.x, ring.z]] }).id;
      continue;
    }
    w.gid = addEdge(a, b, w.type, w.bridge ? 'h' : 'g', o).id;
  }
  WB.nodes.forEach((n, k) => { const g = map[k]; if (!g.gen || g === PORT.PN || g === AIR.AN) return; for (const A of n.arms) { const gid = WB.edges[A.e].gid; g.back[gid] = A.box; g.cross[gid] = A.cross; } }); // у PN и AN плечи досчитаем, когда будут все дороги
  for (const p of WB.land) { WBX.x0 = Math.min(WBX.x0, p[0]); WBX.x1 = Math.max(WBX.x1, p[0]); WBX.z0 = Math.min(WBX.z0, p[1]); WBX.z1 = Math.max(WBX.z1, p[1]); }
  // внешний бордюр кольца: за ним до воды — набережная
  WB.ringCurb = offsetLine(WB.ring, WB.ccw ? -RT.ave.hw : RT.ave.hw, true);
  for (const w of WB.edges) if (w.bridge && !w.spur) {
    const e = edges[w.gid0 ?? w.gid], z = w.pts[0][1];
    // где мост выходит на сушу Западного берега: самая восточная точка края суши на этой линии
    const L = WB.land, xe = (zz) => { let x = -Infinity; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length]; if ((a[1] - zz) * (b[1] - zz) <= 0 && a[1] !== b[1]) x = Math.max(x, a[0] + (b[0] - a[0]) * (zz - a[1]) / (b[1] - a[1])); } return x; };
    const x0 = Math.min(xe(z - e.hw - BW), xe(z), xe(z + e.hw + BW)); // край суши идёт наискось: мост начинается от самой западной его точки
    WBRIDGES.push({ z, hw: e.hw, half: e.hw + BW, x0, x1: VX[0] - RT.st.hw, xs: VX[0] - RT.st.hw - PW, edge: e.id, j: e.hj, kind: 'stone' });
  }
  for (const b of WB.blocks) { const P = b.curb || b.poly; b.bb = [Math.min(...P.map(p => p[0])), Math.min(...P.map(p => p[1])), Math.max(...P.map(p => p[0])), Math.max(...P.map(p => p[1]))]; }
}
// ---------- порт и аэропорт: свои дороги, мостики-подъезды ----------
{
  const road = (a, b, type, name) => { const e = addEdge(a, b, type, 'g', { pts: [[a.x, a.z], [b.x, b.z]], gen: true, name, far: true }); return e; };
  // порт: вдоль южного края — дорога от узла подъезда в обе стороны; на концах — развороты
  const PW = genNode(PORT.x0 + 16, PORT.PN.z, 'PW'), PE = genNode(PORT.x1 - 16, PORT.PN.z, 'PE');
  PORT.nodes.push(PORT.PN, PW, PE); PORT.edges.push(road(PORT.PN, PW, 'st', 'Причальная ул.'), road(PORT.PN, PE, 'st', 'Причальная ул.'));
  // аэропорт: дорога у терминала, на концах — развороты
  const AW = genNode(-470, AIR.curbZ, 'AW'), AE = genNode(-300, AIR.curbZ, 'AE');
  AIR.nodes.push(AIR.AN, AW, AE); AIR.edges.push(road(AIR.AN, AW, 'ave', 'Терминальная ул.'), road(AIR.AN, AE, 'ave', 'Терминальная ул.'));
  // плечи всех этих узлов (и узлов подъезда): размеры перекрёстков
  for (const g of [...PORT.nodes, ...AIR.nodes]) {
    const arms = junction(g.out.map(i => { const e = edges[i], d = dirAt(e, g.id); return { e: i, ang: Math.atan2(d[1], d[0]), hw: e.hw }; }), SW);
    for (const A of arms) { g.back[A.e] = A.box; g.cross[A.e] = A.cross; }
    g.r = g.bx = g.bz = Math.max(...arms.map(A => A.box));
  }
  // мостики через протоки: от края суши Западного берега до края порта и аэропорта
  const L = WB.land, landZ = (x, north) => { let best = north ? Infinity : -Infinity; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) { const z = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); best = north ? Math.min(best, z) : Math.max(best, z); } } return best; };
  SPURS.push({ x: PORT.PN.x, z0: PORT.z1, z1: landZ(PORT.PN.x, true), hw: RT.st.hw, half: RT.st.hw + BW, to: 'port' });
  SPURS.push({ x: AIR.AN.x, z0: landZ(AIR.AN.x, false), z1: AIR.z0, hw: RT.st.hw, half: RT.st.hw + BW, to: 'air' });
}
// ---------- Эстакада над рекой (этап 10.4) ----------
// Продолжает Приморское шоссе от его западных концов (W1 у Центра, W2 у Нового города) над рекой между островом
// и Западным берегом. На высоте H проходит над всеми тремя мостами; посередине — развязка с мостом бульвара Заката:
// две петли (по 270°) спускаются с узлов эстакады JN и JS к узлу BX на мосту. Петля проходит над своим же началом.
// У рёбер эстакады высота по точкам ломаной (e.y): плавный подъём от моря к H и спуск обратно.
{
  const H = VIA.H, vx = VIA.vx, BX = VIA.BX, R = VIA.R;
  const W1 = HWY.nodes.find(n => n.name === 'W1'), W2 = HWY.nodes.find(n => n.name === 'W2');
  const node = (x, z, name) => { const n = { id: nodes.length, i: -1, j: -1, x, z, bx: RT.fwy.hw, bz: RT.st.hw, out: [], sea: true, via: true, y: H, name }; nodes.push(n); VIA.nodes.push(n); return n; };
  const JN = node(vx, BX.z - 16, 'JN'), JS = node(vx, BX.z + 16, 'JS');
  const sm = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  // ребро на высоте: prof(s, L) — высота в s метрах от начала ломаной
  const elev = (a, b, type, pts0, prof, o = {}) => {
    const pts = [pts0[0]]; // частые точки (не реже 5 м): высота задаётся в каждой
    for (let i = 1; i < pts0.length; i++) { const p = pts0[i - 1], q = pts0[i], k = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 5)); for (let j = 1; j <= k; j++) pts.push([p[0] + (q[0] - p[0]) * j / k, p[1] + (q[1] - p[1]) * j / k]); }
    const e = addEdge(a, b, type, 'c', { pts, hwy: true, sea: true, via: true, ...o });
    e.y = e.cum.map(c => prof(c, e.len)); e.bb = [Infinity, Infinity, -Infinity, -Infinity];
    for (const p of e.pts) { e.bb[0] = Math.min(e.bb[0], p[0] - e.hw - 3); e.bb[1] = Math.min(e.bb[1], p[1] - e.hw - 3); e.bb[2] = Math.max(e.bb[2], p[0] + e.hw + 3); e.bb[3] = Math.max(e.bb[3], p[1] + e.hw + 3); }
    DECKS.push(e); return e;
  };
  // от W1: дуга R32 на юг, прямо вдоль реки; подъём на H за 150 м — над мостом ул. Лимонной уже на полной высоте
  VIA.edges.push(elev(W1, JN, 'fwy', chain(arcP(W1.x, W1.z + 32, 32, -90 * D2R, -180 * D2R), lineP([vx, W1.z + 32], [vx, JN.z])), (s) => H * sm(s / 150), { name: 'эстакада-север' }));
  VIA.edges.push(elev(JN, JS, 'fwy', [[vx, JN.z], [vx, JS.z]], () => H, { name: 'эстакада' }));
  // к W2: над мостом проспекта Навои ещё на полной высоте, спуск — после него
  { const sD = (245.4 + 16) - JS.z; VIA.edges.push(elev(JS, W2, 'fwy', chain(lineP([vx, JS.z], [vx, W2.z - 32]), arcP(W2.x, W2.z - 32, 32, 180 * D2R, 90 * D2R)), (s, L) => H * (1 - sm((s - sD) / (L - sD))), { name: 'эстакада-юг' })); }
  // петли: с узла эстакады на запад, разворот на 270° и вниз — к узлу на мосту (с севера и с юга)
  for (const [J, sg] of [[JN, -1], [JS, 1]]) {
    // точки от узла эстакады: прямо на запад до (cx, J.z), дуга на 270° до (BX.x, zc), прямо к мосту
    const zc = BX.z + sg * 36, cx = BX.x - R, a0 = sg < 0 ? -270 * D2R : 270 * D2R, back = arcP(cx, zc, R, a0, 0, 2.5);
    const pts = chain(lineP([J.x, J.z], [cx, J.z]), back, lineP([BX.x, zc], [BX.x, BX.z])); void a0;
    VIA.loops.push(elev(J, BX, 'st', pts, (s, L) => H * (1 - sm(s / L)), { name: sg < 0 ? 'петля-север' : 'петля-юг', ramp: true }));
  }
}
// Где машина на эстакаде. Точка ребра-«полотна» рядом с (x, z): из всех кусков ломаной в пределах полотна берётся лучший по pick(s, y, d)
// (у петли в 2D есть место, где ребро проходит над самим собой: там решает высота или непрерывность s)
export function deckProj(e, x, z, pick) {
  const P = e.pts, C = e.cum, Y = e.y, lim = e.hw + 2.5; let best = null, bs = Infinity;
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1], ux = b[0] - a[0], uz = b[1] - a[1], L2 = ux * ux + uz * uz || 1;
    let t = ((x - a[0]) * ux + (z - a[1]) * uz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const d = Math.hypot(x - a[0] - ux * t, z - a[1] - uz * t); if (d > lim) continue;
    const l = Math.sqrt(L2), sv = C[i] + l * t, y = Y[i] + (Y[i + 1] - Y[i]) * t, sc = pick(sv, y, d);
    if (sc < bs) { bs = sc; best = { s: sv, d, y }; }
  }
  return best;
}
// полотно или узел эстакады под точкой на высоте около y (± tol): { e, s, y } или { n, y }
export function deckFind(x, z, y, tol, noEnds) { // noEnds — не брать самые концы рёбер (въезд с земли: у узла внизу машина ещё на земле)
  for (const n of VIA.nodes) if (Math.abs(x - n.x) < n.bx + 1.2 && Math.abs(z - n.z) < n.bz + 1.2 && Math.abs(n.y - y) <= tol) return { n, y: n.y };
  let best = null;
  for (const e of DECKS) {
    if (x < e.bb[0] || x > e.bb[2] || z < e.bb[1] || z > e.bb[3]) continue;
    const p = deckProj(e, x, z, (s, yy, d) => Math.abs(yy - y) * 4 + d);
    if (p && p.d <= e.hw + 1.2 && Math.abs(p.y - y) <= tol && !(noEnds && (p.s < 0.5 || p.s > e.len - 0.5)) && (!best || p.d < best.d)) best = { e, ...p };
  }
  return best;
}
// полуразмер перекрёстка вдоль направления движения
export function boxHalf(node, dx, dz) { return dx !== 0 ? node.bx : node.bz; }
// направление ребра от узла n внутрь ребра (у узла ребро всегда идёт вдоль оси)
export function dirAt(e, n) { return n === e.a ? e.da : e.db; }
// от центра узла до начала полос ребра e
export function edgeBack(node, e) { if (node.gen) return node.back[e.id]; const d = dirAt(e, node.id); return boxHalf(node, d[0], d[1]); }
// расстояние от центра узла до стоп-линии и до середины перехода вдоль плеча
export function armOffsets(node, e) {
  const along = edgeBack(node, e);
  if (node.sea) return { box: along, cross: along + 1.5, stop: along + 2.5 }; // узел шоссе над водой: ни тротуаров, ни переходов
  if (node.gen) { // перекрёсток под любым углом; на коротком перегоне «зебр» нет, и стоп-линия — сразу за краем перекрёстка
    const o = nodes[e.a === node.id ? e.b : e.a], oc = o.gen ? o.cross[e.id] : armOffsets(o, e).cross, room = e.len - node.cross[e.id] - oc >= 6;
    return { box: along, cross: node.cross[e.id], stop: room ? node.cross[e.id] + 2.1 : along + 2.0, room };
  }
  // на набережной/мосту тротуар поперечной дороги может быть шире — берём обычный
  return { box: along, cross: along + SW + 2.0, stop: along + SW + 4.1 };
}
// точка на ребре: s метров от узла from по ломаной; направление (dx, dz) — по ходу от from. За концами — продолжение крайнего отрезка
export function edgePoint(e, from, s, out = {}) {
  const P = e.pts, C = e.cum, L = e.len, u = from === e.a ? s : L - s, n = P.length;
  let i = 0;
  if (n > 2) { let lo = 0, hi = n - 2; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (C[m] <= u) lo = m; else hi = m - 1; } i = lo; }
  const a = P[i], b = P[i + 1], l = C[i + 1] - C[i] || 1, k = (u - C[i]) / l, ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l;
  out.x = a[0] + (b[0] - a[0]) * k; out.z = a[1] + (b[1] - a[1]) * k;
  out.y = e.y ? e.y[i] + (e.y[i + 1] - e.y[i]) * Math.max(0, Math.min(1, k)) : 0; // высота полотна (эстакада); у остальных — земля
  if (from === e.a) { out.dx = ux; out.dz = uz; } else { out.dx = -ux; out.dz = -uz; }
  return out;
}

// полотно шоссе и съездов: отрезки ломаных в клетках по 16 м — для surface и onHwy
const HC = 16, HGRID = new Map();
for (const e of [...HWY.edges, ...HWY.ramps]) {
  const P = e.pts, w = e.hw + 0.1;
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1], sg = [a[0], a[1], b[0], b[1], w, e];
    for (let ix = Math.floor((Math.min(a[0], b[0]) - w) / HC); ix <= Math.floor((Math.max(a[0], b[0]) + w) / HC); ix++)
      for (let iz = Math.floor((Math.min(a[1], b[1]) - w) / HC); iz <= Math.floor((Math.max(a[1], b[1]) + w) / HC); iz++) {
        const k = ix * 4096 + iz; let L = HGRID.get(k); if (!L) HGRID.set(k, L = []); L.push(sg);
      }
  }
}
// ребро шоссе или съезда под точкой (или null)
export function onHwy(x, z) {
  const L = HGRID.get(Math.floor(x / HC) * 4096 + Math.floor(z / HC)); if (!L) return null;
  for (const [ax, az, bx, bz, w, e] of L) {
    const ux = bx - ax, uz = bz - az, L2 = ux * ux + uz * uz; let t = ((x - ax) * ux + (z - az) * uz) / L2; t = t < 0 ? 0 : t > 1 ? 1 : t;
    const dx = x - ax - ux * t, dz = z - az - uz * t; if (dx * dx + dz * dz < w * w) return e;
  }
  return null;
}

// ---------- кварталы ----------
export const blocks = [];
// id: буква острова, номер столбца и ряда кварталов на острове (M00…M32, E00…E12, S00…S31)
for (const I of ISLANDS) for (let i = I.i0; i < I.i1; i++) for (let j = I.j0; j < I.j1; j++) {
  const x0 = VX[i] + vhw(i) + vEast(i), x1 = VX[i + 1] - vhw(i + 1) - vWest(i + 1);
  const z0 = HZ[j] + hhw(j) + hSouth(j), z1 = HZ[j + 1] - hhw(j + 1) - hNorth(j + 1);
  blocks.push({ id: I.id + (i - I.i0) + (j - I.j0), i, j, isl: I.id, x0, x1, z0, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2, w: x1 - x0, d: z1 - z0 });
}
export const blockById = id => blocks.find(b => b.id === id);

// ---------- классификация точки ----------
export function onBridge(x, z) {
  if (x < VX[0] - RT.st.hw && x > WBX.x0) { for (const b of WBRIDGES) if (Math.abs(z - b.z) < b.half && x > b.x0 && x < b.x1) return b; return null; }
  if (x > CANAL.x0 && x < CANAL.x1 && z > Z0 && z < Z1) { for (const b of BRIDGES) if (Math.abs(z - b.z) < b.half) return b; return null; }
  if (z > ANHOR.z0 && z < ANHOR.z1 && x > ANHOR.x0 && x < ANHOR.x1) for (const b of VBRIDGES) if (Math.abs(x - b.x) < b.half) return b;
  return null;
}
export function islandAt(x, z) { for (const I of ISLANDS) if (x >= I.x0 && x <= I.x1 && z >= I.z0 && z <= I.z1) return I; return null; }
export function isLand(x, z) { return !!islandAt(x, z) || !!onBridge(x, z) || westLand(x, z) || inRect(PORT, x, z) || inRect(AIR, x, z) || !!spurAt(x, z); }
// суша Западного берега (без мостов)
export function westLand(x, z) { return x > WBX.x0 && x < WBX.x1 && z > WBX.z0 && z < WBX.z1 && inPoly(WB.land, x, z); }
// порт и аэропорт (прямоугольники суши) и мостики к ним
const inRect = (R, x, z) => x > R.x0 && x < R.x1 && z > R.z0 && z < R.z1;
export function spurAt(x, z) { for (const S of SPURS) if (Math.abs(x - S.x) < S.half && z > S.z0 - 0.5 && z < S.z1 + 0.5) return S; return null; }
export function farSurface(x, z) {
  const S = spurAt(x, z); if (S) return Math.abs(x - S.x) < S.hw ? 'road' : 'walk';
  if (inRect(PORT, x, z)) { // порт: бетон и дорога (контейнеры и краны — препятствия); южнее дороги — тротуар, въезд с мостика и дома
    const zc = PORT.PN.z + RT.st.hw, dx = Math.abs(x - PORT.PN.x), O = PORT.office;
    if (x > O.x0 && x < O.x1 && z > O.z0 && z < PORT.PN.z - RT.st.hw) return z > O.z1 ? 'walk' : 'block'; // контора и кафе с тротуаром
    if (z < zc || dx < RT.st.hw) return 'road';
    return z < zc + SW || dx < RT.st.hw + BW ? 'walk' : 'block';
  }
  if (inRect(AIR, x, z)) return z < AIR.curbZ + RT.ave.hw ? 'road' : z < AIR.termZ ? 'walk' : 'block'; // аэропорт: стоянка и подъезд, площадь у терминала, за ним — лётное поле за забором
  return null;
}
// поверхность на Западном береге: квартал, тротуар (у кварталов — до бордюра, у кольца — набережная) или дорога
function westSurface(x, z) {
  for (const b of WB.blocks) {
    if (!b.curb || x < b.bb[0] || x > b.bb[2] || z < b.bb[1] || z > b.bb[3]) continue;
    if (inPoly(b.curb, x, z)) return b.lot && inPoly(b.lot, x, z) ? 'block' : 'walk';
  }
  if (inPoly(WB.ringCurb, x, z)) return 'road';
  for (const B of WBRIDGES) if (Math.abs(z - B.z) < B.hw && x > B.x0 - 30) return 'road'; // мост поперёк набережной (у восточного края суши)
  for (const S of SPURS) if (Math.abs(x - S.x) < S.hw && (S.to === 'port' ? z < S.z1 + 40 : z > S.z0 - 40)) return 'road'; // мостик в порт или аэропорт поперёк набережной
  return 'walk';
}
function hSpanHas(j, x, pad) {
  if (j === 1 || j === 2) return x > VX[0] - pad && x < VX[7] + pad;
  for (const I of ISLANDS) if (j >= I.j0 && j <= I.j1 && x > VX[I.i0] - pad && x < VX[I.i1] + pad) return true;
  return false;
}
// 'road' | 'walk' | 'block' | 'water'
export function surface(x, z) {
  if (x < VX[0] - RT.st.hw - PW) { // к западу от острова: река, мосты, Западный берег
    const b = onBridge(x, z); if (b) return Math.abs(z - b.z) < b.hw ? 'road' : 'walk';
    if (westLand(x, z)) return westSurface(x, z);
    const f = farSurface(x, z); if (f) return f;
    return onHwy(x, z) ? 'road' : 'water';
  }
  if (!isLand(x, z)) return onHwy(x, z) ? 'road' : 'water';
  for (const B of WBRIDGES) if (Math.abs(z - B.z) < B.hw && x < VX[0]) return 'road'; // мост поперёк набережной острова
  if (onHwy(x, z)) return 'road'; // съезд поперёк набережной
  for (const I of ISLANDS) if (z > HZ[I.j0] - hhw(I.j0) && z < HZ[I.j1] + hhw(I.j1)) for (let i = I.i0; i <= I.i1; i++) if (Math.abs(x - VX[i]) < vhw(i)) return 'road';
  for (const B of VBRIDGES) if (Math.abs(x - B.x) < B.hw && z > HZ[3] && z < HZ[4]) return 'road'; // мост и съезды поперёк набережных
  for (let j = 0; j < HZ.length; j++) if (Math.abs(z - HZ[j]) < hhw(j) && hSpanHas(j, x, j === 1 || j === 2 ? vhw(0) : 3.7)) return 'road';
  for (const b of blocks) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1) return 'block';
  return 'walk';
}
// скруглённые углы тротуаров: точка в угловой клетке ближе к перекрёстку, чем дуга, считается дорогой
export function surfaceR(x, z) {
  const s = surface(x, z);
  if (s !== 'walk') return s;
  const c = cornerAt(x, z);
  if (c && Math.hypot(x - c.cx, z - c.cz) > c.r) return 'road';
  return s;
}
// угловая клетка тротуара у перекрёстка: центр дуги = угол квартала
export const corners = [];
for (const b of blocks) {
  // у каждого угла квартала клетка SW×SW по диагонали к перекрёстку
  const mk = (cx, cz, sx, sz, wx, wz) => corners.push({ cx, cz, sx, sz, wx, wz, r: Math.min(wx, wz), x0: Math.min(cx, cx + sx * wx), x1: Math.max(cx, cx + sx * wx), z0: Math.min(cz, cz + sz * wz), z1: Math.max(cz, cz + sz * wz) });
  mk(b.x0, b.z0, -1, -1, vEast(b.i), hSouth(b.j));
  mk(b.x1, b.z0, 1, -1, vWest(b.i + 1), hSouth(b.j));
  mk(b.x1, b.z1, 1, 1, vWest(b.i + 1), hNorth(b.j + 1));
  mk(b.x0, b.z1, -1, 1, vEast(b.i), hNorth(b.j + 1));
}
export function cornerAt(x, z) {
  for (const c of corners) if (x >= c.x0 && x <= c.x1 && z >= c.z0 && z <= c.z1) return c;
  return null;
}

// разбиение суши на прямоугольные клетки (для земли)
export function groundCells() {
  const xs = new Set(), zs = new Set();
  for (let i = 0; i < 8; i++) { const h = vhw(i); [VX[i] - h - vWest(i), VX[i] - h, VX[i] + h, VX[i] + h + vEast(i)].forEach(v => xs.add(+v.toFixed(3))); }
  for (let j = 0; j < HZ.length; j++) { const h = hhw(j); [HZ[j] - h - hNorth(j), HZ[j] - h, HZ[j] + h, HZ[j] + h + hSouth(j)].forEach(v => zs.add(+v.toFixed(3))); }
  for (const b of BRIDGES) { zs.add(+(b.z - b.half).toFixed(3)); zs.add(+(b.z + b.half).toFixed(3)); }
  for (const b of VBRIDGES) { xs.add(+(b.x - b.half).toFixed(3)); xs.add(+(b.x + b.half).toFixed(3)); }
  for (const b of WBRIDGES) { zs.add(+(b.z - b.half).toFixed(3)); zs.add(+(b.z + b.half).toFixed(3)); }
  for (const I of ISLANDS) { xs.add(+I.x0.toFixed(3)); xs.add(+I.x1.toFixed(3)); zs.add(+I.z0.toFixed(3)); zs.add(+I.z1.toFixed(3)); }
  const X = [...xs].sort((a, b) => a - b), Z = [...zs].sort((a, b) => a - b);
  const cells = [];
  for (let a = 0; a < X.length - 1; a++) for (let b = 0; b < Z.length - 1; b++) {
    const x0 = X[a], x1 = X[a + 1], z0 = Z[b], z1 = Z[b + 1];
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    if (!isLand(cx, cz)) continue; // над водой землю не кладём: полотно шоссе рисует highway.js
    const t = surface(cx, cz);
    cells.push({ x0, x1, z0, z1, cx, cz, t, corner: t === 'walk' ? cornerAt(cx, cz) : null });
  }
  return cells;
}

// ---------- препятствия ----------
const CELL = 16;
const grid = new Map();
export const colliders = { rects: [], circles: [], segs: [] };
function gkey(ix, iz) { return ix * 4096 + iz; }
function gadd(o, x0, z0, x1, z1) {
  for (let ix = Math.floor(x0 / CELL); ix <= Math.floor(x1 / CELL); ix++) for (let iz = Math.floor(z0 / CELL); iz <= Math.floor(z1 / CELL); iz++) {
    const k = gkey(ix + 2048, iz + 2048); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(o);
  }
}
// XF.m — поворот и сдвиг, под которыми сейчас строится дом (Западный берег): прямоугольник препятствия
// становится четырьмя отрезками в мировых координатах, круг — переносится
export const XF = { m: null };
const xfP = (x, z) => { const e = XF.m.elements; return [e[0] * x + e[8] * z + e[12], e[2] * x + e[10] * z + e[14]]; };
export function addRect(x0, z0, x1, z1, tag) {
  if (XF.m) { const P = [xfP(x0, z0), xfP(x1, z0), xfP(x1, z1), xfP(x0, z1)]; let o = null; for (let i = 0; i < 4; i++) o = addSeg(P[i][0], P[i][1], P[(i + 1) % 4][0], P[(i + 1) % 4][1], 0.08, tag); return o; }
  const o = { t: 0, x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), tag };
  colliders.rects.push(o); gadd(o, o.x0, o.z0, o.x1, o.z1); return o;
}
export function addCircle(x, z, r, tag, y0, y1) {
  if (XF.m) [x, z] = xfP(x, z);
  const o = { t: 1, x, z, r, tag }; if (y1 !== undefined) { o.y0 = y0; o.y1 = y1; } // y0…y1 — по высоте (опоры эстакады); без них — на земле
  colliders.circles.push(o); gadd(o, x - r, z - r, x + r, z + r); return o;
}
// отрезок толщиной 2r: отбойник, разделитель шоссе
export function addSeg(x0, z0, x1, z1, r, tag, y0, y1) {
  const o = { t: 2, x0, z0, x1, z1, r, tag }; if (y1 !== undefined) { o.y0 = y0; o.y1 = y1; } // y0…y1 — отбойник на эстакаде
  colliders.segs.push(o); gadd(o, Math.min(x0, x1) - r, Math.min(z0, z1) - r, Math.max(x0, x1) + r, Math.max(z0, z1) + r); return o;
}
let _stamp = 0;
export function queryColliders(x, z, r, out) {
  out.length = 0; _stamp++;
  for (let ix = Math.floor((x - r) / CELL); ix <= Math.floor((x + r) / CELL); ix++) for (let iz = Math.floor((z - r) / CELL); iz <= Math.floor((z + r) / CELL); iz++) {
    const a = grid.get(gkey(ix + 2048, iz + 2048)); if (!a) continue;
    for (const o of a) { if (o._s === _stamp) continue; o._s = _stamp; out.push(o); }
  }
  return out;
}

// ---------- точки интереса ----------
export const pois = [];
// остановка у бордюра горизонтальной дороги j на координате x; side: 'N' | 'S'
function stopH(j, x, side) {
  const s = side === 'N' ? -1 : 1;
  const hw = hhw(j);
  return { x, z: HZ[j] + s * (hw - 1.45), ang: side === 'N' ? -Math.PI / 2 : Math.PI / 2, nx: 0, nz: s, kind: 'h', j, curb: HZ[j] + s * hw };
}
// остановка у бордюра вертикальной дороги i на координате z; side: 'W' | 'E'
function stopV(i, z, side) {
  const s = side === 'W' ? -1 : 1;
  const hw = vhw(i);
  return { x: VX[i] + s * (hw - 1.45), z, ang: side === 'W' ? 0 : Math.PI, nx: s, nz: 0, kind: 'v', i, curb: VX[i] + s * hw };
}
// остановка у бордюра ребра Западного берега: s метров от узла a, side: 1 — справа по ходу a→b, −1 — слева
export function stopG(ei, s, side) {
  const e = edges[ei], p = edgePoint(e, e.a, s, {}), nx = -p.dz * side, nz = p.dx * side; // нормаль к бордюру
  return { x: p.x + nx * (e.hw - 1.45), z: p.z + nz * (e.hw - 1.45), ang: Math.atan2(p.dx * side, p.dz * side), nx, nz, kind: 'g', edge: ei, t: s / e.len, tdx: p.dx, tdz: p.dz, curb: e.hw };
}
// направление вдоль бордюра у остановки: [x, z]
export const stopAlong = st => st.kind === 'g' ? [st.tdx, st.tdz] : st.kind === 'h' ? [1, 0] : [0, 1];
export function addPoi(id, name, stop, o = {}) {
  const p = { id, name, short: o.short || name, stop, door: o.door || { x: stop.x + stop.nx * 4.6, z: stop.z + stop.nz * 4.6 }, wait: { x: stop.x + stop.nx * 2.9, z: stop.z + stop.nz * 2.9 }, func: o.func || null, weight: o.weight || 1, svc: !!o.svc, model: o.model || null }; // svc — служебное место (заправка): пассажиры туда не ездят
  // ребро дороги, на котором стоит остановка
  for (const e of edges) {
    const a = nodes[e.a], b = nodes[e.b];
    if (stop.kind === 'h' && e.kind === 'h' && e.hj === stop.j && stop.x > Math.min(a.x, b.x) && stop.x <= Math.max(a.x, b.x)) { p.edge = e.id; p.t = (stop.x - a.x) / (b.x - a.x); }
    if (stop.kind === 'v' && e.kind === 'v' && e.vi === stop.i && stop.z > Math.min(a.z, b.z) && stop.z <= Math.max(a.z, b.z)) { p.edge = e.id; p.t = (stop.z - a.z) / (b.z - a.z); }
  }
  if (stop.kind === 'g') { p.edge = stop.edge; p.t = stop.t; p.tdx = stop.tdx; p.tdz = stop.tdz; }
  pois.push(p); return p;
}
export const poiById = id => pois.find(p => p.id === id);

addPoi('pier', 'Пирс', stopH(0, -40, 'N'), { door: { x: -40, z: Z0 + 1.2 } });
addPoi('rio', 'Театр «Рио»', stopH(2, 268, 'N'), { door: { x: 273.5, z: 21.5 } });
addPoi('market', 'Рыбный рынок', stopH(1, 124, 'N'));
addPoi('laundry', 'Прачечная «Фламинго»', stopH(1, 24, 'N'), { short: 'Прачечная' });
addPoi('cafe', 'Кафе «Бриз»', stopV(2, -2, 'W'));
addPoi('hotel', 'Отель «Пальма»', stopH(3, -38, 'N'));
addPoi('marina', 'Марина', stopV(0, 0, 'W'));
addPoi('beach', 'Пляж', stopV(7, -70, 'E'));
addPoi('club', 'Клуб «Неон»', stopV(6, 78, 'W'));
addPoi('hall', 'Мэрия', stopH(1, -38, 'N'));
addPoi('park', 'Парк «Пальмы»', stopH(2, 40, 'N'));
addPoi('casino', 'Казино «Фортуна»', stopH(2, 326, 'N'));
addPoi('dealer', 'Автосалон', stopH(2, -112, 'N'), { func: 'shop' });
addPoi('garage', 'Гараж «У Рауля»', stopH(3, 112, 'N'), { func: 'service', short: 'Гараж' }); // автосервис: улучшения
addPoi('light', 'Маяк', stopH(0, 325, 'N'), { weight: 0.7 });
addPoi('villa', 'Вилла «Лайм»', stopV(1, 78, 'W'), { weight: 0.7, short: 'Вилла «Лайм»' });
// заправки: по одной на остров
addPoi('gas', 'Заправка «Океан»', stopH(2, 112, 'N'), { func: 'fuel', short: 'Заправка', svc: true, model: 'gas' });
addPoi('gas2', 'Заправка «Пляж»', stopH(1, 316, 'N'), { func: 'fuel', short: 'Заправка', svc: true, model: 'gas' });
// зарядные станции для электромобилей и гибридов: одна у автосалона, одна на восточном острове (строятся из кода, см. chargeStation)
addPoi('charge', 'Зарядка «Автосалон»', stopH(1, -112, 'N'), { func: 'charge', short: 'Зарядка', svc: true, model: null });
addPoi('charge2', 'Зарядка «Неон»', stopH(3, 325, 'N'), { func: 'charge', short: 'Зарядка', svc: true, model: null });
// места для машины (этап 9.1): func — что там делают. shop — продажа машин, service — улучшения, detail — ремонт и покраска.
// По два каждого вида в разных частях города; новые — служебные (пассажиры туда не ездят).
addPoi('dealer2', 'Автосалон «Модерн»', stopH(1, 343, 'N'), { func: 'shop', short: 'Автосалон', svc: true, model: 'dealer2' });
addPoi('service', 'Автосервис «Турбо»', stopH(3, 345, 'N'), { func: 'service', short: 'Автосервис', svc: true, model: 'service' });
addPoi('detail', 'Детейлинг «Блеск»', stopH(1, 54, 'N'), { func: 'detail', short: 'Детейлинг', svc: true, model: 'detail' });
addPoi('detail2', 'Детейлинг «Глянец»', stopH(1, -92.5, 'N'), { func: 'detail', short: 'Детейлинг', svc: true, model: 'detail' });
// Новый город (этап 9.2): сквер, парк, базар и стадион — адреса для пассажиров (собраны из кода, своей модели нет);
// заправка и места для машины — те же модели, что в центре
addPoi('square', 'Сквер «Куранты»', stopH(5, -39, 'N'), { short: 'Сквер «Куранты»' });
addPoi('lake', 'Парк «Анхор»', stopH(5, 39, 'N'));
addPoi('bazaar', 'Базар «Чорсу»', stopH(6, -112, 'N'), { short: 'Базар' });
addPoi('stadium', 'Стадион «Хумо»', stopH(6, 39, 'N'), { short: 'Стадион' });
addPoi('gas3', 'Заправка «Анхор»', stopH(5, 97, 'N'), { func: 'fuel', short: 'Заправка', svc: true, model: 'gas' });
addPoi('service2', 'Автосервис «Чиланзар»', stopH(5, 127, 'N'), { func: 'service', short: 'Автосервис', svc: true, model: 'service' });
addPoi('detail3', 'Детейлинг «Юнусабад»', stopH(6, -36.6, 'N'), { func: 'detail', short: 'Детейлинг', svc: true, model: 'detail' });
addPoi('dealer3', 'Автосалон «Сити»', stopH(6, 130, 'N'), { func: 'shop', short: 'Автосалон', svc: true, model: 'dealer2' });
// что делают в месте для машины — в подсказке у входа и на экранах
export const PLACE_DO = { shop: 'продажа машин', service: 'улучшения', detail: 'ремонт, мойка и покраска' };
// ---------- адреса Западного берега (этап 10.3) ----------
// остановка у бордюра ближайшей улицы берега к месту (x, z) — с той стороны, где место; подальше от перекрёстков
function stopNear(x, z) {
  let best = null;
  for (const e of edges) { if (!e.gen) continue; const p = projectOnEdge(e, x, z); if (!best || p.d < best.d) best = { e, ...p }; }
  const e = best.e, s = best.t * e.len, side = ((x - best.px) * -best.tz + (z - best.pz) * best.tx) > 0 ? 1 : -1;
  return stopG(e.id, e.len < 56 ? e.len / 2 : Math.max(26, Math.min(e.len - 26, s)), side);
}
export const WPOI = [
  ['garden', 'Ботанический сад', 'Ботсад', -380, 20],
  ['gallery', 'Галерея «Закат»', 'Галерея', -330, -120],
  ['college', 'Колледж искусств', 'Колледж', -430, -150],
  ['cinema', 'Кинотеатр «Ривьера»', 'Кинотеатр', -356, 160],
  ['mall', 'ТЦ «Ракушка»', 'ТЦ «Ракушка»', -400, 322],
  ['port', 'Порт «Пальма-Бэй»', 'Порт', -322, -292],
  ['airport', 'Аэропорт', 'Аэропорт', -408, 462],
].map(([id, name, short, x, z]) => addPoi(id, name, stopNear(x, z), { short }));
export const rides = pois.filter(p => !p.svc); // адреса, между которыми ездят пассажиры
// Остановка у бордюра ближней к точке улицы — для заказов «За той машиной!» и высадки где придётся (этап 11.4).
// Без шоссе, эстакад и мостов (или на ребре onEdge); по ходу (fx, fz) — справа, как ездит поток; back — на сколько метров назад по ходу;
// подальше от перекрёстков. Со своей стороны у кромки нет тротуара (вода, порт), а с другой есть — встаёт на другую
export function curbPoi(x, z, fx, fz, back = 0, short = 'Тротуар', onEdge = null) {
  let best = null;
  for (const e of onEdge ? [onEdge] : edges) { if (!onEdge && (e.hwy || e.via || e.bridge)) continue; const p = projectOnEdge(e, x, z); if (!best || p.d < best.d) best = { e, ...p }; }
  const e = best.e, ab = fx * best.tx + fz * best.tz >= 0;
  const lo = edgeBack(nodes[e.a], e) + SW * 0.5 + 6, hi = e.len - edgeBack(nodes[e.b], e) - SW * 0.5 - 6;
  const s = hi > lo ? Math.max(lo, Math.min(hi, best.t * e.len - (ab ? back : -back))) : e.len / 2;
  let st = stopG(e.id, s, ab ? 1 : -1);
  const walk = (q) => surface(q.x + q.nx * 2.9, q.z + q.nz * 2.9) === 'walk';
  if (!walk(st)) { const o = stopG(e.id, s, ab ? -1 : 1); if (walk(o)) st = o; }
  return { id: 'curb', name: short, short, stop: st, edge: e.id, t: st.t, tdx: st.tdx, tdz: st.tdz, curb: true,
    wait: { x: st.x + st.nx * 2.9, z: st.z + st.nz * 2.9 }, door: { x: st.x + st.nx * 4.6, z: st.z + st.nz * 4.6 } };
}

// ---------- маршруты ----------
// ближайшая точка ребра (по ломаной): t — доля длины от узла a, (tx, tz) — направление ребра там (от a к b)
export function projectOnEdge(e, x, z) {
  const P = e.pts; let bd = Infinity, bs = 0, bx = 0, bz = 0, tx = 0, tz = 0;
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[i], b = P[i + 1], ux = b[0] - a[0], uz = b[1] - a[1], L2 = ux * ux + uz * uz;
    let t = ((x - a[0]) * ux + (z - a[1]) * uz) / L2; t = Math.max(0, Math.min(1, t));
    const px = a[0] + ux * t, pz = a[1] + uz * t, d = Math.hypot(x - px, z - pz);
    if (d < bd) { const l = Math.sqrt(L2); bd = d; bs = e.cum[i] + l * t; bx = px; bz = pz; tx = ux / l; tz = uz / l; }
  }
  return { t: bs / e.len, px: bx, pz: bz, d: bd, tx, tz };
}
// o.noHwy — без шоссе и съездов (своя точка на карте ставится только на улицу)
export function nearestEdge(x, z, o) {
  let best = null;
  for (const e of edges) { if (o && o.noHwy && e.hwy) continue; if (e.via && !(o && o.via)) continue; const p = projectOnEdge(e, x, z); if (!best || p.d < best.d) best = { e, ...p }; } // эстакада — только если машина на ней (см. routeTo)
  return best;
}
// точки ломаной ребра между s0 и s1 метров от узла from, со сдвигом off вправо по ходу (у прямых рёбер — ничего)
function curvePts(e, from, s0, s1, off, out) {
  if (e.pts.length <= 2 || s1 <= s0) return;
  const P = e.pts, C = e.cum, L = e.len, fwd = from === e.a, n = P.length;
  for (let k = 1; k < n - 1; k++) {
    const i = fwd ? k : n - 1 - k, u = fwd ? C[i] : L - C[i];
    if (u <= s0 || u >= s1) continue;
    const a = P[Math.max(0, i - 1)], b = P[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    let dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l; if (!fwd) { dx = -dx; dz = -dz; }
    out.push(e.y ? [P[i][0] - dz * off, P[i][1] + dx * off, e.y[i]] : [P[i][0] - dz * off, P[i][1] + dx * off]);
  }
}
const other = (e, n) => e.a === n ? e.b : e.a;
function dijkstra(starts) {
  const dist = new Float64Array(nodes.length).fill(Infinity), prev = new Int32Array(nodes.length).fill(-1), pe = new Int32Array(nodes.length).fill(-1);
  const done = new Uint8Array(nodes.length);
  for (const [n, c] of starts) if (c < dist[n]) dist[n] = c;
  for (let k = 0; k < nodes.length; k++) {
    let u = -1, bd = Infinity;
    for (let i = 0; i < nodes.length; i++) if (!done[i] && dist[i] < bd) { bd = dist[i]; u = i; }
    if (u < 0) break; done[u] = 1;
    for (const ei of nodes[u].out) { const e = edges[ei], v = other(e, u); const nd = dist[u] + e.cost; if (nd < dist[v]) { dist[v] = nd; prev[v] = u; pe[v] = ei; } }
  }
  return { dist, prev, pe };
}
// точка на полосе ребра: от узла from, s метров от его центра
const _lp = {};
function lanePoint(e, from, s, off) {
  const p = edgePoint(e, from, s, _lp);
  return e.y ? [p.x - p.dz * off, p.z + p.dx * off, p.y] : [p.x - p.dz * off, p.z + p.dx * off]; // на эстакаде — с высотой
}
// полоса маршрута — крайняя правая (у шоссе — правая из двух, за разделителем)
export const laneOff = e => e.med + e.lw * (e.lanes - 0.5);
// ломаная через перекрёсток: с ребра e1 (входим в узел n) на ребро e2
export function turnPath(n, e1, e2, off1, off2, out, seg = 6) {
  const node = nodes[n], k0 = out.length;
  if (node.y) { turnPath0(node, e1, e2, off1, off2, out, seg); for (let i = k0; i < out.length; i++) out[i] = [out[i][0], out[i][1], node.y]; return; } // узел эстакады — на высоте
  turnPath0(node, e1, e2, off1, off2, out, seg);
}
function turnPath0(node, e1, e2, off1, off2, out, seg) {
  const n = node.id;
  const a1 = dirAt(e1, n), a2 = dirAt(e2, n), d1x = -a1[0], d1z = -a1[1], d2x = a2[0], d2z = a2[1]; // въезд в узел и выезд из него — вдоль осей
  const h1 = edgeBack(node, e1) + SW * 0.5, h2 = edgeBack(node, e2) + SW * 0.5;
  const A = [node.x - d1x * h1 - d1z * off1, node.z - d1z * h1 + d1x * off1];
  const B = [node.x + d2x * h2 - d2z * off2, node.z + d2z * h2 + d2x * off2];
  const dot = d1x * d2x + d1z * d2z;
  if (node.gen ? dot > 0.985 : (d1x === d2x && d1z === d2z)) { out.push(A, B); return; }
  let C;
  if (node.gen ? dot < -0.985 : (d1x === -d2x && d1z === -d2z)) C = [node.x + d1x * 2, node.z + d1z * 2];
  else if (!node.gen) C = [node.x - d1z * off1 - d2z * off2, node.z + d1x * off1 + d2x * off2];
  else { // перекрёсток под любым углом: вершина дуги — где сходятся линии въезда и выезда
    const den = d1x * d2z - d1z * d2x, t = den ? ((B[0] - A[0]) * d2z - (B[1] - A[1]) * d2x) / den : -1;
    C = t > 0 && t < h1 + h2 + 8 ? [A[0] + d1x * t, A[1] + d1z * t] : [(A[0] + B[0]) / 2 * 0.6 + node.x * 0.4, (A[1] + B[1]) / 2 * 0.6 + node.z * 0.4];
  }
  for (let i = 0; i <= seg; i++) { const t = i / seg, u = 1 - t; out.push([u * u * A[0] + 2 * u * t * C[0] + t * t * B[0], u * u * A[1] + 2 * u * t * C[1] + t * t * B[1]]); }
}
// Маршрут от машины до остановки. Возвращает { pts:[[x,z]...], len }
// Поиск идёт по «направленным рёбрам»: состояние — ребро и узел, к которому едем.
// Разворот в узле и остановка на левой стороне стоят как PEN метров.
const PEN = 26;
const sid = (e, to) => e.id * 2 + (to === e.b ? 0 : 1);
const dirTo = (e, to) => { const d = dirAt(e, to); return [-d[0], -d[1]]; }; // направление движения, когда въезжаем по ребру e в узел to
export function nodeBoxAt(x, z, m = SW * 0.5) { for (const n of nodes) if (n.gen ? Math.hypot(x - n.x, z - n.z) < n.r + m : Math.abs(x - n.x) < n.bx + m && Math.abs(z - n.z) < n.bz + m) return n; return null; }
export function routeTo(x, z, hx, hz, poi, dk) {
  const te = edges[poi.edge], E2 = edges.length * 2;
  // откуда начинаем: внутри перекрёстка — любое из его плеч, иначе — ближайшее ребро в обе стороны.
  // dk — полотно эстакады под машиной (car.deck): на нём начинаем с него самого, а не с моста или воды внизу
  const init = [], inNode = dk ? (dk.n || null) : nodeBoxAt(x, z);
  if (inNode) {
    for (const ei of inNode.out) { const e = edges[ei], to = other(e, inNode.id), d = dirAt(e, inNode.id), hd = hx * d[0] + hz * d[1]; init.push({ e, to, s0: 0, cost: e.cost + (hd < -0.35 ? PEN : hd < 0.35 ? 4 : 0) }); }
  } else {
    const st = dk && dk.e ? (() => { const q = edgePoint(dk.e, dk.e.a, dk.s, {}); return { e: dk.e, t: dk.s / dk.e.len, tx: q.dx, tz: q.dz }; })() : nearestEdge(x, z), e = st.e, hd = hx * st.tx + hz * st.tz;
    init.push({ e, to: e.b, s0: st.t * e.len, cost: (1 - st.t) * e.cost + (hd < -0.3 ? PEN : 0) });
    init.push({ e, to: e.a, s0: (1 - st.t) * e.len, cost: st.t * e.cost + (hd > 0.3 ? PEN : 0) });
  }
  const dist = new Float64Array(E2).fill(Infinity), prev = new Int32Array(E2).fill(-1), done = new Uint8Array(E2);
  const relax = (cost, e, to, code) => { for (const ei of nodes[to].out) { const e2 = edges[ei], i2 = sid(e2, other(e2, to)), c = cost + e2.cost + (e2 === e ? PEN : 0); if (c < dist[i2]) { dist[i2] = c; prev[i2] = code; } } };
  init.forEach((s, k) => relax(s.cost, s.e, s.to, -(k + 2)));
  for (;;) { let u = -1, bd = Infinity; for (let i = 0; i < E2; i++) if (!done[i] && dist[i] < bd) { bd = dist[i]; u = i; } if (u < 0) break; done[u] = 1; const e = edges[u >> 1]; relax(dist[u], e, (u & 1) ? e.a : e.b, u); }
  // остановка справа по ходу a→b?
  const tdx = poi.tdx ?? te.dx, tdz = poi.tdz ?? te.dz; // направление ребра у остановки (на кривых улицах — своё)
  const rightAB = (poi.stop.nx * -tdz + poi.stop.nz * tdx) > 0, sAB = poi.t * te.len;
  let best = Infinity, code = 0, endTo = te.b;
  for (const to of [te.b, te.a]) {
    const ab = to === te.b, sStop = ab ? sAB : te.len - sAB, side = ab === rightAB ? 0 : PEN, i = sid(te, to);
    if (dist[i] < Infinity) { const c = dist[i] - te.len + sStop + side; if (c < best) { best = c; code = i; endTo = to; } }
    init.forEach((s, k) => { if (s.e === te && s.to === to && sStop >= s.s0 - 1.5) { const c = s.cost - (te.len - s.s0) + Math.max(0, sStop - s.s0) + side; if (c < best) { best = c; code = -(k + 2); endTo = to; } } });
  }
  const seq = []; let c = code; while (c >= 0) { seq.push(c); c = prev[c]; } seq.reverse();
  const s0 = init[-c - 2], pts = [[x, z]];
  let curE = s0.e, curTo = s0.to;
  const sStopEnd = endTo === te.b ? sAB : te.len - sAB;
  // выход на полосу первого ребра
  let sCur = s0.s0;
  {
    const from = other(curE, curTo);
    if (inNode) { sCur = edgeBack(inNode, curE) + SW * 0.5 + 1.5; pts.push(lanePoint(curE, from, sCur, laneOff(curE))); }
    else if (seq.length) { const lim = curE.len - edgeBack(nodes[curTo], curE) - SW * 0.5, s1 = Math.min(s0.s0 + 7, lim); if (s1 > s0.s0 + 1) { pts.push(lanePoint(curE, from, s1, laneOff(curE))); sCur = s1; } }
    else if (sStopEnd - s0.s0 > 14) { pts.push(lanePoint(curE, from, s0.s0 + 7, laneOff(curE))); sCur = s0.s0 + 7; }
  }
  for (const i of seq) {
    const e2 = edges[i >> 1], to2 = (i & 1) ? e2.a : e2.b, n = nodes[curTo];
    // по изгибам ребра до узла
    curvePts(curE, other(curE, curTo), sCur, curE.len - edgeBack(n, curE) - SW * 0.5, laneOff(curE), pts);
    if (e2 === curE) { // разворот в узле
      const d = dirTo(curE, curTo), off = laneOff(curE), h = edgeBack(n, curE) + SW * 0.5;
      const yy = n.y || 0; pts.push([n.x - d[0] * h - d[1] * off, n.z - d[1] * h + d[0] * off, yy], [n.x, n.z, yy], [n.x - d[0] * h + d[1] * off, n.z - d[1] * h - d[0] * off, yy]);
    } else turnPath(curTo, curE, e2, laneOff(curE), laneOff(e2), pts);
    sCur = edgeBack(n, e2) + SW * 0.5;
    curE = e2; curTo = to2;
  }
  curvePts(curE, other(curE, curTo), sCur, endTo === curTo ? sStopEnd : curE.len, laneOff(curE), pts);
  // по последнему ребру до остановки
  {
    const lp = lanePoint(te, other(te, endTo), Math.max(sStopEnd - 6, 0), laneOff(te)), last = pts[pts.length - 1], d = dirTo(te, endTo);
    if (Math.hypot(lp[0] - last[0], lp[1] - last[1]) > 2 && (lp[0] - last[0]) * d[0] + (lp[1] - last[1]) * d[1] > 0) pts.push(lp);
    pts.push([poi.stop.x, poi.stop.z]);
  }
  return finish(pts);
}
function finish(pts) {
  // убрать совпадающие точки, посчитать длину
  const out = [pts[0]]; let len = 0;
  for (let i = 1; i < pts.length; i++) { const a = out[out.length - 1], b = pts[i]; const d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > 0.05) { out.push(b); len += d; } }
  return { pts: out, len };
}
// длина пути между двумя точками интереса (для цены поездки)
export function poiDistance(p, q) {
  const r = routeTo(p.stop.x, p.stop.z, Math.sin(p.stop.ang), Math.cos(p.stop.ang), q);
  return r.len;
}
// сколько светофоров на пути (узлы со светофором, через которые проходит ломаная маршрута)
export function routeSignals(pts) {
  const seen = new Set();
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 3));
    for (let k = 0; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; for (const nd of nodes) if (nd.sig && Math.abs(x - nd.x) < nd.bx && Math.abs(z - nd.z) < nd.bz) seen.add(nd.id); }
  }
  return seen.size;
}
// поездка между двумя адресами: длина и число светофоров (для запаса времени)
export function poiTrip(p, q) {
  const r = routeTo(p.stop.x, p.stop.z, Math.sin(p.stop.ang), Math.cos(p.stop.ang), q);
  return { len: r.len, sig: routeSignals(r.pts) };
}
// запас времени на поездку, секунд: 9,2 м/с в среднем, 12 с на посадку и разгон, по 4,5 с на каждый светофор
export const parTime = (len, sig = 0) => len / 9.2 + 12 + 4.5 * sig;
