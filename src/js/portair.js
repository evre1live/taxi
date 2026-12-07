// Порт и аэропорт (этап 10.5): суша за протоками к северу и к югу от Западного берега и мостики-подъезды к ним.
// Порт: бетонная площадка, Причальная улица с тротуаром, штабеля контейнеров, тягачи, три портальных крана у причала,
// контейнеровоз, склады, контора порта и кафе, мачты прожекторов. Аэропорт: стоянка машин и подъезд к терминалу, терминал
// с волнистой крышей и телетрапами, перрон с самолётами, ангар, рулёжка, взлётная полоса с разметкой и огнями, диспетчерская
// вышка, забор лётного поля. Planes — самолёт, который по кругу садится, разворачивается на полосе и взлетает.
// Камера смотрит с юго-востока: видны южные и восточные стены, поэтому вывески и фасады — на них (как у домов города).
import * as THREE from 'three';
import { PORT, AIR, SPURS, WB, RT, CURB, WATER_Y, SW, addRect, addSeg, addCircle } from './map.js';
import { C } from './config.js';
import { Batch, rng, shade, NOBOT, SIDES } from './geom.js';
import { flat } from './ground.js';
import { lampAt, chainPosts, palmPit } from './street.js';
import { building, shopSign, signQuad } from './buildings.js';
import { PROTO, halo, glowQuad, pool, GL, GN, GW, bougainvillea } from './props.js';
import { fill, face } from './westside.js';
import { carMaterials } from './car.js';

const RS = 1 / 12, PS = 1 / 8, TS = 1 / 8, GS = 1 / 6;
const CONC = 0xeadbd0, APRON_C = 0xeee4da, RUNWAY = 0x86716f, TAXI = 0x917a77;
const CCOL = [0xe8604f, 0x3f86c8, 0xf2b13a, 0x4fae80, 0xf4ede2, 0x8a62c0, 0xf0844a, 0x2f8f96, 0xd9567e, 0x7fa8c8];
const lerp2 = (a, c, t) => [a[0] + (c[0] - a[0]) * t, a[1] + (c[1] - a[1]) * t];

// план аэропорта: полоса, рулёжка, перрон, терминал, места стоянки самолётов (x)
const RW = { z: 561.5, hw: 12, x0: -592, x1: -258 }, TW = { z: 538, hw: 5, x0: -578, x1: -272 };
const APRON = { x0: -486, x1: -286, z0: 488, z1: 530 }, TERM = { x0: -468, x1: -302, z0: AIR.termZ, z1: 488 }, GATES = [-440, -385, -330];
export const AIRPLAN = { RW, TW, APRON, TERM, GATES };

// ---------- мелкие помощники ----------
// прямоугольник текстурного слоя кусками по чанкам
function tiles(world, layer, x0, z0, x1, z1, y, sc, col, step = 36) {
  for (let x = x0; x < x1 - 0.01; x += step) for (let z = z0; z < z1 - 0.01; z += step) {
    const xa = Math.min(x1, x + step), za = Math.min(z1, z + step);
    world.at((x + xa) / 2, (z + za) / 2)[layer].rect(x, z, xa, za, y, sc, col);
  }
}
// плоская полоса (разметка) кусками
function mark(world, x0, z0, x1, z1, col, y = 0.045, step = 30) {
  for (let x = x0; x < x1 - 0.01; x += step) for (let z = z0; z < z1 - 0.01; z += step) {
    const xa = Math.min(x1, x + step), za = Math.min(z1, z + step);
    flat(world.at((x + xa) / 2, (z + za) / 2).main, [x, z], [xa, z], [xa, za], [x, za], y, col);
  }
}
// бордюр по прямой a→c: грань лицом к дороге (n) и светлая полоса камня сверху
function curbRun(world, a, c, n) {
  const L = Math.hypot(c[0] - a[0], c[1] - a[1]), k = Math.max(1, Math.ceil(L / 30));
  for (let i = 0; i < k; i++) {
    const p = lerp2(a, c, i / k), q = lerp2(a, c, (i + 1) / k), ch = world.at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2);
    face(ch.main, p, q, 0, CURB, n, C.curbSide);
    flat(ch.main, p, q, [q[0] - n[0] * 0.28, q[1] - n[1] * 0.28], [p[0] - n[0] * 0.28, p[1] - n[1] * 0.28], CURB + 0.004, C.curb);
  }
}
// стенка у воды по прямой a→c лицом к воде (n); top — высота края суши
function quay(world, a, c, n, top) {
  const L = Math.hypot(c[0] - a[0], c[1] - a[1]), k = Math.max(1, Math.ceil(L / 30));
  for (let i = 0; i < k; i++) {
    const p = lerp2(a, c, i / k), q = lerp2(a, c, (i + 1) / k), b = world.at((p[0] + q[0]) / 2, (p[1] + q[1]) / 2).main;
    face(b, p, q, WATER_Y - 1.2, top - 0.3, n, C.quay); face(b, p, q, top - 0.3, top, n, C.curb);
    face(b, [p[0] + n[0] * 0.01, p[1] + n[1] * 0.01], [q[0] + n[0] * 0.01, q[1] + n[1] * 0.01], WATER_Y - 1.2, WATER_Y + 0.45, n, C.quayDark);
    flat(b, p, q, [q[0] - n[0] * 0.55, q[1] - n[1] * 0.55], [p[0] - n[0] * 0.55, p[1] - n[1] * 0.55], top + 0.006, C.curb);
  }
}
// штабель из h контейнеров (12,2 × 2,44 × 2,6 м) длиной вдоль x; центр низа — x, y, z
function stack(b, x, y, z, h, R) {
  for (let k = 0; k < h; k++) {
    const col = CCOL[R.int(0, CCOL.length - 1)], yk = y + k * 2.6, rib = shade(col, 0.86);
    b.box(x, yk, z, 12.2, 2.56, 2.44, col, { f: k === h - 1 ? NOBOT : SIDES, top: shade(col, 1.12) });
    for (let u = -5.4; u < 5.5; u += 1.35) b.box2(x + u - 0.16, yk + 0.18, z + 1.22, x + u + 0.16, yk + 2.38, z + 1.25, rib, { f: 16 }); // рифлёная стенка (видна южная)
  }
  for (const s of [-1, 1]) b.box(x + s * 6.1, y + 0.05, z, 0.14, h * 2.6 - 0.12, 2.5, 0x4a4652, { f: SIDES }); // торцы с дверями
}
// мачта с прожекторами: ночью — ореол и пятно света
function mast(world, x, z, y0 = 0, h = 19) {
  const ch = world.at(x, z), b = ch.main;
  b.cyl(x, y0, z, 0.34, 0.2, h, 8, 0xc9d0d6, { cap: false });
  b.box(x, y0 + h, z, 3.2, 0.5, 0.9, 0x3a3f48);
  for (const dx of [-1.05, 0, 1.05]) b.box(x + dx, y0 + h + 0.5, z, 0.85, 0.5, 0.75, 0xfff2d0, { g: GL(1), top: 0xfff8e6 });
  halo(ch.halo, x, y0 + h + 0.6, z, 6, 0xfff0d0); pool(ch.halo, x, z, 28, 0x8a7a50, y0 + 0.03);
  addCircle(x, z, 0.45, 'mast');
}
// вывеска на южной стене (лицом к камере): центр x, низ v, высота h
function southSign(world, text, style, x, z, v, h, back = 0xfff0dc) {
  const r = shopSign(world.atlas, text, style), ch = world.at(x, z), M = new THREE.Matrix4().makeTranslation(x, 0, z), w = h * r.asp;
  ch.main.box(x, v - 0.08, z + 0.07, w + 0.3, h + 0.16, 0.14, back, { f: 1 | 2 | 4 | 16 });
  ch.sign.setM(M); signQuad(ch.sign, r, 0, v, h, 0.16); ch.sign.setM(null);
  return w;
}

