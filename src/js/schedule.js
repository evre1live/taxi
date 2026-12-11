// Город по расписанию (этап 11.9). Автобусы двух маршрутов ходят по кругу и стоят на остановках: люди садятся и выходят,
// у остановки — табло «№1 · через 1:05». Скорая с мигалкой и сиреной ездит на вызовы: поток прижимается к обочине;
// пропустил её — спасибо и премия, загородил дорогу — штраф с камеры. Пеликаны днём облетают центр над водой,
// на закате садятся на причал, на рассвете взлетают. Дельфины выходят к пляжу на рассвете и на закате и прыгают.
// Чайки сидят на сваях причала и порта, над пляжем и портом кружат ещё несколько.
// Пеликаны, дельфины и чайки — модели из «Рыбака» (тоже Tripo, tools/fauna.py); пока они грузятся или если не пришли —
// фигурки из кода.
import * as THREE from 'three';
import { edges, nodes, stopG, SW, CURB, WATER_Y, addRect, addCircle, projectOnEdge, edgeBack, edgePoint, rides } from './map.js';
import { Batch } from './geom.js';
import { halo, pool } from './props.js';
import { TEX, U } from './gfx.js';
import { PROTO } from './props.js';
import { lightBar } from './traffic.js';
import { model, repaint, lodOf } from './models.js';
import { carSolid } from './vehicles.js';
import { carMaterials } from './car.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sm = k => k * k * (3 - 2 * k);

// ---------- автобусы ----------
// len, wid, H — кузов (м); k — скорость от обычного потока; dwell — сколько стоит на остановке (не меньше), maxDwell — дольше не ждёт;
// v — средняя скорость для табло (м/с); near — с какого расстояния видно табло; wait — сколько человек ждёт (до);
// refill — через сколько секунд подходит новый; lost — застрял по дороге дольше — едет к следующей остановке; door — передняя дверь от носа;
// spare — столько мест в общем списке людей не занимать (пассажиры, концерт и праздник важнее); show — люди ждут только на остановках
// ближе этого к такси (дальше на 50 м — уходят): их не видно, а место в общем списке людей нужнее пассажирам и прохожим
export const BUS = { len: 9.6, wid: 2.5, H: 3.05, k: 0.92, dwell: 6.5, maxDwell: 14, v: 6.2, near: 42, wait: 3, refill: [14, 30], lost: 260, door: 1.0, spare: 30, show: 170 }; // door: у модели этапа 12.5 передняя дверь ближе к носу (середина — в 0,8 м от него)
// маршруты: остановки по ходу автобуса (он едет по правой стороне, остановка — справа): [название, x, z, куда едет: dx, dz]
export const BUS_ROUTES = [
  { id: 1, name: 'Вокруг центра', sign: 'ВОКРУГ ЦЕНТРА', col: 0xff8a3c, css: '#ff8a3c', ad: 0xff6fae, buses: 2, stops: [
    ['Северная набережная', 37.5, -114, 1, 0], ['Канальная набережная', 150, 0, 0, 1], ['Южная набережная', 37.5, 114, -1, 0], ['Западная набережная', -150, -76, 0, -1]] },
  { id: 2, name: 'Пляж — Новый город', sign: 'ПЛЯЖ — НОВЫЙ ГОРОД', col: 0x2fb6d6, css: '#2fb6d6', ad: 0x8fe07a, buses: 2, stops: [
    ['ул. Рио', 288, 0, 0, 1], ['Океан-драйв', 0, 76, 0, 1], ['Новый город', 0, 207.4, 0, 1], ['ул. Мятная', 75, 0, 0, -1], ['ул. Лимонная', 251, -38, 1, 0]] },
];
// остановка у бордюра ближней улицы: e, t — ребро и доля от его узла a; from — узел, с которого въезжает автобус; along — метров от него;
// (nx, nz) — к тротуару, (ux, uz) — куда едет автобус; (sx, sz) — середина павильона (у дальнего края тротуара, чуть впереди точки остановки)
function makeStop(r, idx, [name, x, z, fx, fz]) {
  let best = null;
  for (const e of edges) { if (e.hwy || e.via || e.bridge || e.gen) continue; const p = projectOnEdge(e, x, z); if (!best || p.d < best.d) best = { e, ...p }; }
  const e = best.e, ab = fx * best.tx + fz * best.tz >= 0, s = best.t * e.len, st = stopG(e.id, s, ab ? 1 : -1);
  const ux = ab ? best.tx : -best.tx, uz = ab ? best.tz : -best.tz;
  const ax = st.x - st.nx * (e.hw - 1.45), az = st.z - st.nz * (e.hw - 1.45), back = e.hw + SW - 0.8;
  return { route: r.id, r, idx, name, e, t: st.t, from: ab ? e.a : e.b, along: ab ? s : e.len - s, x: st.x, z: st.z, nx: st.nx, nz: st.nz, ux, uz,
    sx: ax + st.nx * back + ux * 1.6, sz: az + st.nz * back + uz * 1.6, ry: Math.atan2(st.nx, st.nz), people: [], want: 0, next: 0 };
}
export const BUS_STOPS = [];
for (const r of BUS_ROUTES) r.stopsX = r.stops.map((s, i) => { const S = makeStop(r, i, s); BUS_STOPS.push(S); return S; });
// место у остановки: здесь улица не ставит пальмы, фонари и скамейки (путь людей к двери автобуса свободен)
export const busStopNear = (x, z, r = 5.4) => BUS_STOPS.some(S => Math.hypot(x - S.sx, z - S.sz) < r);
// точка павильона в мире: a — вдоль улицы (по ходу автобуса), d — поперёк (плюс — к домам, минус — к дороге)
const at = (S, a, d) => ({ x: S.sx + S.ux * a + S.nx * d, z: S.sz + S.uz * a + S.nz * d });

// Павильон остановки. Модель из Tripo (pr-busstop) встаёт, когда придёт (Schedule.useModels); до тех пор и без неё — павильон
// из кода: стеклянные стенки, крыша с полосой цвета маршрута, скамья, расписание, световой короб с афишей, у бордюра — столб
// с табличкой. Он собирается в отдельную сетку (STOP_GEO), чтобы его можно было убрать. Свет под крышей вечером — в квартале.
// STOP — середина модели от середины павильона из кода (м, к дороге) и сколько её стенки занимают: вдоль, поперёк
export const STOP_GEO = { geo: null }, STOP = { shift: -0.5, w: 3.7, d: 2.4 };
export function buildBusStops(world) {
  const metal = 0x4a4652, glass = 0xbfe6ee, white = 0xfff6ea, wood = 0xd9a070, dark = 0x2a2230, b = new Batch();
  for (const S of BUS_STOPS) {
    const ch = world.at(S.sx, S.sz), R = S.r, pd = -(SW - 0.8) + 0.5;
    b.at(S.sx, CURB, S.sz, S.ry); // местные оси: +X — по ходу автобуса, +Z — к домам
    for (const [px, pz] of [[-1.75, -0.6], [1.75, -0.6], [-1.75, 0.62], [1.75, 0.62]]) b.box(px, 0, pz, 0.09, 2.46, 0.09, metal);
    b.box(0, 2.46, 0.02, 3.95, 0.12, 1.75, white);
    b.box(0, 2.42, -0.87, 3.95, 0.22, 0.07, R.col);
    b.box(0, 2.4, 0, 3.2, 0.05, 0.3, 0xfff1c8, { g: 0.75, f: 8 });
    b.box(0, 0.18, 0.64, 3.4, 2.2, 0.05, glass);
    for (const sx of [-1.72, 1.72]) b.box(sx, 0.18, 0.06, 0.05, 2.2, 1.1, glass);
    b.box(1.66, 0.5, 0.02, 0.1, 1.5, 0.9, R.ad, { g: 0.42 });
    b.box(0, 0.42, 0.4, 2.5, 0.07, 0.44, wood); b.box(0, 0.62, 0.6, 2.5, 0.36, 0.05, wood);
    for (const lx of [-1.05, 1.05]) b.box(lx, 0, 0.4, 0.07, 0.42, 0.36, metal);
    b.box(-1.15, 0.95, 0.61, 0.72, 0.9, 0.03, white); for (let i = 0; i < 5; i++) b.box(-1.15, 1.08 + i * 0.15, 0.595, 0.52, 0.03, 0.012, 0x6a5a6a);
    b.box(3.2, 0, pd, 0.09, 2.95, 0.09, metal);
    b.box(3.2, 2.3, pd, 0.06, 0.62, 0.62, R.col); b.box(3.2, 2.41, pd, 0.08, 0.4, 0.4, white); b.box(3.2, 2.52, pd, 0.09, 0.13, 0.26, dark); b.box(3.2, 2.47, pd, 0.09, 0.05, 0.32, dark);
    b.pop();
    const lc = at(S, 0, -0.1), pc = at(S, 0, -0.9);
    halo(ch.halo, lc.x, CURB + 2.35, lc.z, 1.6, 0xffe6b0); pool(ch.halo, pc.x, pc.z, 5.5, 0x6a5030);
    // столкновения — по павильону-модели (он чуть больше павильона из кода и накрывает его)
    const a0 = STOP.shift - STOP.d / 2, a1 = STOP.shift + STOP.d / 2, cs = [at(S, -STOP.w / 2, a0), at(S, STOP.w / 2, a0), at(S, -STOP.w / 2, a1), at(S, STOP.w / 2, a1)];
    addRect(Math.min(...cs.map(q => q.x)), Math.min(...cs.map(q => q.z)), Math.max(...cs.map(q => q.x)), Math.max(...cs.map(q => q.z)), 'shelter');
  }
  STOP_GEO.geo = b.build();
}

