// Карта Пальма-Бэй: три острова, сетка дорог, кварталы, точки посадки и высадки, граф дорог.
export const SW = 4.6;      // тротуар
export const PW = 6.0;      // набережная
export const BW = 3.4;      // тротуар на мосту
export const CURB = 0.14;
export const WATER_Y = -1.9;
export const RT = { ave: { hw: 6.4, lanes: 2, lw: 3.2 }, st: { hw: 3.7, lanes: 1, lw: 3.7 } };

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
export const BOUNDS = { x0: -260, x1: 470, z0: -230, z1: 440 };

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
function addEdge(a, b, type, kind, o = {}) {
  const dx = Math.sign(b.x - a.x), dz = Math.sign(b.z - a.z);
  const e = { id: edges.length, a: a.id, b: b.id, type, kind, hw: RT[type].hw, lanes: RT[type].lanes, lw: RT[type].lw, dx, dz, len: Math.hypot(b.x - a.x, b.z - a.z), ...o };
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
// полуразмер перекрёстка вдоль направления движения
export function boxHalf(node, dx, dz) { return dx !== 0 ? node.bx : node.bz; }
// расстояние от центра узла до стоп-линии и до середины перехода вдоль плеча
export function armOffsets(node, e) {
  const along = e.kind === 'h' ? node.bx : node.bz;
  // на набережной/мосту тротуар поперечной дороги может быть шире — берём обычный
  return { box: along, cross: along + SW + 2.0, stop: along + SW + 4.1 };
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
  if (x > CANAL.x0 && x < CANAL.x1 && z > Z0 && z < Z1) { for (const b of BRIDGES) if (Math.abs(z - b.z) < b.half) return b; return null; }
  if (z > ANHOR.z0 && z < ANHOR.z1 && x > ANHOR.x0 && x < ANHOR.x1) for (const b of VBRIDGES) if (Math.abs(x - b.x) < b.half) return b;
  return null;
}
export function islandAt(x, z) { for (const I of ISLANDS) if (x >= I.x0 && x <= I.x1 && z >= I.z0 && z <= I.z1) return I; return null; }
export function isLand(x, z) { return !!islandAt(x, z) || !!onBridge(x, z); }
function hSpanHas(j, x, pad) {
  if (j === 1 || j === 2) return x > VX[0] - pad && x < VX[7] + pad;
  for (const I of ISLANDS) if (j >= I.j0 && j <= I.j1 && x > VX[I.i0] - pad && x < VX[I.i1] + pad) return true;
  return false;
}
// 'road' | 'walk' | 'block' | 'water'
export function surface(x, z) {
  if (!isLand(x, z)) return 'water';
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
  for (const I of ISLANDS) { xs.add(+I.x0.toFixed(3)); xs.add(+I.x1.toFixed(3)); zs.add(+I.z0.toFixed(3)); zs.add(+I.z1.toFixed(3)); }
  const X = [...xs].sort((a, b) => a - b), Z = [...zs].sort((a, b) => a - b);
  const cells = [];
  for (let a = 0; a < X.length - 1; a++) for (let b = 0; b < Z.length - 1; b++) {
    const x0 = X[a], x1 = X[a + 1], z0 = Z[b], z1 = Z[b + 1];
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const t = surface(cx, cz);
    if (t === 'water') continue;
    cells.push({ x0, x1, z0, z1, cx, cz, t, corner: t === 'walk' ? cornerAt(cx, cz) : null });
  }
  return cells;
}

// ---------- препятствия ----------
const CELL = 16;
const grid = new Map();
export const colliders = { rects: [], circles: [] };
function gkey(ix, iz) { return ix * 4096 + iz; }
function gadd(o, x0, z0, x1, z1) {
  for (let ix = Math.floor(x0 / CELL); ix <= Math.floor(x1 / CELL); ix++) for (let iz = Math.floor(z0 / CELL); iz <= Math.floor(z1 / CELL); iz++) {
    const k = gkey(ix + 2048, iz + 2048); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(o);
  }
}
export function addRect(x0, z0, x1, z1, tag) {
  const o = { t: 0, x0: Math.min(x0, x1), z0: Math.min(z0, z1), x1: Math.max(x0, x1), z1: Math.max(z0, z1), tag };
  colliders.rects.push(o); gadd(o, o.x0, o.z0, o.x1, o.z1); return o;
}
export function addCircle(x, z, r, tag) {
  const o = { t: 1, x, z, r, tag };
  colliders.circles.push(o); gadd(o, x - r, z - r, x + r, z + r); return o;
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
export function addPoi(id, name, stop, o = {}) {
  const p = { id, name, short: o.short || name, stop, door: o.door || { x: stop.x + stop.nx * 4.6, z: stop.z + stop.nz * 4.6 }, wait: { x: stop.x + stop.nx * 2.9, z: stop.z + stop.nz * 2.9 }, func: o.func || null, weight: o.weight || 1, svc: !!o.svc, model: o.model || null }; // svc — служебное место (заправка): пассажиры туда не ездят
  // ребро дороги, на котором стоит остановка
  for (const e of edges) {
    const a = nodes[e.a], b = nodes[e.b];
    if (stop.kind === 'h' && e.kind === 'h' && e.hj === stop.j && stop.x > Math.min(a.x, b.x) && stop.x <= Math.max(a.x, b.x)) { p.edge = e.id; p.t = (stop.x - a.x) / (b.x - a.x); }
    if (stop.kind === 'v' && e.kind === 'v' && e.vi === stop.i && stop.z > Math.min(a.z, b.z) && stop.z <= Math.max(a.z, b.z)) { p.edge = e.id; p.t = (stop.z - a.z) / (b.z - a.z); }
  }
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
export const PLACE_DO = { shop: 'продажа машин', service: 'улучшения', detail: 'ремонт и покраска' };
export const rides = pois.filter(p => !p.svc); // адреса, между которыми ездят пассажиры

// ---------- маршруты ----------
function projectOnEdge(e, x, z) {
  const a = nodes[e.a], b = nodes[e.b];
  const ux = b.x - a.x, uz = b.z - a.z, L2 = ux * ux + uz * uz;
  let t = ((x - a.x) * ux + (z - a.z) * uz) / L2; t = Math.max(0, Math.min(1, t));
  const px = a.x + ux * t, pz = a.z + uz * t;
  return { t, px, pz, d: Math.hypot(x - px, z - pz) };
}
export function nearestEdge(x, z) {
  let best = null;
  for (const e of edges) { const p = projectOnEdge(e, x, z); if (!best || p.d < best.d) best = { e, ...p }; }
  return best;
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
    for (const ei of nodes[u].out) { const e = edges[ei], v = other(e, u); const nd = dist[u] + e.len; if (nd < dist[v]) { dist[v] = nd; prev[v] = u; pe[v] = ei; } }
  }
  return { dist, prev, pe };
}
// точка на полосе ребра: от узла from, s метров от его центра
function lanePoint(e, from, s, off) {
  const a = nodes[from], b = nodes[other(e, from)];
  const dx = Math.sign(b.x - a.x), dz = Math.sign(b.z - a.z);
  return [a.x + dx * s - dz * off, a.z + dz * s + dx * off];
}
export const laneOff = e => e.hw - e.lw / 2;
// ломаная через перекрёсток: с ребра e1 (входим в узел n) на ребро e2
export function turnPath(n, e1, e2, off1, off2, out, seg = 6) {
  const node = nodes[n];
  const p = nodes[other(e1, n)], q = nodes[other(e2, n)];
  const d1x = Math.sign(node.x - p.x), d1z = Math.sign(node.z - p.z), d2x = Math.sign(q.x - node.x), d2z = Math.sign(q.z - node.z);
  const h1 = boxHalf(node, d1x, d1z) + SW * 0.5, h2 = boxHalf(node, d2x, d2z) + SW * 0.5;
  const A = [node.x - d1x * h1 - d1z * off1, node.z - d1z * h1 + d1x * off1];
  const B = [node.x + d2x * h2 - d2z * off2, node.z + d2z * h2 + d2x * off2];
  const straight = d1x === d2x && d1z === d2z;
  if (straight) { out.push(A, B); return; }
  let C;
  if (d1x === -d2x && d1z === -d2z) C = [node.x + d1x * 2, node.z + d1z * 2];
  else C = [node.x - d1z * off1 - d2z * off2, node.z + d1x * off1 + d2x * off2];
  for (let i = 0; i <= seg; i++) { const t = i / seg, u = 1 - t; out.push([u * u * A[0] + 2 * u * t * C[0] + t * t * B[0], u * u * A[1] + 2 * u * t * C[1] + t * t * B[1]]); }
}
// Маршрут от машины до остановки. Возвращает { pts:[[x,z]...], len }
// Поиск идёт по «направленным рёбрам»: состояние — ребро и узел, к которому едем.
// Разворот в узле и остановка на левой стороне стоят как PEN метров.
const PEN = 26;
const sid = (e, to) => e.id * 2 + (to === e.b ? 0 : 1);
const dirTo = (e, to) => to === e.b ? [e.dx, e.dz] : [-e.dx, -e.dz];
export function nodeBoxAt(x, z, m = SW * 0.5) { for (const n of nodes) if (Math.abs(x - n.x) < n.bx + m && Math.abs(z - n.z) < n.bz + m) return n; return null; }
export function routeTo(x, z, hx, hz, poi) {
  const te = edges[poi.edge], E2 = edges.length * 2;
  // откуда начинаем: внутри перекрёстка — любое из его плеч, иначе — ближайшее ребро в обе стороны
  const init = [], inNode = nodeBoxAt(x, z);
  if (inNode) {
    for (const ei of inNode.out) { const e = edges[ei], to = other(e, inNode.id), d = dirTo(e, to), hd = hx * d[0] + hz * d[1]; init.push({ e, to, s0: 0, cost: e.len + (hd < -0.35 ? PEN : hd < 0.35 ? 4 : 0) }); }
  } else {
    const st = nearestEdge(x, z), e = st.e, hd = hx * e.dx + hz * e.dz;
    init.push({ e, to: e.b, s0: st.t * e.len, cost: (1 - st.t) * e.len + (hd < -0.3 ? PEN : 0) });
    init.push({ e, to: e.a, s0: (1 - st.t) * e.len, cost: st.t * e.len + (hd > 0.3 ? PEN : 0) });
  }
  const dist = new Float64Array(E2).fill(Infinity), prev = new Int32Array(E2).fill(-1), done = new Uint8Array(E2);
  const relax = (cost, e, to, code) => { for (const ei of nodes[to].out) { const e2 = edges[ei], i2 = sid(e2, other(e2, to)), c = cost + e2.len + (e2 === e ? PEN : 0); if (c < dist[i2]) { dist[i2] = c; prev[i2] = code; } } };
  init.forEach((s, k) => relax(s.cost, s.e, s.to, -(k + 2)));
  for (;;) { let u = -1, bd = Infinity; for (let i = 0; i < E2; i++) if (!done[i] && dist[i] < bd) { bd = dist[i]; u = i; } if (u < 0) break; done[u] = 1; const e = edges[u >> 1]; relax(dist[u], e, (u & 1) ? e.a : e.b, u); }
  // остановка справа по ходу a→b?
  const rightAB = (poi.stop.nx * -te.dz + poi.stop.nz * te.dx) > 0, sAB = poi.t * te.len;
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
  {
    const from = other(curE, curTo), d = dirTo(curE, curTo);
    if (inNode) pts.push(lanePoint(curE, from, boxHalf(inNode, d[0], d[1]) + SW * 0.5 + 1.5, laneOff(curE)));
    else if (seq.length) { const lim = curE.len - boxHalf(nodes[curTo], d[0], d[1]) - SW * 0.5, s1 = Math.min(s0.s0 + 7, lim); if (s1 > s0.s0 + 1) pts.push(lanePoint(curE, from, s1, laneOff(curE))); }
    else if (sStopEnd - s0.s0 > 14) pts.push(lanePoint(curE, from, s0.s0 + 7, laneOff(curE)));
  }
  for (const i of seq) {
    const e2 = edges[i >> 1], to2 = (i & 1) ? e2.a : e2.b, n = nodes[curTo];
    if (e2 === curE) { // разворот в узле
      const d = dirTo(curE, curTo), off = laneOff(curE), h = boxHalf(n, d[0], d[1]) + SW * 0.5;
      pts.push([n.x - d[0] * h - d[1] * off, n.z - d[1] * h + d[0] * off], [n.x, n.z], [n.x - d[0] * h + d[1] * off, n.z - d[1] * h - d[0] * off]);
    } else turnPath(curTo, curE, e2, laneOff(curE), laneOff(e2), pts);
    curE = e2; curTo = to2;
  }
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