// ---------- самолёт: нос по +z, длина ~36 м, размах ~31 м ----------
export function planeProto(livery = 0x3fbfb0, accent = 0xff7fa0, lights = false) {
  const b = new Batch(), W = 0xfbf8f3, Wd = 0xe6ebef, G = 0xb9c2cc, D = 0x2e3a48, Y = 3.2, R = 1.9;
  // фюзеляж, нос, хвост, двигатели — цилиндры: в этой системе локальная ось y идёт вдоль фюзеляжа (мировая z), локальная z — вниз
  b.push(new THREE.Matrix4().makeRotationX(Math.PI / 2).setPosition(0, Y, 0));
  b.cyl(0, -13, 0, R, R, 25, 16, W, { cap: false });
  b.cyl(0, 12, 0, R, 0.32, 4.8, 16, W, { cap: true });
  b.cyl(0, -19, 0, 0.42, R, 6, 16, W, { cap: false, bot: true });
  b.cyl(0, 12.15, 0, R + 0.04, 1.42, 1.5, 4, D, { a0: Math.PI * 1.5 - 0.62, a1: Math.PI * 1.5 + 0.62, cap: false }); // стёкла кабины
  for (const [a0, a1, col] of [[-0.33, -0.2, D], [Math.PI + 0.2, Math.PI + 0.33, D], [0.1, 0.4, livery], [Math.PI - 0.4, Math.PI - 0.1, livery]]) b.cyl(0, -12.5, 0, R + 0.02, R + 0.02, 23.5, 2, col, { a0, a1, cap: false }); // окна и полоса вдоль борта
  for (const s of [-1, 1]) b.cyl(s * 6.1, -1.4, Y - 1.2, 0.72, 0.98, 4.2, 12, accent, { cap: true, bot: true, top: 0x30343c });
  b.pop();
  // крылья (стреловидные, ниже оси фюзеляжа) и стабилизаторы
  for (const s of [-1, 1]) {
    b.poly([[s * 1.3, 3.4], [s * 15.2, -4.3], [s * 15.2, -5.9], [s * 1.3, -3.6]], Y - 1.3, Y - 1.0, W, { top: Wd });
    b.box(s * 15.25, Y - 1.3, -5.1, 0.3, 1.0, 1.5, W);
    b.poly([[s * 0.3, -15.4], [s * 6.4, -18.7], [s * 6.4, -19.8], [s * 0.3, -18.9]], Y + 0.25, Y + 0.45, W, { top: Wd });
    b.box(s * 6.1, Y - 1.25, 0.6, 0.28, 0.25, 2.2, W); // пилон двигателя
  }
  // киль в цвет компании с полосой: две стороны (многоугольник в плоскости y-z, толщина по x)
  const fin = [[-14.4, Y + 1.4], [-19.2, Y + 8.6], [-21.0, Y + 8.6], [-19.0, Y + 0.4]], stripe = [[-17.6, Y + 6.2], [-19.2, Y + 8.6], [-21.0, Y + 8.6], [-20.1, Y + 6.2]];
  for (const s of [1, -1]) {
    b.push(new THREE.Matrix4().makeRotationZ(-s * Math.PI / 2));
    const map = P => P.map(([zw, yw]) => [-s * yw, zw]);
    b.poly(map(fin), 0, 0.22, livery, {});
    b.poly(map(stripe), 0.22, 0.24, accent, { sides: false });
    b.pop();
  }
  // шасси
  for (const s of [-1, 1]) { b.box(s * 2.7, 0, -1.6, 0.9, 1.05, 1.5, D); b.box(s * 2.7, 1.05, -1.6, 0.22, Y - 2.4, 0.22, G); }
  b.box(0, 0, 10.4, 0.5, 0.85, 0.85, D); b.box(0, 0.85, 10.4, 0.2, Y - 2.2, 0.2, G);
  if (lights) { // огни: слева (+x при носе на +z) — красный, справа — зелёный, на киле — белый
    b.box(15.45, Y - 1.25, -5.1, 0.3, 0.4, 0.5, 0xff3a30, { g: GN(0.7) });
    b.box(-15.45, Y - 1.25, -5.1, 0.3, 0.4, 0.5, 0x3aff7a, { g: GN(0.7) });
    b.box(0, Y + 8.6, -20.4, 0.32, 0.32, 0.4, 0xffffff, { g: GN(0.7) });
  }
  return b;
}
// тягач с контейнером на прицепе: нос по +z, длина ~16 м
function truckProto(cab, cont) {
  const b = new Batch();
  b.box(0, 0.45, -2.7, 2.5, 0.45, 12.6, 0x3a3f48);
  b.box(0, 0.9, -2.7, 2.44, 2.56, 12.2, cont, { top: shade(cont, 1.12) });
  for (const s of [-1, 1]) b.box(s * 1.22, 0.95, -2.7, 0.06, 2.46, 12.0, shade(cont, 0.88), { f: 1 | 2 });
  b.box(0, 0.45, 5.4, 2.4, 0.5, 3.6, 0x3a3f48);
  b.box(0, 0.8, 6.0, 2.5, 2.6, 2.5, cab, { top: shade(cab, 1.12) });
  b.box(0, 2.0, 7.27, 2.2, 1.0, 0.04, 0x2f4a5a, { f: 16 });
  for (const z of [-7.6, -6.4, 4.9, 6.8]) for (const s of [-1, 1]) b.box(s * 1.1, 0, z, 0.42, 0.95, 0.95, C.tire);
  return b;
}
// легковая машина на стоянке: нос по +z
function carProto(col) {
  const b = new Batch();
  b.box(0, 0.28, 0, 1.8, 0.62, 4.1, col, { top: shade(col, 1.06) });
  b.box(0, 0.9, -0.25, 1.58, 0.56, 2.2, 0x3e4c5a, { top: shade(col, 1.14) });
  for (const z of [-1.3, 1.3]) for (const s of [-1, 1]) b.box(s * 0.82, 0, z, 0.24, 0.6, 0.62, C.tire);
  return b;
}