// своя сетка с цветами вершин в линейном виде (у пеликанов и дельфинов — простой материал без общего шейдера города)
function lin(g) {
  const c = g.attributes.color, n = c.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = Math.pow(c.getX(i), 2.2); a[i * 3 + 1] = Math.pow(c.getY(i), 2.2); a[i * 3 + 2] = Math.pow(c.getZ(i), 2.2); }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('aFx');
  return g;
}

// Автобус из кода: низ цвета маршрута, верх белый, длинная лента окон (вечером тёплый свет, силуэты пассажиров), две двери справа,
// большое лобовое стекло с табло, кондиционер на крыше, колёса в арках. Местные оси: +Z — вперёд, X — поперёк
function busGeo(R) {
  const b = new Batch(), L1 = BUS.len / 2, L0 = -L1, W = BUS.wid, hw = W / 2, col = R.col;
  const white = 0xfff8ee, dark = 0x2a2230, glass = 0x33435e, door = 0x26324a, tire = 0x26222a, rim = 0xd8dde0, sil = 0x1c2030;
  const AX = [L1 - 2.25, L0 + 2.45];
  for (const [z0, z1] of [[L0, AX[1] - 0.62], [AX[1] + 0.62, AX[0] - 0.62], [AX[0] + 0.62, L1]]) b.box(0, 0.36, (z0 + z1) / 2, W, 0.9, z1 - z0, col, { f: 63 });
  for (const az of AX) { b.box(0, 1.02, az, W, 0.24, 1.24, col, { f: 63 }); b.box(0, 0.26, az, W - 0.42, 0.8, 1.22, dark, { f: 3 }); }
  b.box(0, 1.26, 0, W, 1.66, L1 - L0, white, { f: 63 });
  b.box(0, 2.92, 0, W - 0.1, 0.1, L1 - L0 - 0.1, white);
  b.box(0, 3.02, -0.9, 1.5, 0.24, 2.6, 0xe2dcd2); for (let i = 0; i < 4; i++) b.box(0, 3.26, -1.9 + i * 0.66, 1.3, 0.01, 0.2, 0xb8b0a6);
  b.box(0, 1.2, 0, W + 0.02, 0.08, L1 - L0 + 0.02, dark, { f: 51 });
  b.box(0, 2.62, 0, W + 0.02, 0.1, L1 - L0 + 0.02, col, { f: 51 });
  // окна по бокам: одна стеклянная лента, поверх — стойки и силуэты пассажиров (окна — «окна» города: вечером светятся)
  const y0 = 1.45, y1 = 2.55, zA = L0 + 0.45, zB = L1 - 0.4;
  for (const sd of [-1, 1]) {
    const x = sd * (hw + 0.012);
    if (sd > 0) b.qn([x, y0, zB], [x, y0, zA], [x, y1, zA], [x, y1, zB], 1, 0, 0, glass, 0.05);
    else b.qn([x, y0, zA], [x, y0, zB], [x, y1, zB], [x, y1, zA], -1, 0, 0, glass, 0.05);
    for (let z = zA + 1.5; z < zB - 0.3; z += 1.55) b.box(sd * (hw + 0.02), y0, z, 0.04, y1 - y0, 0.1, dark);
    for (const [z, k] of [[-3.3, 0], [-1.6, 1], [0.9, 2], [2.6, 3]]) { if ((k + (sd > 0 ? 1 : 0)) % 3 === 0) continue; const xs = sd * (hw + 0.03); b.ball(xs, 2.03, z, 0.012, 0.14, 0.12, sil, { ws: 6, hs: 4 }); b.ball(xs, 1.62, z, 0.012, 0.16, 0.25, sil, { ws: 6, hs: 4 }); }
  }
  // двери справа (−X): передняя и средняя — стекло до пола, посередине тёмная щель
  for (const [za, zb] of [[L1 - 1.55, L1 - 0.45], [-0.55, 0.55]]) {
    const x = -(hw + 0.02);
    b.qn([x, 0.48, za], [x, 0.48, zb], [x, 2.55, zb], [x, 2.55, za], -1, 0, 0, door, 0.05);
    b.box(x - 0.005, 0.48, (za + zb) / 2, 0.02, 2.07, 0.04, dark); b.box(x - 0.005, 2.53, (za + zb) / 2, 0.02, 0.05, zb - za, dark);
  }
  // перёд: лобовое стекло, табло, фары, бампер, зеркала; зад: стекло, фонари, бампер
  { const z = L1 + 0.012, xa = -hw + 0.12, xb = hw - 0.12;
    b.qn([xa, 1.3, z], [xb, 1.3, z], [xb, 2.45, z], [xa, 2.45, z], 0, 0, 1, glass, 0.05);
    b.qn([xa + 0.2, 1.5, z + 0.003], [xa + 0.55, 1.5, z + 0.003], [xa + 0.95, 2.4, z + 0.003], [xa + 0.6, 2.4, z + 0.003], 0, 0, 1, 0x5d7fa8); }
  b.box(0, 2.5, L1 - 0.03, W - 0.36, 0.32, 0.08, 0x1a1420);
  for (const sd of [-1, 1]) {
    b.box(sd * (hw - 0.34), 0.62, L1 + 0.005, 0.4, 0.2, 0.04, 0xfff4d8, { g: 0.9 });
    b.box(sd * (hw - 0.08), 0.64, L1 + 0.004, 0.12, 0.14, 0.04, 0xffb040, { g: 0.55 });
    b.box(sd * (hw - 0.2), 0.55, L0 - 0.005, 0.22, 0.55, 0.04, 0xff3a3a, { g: 0.62 });
    b.box(sd * (hw + 0.2), 1.72, L1 - 0.22, 0.07, 0.36, 0.14, dark); b.box(sd * (hw + 0.09), 2.08, L1 - 0.22, 0.22, 0.04, 0.04, dark);
  }
  b.box(0, 0.28, L1 + 0.04, W - 0.04, 0.24, 0.1, dark); b.box(0, 0.28, L0 - 0.04, W - 0.04, 0.24, 0.1, dark);
  { const z = L0 - 0.012, xa = -hw + 0.3, xb = hw - 0.3; b.qn([xb, 1.75, z], [xa, 1.75, z], [xa, 2.5, z], [xb, 2.5, z], 0, 0, -1, glass, 0.05); }
  // колёса в арках
  for (const az of AX) for (const sd of [-1, 1]) {
    b.push(new THREE.Matrix4().makeRotationZ(Math.PI / 2).setPosition(sd * (hw - 0.18), 0.5, az));
    b.cyl(0, -0.16, 0, 0.5, 0.5, 0.32, 14, tire); b.cyl(0, -0.17, 0, 0.27, 0.27, 0.34, 10, rim);
    b.pop();
  }
  return b.build();
}