// ---------- мостик-подъезд через протоку (вдоль z): как мосты Западного берега, только повёрнут ----------
function spurBridge(world, S) {
  const L = WB.land, port = S.to === 'port', stone = 0xf3c4a8, stoneD = 0xd59c88, trim = 0xfff0e2;
  const xW = S.x - S.half, xE = S.x + S.half;
  // край суши Западного берега на долготе x: у порта — северный край, у аэропорта — южный
  const edgeZ = (x) => { let best = port ? Infinity : -Infinity; for (let i = 0; i < L.length; i++) { const a = L[i], b = L[(i + 1) % L.length]; if ((a[0] - x) * (b[0] - x) <= 0 && a[0] !== b[0]) { const z = a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); best = port ? Math.min(best, z) : Math.max(best, z); } } return best; };
  const zl = edgeZ(S.x), far = port ? S.z0 : S.z1;
  const chain = (x0, x1) => { const P = [[x0, edgeZ(x0)]]; for (const q of L) if (q[0] > x0 && q[0] < x1 && Math.abs(q[1] - zl) < 8) P.push(q); P.push([x1, edgeZ(x1)]); return P.sort((u, v) => u[0] - v[0]); };
  // настил: у берега — точно по краю суши, без щелей
  const deck = (x0, x1, layer, y, sc, col) => { const Cn = chain(x0, x1), P = port ? [[x0, far], [x1, far], ...Cn.reverse()] : [...Cn, [x1, far], [x0, far]]; fill(world.at((x0 + x1) / 2, (far + zl) / 2)[layer], P, [], y, sc, col); };
  deck(S.x - S.hw, S.x + S.hw, 'road', 0, RS, C.asphaltDark);
  deck(xW, S.x - S.hw, 'tile', CURB, TS, C.prom); deck(S.x + S.hw, xE, 'tile', CURB, TS, C.prom);
  const span = (x) => port ? [far, edgeZ(x)] : [edgeZ(x), far]; // от северного конца к южному
  for (const [xx, s] of [[S.x - S.hw, 1], [S.x + S.hw, -1]]) { const [a, c] = span(xx); curbRun(world, [xx, a], [xx, c], [s, 0]); }
  { // тело моста (у берега уходит под сушу) и опора посередине
    const [a, c] = span(S.x), za = port ? a : a - 1.5, zb = port ? c + 1.5 : c, b = world.at(S.x, (za + zb) / 2).main;
    b.box2(xW, -1.25, za, xE, -0.03, zb, stone, { f: 59 });
    for (const [u0, u1] of [[xW - 0.02, xW + 0.3], [xE - 0.3, xE + 0.02]]) b.box2(u0, CURB - 0.5, za, u1, CURB - 0.01, zb, shade(stone, 1.05), { f: 51 });
  }
  const pz = (zl + far) / 2;
  { const b = world.at(S.x, pz).main; b.box2(xW - 1.2, WATER_Y - 1, pz - 1.8, xE + 1.2, -1.2, pz + 1.8, stone, {}); b.box2(xW - 1.5, WATER_Y - 1, pz - 2.1, xE + 1.5, WATER_Y + 0.5, pz + 2.1, stoneD, {}); }
  // парапеты и тумбы: на концах — кашпо с бугенвиллеей, посередине — фонари
  for (const [xx, s] of [[xW + 0.25, 1], [xE - 0.25, -1]]) {
    const [a0, c0] = span(xx), a = port ? a0 : a0 + 0.3, c = port ? c0 - 0.3 : c0, b = world.at(xx, (a + c) / 2).main;
    b.box2(xx - 0.25, CURB, a, xx + 0.25, CURB + 0.95, c, stone, { top: shade(stone, 1.1) }); b.box2(xx - 0.32, CURB + 0.95, a, xx + 0.32, CURB + 1.07, c, trim, {});
    addSeg(xx, a, xx, c, 0.3, 'rail');
    [a + 0.6, pz, c - 0.6].forEach((z, i) => {
      const cb = world.at(xx, z).main;
      cb.box(xx, CURB, z, 1.0, 1.5, 1.3, shade(stone, 0.96), { top: trim }); cb.box(xx, CURB + 1.5, z, 1.2, 0.14, 1.5, trim);
      if (i !== 1) { cb.box(xx, CURB + 1.64, z, 0.8, 0.36, 1.0, 0xd9694a, { top: 0x5a3a2c }); bougainvillea(cb, xx, CURB + 2.0, z, 0.9, 0.6, 1.1, 4100 + i * 7 + Math.round(S.x) + (s > 0 ? 0 : 3), { dens: 1.6, hang: 2 }); }
      else lampAt(world, xx, z, s, 0, { collide: false, y: CURB + 1.64 });
      addCircle(xx, z, 0.75, 'pier');
    });
  }
}

// ---------- порт ----------
function crane(world, cx, zA, zB, zTip, R) {
  const b = world.at(cx, (zA + zB) / 2).main, H = 26, red = 0xf0644e, cream = 0xfff0dc, dark = 0x3a3f48, hx = 7;
  for (const zz of [zA, zB]) for (const dx of [-hx, hx]) {
    b.box(cx + dx, 0, zz, 1.2, H, 1.2, red);
    b.box(cx + dx, 0, zz, 1.9, 0.95, 3.2, dark, { top: 0x55606c }); // ходовая тележка на рельсе
    addRect(cx + dx - 0.95, zz - 1.6, cx + dx + 0.95, zz + 1.6, 'crane');
  }
  for (const zz of [zA, zB]) { b.box2(cx - hx - 0.7, H - 1.6, zz - 0.7, cx + hx + 0.7, H, zz + 0.7, red, {}); b.box2(cx - hx, 10, zz - 0.45, cx + hx, 10.9, zz + 0.45, red, {}); }
  for (const dx of [-hx, hx]) { b.box2(cx + dx - 0.6, H - 1.6, zA, cx + dx + 0.6, H, zB, red, {}); b.tube([[cx + dx, 1.2, zA], [cx + dx, H - 2, zB]], 0.17, 4, red); b.tube([[cx + dx, 1.2, zB], [cx + dx, H - 2, zA]], 0.17, 4, red); }
  // стрела: от задней консоли над площадкой до кончика над водой
  const bt = H + 0.2, zBack = zB + 15;
  for (const dx of [-2.1, 2.1]) b.box2(cx + dx - 0.45, bt, zTip, cx + dx + 0.45, bt + 2.2, zBack, cream, { top: shade(cream, 1.04) });
  for (let z = zTip + 3; z < zBack - 1; z += 6) b.box2(cx - 2.1, bt + 1.7, z - 0.2, cx + 2.1, bt + 2.05, z + 0.2, cream, {});
  b.box2(cx - 3.4, bt, zB - 1, cx + 3.4, bt + 4.6, zB + 7, cream, { top: 0xffe6cc }); // машинное отделение
  b.box2(cx - 3.45, bt + 3.4, zB - 1.05, cx + 3.45, bt + 3.95, zB + 7.05, red, { f: SIDES });
  // А-образная стойка и ванты к концам стрелы
  const ap = [cx, bt + 13.5, zA + 1];
  for (const dx of [-2.1, 2.1]) {
    b.tube([[cx + dx, bt + 2.2, zA - 3], ap], 0.24, 4, red); b.tube([[cx + dx, bt + 2.2, zA + 5], ap], 0.24, 4, red);
    b.tube([ap, [cx + dx, bt + 2.2, zTip + 4]], 0.08, 3, dark); b.tube([ap, [cx + dx, bt + 2.2, zBack - 1]], 0.08, 3, dark);
  }
  // тележка на стреле, кабина крановщика, захват с контейнером
  const tz = zTip + 8 + R() * 16, hy = 6.5 + R() * 9;
  b.box2(cx - 1.7, bt - 1.0, tz - 1.9, cx + 1.7, bt + 2.6, tz + 1.9, dark, { top: 0x4a505a });
  b.box2(cx - 1.4, bt - 3.6, tz + 2.2, cx + 1.4, bt - 0.4, tz + 4.8, cream, {}); b.box2(cx - 1.42, bt - 2.8, tz + 2.18, cx + 1.42, bt - 1.0, tz + 4.82, 0x2f6f7c, { f: SIDES, g: GW[2] });
  for (const dx of [-0.9, 0.9]) b.tube([[cx + dx, bt - 1.0, tz], [cx + dx, hy + 3.4, tz]], 0.05, 3, dark);
  b.box2(cx - 6.25, hy + 2.6, tz - 1.35, cx + 6.25, hy + 3.4, tz + 1.35, 0xf2c94a, {});
  const cc = CCOL[R.int(0, CCOL.length - 1)]; b.box2(cx - 6.1, hy, tz - 1.22, cx + 6.1, hy + 2.56, tz + 1.22, cc, { top: shade(cc, 1.12) });
  // огни: красный на макушке, прожекторы под стрелой
  const ch = world.at(cx, zA);
  b.box(ap[0], ap[1] - 0.2, ap[2], 0.55, 0.55, 0.55, 0xff4a3a, { g: GN(0.6) }); halo(ch.halo, ap[0], ap[1] + 0.2, ap[2], 3.4, 0xff4a3a);
  for (const zz of [zTip + 7, zA - 2]) { glowQuad(ch.halo, cx, bt - 0.5, zz, 3.6, 0xfff0d0); pool(ch.halo, cx, zz, 20, 0x8a7a50, 0.03); }
}
function ship(world, P, R) {
  const zs = P.z0 - 9.8, xa = P.x0 + 16, xb = P.x1 - 36, dk = 3.4, b = world.at((xa + xb) / 2, zs).main;
  const hull = [[xa, zs - 6.8], [xa + 2.2, zs - 8], [xb - 10, zs - 8], [xb + 2, zs - 6.4], [xb + 9, zs - 2.6], [xb + 11, zs], [xb + 9, zs + 2.6], [xb + 2, zs + 6.4], [xb - 10, zs + 8], [xa + 2.2, zs + 8], [xa, zs + 6.8]];
  b.poly(hull, WATER_Y - 0.8, WATER_Y + 1.1, 0xd8483e, { cap: false, smooth: true });
  b.poly(hull, WATER_Y + 1.1, dk - 0.4, 0x2c4a6e, { cap: false, smooth: true });
  b.poly(hull, dk - 0.4, dk, 0xfff6ea, { top: 0x7c8a86, smooth: true });
  b.poly([[xb - 4, zs - 7.2], [xb + 2, zs - 6.4], [xb + 9, zs - 2.6], [xb + 11, zs], [xb + 9, zs + 2.6], [xb + 2, zs + 6.4], [xb - 4, zs + 7.2]], dk, dk + 1.6, 0x2c4a6e, { top: 0x7c8a86 }); // бак
  // надстройка на корме, мостик, труба
  b.box2(xa + 3, dk, zs - 7, xa + 15, dk + 12, zs + 7, 0xfff6ea, { top: 0xe9e2d8 });
  for (let k = 0; k < 4; k++) b.box2(xa + 2.95, dk + 2.2 + k * 2.6, zs - 7.05, xa + 15.05, dk + 3.3 + k * 2.6, zs + 7.05, 0x2f4a5e, { f: SIDES, g: GW[k % 4] });
  b.box2(xa + 12, dk + 11, zs - 9.2, xa + 15.6, dk + 12.3, zs + 9.2, 0xfff6ea, { top: 0xe9e2d8 });
  b.box2(xa + 4.5, dk + 12, zs - 2.4, xa + 9.5, dk + 18.5, zs + 2.4, 0xfff6ea, { top: 0x2a2a30 });
  b.box2(xa + 4.45, dk + 15.2, zs - 2.45, xa + 9.55, dk + 16.6, zs + 2.45, 0xf0644e, { f: SIDES });
  b.cyl(xb + 2, dk + 1.6, zs, 0.18, 0.14, 9, 6, 0xfff6ea, { cap: false }); b.cyl(xa + 13.5, dk + 12.3, zs, 0.14, 0.1, 6, 6, 0xfff6ea, { cap: false });
  // контейнеры на палубе: посередине выше
  for (let x = xa + 18, i = 0; x < xb - 6; x += 12.9, i++) for (let w = 0; w < 6; w++) {
    const mid = 1 - Math.abs((x - (xa + xb) / 2) / ((xb - xa) / 2)), h = Math.max(1, Math.min(4, Math.round(1.4 + mid * 2.2 + R.range(-0.8, 0.8))));
    if (R() < 0.07) continue;
    stack(b, x + 6.1, dk, zs - 6.1 + w * 2.44, h, R);
  }
  // швартовы к кнехтам на причале
  for (const x of [xa + 5, xa + 26, xb - 22, xb + 3]) b.tube([[x, dk - 0.2, zs + 7.6], [x + 1.5, 1.6, P.z0 - 0.6], [x + 2.2, 0.75, P.z0 + 0.45]], 0.06, 3, 0x3a3440);
  return { xa, xb, zs };
}
function warehouse(world, x0, x1, zN, zS, name, R) { // южная стена (к воде и к камере) — с воротами и вывеской
  const b = world.at((x0 + x1) / 2, (zN + zS) / 2).main, H = CURB + 8.4, wall = R() < 0.5 ? 0xf6dcc8 : 0xdfe9e2, band = 0x3f8f86;
  b.box2(x0, CURB - 0.3, zN, x1, H, zS, wall, { top: 0xd9cdc4 });
  for (let x = x0 + 0.5; x < x1 - 0.5; x += 1.15) b.box2(x, CURB + 0.7, zS, x + 0.5, H - 1.0, zS + 0.07, shade(wall, 0.94), { f: 16 | 4 }); // гофра
  for (let z = zN + 0.5; z < zS - 0.5; z += 1.15) b.box2(x1, CURB + 0.7, z, x1 + 0.07, H - 1.0, z + 0.5, shade(wall, 0.9), { f: 1 | 4 });
  b.box2(x0 - 0.04, H - 1.0, zN - 0.04, x1 + 0.08, H - 0.35, zS + 0.1, band, { f: SIDES });
  const nd = Math.max(2, Math.round((x1 - x0) / 15));
  for (let k = 0; k < nd; k++) {
    const u = x0 + (x1 - x0) * (k + 0.5) / nd;
    b.box2(u - 2.7, CURB, zS + 0.07, u + 2.7, CURB + 5.2, zS + 0.16, 0x9fb2bd, { f: 16 | 4 });
    for (let v = CURB + 0.55; v < CURB + 5.1; v += 0.55) b.box2(u - 2.7, v, zS + 0.16, u + 2.7, v + 0.07, zS + 0.18, 0x7f939f, { f: 16 });
    b.box2(u - 3.1, CURB + 5.2, zS, u + 3.1, CURB + 5.45, zS + 0.8, 0xfff0dc, {});
  }
  for (let x = x0 + 4; x < x1 - 6; x += 9) b.box2(x, H, zN + 2.2, x + 3.4, H + 0.6, zS - 2.2, 0xbfe0e6, { top: 0x9fd0da }); // световые фонари на крыше
  for (let x = x0 + 6; x < x1 - 4; x += 14) b.stamp(PROTO.vent, x, H, zN + 1.4, 0);
  addRect(x0, zN, x1, zS, 'b');
  if (name) southSign(world, name, 1, (x0 + x1) / 2 + ((x1 - x0) / nd) * 0.5 * (nd % 2 ? 1 : 0), zS + 0.1, CURB + 5.9, 1.5);
}
function buildPort(world, R) {
  const P = PORT, N = P.PN, RZ = N.z, hw = RT.st.hw, sx = N.x, S = SPURS.find(q => q.to === 'port'), half = S.half;
  const zc = RZ + hw, zw = zc + SW, CW = sx - hw, CE = sx + hw; // бордюр и фасады южнее дороги; края въезда с мостика
  // ---- земля ----
  tiles(world, 'pave', P.x0, P.z0, P.x1, RZ - hw, 0, PS, CONC);
  tiles(world, 'road', P.x0, RZ - hw, P.x1, zc, 0, RS, C.asphalt);
  tiles(world, 'road', CW, zc, CE, P.z1, 0, RS, C.asphalt);
  tiles(world, 'tile', P.x0, zc, CW, zw, CURB, TS, C.walk); tiles(world, 'tile', CE, zc, P.x1, zw, CURB, TS, C.walk);
  tiles(world, 'tile', sx - half, zw, CW, P.z1, CURB, TS, C.walk); tiles(world, 'tile', CE, zw, sx + half, P.z1, CURB, TS, C.walk);
  tiles(world, 'pave', P.x0, zw, sx - half, P.z1, CURB, PS, C.plaza); tiles(world, 'pave', sx + half, zw, P.x1, P.z1, CURB, PS, C.plaza);
  curbRun(world, [P.x0, zc], [CW, zc], [0, -1]); curbRun(world, [CE, zc], [P.x1, zc], [0, -1]);
  curbRun(world, [CW, zc], [CW, P.z1], [1, 0]); curbRun(world, [CE, zc], [CE, P.z1], [-1, 0]);
  // ---- края: причал на севере, стенки и ограда по бокам и на юге (кроме мостика) ----
  quay(world, [P.x0, P.z0], [P.x1, P.z0], [0, -1], 0);
  quay(world, [P.x1, P.z0], [P.x1, zc], [1, 0], 0); quay(world, [P.x1, zc], [P.x1, P.z1], [1, 0], CURB);
  quay(world, [P.x1, P.z1], [sx + half, P.z1], [0, 1], CURB); quay(world, [sx - half, P.z1], [P.x0, P.z1], [0, 1], CURB);
  quay(world, [P.x0, P.z1], [P.x0, zc], [-1, 0], CURB); quay(world, [P.x0, zc], [P.x0, P.z0], [-1, 0], 0);
  chainPosts(world, P.x0 + 0.5, P.z0 + 2.5, P.x0 + 0.5, zc - 0.3, { y: 0 }); chainPosts(world, P.x1 - 0.5, P.z0 + 2.5, P.x1 - 0.5, zc - 0.3, { y: 0 });
  chainPosts(world, P.x0 + 0.5, zc + 0.6, P.x0 + 0.5, P.z1 - 0.5); chainPosts(world, P.x1 - 0.5, zc + 0.6, P.x1 - 0.5, P.z1 - 0.5);
  chainPosts(world, P.x0 + 0.5, P.z1 - 0.5, sx - half - 0.6, P.z1 - 0.5); chainPosts(world, sx + half + 0.6, P.z1 - 0.5, P.x1 - 0.5, P.z1 - 0.5);
  // причал: жёлтый колесоотбойник, кнехты, рельсы кранов
  for (let x = P.x0 + 1; x < P.x1 - 1.01; x += 30) { const x1 = Math.min(P.x1 - 1, x + 30), b = world.at((x + x1) / 2, P.z0).main; b.box2(x, 0, P.z0 + 0.75, x1, 0.32, P.z0 + 1.25, 0xf2c94a, { top: 0xffd860 }); for (let u = x + 0.5; u < x1 - 0.5; u += 3) b.box2(u, 0.33, P.z0 + 0.74, u + 1.5, 0.34, P.z0 + 1.26, 0x3a3440, { f: 4 }); }
  addSeg(P.x0 + 1, P.z0 + 1, P.x1 - 1, P.z0 + 1, 0.3, 'rail');
  for (let x = P.x0 + 6; x < P.x1 - 3; x += 15) { world.at(x, P.z0).main.stamp(PROTO.mooring, x, 0, P.z0 + 0.4, 0, 1.5); }
  const zA = P.z0 + 4.5, zB = P.z0 + 18.5;
  for (const zz of [zA, zB]) mark(world, P.x0 + 1, zz - 0.18, P.x1 - 1, zz + 0.18, 0x6a6470, 0.012);
  // ---- судно и краны ----
  const sh = ship(world, P, R);
  for (const cx of [-430, -390, -350]) crane(world, cx, zA, zB, sh.zs - 22, R);
  // ---- штабеля контейнеров: два блока по 5 рядов, проезды между ними и посередине (напротив въезда) ----
  const rows = [], z1 = zB + 7.5; for (let k = 0; k < 5; k++) rows.push(z1 + k * 2.74); for (let k = 0; k < 5; k++) rows.push(z1 + 5 * 2.74 + 6.8 + k * 2.74);
  for (let x = P.x0 + 8; x + 12.2 < P.x1 - 8; x += 13.2) {
    if (x + 12.2 > sx - 9 && x < sx + 9) continue; // проезд к причалу
    if (Math.abs(x + 6.1 - (-403)) < 5) continue;  // поперечный проезд
    for (const [ri, z] of rows.entries()) {
      if (R() < 0.12 || (ri >= 5 && x + 12.2 > PORT.office.x0 - 3)) continue; // за конторой и кафе — проезд
      const h = R.int(1, 4), b = world.at(x + 6.1, z + 1.22).main;
      stack(b, x + 6.1, 0, z + 1.22, h, R); addRect(x, z, x + 12.2, z + 2.44, 'cont');
    }
  }
  // тягачи с контейнерами: в проездах и под краном
  const trucks = [[-455, z1 + 5 * 2.74 + 3.4, Math.PI / 2], [-372, z1 + 5 * 2.74 + 3.4, -Math.PI / 2], [-390, (zA + zB) / 2, Math.PI / 2], [-403, RZ - hw - 9, 0], [-318, z1 + 5 * 2.74 + 3.4, Math.PI / 2]];
  trucks.forEach(([x, z, a], i) => {
    const pr = truckProto([0xff7f5a, 0x3f86c8, 0xfff6ea, 0xf2b13a, 0x4fae80][i % 5], CCOL[R.int(0, CCOL.length - 1)]), b = world.at(x, z).main;
    b.stamp(pr, x, 0, z, a); const c = Math.abs(Math.sin(a)) > 0.5; addRect(x - (c ? 8.5 : 1.35), z - (c ? 1.35 : 8.5), x + (c ? 8.5 : 1.35), z + (c ? 1.35 : 8.5), 'truck');
  });
  // прожекторы: у причала и вдоль улицы
  for (const x of [-455, -403, -318]) mast(world, x, zB + 4.2);
  for (const x of [-436, -370]) mast(world, x, RZ - hw - 2.2);
  // ---- дома южнее улицы: склады, контора порта (адрес), кафе ----
  warehouse(world, P.x0 + 2, -412, zw + 0.4, P.z1 - 1.2, 'СКЛАД 1', R);
  warehouse(world, -408, sx - half - 2.5, zw + 0.4, P.z1 - 1.2, 'СКЛАД 2', R);
  building(world, sx + half + 1.6, zw + 0.4, P.x1 - 2.4, P.z1 - 1.2, { seed: 9541, floors: 2, gh: 4.4, shopS: true, shopE: false, facE: true, roof: 'flat', pent: false, sign: 'ТАМОЖНЯ', signStyle: 4, awnKind: 2, wall: 0xdfe9e2, trim: 0x2f6f7c });
  // тротуар южнее улицы: пальмы и фонари
  for (let x = P.x0 + 9, k = 0; x < P.x1 - 6; x += 15, k++) { if (Math.abs(x - sx) < hw + 6) continue; if (k % 2) lampAt(world, x, zc + 0.55, 0, -1); else palmPit(world, x, zc + 1.0, R); }
  // ---- контора порта (адрес) и кафе — севернее улицы, лицом к ней: остановка перед ними не заслонена ----
  const O = P.office, zN = RZ - hw;
  tiles(world, 'tile', O.x0, O.z1, O.x1, zN, CURB, TS, C.walk); tiles(world, 'pave', O.x0, O.z0, O.x1, O.z1, CURB, PS, C.plaza);
  curbRun(world, [O.x0, zN], [O.x1, zN], [0, 1]); curbRun(world, [O.x0, O.z0], [O.x0, zN], [-1, 0]); curbRun(world, [O.x1, O.z0], [O.x1, zN], [1, 0]); curbRun(world, [O.x0, O.z0], [O.x1, O.z0], [0, -1]);
  building(world, O.x0 + 3, O.z0 + 0.6, -312, O.z1, { seed: 9517, floors: 3, gh: 4.8, shopS: true, shopE: false, facE: true, roof: 'flat', fin: true, round: 2.5, pent: false, sign: 'ПОРТ «ПАЛЬМА-БЭЙ»', signStyle: 1, awnKind: 0, wall: 0xfff6ea, trim: 0x3f8f86, acc: 0xff7f66 });
  building(world, -309.5, O.z0 + 1.6, O.x1 - 1.5, O.z1, { seed: 9533, floors: 1, gh: 4.4, shopS: true, shopE: true, roof: 'flat', pent: false, sign: 'КАФЕ «ЯКОРЬ»', signStyle: 3 });
  for (const x of [O.x0 + 1.4, O.x1 - 1.0]) lampAt(world, x, zN - 0.55, 0, 1);
  for (let k = 0; k < 4; k++) world.person(-327 + k * 2.4 + R.range(-0.4, 0.4), O.z1 + 1.0 + R() * 1.6, R() * 6, k % 2 ? { top: 0x3f86c8, hat: 'cap', hatCol: 0xf2b13a } : { top: 0xf2b13a });
  for (let k = 0; k < 3; k++) world.person(-305 + k * 2.6, O.z1 + 1.2 + R() * 1.4, R() * 6, { pose: k === 1 ? 'stand' : 'stand', top: R.pick([0xfff6ea, 0xff8fa8, 0x8fd9bb]) });
}