// табло автобуса: номер и куда едет (спереди), номер (по бокам и сзади) — один холст на оба маршрута
let signTex = null;
function signTexture() {
  if (signTex) return signTex;
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  BUS_ROUTES.forEach((R, i) => {
    g.fillStyle = '#16121c'; g.fillRect(i * 256, 0, 256, 64);
    g.fillStyle = '#ffb84a'; g.font = '700 34px Oswald, sans-serif'; g.textBaseline = 'middle'; g.fillText(String(R.id), i * 256 + 12, 33);
    g.font = '600 22px Oswald, sans-serif'; g.fillText(R.sign, i * 256 + 44, 34, 200);
    g.fillStyle = '#fff8ee'; g.fillRect(i * 128, 64, 128, 64);
    g.fillStyle = R.css; g.beginPath(); g.arc(i * 128 + 64, 96, 28, 0, 7); g.fill();
    g.fillStyle = '#fff8ee'; g.font = '700 38px Oswald, sans-serif'; g.textAlign = 'center'; g.fillText(String(R.id), i * 128 + 64, 98); g.textAlign = 'left';
  });
  signTex = new THREE.CanvasTexture(c); signTex.colorSpace = THREE.SRGBColorSpace; signTex.anisotropy = 4;
  return signTex;
}
const signGeo = {};
function signMesh(R) {
  const i = BUS_ROUTES.indexOf(R), L1 = BUS.len / 2, L0 = -L1, hw = BUS.wid / 2;
  if (!signGeo[R.id]) {
    const pos = [], uv = [], idx = [];
    const quad = (pts, u0, v0, u1, v1) => { const k = pos.length / 3; for (const p of pts) pos.push(...p); uv.push(u0, v0, u1, v0, u1, v1, u0, v1); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
    const fw = BUS.wid - 0.44, fy = 2.53, fz = L1 + 0.035; // спереди
    quad([[-fw / 2, fy, fz], [fw / 2, fy, fz], [fw / 2, fy + 0.26, fz], [-fw / 2, fy + 0.26, fz]], i * 0.5, 0.5, i * 0.5 + 0.5, 1);
    const s = 0.42, y = 1.98, z = L1 - 0.95; // по бокам — номер на стекле у водителя
    quad([[hw + 0.04, y, z + s / 2], [hw + 0.04, y, z - s / 2], [hw + 0.04, y + s, z - s / 2], [hw + 0.04, y + s, z + s / 2]], i * 0.25, 0, i * 0.25 + 0.25, 0.5);
    quad([[-hw - 0.04, y, z - s / 2], [-hw - 0.04, y, z + s / 2], [-hw - 0.04, y + s, z + s / 2], [-hw - 0.04, y + s, z - s / 2]], i * 0.25, 0, i * 0.25 + 0.25, 0.5);
    quad([[s / 2, 2.0, L0 - 0.035], [-s / 2, 2.0, L0 - 0.035], [-s / 2, 2.0 + s, L0 - 0.035], [s / 2, 2.0 + s, L0 - 0.035]], i * 0.25, 0, i * 0.25 + 0.25, 0.5);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    signGeo[R.id] = g;
  }
  const m = new THREE.Mesh(signGeo[R.id], signMesh.mat || (signMesh.mat = new THREE.MeshBasicMaterial({ map: signTexture(), toneMapped: false })));
  m.renderOrder = 3; return m;
}

// номер маршрута у модели автобуса: круглые таблички сзади и по бокам у кабины (картинки — та же текстура, что у табло)
function numMesh(R, P) {
  const i = BUS_ROUTES.indexOf(R), pos = [], uv = [], idx = [], s = 0.5, hw = BUS.wid / 2 + 0.06, y = P.H * 0.62;
  const quad = (pts) => { const k = pos.length / 3; for (const p of pts) pos.push(...p); uv.push(i * 0.25, 0, i * 0.25 + 0.25, 0, i * 0.25 + 0.25, 0.5, i * 0.25, 0.5); idx.push(k, k + 1, k + 2, k, k + 2, k + 3); };
  const z = P.L1 - 1.6, zb = P.L0 - 0.04;
  quad([[hw, y, z + s / 2], [hw, y, z - s / 2], [hw, y + s, z - s / 2], [hw, y + s, z + s / 2]]);
  quad([[-hw, y, z - s / 2], [-hw, y, z + s / 2], [-hw, y + s, z + s / 2], [-hw, y + s, z - s / 2]]);
  quad([[s / 2, y, zb], [-s / 2, y, zb], [-s / 2, y + s, zb], [s / 2, y + s, zb]]);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, signMesh.mat || (signMesh.mat = new THREE.MeshBasicMaterial({ map: signTexture(), toneMapped: false }))); m.renderOrder = 3;
  return m;
}

// люди на остановках и у дверей: маленький планировщик (как у пассажиров такси)
function runJobs(p, dt) {
  const j = p.jobs && p.jobs[0]; if (!j) { p.moving = false; return true; }
  if (j.t === 'walk') {
    const dx = j.x - p.x, dz = j.z - p.z, d = Math.hypot(dx, dz), sp = j.sp || 1.5;
    if (d < 0.12 || d < sp * dt) { p.x = j.x; p.z = j.z; p.moving = false; p.jobs.shift(); }
    else { p.x += dx / d * sp * dt; p.z += dz / d * sp * dt; p.a = Math.atan2(dx, dz); p.moving = true; p.speed = sp; }
  } else if (j.t === 'wait') { p.moving = false; j.d -= dt; if (j.d <= 0) p.jobs.shift(); }
  else if (j.t === 'do') { j.f(p); p.jobs.shift(); }
  return false;
}