// ---------- аэропорт ----------
function buildAirport(world, R) {
  const A = AIR, cz = A.curbZ, hw = RT.ave.hw, zc = cz + hw, zw = TERM.z0, S = SPURS.find(q => q.to === 'air'), ax = A.AN.x, half = S.half;
  // ---- сторона города: стоянка, подъезд к терминалу, тротуар ----
  tiles(world, 'road', A.x0, A.z0, A.x1, zc, 0, RS, C.asphalt);
  tiles(world, 'tile', A.x0, zc, A.x1, zw, CURB, TS, C.walk);
  curbRun(world, [A.x0, zc], [A.x1, zc], [0, -1]);
  const rows = [[A.z0 + 0.9, A.z0 + 5.9, 0], [A.z0 + 6.4, A.z0 + 11.4, Math.PI]], carCols = [0xe8604f, 0x3f86c8, 0xfff6ea, 0x3a3f48, 0xf2b13a, 0xb9c2cc, 0x8fd9bb, 0xff8fa8];
  const protos = carCols.map(carProto);
  for (const [z0, z1, a] of rows) for (let x = -566; x < -276; x += 2.9) {
    if (Math.abs(x + 1.45 - ax) < half + 3) continue;
    mark(world, x - 0.06, z0, x + 0.06, z1, C.lineW, 0.012);
    if (R() < 0.42) continue;
    const cx = x + 1.45, czz = (z0 + z1) / 2, b = world.at(cx, czz).main; b.stamp(protos[R.int(0, protos.length - 1)], cx, 0, czz, a + R.range(-0.05, 0.05)); addRect(cx - 0.95, czz - 2.1, cx + 0.95, czz + 2.1, 'car');
  }
  // края стоянки: ограда со столбиками и цепью; тротуар у терминала — пальмы и фонари
  chainPosts(world, A.x0 + 0.5, A.z0 + 0.5, ax - half - 0.6, A.z0 + 0.5, { y: 0 }); chainPosts(world, ax + half + 0.6, A.z0 + 0.5, A.x1 - 0.5, A.z0 + 0.5, { y: 0 });
  chainPosts(world, A.x0 + 0.5, A.z0 + 0.5, A.x0 + 0.5, zc - 0.3, { y: 0 }); chainPosts(world, A.x1 - 0.5, A.z0 + 0.5, A.x1 - 0.5, zc - 0.3, { y: 0 });
  chainPosts(world, A.x0 + 0.5, zc + 0.5, A.x0 + 0.5, zw - 0.4); chainPosts(world, A.x1 - 0.5, zc + 0.5, A.x1 - 0.5, zw - 0.4);
  for (let x = A.x0 + 10, k = 0; x < A.x1 - 6; x += 16, k++) {
    if (Math.abs(x - (-408)) < 7) continue; // у остановки — свободно
    if (k % 2) lampAt(world, x, zc + 0.55, 0, -1); else palmPit(world, x, zc + 1.0, R);
  }
  // площадь перед терминалом: ряд пальм в кадках и скамейки
  for (let x = TERM.x0 + 6, k = 0; x < TERM.x1 - 4; x += 13, k++) {
    if (x > -416 && x < -354) continue; // вход под навесом
    const z = zw - 4.2, b = world.at(x, z).main;
    if (k % 2) { b.stamp(PROTO.bench, x, CURB, z, Math.PI); addCircle(x, z, 0.7, 'bench'); }
    else palmPit(world, x, z, R, { size: 1.9 });
  }
  // ---- забор лётного поля (от краёв терминала до воды) ----
  const fz = zw + 0.2;
  for (const [x0, x1] of [[A.x0 + 0.3, TERM.x0], [TERM.x1, A.x1 - 0.3]]) {
    for (let x = x0; x < x1 - 0.01; x += 3) {
      const xa = Math.min(x1, x + 3), b = world.at((x + xa) / 2, fz).main;
      b.box(x, 0, fz, 0.12, 2.4, 0.12, 0x8a939c); b.box2(x, 2.3, fz - 0.04, xa, 2.4, fz + 0.04, 0x8a939c, {});
      b.box2(x, 0.1, fz - 0.015, xa, 2.3, fz + 0.015, 0xc8d0d6, { f: 16 | 32 });
    }
    addSeg(x0, fz, x1, fz, 0.15, 'fence');
  }
  // ---- лётное поле: трава, перрон, рулёжка, полоса ----
  tiles(world, 'grass', A.x0, zw, A.x1, A.z1, 0, GS, C.grass);
  tiles(world, 'pave', APRON.x0, APRON.z0, APRON.x1, APRON.z1, 0.02, PS, APRON_C);
  tiles(world, 'road', TW.x0, TW.z - TW.hw, TW.x1, TW.z + TW.hw, 0.03, RS, TAXI);
  tiles(world, 'road', RW.x0, RW.z - RW.hw, RW.x1, RW.z + RW.hw, 0.03, RS, RUNWAY);
  for (const gx of GATES) tiles(world, 'road', gx - 8, APRON.z1 - 0.5, gx + 8, TW.z - TW.hw + 0.5, 0.025, RS, TAXI);
  const exits = [RW.x0 + 30, -425, RW.x1 - 30];
  for (const ex of exits) tiles(world, 'road', ex - 8, TW.z + TW.hw - 0.5, ex + 8, RW.z - RW.hw + 0.5, 0.025, RS, TAXI);
  // разметка полосы: края, ось пунктиром, «зебры» у торцов, знаки точки прицеливания
  const W = C.lineW, Y = C.lineY;
  for (const s of [-1, 1]) mark(world, RW.x0 + 2, RW.z + s * (RW.hw - 0.9) - 0.3, RW.x1 - 2, RW.z + s * (RW.hw - 0.9) + 0.3, W);
  for (let x = RW.x0 + 44; x < RW.x1 - 52; x += 20) mark(world, x, RW.z - 0.45, x + 11, RW.z + 0.45, W);
  for (const [xe, d] of [[RW.x0 + 4, 1], [RW.x1 - 4, -1]]) {
    for (let k = -4; k <= 4; k++) { if (!k) continue; const z = RW.z + k * 2.6 - Math.sign(k) * 1.0; mark(world, Math.min(xe, xe + d * 24), z - 0.8, Math.max(xe, xe + d * 24), z + 0.8, W); }
    for (const s of [-1, 1]) { const x = xe + d * 52; mark(world, Math.min(x, x + d * 22), RW.z + s * 5.2 - 1.5, Math.max(x, x + d * 22), RW.z + s * 5.2 + 1.5, W); }
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { const x = xe + d * (88 + k * 24); mark(world, Math.min(x, x + d * 12), RW.z + s * 5.2 - 0.6, Math.max(x, x + d * 12), RW.z + s * 5.2 + 0.6, W); }
  }
  // рулёжка: жёлтая ось и съезды; у полосы — линии остановки
  mark(world, TW.x0 + 4, TW.z - 0.15, TW.x1 - 4, TW.z + 0.15, Y);
  for (const ex of exits) { mark(world, ex - 0.15, TW.z, ex + 0.15, RW.z - 1, Y); for (const dz of [0, 0.9]) mark(world, ex - 7.5, TW.z + TW.hw + 1.3 + dz, ex + 7.5, TW.z + TW.hw + 1.6 + dz, Y); }
  for (const gx of GATES) { mark(world, gx - 0.15, APRON.z0 + 3, gx + 0.15, TW.z, Y, 0.04); mark(world, gx - 2.5, APRON.z0 + 3.4, gx + 2.5, APRON.z0 + 3.8, Y, 0.04); }
  // огни полосы и рулёжки (ночью светятся): по краям белые, у западного торца зелёные, у восточного — красные
  for (let x = RW.x0 + 2; x <= RW.x1 - 2; x += 20) for (const s of [-1, 1]) { const z = RW.z + s * (RW.hw + 0.8), ch = world.at(x, z); ch.main.box(x, 0, z, 0.3, 0.35, 0.3, 0xf4efe8); glowQuad(ch.halo, x, 0.45, z, 1.9, 0xfff2d0); }
  for (const [x, col] of [[RW.x0 + 1, 0x60ff90], [RW.x1 - 1, 0xff5a4a]]) for (let z = RW.z - RW.hw + 1; z <= RW.z + RW.hw - 1; z += 2.75) { const ch = world.at(x, z); ch.main.box(x, 0.03, z, 0.3, 0.3, 0.3, 0xf4efe8); glowQuad(ch.halo, x, 0.42, z, 1.7, col); }
  for (let x = TW.x0 + 6; x < TW.x1 - 4; x += 24) for (const s of [-1, 1]) { const z = TW.z + s * (TW.hw + 0.6); glowQuad(world.at(x, z).halo, x, 0.4, z, 1.4, 0x6fa8ff); }
  // ---- терминал: стеклянный, крыша волной (гребни над выходами к самолётам), вывеска на крыше ----
  {
    const T = TERM, h = 9, b = world.at((T.x0 + T.x1) / 2, (T.z0 + T.z1) / 2).main, xc = (T.x0 + T.x1) / 2;
    b.box2(T.x0, CURB - 0.3, T.z0 + 0.8, T.x1, h, T.z1, 0xf6f2ec, { top: 0xe9e4de });
    addRect(T.x0, T.z0 + 0.8, T.x1, T.z1, 'b');
    // стеклянная стена к перрону (юг) и с востока: стёкла, стойки, полосы перекрытий
    for (let x = T.x0 + 0.6, k = 0; x < T.x1 - 0.6; x += 4.2, k++) {
      const x1 = Math.min(T.x1 - 0.6, x + 4.0), bb = world.at((x + x1) / 2, T.z1).main;
      bb.box2(x, CURB + 0.3, T.z1, x1, h - 0.6, T.z1 + 0.05, k % 2 ? C.glass : C.glassHi, { f: 16, g: GW[k % 4] });
      bb.box2(x1, CURB, T.z1, x1 + 0.2, h - 0.3, T.z1 + 0.16, 0xfdfcfa, { f: 16 | 1 | 2 });
    }
    for (const v of [CURB + 4.4]) b.box2(T.x0, v, T.z1 + 0.05, T.x1, v + 0.35, T.z1 + 0.18, 0xfdfcfa, { f: 16 | 4 });
    for (let z = T.z0 + 1.4; z < T.z1 - 0.6; z += 4.2) { const z1 = Math.min(T.z1 - 0.6, z + 4.0); b.box2(T.x1, CURB + 0.3, z, T.x1 + 0.05, h - 0.6, z1, C.glassHi, { f: 1, g: GW[1] }); b.box2(T.x1, CURB, z1, T.x1 + 0.16, h - 0.3, z1 + 0.2, 0xfdfcfa, { f: 1 | 16 }); }
    // крыша волной: три гребня над тремя выходами
    const wy = x => h + 1.2 + 1.0 * Math.cos(2 * Math.PI * (x - GATES[1]) / (GATES[1] - GATES[0]));
    const za = T.z0 - 0.3, zb = T.z1 + 2.6, rx0 = T.x0 - 2, rx1 = T.x1 + 2, n = Math.ceil((rx1 - rx0) / 3), sk = [[T.z0 + 4, T.z0 + 6], [T.z1 - 7, T.z1 - 5]];
    for (let i = 0; i < n; i++) {
      const xa = rx0 + (rx1 - rx0) * i / n, xb = rx0 + (rx1 - rx0) * (i + 1) / n, ya = wy(xa), yb = wy(xb), bb = world.at((xa + xb) / 2, (T.z0 + T.z1) / 2).main;
      bb.quad([xa, ya, zb], [xb, yb, zb], [xb, yb, za], [xa, ya, za], 0xd5ece8);
      bb.quad([xa, ya - 0.8, zb], [xb, yb - 0.8, zb], [xb, yb, zb], [xa, ya, zb], 0xfdfcfa);
      bb.quad([xb, yb - 0.8, za], [xa, ya - 0.8, za], [xa, ya, za], [xb, yb, za], 0xfdfcfa);
      if (xa > T.x0 && xb < T.x1) for (const [z0, z1] of sk) bb.quad([xa, ya + 0.04, z1], [xb, yb + 0.04, z1], [xb, yb + 0.04, z0], [xa, ya + 0.04, z0], i % 2 ? C.glassHi : C.glass); // световые фонари (ночью не горят: иначе крыша — сплошные полосы света)
    }
    const ye = wy(rx1); b.quad([rx1, ye - 0.8, zb], [rx1, ye - 0.8, za], [rx1, ye, za], [rx1, ye, zb], 0xfdfcfa);
    for (let x = rx0 + 4.2; x < rx1 - 2; x += 8.4) b.box2(x, wy(x) - 0.02, za + 0.4, x + 0.35, wy(x) + 0.12, zb - 0.4, 0xfdfcfa, { f: 4 }); // рёбра кровли
    // вывеска на крыше лицом к перрону
    const sv = wy(xc) + 0.5, sw = southSign(world, 'АЭРОПОРТ ПАЛЬМА-БЭЙ', 4, xc, T.z1 - 2.5, sv + 0.4, 3.2, 0xfff6ea);
    for (const s of [-1, 1]) b.box(xc + s * (sw / 2 - 1), sv - 0.6, T.z1 - 2.9, 0.3, 1.5, 0.3, 0x8a939c);
    // навес у входа со стороны города
    const nb = world.at(-385, T.z0 - 3).main, cz0 = T.z0 - 6.5; // навес над входом — у самого терминала, остановку у бордюра не закрывает
    nb.box2(-414, 4.4, cz0, -356, 4.8, T.z0 + 1.0, 0xfdfcfa, { top: 0xe3eef2 }); nb.box2(-414, 4.15, cz0, -356, 4.4, cz0 + 0.15, 0x3f8f86, {});
    for (const x of [-411, -385, -359]) { nb.cyl(x, CURB, cz0 + 0.8, 0.2, 0.2, 4.3, 8, 0xd8dde2, { cap: false }); addCircle(x, cz0 + 0.8, 0.3, 'pole'); }
    for (let k = 0; k < 9; k++) world.person(-404 + k * 5.2 + R.range(-1, 1), cz0 + 1.5 + R() * 4, R() * 6, k % 3 === 0 ? { bag: 'suitcase', top: R.pick([0xff8fa8, 0x3f86c8, 0xfff6ea]) } : k % 3 === 1 ? { bag: 'suitcase', hat: 'straw', top: 0xfff6ea } : { bag: 'backpack', top: R.pick([0x8fd9bb, 0xf2b13a]) });
    // телетрапы к самолётам: от стены терминала к передней двери (слева по борту)
    for (const gx of GATES) {
      const ax0 = gx - 13, az0 = T.z1 + 0.2, ax1 = gx - 2.4, az1 = APRON.z0 + 10.6, len = Math.hypot(ax1 - ax0, az1 - az0), ang = Math.atan2(ax1 - ax0, az1 - az0), bb = world.at(gx, az0 + 4).main;
      bb.at((ax0 + ax1) / 2, 0, (az0 + az1) / 2, ang); bb.box(0, 3.2, 0, 2.6, 2.4, len, 0xe3e8ec, { top: 0x9aa8b2 }); bb.box(0, 3.2 + 1.0, 0, 2.66, 0.6, len - 1, 0x2f6f7c, { f: SIDES, g: GW[1] }); bb.pop();
      bb.cyl(ax0 + (ax1 - ax0) * 0.7, 0.02, az0 + (az1 - az0) * 0.7, 0.3, 0.3, 3.2, 8, 0x8a939c, { cap: false }); bb.box(ax0 + (ax1 - ax0) * 0.7, 0.02, az0 + (az1 - az0) * 0.7, 2.4, 0.6, 1.0, 0x3a3f48);
    }
  }
  // ---- самолёты у выходов (нос к терминалу), машины обслуживания ----
  const liv = [[0x3fbfb0, 0xff7fa0], [0xff7f5a, 0xffd04a], [0x6a5acd, 0x3fbfb0]];
  GATES.forEach((gx, i) => {
    const pz = APRON.z0 + 20.5, b = world.at(gx, pz).main;
    b.stamp(planeProto(...liv[i]), gx, 0.02, pz, Math.PI);
    for (let k = 0; k < 3; k++) b.box(gx + 6.5, 0.02, pz - 3 + k * 2.6, 1.5, 1.0, 2.1, 0x8a939c, { top: R.pick([0x3f86c8, 0xf2b13a, 0xe8604f]) }); // тележки с багажом
    b.box(gx + 6.5, 0.02, pz - 6.2, 1.6, 1.3, 2.6, 0xf2c94a, { top: 0xffd860 }); // тягач
    if (i === 1) { b.box(gx + 5.8, 0.02, pz + 8, 2.4, 2.6, 6.5, 0xfff6ea, { top: 0xe8604f }); } // заправщик
  });
  // ---- ангар (дуга, ворота на юг к рулёжке) и диспетчерская вышка ----
  {
    const hx = -536, hz0 = APRON.z0 + 4, hz1 = APRON.z1 - 4, Rr = 18, b = world.at(hx, (hz0 + hz1) / 2).main, col = 0xd9e2e8;
    b.push(new THREE.Matrix4().makeRotationX(Math.PI / 2).multiply(new THREE.Matrix4().makeScale(1, 1, 0.62)));
    b.cyl(hx, hz0, 0, Rr, Rr, hz1 - hz0, 18, col, { a0: Math.PI, a1: Math.PI * 2, cap: false });
    for (let k = 1; k < 6; k++) b.cyl(hx, hz0 + (hz1 - hz0) * k / 6 - 0.2, 0, Rr + 0.08, Rr + 0.08, 0.4, 18, 0xb9c6ce, { a0: Math.PI, a1: Math.PI * 2, cap: false });
    b.pop();
    const arch = []; for (let k = 0; k <= 18; k++) { const a = Math.PI * k / 18; arch.push([hx + Math.cos(a) * Rr, Math.sin(a) * Rr * 0.62]); }
    b.push(new THREE.Matrix4().makeRotationX(Math.PI / 2)); // торец: дуга в плоскости x-y, лицом на юг (+z)
    b.poly(arch.map(([x, y]) => [x, -y]), hz1, hz1 + 0.2, 0xe9eef1, { sides: false }); b.pop();
    b.box2(hx - 11, 0.02, hz1 + 0.05, hx + 11, 8.5, hz1 + 0.3, 0x7f939f, { f: 16 | 4 });
    for (let x = hx - 11; x < hx + 11; x += 2.2) b.box2(x, 0.3, hz1 + 0.3, x + 0.08, 8.3, hz1 + 0.34, 0x6a7e8a, { f: 16 });
    tiles(world, 'pave', hx - Rr, hz0, hx + Rr, TW.z - TW.hw, 0.02, PS, APRON_C);
    const tx = -526, tz = zw + 8.5, tb = world.at(tx, tz), t = tb.main;
    t.cyl(tx, 0, tz, 3.0, 2.2, 26, 14, 0xf6f2ec, { cap: false });
    t.cyl(tx, 26, tz, 3.6, 4.6, 1.2, 16, 0xe6e2dc, {});
    t.cyl(tx, 27.2, tz, 4.6, 5.1, 3.6, 16, 0x5f9fb8, { cap: false, g: GW[3] });
    t.cyl(tx, 30.8, tz, 5.4, 3.8, 1.1, 16, 0xf6f2ec, {});
    t.cyl(tx, 31.9, tz, 0.12, 0.08, 6.5, 4, 0x8a939c, { cap: false });
    t.box(tx, 38.2, tz, 0.5, 0.5, 0.5, 0xff4a3a, { g: GN(0.6) }); halo(tb.halo, tx, 38.6, tz, 2.8, 0xff4030);
    addCircle(tx, tz, 3.2, 'b');
    const wx = RW.x1 - 14, wz = TW.z + TW.hw + 3.6, wb = world.at(wx, wz).main; // ветроуказатель
    wb.cyl(wx, 0, wz, 0.1, 0.08, 6, 6, 0xf4efe8, { cap: false });
    wb.push(new THREE.Matrix4().makeRotationZ(-Math.PI / 2)); wb.cyl(-5.6, wx + 0.2, wz, 0.55, 0.25, 3.2, 8, 0xff7f3a, { cap: false }); wb.pop();
  }
  for (const [x, z] of [[APRON.x0 - 2.5, APRON.z0 + 12], [APRON.x1 + 2.5, APRON.z0 + 12], [-412.5, APRON.z1 - 2.5], [-357.5, APRON.z1 - 2.5]]) mast(world, x, z, 0.02, 17);
  // ---- стенки у воды ----
  quay(world, [A.x0, A.z0], [ax - half, A.z0], [0, -1], 0); quay(world, [ax + half, A.z0], [A.x1, A.z0], [0, -1], 0);
  quay(world, [A.x1, A.z0], [A.x1, zc], [1, 0], 0); quay(world, [A.x1, zc], [A.x1, zw], [1, 0], CURB); quay(world, [A.x1, zw], [A.x1, A.z1], [1, 0], 0);
  quay(world, [A.x1, A.z1], [A.x0, A.z1], [0, 1], 0);
  quay(world, [A.x0, A.z1], [A.x0, zw], [-1, 0], 0); quay(world, [A.x0, zw], [A.x0, zc], [-1, 0], CURB); quay(world, [A.x0, zc], [A.x0, A.z0], [-1, 0], 0);
}