class Buses {
  constructor(S) { this.S = S; this.list = []; this.walk = []; this.protos = {}; this.R = S.R; this.boarded = 0; this.alighted = 0; }
  // модель автобуса из Tripo (traffic-bus), перекрашенная в цвет маршрута; не пришла — автобус из кода с табло
  proto(R) {
    if (this.protos[R.id]) return this.protos[R.id];
    const m = model('traffic-bus');
    if (m) return (this.protos[R.id] = { model: 'traffic-bus', geo: m.geo, ...lodOf(m), glass: m.glassGeo, tex: repaint(m.tex, m.meta.paint, R.col), meta: m.meta, len: m.meta.L1 - m.meta.L0, wid: BUS.wid, L1: m.meta.L1, L0: m.meta.L0, H: m.meta.H });
    const M = carMaterials();
    return (this.protos[R.id] = { geo: busGeo(R), mat: M.sharedMat, len: BUS.len, wid: BUS.wid, L1: BUS.len / 2, L0: -BUS.len / 2, H: BUS.H });
  }
  // длина перегона от остановки j до следующей (м по дорогам): для табло
  segs() {
    const T = this.S.traffic;
    for (const r of BUS_ROUTES) r.seg = r.stopsX.map((st, j) => { const nx = r.stopsX[(j + 1) % r.stopsX.length], D = T.goalDist(nx.e, nx.t, nx.from), exit = st.e.a === st.from ? st.e.b : st.e.a; return (st.e.len - st.along) + D[exit]; });
  }
  spawn() {
    const T = this.S.traffic; if (!T || this.list.length) return;
    if (!BUS_ROUTES[0].seg) this.segs();
    for (const r of BUS_ROUTES) for (let k = 0; k < r.buses; k++) {
      const i = Math.floor(k * r.stopsX.length / r.buses), st = r.stopsX[i], lane = st.e.lanes === 2 ? 1 : 0;
      const s0 = edgeBack(nodes[st.from], st.e) + SW * 0.5 + BUS.len / 2 + 1; let s = Math.max(s0, st.along - 26);
      for (let n = 0; n < 3 && T.cars.some(c => c.e === st.e && c.from === st.from && Math.abs(c.s - s) < 11); n++) s = Math.max(s0, s - 12);
      const c = T.spawnCar(this.proto(r), false, st.e, st.from, s, lane, BUS.k);
      c.bus = r.id; const P = this.proto(r); c.mesh.add(P.model ? numMesh(r, P) : signMesh(r)); // у модели — круглые номера, у автобуса из кода — табло
      const B = { r, c, i, st: 'drive', t: 0, go: 0, board: [], n: 0 }; this.list.push(B); this.target(B); // n — сколько человек сел в этот автобус
    }
    for (const S of BUS_STOPS) { S.want = 1 + Math.floor(this.R() * BUS.wait); S.next = 4 + this.R() * 10; S.on = false; }
  }
  // убрать автобусы и людей у остановок; люди уходят в обратном порядке — номера в общем списке прохожих возвращаются как были
  remove() {
    const T = this.S.traffic, P = this.S.people, ps = [];
    for (const B of this.list) { T.removeCar(B.c); ps.push(...B.board); }
    ps.push(...this.walk); for (const S of BUS_STOPS) { ps.push(...S.people); S.people.length = 0; S.on = false; }
    ps.sort((a, b) => b.idx - a.idx); for (const p of ps) P.remove(p); // старшие номера — первыми: младшие снова наверху стопки свободных
    this.list.length = 0; this.walk.length = 0;
  }
  // остановка далеко от такси: ждущие уходят (старшие номера — первыми, см. remove)
  clearStop(S) { const P = this.S.people; S.people.sort((a, b) => b.idx - a.idx).forEach(p => P.remove(p)); S.people.length = 0; S.on = false; }
  target(B) { const st = B.r.stopsX[B.i]; this.S.traffic.setGoal(B.c, st.e, st.t, st.from, true); B.st = 'drive'; B.go = 0; }
  curb(c) { return Math.max(0, c.e.hw - this.S.traffic.off(c.e, c.lane) - BUS.wid / 2 - 0.05); }
  // где у стоящего автобуса передняя дверь (на тротуаре у бордюра)
  door(B, st) { const c = B.c, f = BUS.len / 2 - BUS.door; return { x: c.x + c.fx * f + st.nx * (BUS.wid / 2 + 0.35), z: c.z + c.fz * f + st.nz * (BUS.wid / 2 + 0.35) }; }
  // место ожидающего под крышей павильона (лицом к дороге)
  slot(S, k) { return at(S, [-0.95, 0.05, 1.0][k % 3], -0.3); }
  addWaiting(S, walkIn = true) {
    const P = this.S.people, k = S.people.length; if (k >= 3 || P.free.length < BUS.spare) return null;
    const sl = this.slot(S, k), side = this.R() < 0.5 ? -1 : 1, from = walkIn ? at(S, side * (9 + this.R() * 4), -1.7) : sl;
    const p = P.add({ x: from.x, z: from.z, y: CURB, a: Math.atan2(-S.nx, -S.nz), seed: 50000 + Math.floor(this.R() * 1e6) }); if (!p) return null;
    p.jobs = walkIn ? [{ t: 'walk', x: sl.x, z: sl.z, sp: 1.3 }, { t: 'do', f: q => { q.a = Math.atan2(-S.nx, -S.nz); q.dirty = true; } }] : [];
    S.people.push(p); return p;
  }
  arrive(B, st) {
    const c = B.c, T = this.S.traffic, P = this.S.people;
    c.halt = true; if (c.hold) { if (c.hold.lock === c) c.hold.lock = null; c.hold = null; } T.clearGoal(c);
    B.st = 'stop'; B.t = 0;
    const dp = this.door(B, st);
    // ждущие идут к передней двери и садятся
    st.people.forEach((p, k) => { p.jobs = [{ t: 'wait', d: 0.3 + k * 0.7 }, { t: 'walk', x: dp.x + st.nx * 0.5, z: dp.z + st.nz * 0.5, sp: 1.5 }, { t: 'walk', x: dp.x, z: dp.z, sp: 1.2 }, { t: 'do', f: q => { q.gone = true; } }]; B.board.push(p); });
    st.people.length = 0;
    // выходят 0–2 человека: от двери на тротуар и по своим делам вдоль улицы
    const car = this.car, near = car && Math.hypot(st.sx - car.x, st.sz - car.z) < BUS.show;
    const n = near && this.walk.length < 10 && P.free.length > BUS.spare ? Math.floor(this.R() * 3) : 0;
    for (let k = 0; k < n; k++) {
      const p = P.add({ x: dp.x - st.nx * 0.3, z: dp.z - st.nz * 0.3, y: CURB, a: Math.atan2(st.nx, st.nz), seed: 70000 + Math.floor(this.R() * 1e6) }); if (!p) break;
      const side = this.R() < 0.5 ? -1 : 1, w = { x: dp.x + st.nx * 2.2, z: dp.z + st.nz * 2.2 };
      p.vis = false; p.dirty = true;
      p.jobs = [{ t: 'wait', d: 0.6 + k * 0.9 }, { t: 'do', f: q => { q.vis = true; q.dirty = true; } }, { t: 'walk', x: w.x, z: w.z, sp: 1.4 }, { t: 'walk', x: w.x + st.ux * side * (9 + this.R() * 5), z: w.z + st.uz * side * (9 + this.R() * 5), sp: 1.35 }, { t: 'do', f: q => { q.gone = true; } }];
      this.walk.push(p); this.alighted++;
    }
    st.want = 1 + Math.floor(this.R() * BUS.wait); st.next = BUS.refill[0] + this.R() * (BUS.refill[1] - BUS.refill[0]);
  }
  leave(B) { const c = B.c, P = this.S.people; for (const p of B.board) P.remove(p); B.board.length = 0; c.halt = false; c.park = null; B.i = (B.i + 1) % B.r.stopsX.length; this.target(B); }
  update(dt, car) {
    const P = this.S.people; this.car = car;
    for (const B of this.list) {
      const c = B.c, st = B.r.stopsX[B.i];
      if (B.st === 'drive') {
        B.go += dt;
        const on = c.st === 'edge' && c.e === st.e && c.from === st.from, left = on ? st.along - c.s : Infinity;
        if (on && left < 24) c.park = this.curb(c) * clamp(1 - (left - 3) / 20, 0, 1); // к остановке прижимается к бордюру
        if (on && left < 0.8 && c.v < 0.3) this.arrive(B, st);
        else if (B.go > BUS.lost) { c.park = null; B.i = (B.i + 1) % B.r.stopsX.length; this.target(B); } // застрял — к следующей остановке
      } else {
        B.t += dt;
        for (let k = B.board.length - 1; k >= 0; k--) { const p = B.board[k]; runJobs(p, dt); if (p.gone) { P.remove(p); B.board.splice(k, 1); this.boarded++; B.n++; } }
        if (B.t > BUS.dwell && (!B.board.length || B.t > BUS.maxDwell)) this.leave(B);
      }
    }
    for (let k = this.walk.length - 1; k >= 0; k--) { const p = this.walk[k]; runJobs(p, dt); if (p.gone) { P.remove(p); this.walk.splice(k, 1); } }
    for (const S of BUS_STOPS) {
      // люди ждут только у остановок рядом с такси (car — null в меню: тогда всё как есть)
      const dc = car ? Math.hypot(S.sx - car.x, S.sz - car.z) : 0;
      if (car && dc > BUS.show + 50) { if (S.on || S.people.length) this.clearStop(S); continue; }
      if (car && !S.on && dc < BUS.show) { S.on = true; for (let k = 0; k < 3 && S.people.length < S.want; k++) if (!this.addWaiting(S, false)) break; } // подъехали — люди уже стоят
      for (const p of S.people) if (p.jobs && p.jobs.length) runJobs(p, dt);
      if (S.on && S.people.length < S.want) { S.next -= dt; if (S.next <= 0) { this.addWaiting(S, true); S.next = BUS.refill[0] + this.R() * (BUS.refill[1] - BUS.refill[0]); } }
    }
  }
  // через сколько секунд к остановке S подойдёт ближайший автобус её маршрута (0 — стоит у неё)
  eta(S) {
    const r = S.r, n = r.stopsX.length, T = this.S.traffic; let best = Infinity;
    for (const B of this.list) {
      if (B.r !== r) continue; let t, j;
      if (B.st === 'stop') { if (B.i === S.idx) return 0; t = Math.max(0, BUS.dwell - B.t) + r.seg[B.i] / BUS.v; j = (B.i + 1) % n; }
      else { t = T.goalLeft(B.c) / BUS.v; j = B.i; }
      for (let g = 0; j !== S.idx && g < n; g++) { t += BUS.dwell + r.seg[j] / BUS.v; j = (j + 1) % n; }
      best = Math.min(best, t);
    }
    return best;
  }
  etaText(S) { const t = this.eta(S); if (!isFinite(t)) return '—'; if (t < 1) return 'у остановки'; if (t < 12) return 'подходит'; const s = Math.round(t); return `через ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }
}

// ---------- скорая ----------
// first — первый вызов через (с); gap — между вызовами; scene — сколько стоит на месте вызова; near — вызов на таком расстоянии от такси (м);
// minD — не ближе к самой скорой; behind — с какого расстояния скорая «сзади»; block — сколько секунд такси может держать её; reward, fine — $
export const AMB = { first: 50, gap: [80, 140], scene: 14, near: [110, 420], minD: 160, behind: 45, block: 7, reward: 6, lost: 150, bar: [2.0, 1.18] }; // bar — мигалка модели скорой (этап 12.5: на крыше кабины): высота под огни, z
function ambProto() {
  const a = model('traffic-ambulance');
  if (a) return { model: 'traffic-ambulance', geo: a.geo, ...lodOf(a), glass: a.glassGeo, tex: a.tex, meta: a.meta, len: a.meta.L1 - a.meta.L0, wid: a.meta.W, L1: a.meta.L1, L0: a.meta.L0, H: a.meta.H, bar: AMB.bar };
  const m = model('traffic-van');
  if (m) return { model: 'traffic-van', geo: m.geo, ...lodOf(m), glass: m.glassGeo, tex: repaint(m.tex, m.meta.paint, 0xf6f4f0), meta: m.meta, len: m.meta.L1 - m.meta.L0, wid: m.meta.W, L1: m.meta.L1, L0: m.meta.L0, H: m.meta.H };
  const c = carSolid('van', { body: 0xf6f4f0 }), M = carMaterials();
  return { geo: c.b.build(), mat: M.sharedMat, len: c.S.L1 - c.S.L0, wid: c.S.W, L1: c.S.L1, L0: c.S.L0, H: 1.95 };
}
// красная полоса и кресты на стенках грузового отсека (от задка до передних колёс), крест на крыше,
// два фонаря мигалки — там же, где вспыхивают её огни (lightBar): одна сетка поверх кузова
function ambDecals(P) {
  const b = new Batch(), hw = P.wid / 2 + 0.012, H = P.H || 1.95, red = 0xe8322a, white = 0xfdfaf6, L = P.L1 - P.L0;
  const z0 = P.L0 + 0.15, z1 = P.L0 + L * 0.66, zc = (z0 + z1) / 2 + 0.1;
  for (const sd of [-1, 1]) {
    b.box(sd * hw, 0.86, (z0 + z1) / 2, 0.02, 0.16, z1 - z0, red, { f: 3 });
    b.box(sd * hw, H * 0.6 - 0.25, zc, 0.025, 0.5, 0.15, red, { f: 3 }); b.box(sd * hw, H * 0.6 - 0.07, zc, 0.025, 0.15, 0.5, red, { f: 3 });
  }
  const zr = P.L0 + L * 0.3;
  b.box(0, H - 0.005, zr, 0.26, 0.02, 0.8, red, { f: 4 }); b.box(0, H - 0.005, zr, 0.8, 0.02, 0.26, red, { f: 4 });
  b.box(0.3, H - 0.04, 0.1, 0.34, 0.17, 0.3, 0xff5040, { g: 0.3 }); b.box(-0.3, H - 0.04, 0.1, 0.34, 0.17, 0.3, white, { g: 0.3 });
  return b.build();
}
class Ambulance {
  constructor(S) { this.S = S; this.c = null; this.st = 'idle'; this.t = AMB.first; this.calls = 0; this.poi = null; this.met = false; this.done = false; this.behind = false; this.yields = 0; this.blocks = 0; }
  spawn() {
    const T = this.S.traffic; if (!T || this.c) return;
    const P = ambProto(); let e = null;
    for (let i = 0; i < 80 && !e; i++) { const q = edges[Math.floor(this.S.R() * edges.length)]; if (!q.bridge && !q.hwy && !q.via && !q.gen && q.len > 50 && !T.cars.some(c => c.e === q)) e = q; }
    if (!e) return;
    const c = this.c = T.spawnCar(P, false, e, e.a, e.len / 2, 0, 1);
    c.amb = true; c.vHot = 14.5; c.bar = lightBar(P.bar ? P.bar[0] : P.H || 1.95, [0xff2a1a, 0xf4f4ff]); if (P.bar) c.bar.position.z = P.bar[1] - 0.1; c.mesh.add(c.bar);
    if (!P.bar) { const d = new THREE.Mesh(ambDecals(P), carMaterials().sharedMat); d.renderOrder = c.mesh.renderOrder; c.mesh.add(d); } // у модели скорой полоса и кресты свои
    if (this.S.people && c.seats) c.riders = [this.S.people.addRider(c, 0, { seed: 6061, top: 0xfdfaf6, bottom: 0x3a6a8a })];
    this.st = 'idle'; this.t = AMB.first;
  }
  remove() { if (!this.c) return; this.S.traffic.removeCar(this.c); this.c = null; this.st = 'idle'; this.t = AMB.first; this.behind = false; }
  // с какого узла въезжать на ребро адреса, чтобы остановка была справа
  fromFor(P, e) { const p = edgePoint(e, e.a, P.t * e.len, {}), st = P.stop; return (-p.dz * st.nx + p.dx * st.nz) > 0 ? e.a : e.b; }
  // вызов: адрес недалеко от такси (если оно есть), но не рядом со скорой
  call(car, poi = null) {
    const c = this.c; if (!c) return false;
    let P = poi;
    if (!P) {
      const cand = rides.filter(p => { if (p.edge == null) return false; const e = edges[p.edge]; if (e.hwy || e.bridge || e.via) return false;
        const dp = car ? Math.hypot(p.stop.x - car.x, p.stop.z - car.z) : 250, da = Math.hypot(p.stop.x - c.x, p.stop.z - c.z); return dp > AMB.near[0] && dp < AMB.near[1] && da > AMB.minD; });
      P = cand.length ? cand[Math.floor(this.S.R() * cand.length)] : null;
    }
    if (!P) return false;
    const e = edges[P.edge];
    this.S.traffic.setGoal(c, e, P.t, this.fromFor(P, e), true);
    c.em = true; c.flash = false; c.halt = false; c.park = null; c.blockT = 0;
    this.poi = P; this.st = 'go'; this.t = 0; this.met = false; this.done = false; this.calls++;
    return true;
  }
  finish() { const c = this.c; if (!c) return; c.em = false; c.flash = false; c.halt = false; c.park = null; this.S.traffic.clearGoal(c); this.st = 'idle'; this.t = AMB.gap[0] + this.S.R() * (AMB.gap[1] - AMB.gap[0]); this.behind = false; }
  update(dt, car, events) {
    const c = this.c; if (!c) return; const T = this.S.traffic;
    if (this.st === 'idle') { this.t -= dt; if (this.t <= 0 && !this.call(car)) this.t = 10; return; }
    if (this.st === 'scene') { this.t -= dt; if (this.t <= 0) this.finish(); return; }
    // едет к вызову
    this.t += dt; const g = c.goal;
    const on = g && c.st === 'edge' && c.e === g.e && c.from === g.from, left = on ? (c.from === g.e.a ? g.t : 1 - g.t) * g.e.len - c.s : Infinity;
    if (on && left < 18) c.park = Math.max(0, c.e.hw - T.off(c.e, c.lane) - c.wid / 2 - 0.15) * clamp(1 - (left - 2) / 16, 0, 1);
    if (on && left < 1 && c.v < 0.4) { c.em = false; c.flash = true; c.halt = true; if (c.hold) { if (c.hold.lock === c) c.hold.lock = null; c.hold = null; } T.clearGoal(c); this.st = 'scene'; this.t = AMB.scene; this.behind = false; return; }
    if (this.t > AMB.lost) { this.finish(); return; }
    // такси впереди скорой: пропустило — спасибо, загородило дорогу надолго — штраф с камеры
    this.behind = false;
    if (car && events) {
      const dx = car.x - c.x, dz = car.z - c.z, ah = dx * c.fx + dz * c.fz, sd = Math.abs(dx * c.fz - dz * c.fx), same = Math.sin(car.a) * c.fx + Math.cos(car.a) * c.fz > 0.3;
      this.behind = ah > 3 && ah < AMB.behind && sd < 6 && same && Math.abs((car.el || 0) - (c.y || 0)) < 3;
      if (this.behind) this.met = true;
      if (this.met && !this.done && ah < -6 && ah > -30 && sd < 9) { this.done = true; this.yields++; events.push({ t: 'yield', sum: AMB.reward }); }
      if (!this.done && (c.blockT || 0) > AMB.block) { this.done = true; this.blocks++; events.push({ t: 'block' }); }
    }
  }
  // громкость сирены у такси (0…1)
  siren(car) { const c = this.c; if (!c || this.st !== 'go' || !car) return 0; return clamp(1.15 - Math.hypot(c.x - car.x, c.z - car.z) / 160, 0, 0.85); }
}

// ---------- модели из «Рыбака»: крылья машут, хвост дельфина ходит ----------
const sstep = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// Птица в полёте (крылья вдоль X): середина тела по высоте — в ноль; у каждой точки крыла вес изгиба aWing
// (у тела крыло не гнётся, к концам — всё сильнее; знак — сторона), угол взмаха у каждой птицы свой — aFlap (как у чаек в «Рыбаке»)
function flapGeo(geo, W, n) {
  const g = geo.clone(), P = g.attributes.position, N = P.count;
  let ys = 0, cn = 0; for (let i = 0; i < N; i++) if (Math.abs(P.getX(i)) < W * 0.08) { ys += P.getY(i); cn++; }
  g.translate(0, -(cn ? ys / cn : 0), 0);
  const w = new Float32Array(N); for (let i = 0; i < N; i++) { const x = P.getX(i); w[i] = Math.sign(x) * sstep(0.1, 0.62, Math.abs(x) / (W / 2)); }
  g.setAttribute('aWing', new THREE.BufferAttribute(w, 1));
  const flap = new THREE.InstancedBufferAttribute(new Float32Array(n), 1); flap.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aFlap', flap);
  return g;
}
function flapMat(base, key) {
  const m = base.clone(), prev = base.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev.call(m, sh, r);
    const rot = (v) => `{ float a = aFlap * aWing; float c = cos(a), s = sin(a); ${v}.xy = vec2(${v}.x * c - ${v}.y * s, ${v}.x * s + ${v}.y * c); }`;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float aWing; attribute float aFlap;')
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n' + rot('objectNormal')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + rot('transformed'));
  };
  m.customProgramCacheKey = () => key; m.side = THREE.DoubleSide;
  return m;
}
// копии одной модели (одна отрисовка на всех); теней не отбрасывают — птицы мелкие и высоко
function instModel(scene, geo, mat, n, order = 2) {
  const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.renderOrder = order; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  for (let i = 0; i < n; i++) m.setMatrixAt(i, _ZERO);
  scene.add(m); return m;
}

// ---------- пеликаны ----------
// Пятеро летают клином вокруг центра над водой (север — между берегом и шоссе, восток — над каналом, юг — над Анхором,
// запад — над рекой), за день — два круга; двое всё время сидят на сваях причала; на закате стая садится к ним, на рассвете взлетает
export const BIRDS = { up: 380, land: 195, roost: 215, n: 7, fly: 5, h: 14, loops: 2 };
const LOOP = [[-150, -146], [136, -146], [182, -100], [182, 96], [136, 141.7], [-150, 141.7], [-196, 96], [-196, -100]];
// сваи и перила дальнего края причала: [x, высота опоры, z, куда смотрит]
const ROOST = [[-48, 0.84, -130.2], [-46.2, 0.3, -136.58], [-44, 0.3, -136.58], [-36, 0.3, -136.58], [-34, 0.3, -136.58], [-40, 0.84, -136.7], [-40, 0.84, -130.2]];
const VEE = [[0, 0], [-2.8, -2.4], [2.8, -2.4], [-5.6, -4.8], [5.6, -4.8]];
function pelicanBody() {
  const b = new Batch(), W = 0xf4efe6, G = 0xb9b2a8, D = 0x3a3438, Y = 0xf2b24a, O = 0xe8955a;
  b.ball(0, 0, 0, 0.3, 0.28, 0.66, W, { ws: 8, hs: 6 });
  b.ball(0, 0.16, 0.6, 0.13, 0.16, 0.2, W, { ws: 6, hs: 5 });
  b.ball(0, 0.27, 0.8, 0.15, 0.14, 0.17, W, { ws: 7, hs: 5 });
  b.ball(0, 0.36, 0.78, 0.1, 0.04, 0.1, 0xf2e2b0, { ws: 6, hs: 3 });
  for (const s of [-1, 1]) b.ball(s * 0.1, 0.31, 0.88, 0.028, 0.028, 0.028, 0x1a1418, { ws: 4, hs: 3 });
  b.ball(0, 0.22, 1.25, 0.07, 0.045, 0.42, Y, { ws: 6, hs: 4 });
  b.ball(0, 0.12, 1.15, 0.075, 0.09, 0.32, O, { ws: 6, hs: 4 });
  b.ball(0, 0.03, -0.72, 0.2, 0.06, 0.22, G, { ws: 6, hs: 3 });
  for (const s of [-1, 1]) { b.ball(s * 0.27, 0.06, -0.05, 0.08, 0.2, 0.6, G, { ws: 6, hs: 4 }); b.ball(s * 0.25, 0.03, -0.55, 0.07, 0.13, 0.24, D, { ws: 5, hs: 3 }); b.box(s * 0.1, -0.42, 0.05, 0.05, 0.16, 0.05, O); }
  return lin(b.build());
}
function pelicanWing(s) {
  const b = new Batch(), W = 0xf2ede4, D = 0x3a3438;
  b.ball(s * 0.7, 0, 0.02, 0.72, 0.045, 0.3, W, { ws: 8, hs: 3 });
  b.ball(s * 0.82, -0.01, -0.2, 0.62, 0.04, 0.14, D, { ws: 8, hs: 3 });
  b.ball(s * 1.45, 0, -0.04, 0.32, 0.04, 0.2, D, { ws: 6, hs: 3 });
  return lin(b.build());
}
const _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _w = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _t = new THREE.Vector3(), _ZERO = new THREE.Matrix4().makeScale(0, 0, 0);
class Pelicans {
  constructor(scene) {
    this.scene = scene; this.models = false;
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true }), n = BIRDS.n;
    const mk = (geo) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.renderOrder = 2; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m); return m; };
    this.mb = mk(pelicanBody()); this.wr = mk(pelicanWing(1)); this.wl = mk(pelicanWing(-1));
    this.curve = new THREE.CatmullRomCurve3(LOOP.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'centripetal'); this.L = this.curve.getLength();
    let bu = 0, bd = Infinity; for (let i = 0; i < 400; i++) { const p = this.curve.getPointAt(i / 400); const d = Math.hypot(p.x + 42, p.z + 133); if (d < bd) { bd = d; bu = i / 400; } }
    this.u0 = bu; this.v = BIRDS.loops * this.L / ((430 - BIRDS.up) + BIRDS.roost); // за время полёта — ровно два круга: к закату стая снова у причала
    this.b = []; for (let i = 0; i < n; i++) this.b.push({ x: ROOST[i][0], y: ROOST[i][1] + 0.4, z: ROOST[i][2], yaw: Math.PI + (i % 3 - 1) * 0.3, roll: 0, flap: 0, sit: 1 });
    this.s = 1; this.u = this.u0;
  }
  // модели из «Рыбака»: в полёте (крылья машут шейдером) и сидящий; фигурки из кода прячутся
  useModels(fly, sit) {
    if (!fly || !sit || this.models) return false;
    const n = BIRDS.n, fg = flapGeo(fly.geo, fly.meta.W, n); this.flap = fg.attributes.aFlap;
    this.mf = instModel(this.scene, fg, flapMat(fly.mat, 'pelicanFly'), n); this.ms = instModel(this.scene, sit.geo, sit.mat, n);
    this.mb.visible = this.wr.visible = this.wl.visible = false; this.models = true;
    return true;
  }
  // доля «сидят» (0 — летят, 1 — на причале) по времени суток x (0…430)
  sitAt(x) { const B = BIRDS; if (x >= B.land && x < B.roost) return sm((x - B.land) / (B.roost - B.land)); if (x >= B.roost && x < B.up) return 1; if (x >= B.up && x < B.up + 20) return 1 - sm((x - B.up) / 20); return 0; }
  update(dt, x, time) {
    const B = BIRDS, s = this.s = this.sitAt(x), tf = x >= B.up ? x - B.up : x + (430 - B.up);
    this.u = ((this.u0 + tf * this.v / this.L) % 1 + 1) % 1;
    for (let i = 0; i < B.n; i++) {
      const b = this.b[i], r = ROOST[i], sit = i >= B.fly ? 1 : s;
      let tx = r[0], ty = r[1] + 0.4, tz = r[2];
      if (sit < 1) {
        const off = VEE[i], ui = ((this.u - (-off[1]) / this.L) % 1 + 1) % 1, p = this.curve.getPointAt(ui, _p), tg = this.curve.getTangentAt(ui, _t);
        const fx = p.x + tg.z * -off[0], fz = p.z + tg.x * off[0], fy = B.h + 1.2 * Math.sin(time * 0.5 + i * 1.3);
        tx = fx + (r[0] - fx) * sit; tz = fz + (r[2] - fz) * sit; ty = fy + (r[1] + 0.4 - fy) * sit + Math.sin(Math.PI * sit) * 2.5;
      }
      const dx = tx - b.x, dz = tz - b.z, dy = ty - b.y, d = Math.hypot(dx, dz);
      let yaw = b.yaw;
      if (d > 0.02 && sit < 0.995) yaw = Math.atan2(dx, dz); else yaw = Math.PI + (i % 3 - 1) * 0.3 + 0.25 * Math.sin(time * 0.35 + i * 2.1) * (Math.sin(time * 0.11 + i) > 0.6 ? 1 : 0);
      let dyaw = yaw - b.yaw; while (dyaw > Math.PI) dyaw -= 2 * Math.PI; while (dyaw < -Math.PI) dyaw += 2 * Math.PI;
      const k = Math.min(1, dt * 3); b.yaw += dyaw * k; b.roll += (clamp(-dyaw * 2.5, -0.5, 0.5) * (1 - sit) - b.roll) * k;
      b.x = tx; b.y = ty; b.z = tz; b.sit = sit;
      const pitch = sit < 0.995 && d > 0.02 ? clamp(-Math.atan2(dy, d) * 0.6, -0.4, 0.4) : 0;
      if (this.models) { // модель: почти сел — сидящая птица на сваю или перила, иначе летящая (взмахи — шейдер)
        const cyc = (time + i * 0.35) % 4.2;
        if (sit >= 0.97) { _e.set(0, b.yaw, 0, 'YXZ'); _q.setFromEuler(_e); _m.compose(_p.set(b.x, r[1], b.z), _q, _s.set(1, 1, 1)); this.ms.setMatrixAt(i, _m); this.mf.setMatrixAt(i, _ZERO); }
        else { _e.set(pitch, b.yaw, b.roll, 'YXZ'); _q.setFromEuler(_e); _m.compose(_p.set(b.x, b.y, b.z), _q, _s.set(1, 1, 1)); this.mf.setMatrixAt(i, _m); this.ms.setMatrixAt(i, _ZERO);
          this.flap.array[i] = sit > 0.5 ? 0.3 + 0.32 * Math.sin(time * 9 + i) : cyc < 1.8 ? 0.5 * Math.sin(2 * Math.PI * 1.25 * cyc) : 0.06; }
        continue;
      }
      _e.set(pitch, b.yaw, b.roll, 'YXZ'); _q.setFromEuler(_e); _m.compose(_p.set(b.x, b.y, b.z), _q, _s.set(0.9, 0.9, 0.9)); this.mb.setMatrixAt(i, _m);
      if (sit >= 0.995) { this.wr.setMatrixAt(i, _ZERO); this.wl.setMatrixAt(i, _ZERO); continue; }
      const cyc = (time + i * 0.35) % 4.2, landing = sit > 0.5;
      const a = landing ? 0.35 + 0.35 * Math.sin(time * 14 + i) : cyc < 1.8 ? 0.55 * Math.sin(2 * Math.PI * 1.7 * cyc) : 0.1;
      b.flap = a;
      _w.makeRotationZ(a).setPosition(0.22, 0.1, 0.05); _m2.multiplyMatrices(_m, _w); this.wr.setMatrixAt(i, _m2);
      _w.makeRotationZ(-a).setPosition(-0.22, 0.1, 0.05); _m2.multiplyMatrices(_m, _w); this.wl.setMatrixAt(i, _m2);
    }
    if (this.models) { this.mf.instanceMatrix.needsUpdate = true; this.ms.instanceMatrix.needsUpdate = true; this.flap.needsUpdate = true; return; }
    this.mb.instanceMatrix.needsUpdate = true; this.wr.instanceMatrix.needsUpdate = true; this.wl.instanceMatrix.needsUpdate = true;
  }
  get flying() { return this.s < 0.5; }
}

// ---------- дельфины ----------
// Стайка из трёх плавает вдоль пляжа (между пляжем и шоссе над морем): над водой — спинные плавники, время от времени дельфин
// выпрыгивает дугой — брызги и круги на воде. Выходят на рассвете и утром и на закате
export const DOLPHINS = { morning: [385, 55], evening: [150, 212], cx: 426, cz: 0, rx: 4, rz: 92, v: 4.2, jump: 1.15, near: 240 }; // ближе к шоссе: у пляжа ходит парусная яхта
function dolphinGeo() {
  const b = new Batch(), top = 0x7fa3c9, belly = 0xf0f5f8, dark = 0x22283a; // светлее, чем в жизни: дельфины выходят на рассвете и закате
  b.ball(0, 0, 0, 0.34, 0.33, 1.05, top, { ws: 10, hs: 7 });
  b.ball(0, -0.07, 0.05, 0.3, 0.275, 0.95, belly, { ws: 10, hs: 6 });
  b.ball(0, -0.03, 1.12, 0.11, 0.09, 0.26, top, { ws: 6, hs: 4 });
  b.ball(0, 0, -0.98, 0.13, 0.15, 0.38, top, { ws: 6, hs: 4 });
  b.ball(0, 0, -1.34, 0.46, 0.035, 0.15, top, { ws: 8, hs: 3 });
  for (const s of [-1, 1]) { b.ball(s * 0.33, -0.17, 0.42, 0.22, 0.035, 0.11, top, { ws: 6, hs: 3 }); b.ball(s * 0.2, 0.09, 0.8, 0.03, 0.03, 0.03, dark, { ws: 4, hs: 3 }); }
  b.push(new THREE.Matrix4().makeRotationX(-0.55).setPosition(0, 0.3, -0.18)); b.ball(0, 0.18, 0, 0.04, 0.24, 0.15, top, { ws: 5, hs: 4 }); b.pop();
  return lin(b.build());
}
class Dolphins {
  constructor(scene) {
    this.mesh = new THREE.InstancedMesh(dolphinGeo(), new THREE.MeshLambertMaterial({ vertexColors: true }), 3);
    this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); this.mesh.visible = false; scene.add(this.mesh);
    // брызги: точки (свет складывается — белое на бирюзе), круги на воде
    const N = 160; this.N = N; this.pp = new Float32Array(N * 3); this.pc = new Float32Array(N * 3); this.pv = new Float32Array(N * 3); this.pl = new Float32Array(N);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pp, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.pc, 3));
    this.points = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.42, map: TEX.glow, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    this.points.frustumCulled = false; this.points.visible = false; scene.add(this.points);
    const rg = new THREE.RingGeometry(0.86, 1, 28); rg.rotateX(-Math.PI / 2);
    this.rings = new THREE.InstancedMesh(rg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }), 8);
    this.rings.frustumCulled = false; this.rings.visible = false; this.rings.renderOrder = 3; this.rings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    for (let i = 0; i < 8; i++) { this.rings.setMatrixAt(i, _ZERO); this.rings.setColorAt(i, new THREE.Color(0, 0, 0)); }
    scene.add(this.rings); this.rl = []; for (let i = 0; i < 8; i++) this.rl.push({ t: 9, x: 0, z: 0 });
    this.d = [{ lat: 0, al: 0 }, { lat: 2.2, al: -3.5 }, { lat: -2, al: -6 }].map((o, i) => ({ ...o, st: 'swim', q: 0, next: 1.5 + i * 1.7, h: 2, x: 0, y: WATER_Y - 0.5, z: 0, splash2: false }));
    this.phi = 0; this.active = false; this.jumps = 0; this.splashes = 0; this.told = null; this.toldN = 0;
  }
  // модель из «Рыбака»: середина тела по высоте — в ноль, хвост ходит вверх-вниз (шейдер; у каждого дельфина своя фаза)
  useModels(m) {
    if (!m || this.models) return false;
    const g = m.geo.clone(), P = g.attributes.position; let ys = 0; for (let i = 0; i < P.count; i++) ys += P.getY(i); g.translate(0, -ys / P.count, 0);
    const mat = m.mat.clone(), prev = m.mat.onBeforeCompile, L = m.meta.L1 - m.meta.L0;
    mat.onBeforeCompile = (sh, r) => { if (prev) prev.call(mat, sh, r); sh.uniforms.uTime = U.uTime;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;').replace('#include <begin_vertex>',
        `#include <begin_vertex>\n{ float t = clamp((-transformed.z - ${(L * 0.1).toFixed(3)}) / ${(L * 0.4).toFixed(3)}, 0.0, 1.0); float ph = instanceMatrix[3][0] * 0.37 + instanceMatrix[3][2] * 0.21; transformed.y += sin(uTime * 5.5 + ph) * ${(L * 0.06).toFixed(3)} * t * t; }`); };
    mat.customProgramCacheKey = () => 'dolphinTail';
    this.mesh.geometry = g; this.mesh.material = mat; this.models = true;
    return true;
  }
  activeAt(x) { const D = DOLPHINS; return x >= D.morning[0] || x < D.morning[1] || (x >= D.evening[0] && x < D.evening[1]); }
  splash(x, z) {
    this.splashes++;
    let n = 0; for (let i = 0; i < this.N && n < 16; i++) if (this.pl[i] <= 0) {
      const a = Math.random() * Math.PI * 2, s = 0.6 + Math.random() * 1.3; n++;
      this.pp[i * 3] = x; this.pp[i * 3 + 1] = WATER_Y + 0.05; this.pp[i * 3 + 2] = z; this.pv[i * 3] = Math.cos(a) * s; this.pv[i * 3 + 1] = 2.4 + Math.random() * 2.2; this.pv[i * 3 + 2] = Math.sin(a) * s; this.pl[i] = 0.7 + Math.random() * 0.4;
    }
    const r = this.rl.reduce((m, q) => q.t > m.t ? q : m, this.rl[0]); r.t = 0; r.x = x; r.z = z;
  }
  update(dt, x, time, car, events) {
    const D = DOLPHINS, on = this.activeAt(x);
    this.active = on; this.mesh.visible = on;
    if (on) {
      // стайка идёт по вытянутому кругу вдоль пляжа
      const ds = Math.hypot(D.rx * Math.sin(this.phi), D.rz * Math.cos(this.phi)) || 1; this.phi = (this.phi + D.v * dt / ds) % (Math.PI * 2);
      const cx = D.cx + D.rx * Math.cos(this.phi), cz = D.cz + D.rz * Math.sin(this.phi);
      let hx = -D.rx * Math.sin(this.phi), hz = D.rz * Math.cos(this.phi); const hl = Math.hypot(hx, hz) || 1; hx /= hl; hz /= hl;
      this.d.forEach((o, i) => {
        const bx = cx + hx * o.al - hz * o.lat, bz = cz + hz * o.al + hx * o.lat;
        let y = WATER_Y - 0.5 + 0.06 * Math.sin(time * 2 + i * 2), pitch = 0.05 * Math.sin(time * 1.6 + i), fwd = 0;
        if (o.st === 'swim') { o.next -= dt; if (o.next <= 0) { o.st = 'jump'; o.q = 0; o.h = 1.8 + Math.random() * 0.6; o.splash2 = false; this.jumps++; this.splash(bx, bz); } }
        if (o.st === 'jump') {
          o.q += dt / D.jump; const q = Math.min(1, o.q);
          y = WATER_Y - 0.45 + o.h * Math.sin(Math.PI * q); fwd = q * 2 - 0.4;
          pitch = -Math.atan2(o.h * Math.PI * Math.cos(Math.PI * q) / D.jump, D.v + 2 / D.jump);
          if (q > 0.9 && !o.splash2) { o.splash2 = true; this.splash(bx + hx * fwd, bz + hz * fwd); }
          if (o.q >= 1) { o.st = 'swim'; o.next = 2.5 + Math.random() * 4.5; }
        }
        o.x = bx + hx * fwd; o.y = y; o.z = bz + hz * fwd;
        _e.set(pitch, Math.atan2(hx, hz), 0, 'YXZ'); _q.setFromEuler(_e); _m.compose(_p.set(o.x, o.y, o.z), _q, _s.set(1, 1, 1)); this.mesh.setMatrixAt(i, _m);
      });
      this.mesh.instanceMatrix.needsUpdate = true;
      const key = Math.round(time - (x >= D.morning[0] ? x - D.morning[0] : x < D.morning[1] ? x + 430 - D.morning[0] : x - D.evening[0])); // начало этого выхода стайки
      if (car && events && this.told !== key && Math.hypot(car.x - D.cx, car.z - D.cz) < D.near) { this.told = key; this.toldN++; events.push({ t: 'dolphins' }); }
    }
    // брызги и круги живут и после ухода стайки, пока не догорят
    let live = 0;
    for (let i = 0; i < this.N; i++) {
      if (this.pl[i] <= 0) { this.pc[i * 3] = this.pc[i * 3 + 1] = this.pc[i * 3 + 2] = 0; continue; }
      live++; this.pl[i] -= dt; this.pv[i * 3 + 1] -= 9.8 * dt;
      this.pp[i * 3] += this.pv[i * 3] * dt; this.pp[i * 3 + 1] += this.pv[i * 3 + 1] * dt; this.pp[i * 3 + 2] += this.pv[i * 3 + 2] * dt;
      if (this.pp[i * 3 + 1] < WATER_Y) this.pl[i] = 0;
      const f = Math.max(0, Math.min(1, this.pl[i] * 1.6)) * 0.9; this.pc[i * 3] = this.pc[i * 3 + 1] = this.pc[i * 3 + 2] = f;
    }
    this.points.visible = live > 0; if (live) { this.points.geometry.attributes.position.needsUpdate = true; this.points.geometry.attributes.color.needsUpdate = true; }
    let rl = 0;
    this.rl.forEach((r, i) => {
      if (r.t >= 1.4) { this.rings.setMatrixAt(i, _ZERO); return; }
      r.t += dt; rl++; const k = Math.min(1, r.t / 1.4), sc = 0.5 + k * 2.8;
      _m.makeScale(sc, 1, sc).setPosition(r.x, WATER_Y + 0.03, r.z); this.rings.setMatrixAt(i, _m); this.rings.setColorAt(i, _c.setScalar((1 - k) * (1 - k) * 0.45));
    });
    this.rings.visible = rl > 0; if (rl) { this.rings.instanceMatrix.needsUpdate = true; this.rings.instanceColor.needsUpdate = true; }
  }
}
const _c = new THREE.Color();

// ---------- чайки ----------
// Сидят на сваях причала и порта: места записывает штамповка (props.js, PROTO.gull.rec). Над причалом и пляжем кружат ещё fly чаек
// (только моделями): круги своей высоты, между взмахами — планируют. rings: [x, z, радиус, высота]
export const GULLS = { fly: 6, v: 5.5, rings: [[-40, -142, 18, 11], [386, -34, 22, 12.5], [386, 46, 16, 9.5]] };
class Gulls {
  constructor(scene) {
    this.scene = scene; this.models = false; this.sit = null; this.fly = null;
    this.spots = ((PROTO.gull && PROTO.gull.rec) || []).map(r => { const p = new THREE.Vector3(r.x, r.y, r.z); let ry = r.ry; if (r.m) { p.applyMatrix4(r.m); ry += Math.atan2(r.m.elements[8], r.m.elements[0]); } return { x: p.x, y: p.y, z: p.z, ry, sc: r.sc || 1 }; });
    if (this.spots.length) { this.code = instModel(scene, PROTO.gull.build(), carMaterials().sharedMat, this.spots.length, 0); this.place(this.code); }
  }
  place(mesh) { this.spots.forEach((q, i) => { _e.set(0, q.ry, 0, 'YXZ'); _q.setFromEuler(_e); _m.compose(_p.set(q.x, q.y, q.z), _q, _s.set(q.sc, q.sc, q.sc)); mesh.setMatrixAt(i, _m); }); mesh.instanceMatrix.needsUpdate = true; }
  useModels(sit, fly) {
    if (this.models) return false;
    if (sit && this.spots.length) { this.sit = instModel(this.scene, sit.geo, sit.mat, this.spots.length, 0); this.place(this.sit); if (this.code) this.code.visible = false; }
    if (fly) { const fg = flapGeo(fly.geo, fly.meta.W, GULLS.fly); this.flap = fg.attributes.aFlap; this.fly = instModel(this.scene, fg, flapMat(fly.mat, 'gullFly'), GULLS.fly); }
    this.models = !!(this.sit || this.fly); return this.models;
  }
  update(dt, time) {
    if (!this.fly) return;
    const R = GULLS.rings;
    for (let i = 0; i < GULLS.fly; i++) {
      const [cx, cz, r, h] = R[i % R.length], dir = i % 2 ? 1 : -1, a = time * dir * GULLS.v / r + i * 2.1;
      const x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, y = h + 1.4 * Math.sin(time * 0.4 + i * 1.7), cyc = (time + i * 0.7) % 3.4;
      _e.set(0, Math.atan2(-Math.sin(a) * dir, Math.cos(a) * dir), dir * 0.3, 'YXZ'); _q.setFromEuler(_e); _m.compose(_p.set(x, y, z), _q, _s.set(1, 1, 1)); this.fly.setMatrixAt(i, _m);
      this.flap.array[i] = cyc < 1.2 ? 0.55 * Math.sin(2 * Math.PI * 2.2 * cyc) : 0.05;
    }
    this.fly.instanceMatrix.needsUpdate = true; this.flap.needsUpdate = true;
  }
}