// ---------- самолёт, который садится и взлетает ----------
// Цикл 90 с: заход с востока над морем и касание, пробег с торможением, разворот на полосе, разбег на восток и взлёт;
// потом самолёт далеко — его не видно до следующего захода.
export class Planes {
  constructor(scene) {
    const M = carMaterials();
    this.m = new THREE.Mesh(planeProto(0xff7f5a, 0xffd04a, true).build(), M.sharedMat);
    this.m.castShadow = true; scene.add(this.m);
    this.T = 90; this.t = 4; this.x = 0; this.y = 0; this.z = RW.z; this.vis = true;
    this.update(0);
  }
  update(dt) {
    this.t = (this.t + dt) % this.T;
    const t = this.t, m = this.m, sm = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
    const xT = RW.x1 - 34, xS = RW.x0 + 50, xL = -400; // касание, остановка, отрыв
    let x, y = 0, yaw = -Math.PI / 2, pitch = 0, vis = true;
    if (t < 14) { const k = t / 14; x = 170 + (xT - 170) * k; y = 46 * Math.pow(1 - k, 1.2); pitch = 0.05 + 0.05 * sm(0.8, 1, k); }
    else if (t < 25) { const k = (t - 14) / 11, e = 1 - (1 - k) * (1 - k); x = xT + (xS - xT) * e; pitch = 0.1 * (1 - sm(0, 0.25, k)); }
    else if (t < 33) { x = xS; yaw = -Math.PI / 2 + Math.PI * sm(26, 32, t); }
    else if (t < 58) { const k = (t - 33) / 25; x = xS + (460 - xS) * k * k; yaw = Math.PI / 2; y = Math.max(0, (x - xL) * 0.16); pitch = y > 0 ? Math.min(0.16, y * 0.04) : 0; }
    else { vis = false; x = 460; y = 140; }
    m.visible = vis; m.position.set(x, y, RW.z); m.rotation.set(0, yaw, 0); m.rotateX(-pitch);
    this.x = x; this.y = y; this.vis = vis;
  }
}

export function buildFar(world) {
  const R = rng(9104);
  for (const S of SPURS) spurBridge(world, S);
  buildPort(world, R);
  buildAirport(world, R);
}