// ---------- всё вместе ----------
export class Schedule {
  constructor(o) {
    this.traffic = o.traffic; this.people = o.people; this.scene = o.scene; this.day = o.day || 430; this.events = [];
    let seed = 7741; this.R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; // свои случайные числа — поток машин не сбиваем
    this.buses = new Buses(this); this.amb = new Ambulance(this); this.birds = new Pelicans(o.scene); this.dolphins = new Dolphins(o.scene); this.gulls = new Gulls(o.scene);
    if (STOP_GEO.geo) { const m = this.stopsCode = new THREE.Mesh(STOP_GEO.geo, carMaterials().sharedMat); m.castShadow = true; m.receiveShadow = true; o.scene.add(m); } // павильоны из кода
    this._off = false; this.buses.spawn(); this.amb.spawn();
  }
  // модели из «Рыбака» пришли (get — models.js model): пеликаны, дельфины и чайки меняются на них
  useModels(get) { const a = this.birds.useModels(get('fa-pelican-fly'), get('fa-pelican')), b = this.dolphins.useModels(get('fa-dolphin')), c = this.gulls.useModels(get('fa-gull'), get('fa-gull-fly')), d = this.stopModel(get('pr-busstop')); return a || b || c || d; }
  // павильоны остановок — модель из Tripo: копии одной сетки, открытой стороной к дороге; павильоны из кода прячутся
  stopModel(m) {
    if (!m || this.stopsTripo) return false;
    const n = BUS_STOPS.length, mesh = this.stopsTripo = new THREE.InstancedMesh(m.geo, m.mat, n); mesh.castShadow = true; mesh.receiveShadow = true;
    BUS_STOPS.forEach((S, i) => { const p = at(S, 0, STOP.shift); _e.set(0, S.ry + Math.PI, 0, 'YXZ'); _q.setFromEuler(_e); _m.compose(_p.set(p.x, 0, p.z), _q, _s.set(1, 1, 1)); mesh.setMatrixAt(i, _m); });
    mesh.instanceMatrix.needsUpdate = true; mesh.computeBoundingSphere(); this.scene.add(mesh); if (this.stopsCode) this.stopsCode.visible = false;
    return true;
  }
  get off() { return this._off; }
  // выключить автобусы и скорую (для проверок): убрать из потока; включить — вернуть
  set off(v) { v = !!v; if (v === this._off) return; this._off = v; if (v) { this.buses.remove(); this.amb.remove(); } else { this.buses.spawn(); this.amb.spawn(); } }
  update(dt, time, car) {
    const x = ((time % this.day) + this.day) % this.day;
    if (!this._off) { this.buses.update(dt, car); this.amb.update(dt, car, this.events); }
    this.birds.update(dt, x, time); this.dolphins.update(dt, x, time, car, this._off ? null : this.events); this.gulls.update(dt, time);
  }
  // строка для паузы: что сейчас происходит в городе
  info() {
    if (this._off) return null;
    const a = ['автобусы №1 и №2 ходят по кругу'];
    if (this.amb.st === 'go') a.push('скорая едет на вызов'); else if (this.amb.st === 'scene') a.push('скорая на вызове');
    a.push(this.birds.flying ? 'пеликаны летают над набережными' : 'пеликаны отдыхают на причале');
    if (this.dolphins.active) a.push('у пляжа — дельфины');
    return a.join(' · ');
  }
}
