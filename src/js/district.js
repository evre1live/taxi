// Новый город (этап 9.2): район к югу от центра за каналом Анхор, по мотивам Ташкента.
// Мосты через Анхор, сквер «Куранты» с часовой башней, парк «Анхор» с озером и колесом обозрения, стадион «Хумо»,
// базар «Чорсу» под голубым куполом, кварталы панельных домов. Места для машины — те же, что в центре (landmarks2.js).
import * as THREE from 'three';
import { C } from './config.js';
import { CURB, WATER_Y, ANHOR, VBRIDGES, addRect, addCircle, poiById } from './map.js';
import { Batch, rng, shade } from './geom.js';
import { PROTO, halo, pool, glowQuad, bougainvillea, umbrella, tableSet, GL } from './props.js';
import { lampAt } from './street.js';
import { flat } from './ground.js';
import { paveRect, grassRect } from './city.js';
import { frameS, signQuad } from './buildings.js';
import { letters, marketStall } from './landmarks.js';
import { placeModel } from './sites.js';
import { MODELS } from './models.js';

// модель из Tripo входом к +z с серединой в (x, z); null — модели нет (тогда здание собирается из кода)
const model = (world, id, x, z, o) => MODELS[id] ? placeModel(world, id, 0, x, z + MODELS[id].wall[3] - (MODELS[id].wall[1] + MODELS[id].wall[3]) / 2, o) : null;

const PI = Math.PI;

// ---------- мосты через Анхор ----------
// Каменные, с парапетами и тумбами; средний (Океан-драйв) — с двумя арками над тротуарами. Мост идёт вдоль z.
export function buildAnhorBridges(world) {
  const z0 = ANHOR.z0, z1 = ANHOR.z1, L = z1 - z0, stone = 0xf3c4a8, stoneD = 0xd59c88, trim = 0xfff0e2, teal = 0x3f9f96;
  for (const B of VBRIDGES) {
    const xW = B.x - B.half, xE = B.x + B.half, piers = [z0 + L / 3, z0 + L * 2 / 3];
    { // тело и опоры
      const b = world.at(B.x, (z0 + z1) / 2).main;
      b.box2(xW, -1.25, z0, xE, -0.03, z1, stone, { f: 59 });
      for (const [xa, xb] of [[xW - 0.02, xW + 0.3], [xE - 0.3, xE + 0.02]]) b.box2(xa, CURB - 0.5, z0, xb, CURB - 0.01, z1, shade(stone, 1.05), { f: 51 });
      for (const pz of piers) { b.box2(xW - 1.2, WATER_Y - 1, pz - 1.8, xE + 1.2, -1.2, pz + 1.8, stone, {}); b.box2(xW - 1.5, WATER_Y - 1, pz - 2.1, xE + 1.5, WATER_Y + 0.5, pz + 2.1, stoneD, {}); }
      // своды между опорами — тёмные полосы на боках тела моста
      for (const [xa, xb] of [[xW - 0.04, xW], [xE, xE + 0.04]]) for (const [a, c] of [[z0, piers[0]], [piers[0], piers[1]], [piers[1], z1]]) {
        const zm = (a + c) / 2, r = (c - a) / 2 - 1.2; if (r < 1) continue;
        b.box2(xa, -1.2, zm - r, xb, -0.45, zm + r, stoneD, {});
      }
    }
    // парапеты с тумбами; на крайних — цветы, на средних — фонари
    for (const [xx, s] of [[xW + 0.25, -1], [xE - 0.25, 1]]) {
      const b = world.at(xx, (z0 + z1) / 2).main;
      b.box2(xx - 0.25, CURB, z0, xx + 0.25, CURB + 0.95, z1, stone, { top: shade(stone, 1.1) });
      b.box2(xx - 0.32, CURB + 0.95, z0, xx + 0.32, CURB + 1.07, z1, trim, {});
      addRect(xx - 0.3, z0, xx + 0.3, z1, 'rail');
      const cols = [z0 + 0.8, ...piers, z1 - 0.8];
      cols.forEach((pz, i) => {
        b.box(xx, CURB, pz, 1.0, 1.5, 1.3, shade(stone, 0.96), { top: trim }); b.box(xx, CURB + 1.5, pz, 1.2, 0.14, 1.5, trim);
        if (i === 0 || i === cols.length - 1) { b.box(xx, CURB + 1.64, pz, 0.8, 0.36, 1.0, 0xd9694a, { top: 0x5a3a2c }); bougainvillea(b, xx, CURB + 2.0, pz, 0.6, 1.1, 0.9, 1950 + i + B.i * 7, { dens: 1.6, hang: 2 }); }
        else lampAt(world, xx, pz, -s, 0, { collide: false, y: CURB + 1.64 });
        addRect(xx - 0.6, pz - 0.75, xx + 0.6, pz + 0.75, 'pier');
      });
    }
    if (B.kind === 'arch') { // арки над тротуарами: бирюзовые, с подвесками к проезжей части
      const ta = z0 + 4, tb = z1 - 4, n = 10, top = 6.6, yT = t => CURB + 0.6 + (top - 0.6) * (1 - Math.pow(2 * t - 1, 2));
      for (const xx of [B.x - B.hw - 0.3, B.x + B.hw + 0.3]) {
        const b = world.at(xx, (z0 + z1) / 2).main, up = [], dn = [];
        for (let i = 0; i <= n; i++) { const t = i / n, z = ta + (tb - ta) * t; up.push([xx, yT(t), z]); dn.push([xx, CURB + 0.5, z]); }
        b.tube(up, 0.22, 5, teal); b.tube(dn, 0.14, 4, teal);
        for (let i = 1; i < n; i++) b.tube([dn[i], up[i]], 0.07, 4, trim);
        b.box(xx, CURB, ta, 0.8, 1.3, 0.9, stone); b.box(xx, CURB, tb, 0.8, 1.3, 0.9, stone);
        addRect(xx - 0.25, ta - 0.4, xx + 0.25, tb + 0.4, 'truss');
      }
      const b = world.at(B.x, (z0 + z1) / 2).main;
      for (let i = 3; i <= n - 3; i++) { const t = i / n, z = ta + (tb - ta) * t, y = yT(t); b.tube([[B.x - B.hw - 0.3, y, z], [B.x + B.hw + 0.3, y, z]], 0.08, 4, teal); }
      halo(world.at(B.x, (z0 + z1) / 2).halo, B.x, top + 0.4, (z0 + z1) / 2, 4.5, 0x173a36);
    }
    pool(world.at(B.x, (z0 + z1) / 2).halo, B.x, (z0 + z1) / 2, 14, 0x5a4a30);
  }
}

// ---------- вывески района ----------
export function makeArt3(atlas, A) {
  A.square = atlas.board('СКВЕР «КУРАНТЫ»', { px: 52, ls: 3, bg: '#fff6ea', fg: '#2a7f78', border: '#2f8f86', radius: 12, bw: 5 });
  A.lake = letters(atlas, 'ПАРК «АНХОР»', { px: 70, fg: '#fff6ea', stroke: '#2f8f86' });
  A.stadium = letters(atlas, 'СТАДИОН «ХУМО»', { px: 72, fg: '#fff6ea', stroke: '#2f5fa0' });
  A.bazaar = atlas.board('БАЗАР «ЧОРСУ»', { px: 56, ls: 4, bg: '#2f6fc0', fg: '#fff6ea', border: '#ffc94a', radius: 12, bw: 6 });
  A.chai = atlas.board('ЧАЙХАНА', { px: 44, ls: 3, bg: '#fff0d6', fg: '#2f6fc0', border: '#2f6fc0', radius: 10, bw: 4 });
  return A;
}

// ---------- мелочи ----------
// чинара: ствол и крона из шаров
const TREES = [];
function treeProto(seed) {
  const R = rng(seed), b = new Batch(), h = R.range(3.0, 4.2);
  b.cyl(0, 0, 0, 0.26, 0.18, h, 6, 0x9a7a62, { cap: false });
  for (let i = 0; i < 3; i++) { const a = R() * 6.28; b.tube([[0, h * 0.6, 0], [Math.cos(a) * 1.1, h + 0.6, Math.sin(a) * 1.1]], 0.1, 4, 0x9a7a62); }
  const cols = [0x6fa64a, 0x5f9a44, 0x82b552, 0x76ad4c];
  for (let i = 0; i < 7; i++) { const a = R() * 6.28, r = i ? R.range(0.9, 1.7) : 0; b.ball(Math.cos(a) * r, h + 1.3 + R.range(-0.3, 1.0), Math.sin(a) * r, R.range(1.3, 1.8), R.range(1.1, 1.5), R.range(1.3, 1.8), cols[i % 4], { ws: 7, hs: 5 }); }
  return b;
}
function tree(b, x, z, R, s = 1) {
  if (!TREES.length) for (let k = 0; k < 4; k++) TREES.push(treeProto(301 + k * 17));
  b.stamp(TREES[R.int(0, TREES.length - 1)], x, CURB, z, R() * 6.28, s * R.range(0.9, 1.15)); addCircle(x, z, 0.45, 'tree');
}
const circ = (cx, cz, r, n, a0 = 0, a1 = 2 * PI) => { const p = []; for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n; p.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } return p; };
// вертикальная грань между двумя точками на земле, лицом к точке (fx, fz)
function face(b, a, c, y0, y1, col, fx, fz) {
  const A = [a[0], y0, a[1]], B = [c[0], y0, c[1]], Cc = [c[0], y1, c[1]], D = [a[0], y1, a[1]];
  const ux = c[0] - a[0], uz = c[1] - a[1], mx = (a[0] + c[0]) / 2, mz = (a[1] + c[1]) / 2;
  // нормаль четырёхугольника A, B, C, D (обход как в Batch.quad) смотрит в сторону (uz, −ux)
  if ((fx - mx) * uz - (fz - mz) * ux > 0) b.quad(A, B, Cc, D, col); else b.quad(B, A, D, Cc, col);
}
// скамейки по кругу лицом к центру
function benchRing(b, cx, cz, r, n, a0 = 0) { for (let i = 0; i < n; i++) { const a = a0 + i / n * 2 * PI, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r; b.stamp(PROTO.bench, x, CURB, z, -a - PI / 2); addCircle(x, z, 0.7, 'bench'); } }
// фонтанчик: каменная чаша и струи
function fountainSmall(world, x, z, r = 1.8) {
  const ch = world.at(x, z), b = ch.main;
  b.cyl(x, CURB, z, r + 0.25, r + 0.2, 0.5, 16, 0xffe6d2, { top: 0xfff2e6 }); b.disc(x, CURB + 0.51, z, r, 16, 0x4fd2d0); b.disc(x, CURB + 0.515, z, r * 0.6, 12, 0x7fe6e0);
  b.cyl(x, CURB + 0.5, z, 0.3, 0.22, 0.7, 8, 0xffe6d2); b.cyl(x, CURB + 1.2, z, 0.1, 0.04, 1.0, 6, 0xd8fbff, { g: GL(0.4) });
  for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; b.tube([[x, CURB + 2.0, z], [x + Math.cos(a) * r * 0.45, CURB + 1.6, z + Math.sin(a) * r * 0.45], [x + Math.cos(a) * r * 0.7, CURB + 0.55, z + Math.sin(a) * r * 0.7]], 0.05, 3, 0xd8fbff); }
  addCircle(x, z, r + 0.3, 'fountain'); pool(ch.halo, x, z, 6, 0x2a5a60);
}
// вывеска на двух стойках у тротуара
function postSign(world, rect, x, z, h, col, glow) {
  const ch = world.at(x, z), b = ch.main, w = h * rect.asp;
  for (const dx of [-w / 2 - 0.1, w / 2 + 0.1]) { b.cyl(x + dx, CURB, z, 0.07, 0.07, 3.6, 6, col); addCircle(x + dx, z, 0.14, 'post'); }
  b.box(x, CURB + 2.6, z, w + 0.3, h + 0.24, 0.12, col);
  ch.sign.setM(frameS(x - w / 2, z + 0.07)); signQuad(ch.sign, rect, w / 2, 2.72, h, 0.01); ch.sign.setM(null);
  halo(ch.halo, x, CURB + 3.2, z + 0.3, 3.4, glow);
}

// ---------- сквер «Куранты» ----------
// Круглый сквер посреди квартала: газон, восемь дорожек к площадке с часовой башней, фонтаны на диагоналях, чинары по кругу.
// Часовая башня собрана из кода (модель из Tripo встанет на её место, если её сделают).
function clockTower(world, x, z) {
  const ch = world.at(x, z), b = ch.main, cream = 0xfff3e2, sand = 0xf0d6b8, teal = 0x2f8f86, gold = 0xffc94a, H = 11.6;
  b.box(x, CURB, z, 5.0, 0.5, 5.0, 0xe8d2be, { top: 0xf2e0cc }); b.box(x, CURB + 0.5, z, 4.0, 0.7, 4.0, sand);
  b.box(x, CURB + 1.2, z, 3.0, H, 3.0, cream);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(x + sx * 1.35, CURB + 1.2, z + sz * 1.35, 0.5, H, 0.5, teal);
  for (const yy of [4.2, 8.2]) b.box(x, CURB + 1.2 + yy, z, 3.3, 0.22, 3.3, teal);
  for (let k = 0; k < 4; k++) { // арки внизу и часы наверху на каждой стороне
    b.push(new THREE.Matrix4().makeRotationY(k * PI / 2).setPosition(x, 0, z));
    b.box(0, CURB + 1.4, 1.52, 1.3, 2.6, 0.06, 0x2f5f6a); b.ball(0, CURB + 4.0, 1.52, 0.65, 0.65, 0.05, 0x2f5f6a, { ws: 10, hs: 4 });
    b.push(new THREE.Matrix4().makeRotationX(PI / 2).setPosition(0, CURB + 10.6, 1.55));
    b.cyl(0, -0.04, 0, 1.05, 1.05, 0.08, 22, gold); b.cyl(0, -0.08, 0, 0.9, 0.9, 0.08, 22, 0xfff9ef, { g: GL(0.9) });
    b.pop();
    b.box(0, CURB + 10.55, 1.66, 0.1, 0.7, 0.04, 0x2a2230); b.box(0.2, CURB + 10.55, 1.66, 0.5, 0.09, 0.04, 0x2a2230);
    b.pop();
  }
  b.box(x, CURB + 1.2 + H, z, 3.6, 0.35, 3.6, teal);
  b.cyl(x, CURB + 1.55 + H, z, 1.25, 1.1, 1.3, 12, cream); b.ball(x, CURB + 2.85 + H, z, 1.25, 1.5, 1.25, teal, { ws: 12, hs: 6 });
  b.cyl(x, CURB + 4.1 + H, z, 0.09, 0.02, 1.4, 6, gold); b.ball(x, CURB + 4.2 + H, z, 0.22, 0.22, 0.22, gold, { ws: 8, hs: 5 });
  addRect(x - 2.5, z - 2.5, x + 2.5, z + 2.5, 'b');
  for (let k = 0; k < 4; k++) { const a = k * PI / 2; glowQuad(ch.halo, x + Math.sin(a) * 1.9, CURB + 10.6, z + Math.cos(a) * 1.9, 3.2, 0x4a4228); }
  pool(ch.halo, x, z, 16, 0x6a5a3a);
}
function squareBlock(world, A) {
  return (w, blk, R) => {
    const { x0, z0, x1, z1 } = blk, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rad = Math.min(x1 - x0, z1 - z0) / 2 - 2.6, P = poiById('square');
    paveRect(world, x0, z0, x1, z1, 0xf4dcc4);
    const ch = world.at(cx, cz), b = ch.main;
    // газон кругом, дорожки к центру, площадка
    ch.grass.fan(circ(cx, cz, rad, 48).slice(0, -1), CURB + 0.03, 1 / 5, C.grass); // веер — без центра: многоугольник должен быть выпуклым
    b.cyl(cx, CURB - 0.1, cz, rad + 0.15, rad + 0.15, 0.13, 48, C.curb, { cap: false }); // бордюр газона — только стенка, без крышки (она закрыла бы газон)
    for (let k = 0; k < 8; k++) {
      const a = k * PI / 4 + PI / 8, ux = Math.cos(a), uz = Math.sin(a), vx = -uz, vz = ux, hw = k % 2 ? 1.2 : 1.7, r0 = 7, r1 = rad + 0.3;
      ch.pave.fan([[cx + ux * r0 + vx * hw, cz + uz * r0 + vz * hw], [cx + ux * r1 + vx * hw, cz + uz * r1 + vz * hw], [cx + ux * r1 - vx * hw, cz + uz * r1 - vz * hw], [cx + ux * r0 - vx * hw, cz + uz * r0 - vz * hw]], CURB + 0.045, 1 / 2.6, 0xffe6cc);
    }
    ch.pave.fan(circ(cx, cz, 8.2, 32).slice(0, -1), CURB + 0.05, 1 / 2.6, 0xffe9d4);
    const CT = model(world, 'lm-chimes', cx, cz);
    if (!CT) clockTower(world, cx, cz); else pool(ch.halo, cx, cz, 16, 0x6a5a3a);
    benchRing(b, cx, cz, 7.4, 8, PI / 8 + PI / 8);
    // фонтаны на диагоналях, цветники, чинары по краю круга, фонари вдоль дорожек
    for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4; fountainSmall(world, cx + Math.cos(a) * rad * 0.55, cz + Math.sin(a) * rad * 0.55, 1.7); }
    for (let k = 0; k < 8; k++) {
      const a = k * PI / 4, fx = cx + Math.cos(a) * rad * 0.74, fz = cz + Math.sin(a) * rad * 0.74;
      if (k % 2 === 0) bougainvillea(b, fx, CURB + 0.03, fz, 2.6, 0.6, 1.6, 700 + k, { dens: 1.2 }); else b.stamp(PROTO.bush[k % 4], fx, CURB + 0.03, fz, k, 1.5);
    }
    for (let k = 0; k < 16; k++) { const a = k / 16 * 2 * PI + PI / 16; tree(b, cx + Math.cos(a) * (rad - 1.8), cz + Math.sin(a) * (rad - 1.8), R, 1.1); }
    for (let k = 0; k < 8; k++) { const a = k * PI / 4 + PI / 8 + 0.17, r = rad * 0.42; lampAt(world, cx + Math.cos(a) * r, cz + Math.sin(a) * r, -Math.cos(a), -Math.sin(a), {}); }
    // по углам квартала — кадки с цветами, вывеска у тротуара рядом с остановкой
    for (const [qx, qz] of [[x0 + 3.2, z0 + 3.2], [x1 - 3.2, z0 + 3.2], [x0 + 3.2, z1 - 3.2], [x1 - 3.2, z1 - 3.2]]) { b.stamp(PROTO.plants[R.int(0, 6)], qx, CURB, qz, R() * 6, 1.3); addCircle(qx, qz, 0.5, 'pot'); }
    postSign(world, A.square, P.stop.x + 9, z1 - 0.8, 0.9, 0x2f8f86, 0x173a36);
    for (let k = 0; k < 6; k++) { const a = k * PI / 3 + 0.4, r = 9.8 + (k % 2) * 4; world.person(cx + Math.cos(a) * r, cz + Math.sin(a) * r, R() * 6, k % 3 ? {} : { top: 0xff8fa8, legs: 'dress' }); }
    P.door = { x: P.stop.x, z: z1 + 0.6 };
  };
}

// ---------- парк «Анхор»: озеро, лодки, колесо обозрения ----------
// Колесо крутится (обод и спицы — своя сетка, кабинки висят ровно). Сетки делаются в первом кадре: материалы мира к тому времени готовы.
function ferrisWheel(world, x, z, o = {}) {
  const Rw = o.r || 9.2, hy = CURB + Rw + 2.2, n = 16, teal = 0x2f8f86, white = 0xfff6ea, pink = 0xff8fa8;
  const ch = world.at(x, z), b = ch.main;
  b.cyl(x, CURB, z, 4.2, 4.2, 0.35, 20, 0xffe6d2, { top: 0xfff0e2 });
  for (const s of [-1, 1]) { // опоры-«ноги» с двух сторон колеса
    const zz = z + s * 1.3;
    for (const dx of [-4.6, 4.6]) b.tube([[x + dx, CURB + 0.3, zz], [x, hy, zz]], 0.22, 5, white);
    b.tube([[x - 2.3, CURB + hy * 0.45, zz], [x + 2.3, CURB + hy * 0.45, zz]], 0.12, 4, white);
  }
  b.cyl(x + 3.4, CURB + 0.35, z + 3.0, 0.9, 0.9, 2.2, 8, pink, { top: white }); // касса
  addCircle(x, z, 4.4, 'wheel');
  const st = { phase: 0, wheel: null, cabins: null, n };
  const build = () => {
    const M = world.mats; if (!M) return false;
    const wb = new Batch();
    for (const r of [Rw, Rw - 0.5]) { const pts = []; for (let i = 0; i <= 48; i++) { const a = i / 48 * 2 * PI; pts.push([Math.cos(a) * r, Math.sin(a) * r]); } for (const s of [-0.9, 0.9]) wb.tube(pts.map(p => [p[0], p[1], s]), 0.12, 4, r === Rw ? teal : white); }
    for (let i = 0; i < n; i++) {
      const a = i / n * 2 * PI, c = Math.cos(a), s2 = Math.sin(a);
      for (const s of [-0.9, 0.9]) wb.tube([[0, 0, s], [c * Rw, s2 * Rw, s]], 0.06, 3, white);
      wb.tube([[c * Rw, s2 * Rw, -0.9], [c * Rw, s2 * Rw, 0.9]], 0.07, 3, teal);
      wb.ball(c * (Rw + 0.15), s2 * (Rw + 0.15), 0, 0.16, 0.16, 0.16, i % 2 ? 0xffe9a0 : 0xffb0c8, { ws: 5, hs: 3, g: GL(1) });
    }
    wb.push(new THREE.Matrix4().makeRotationX(PI / 2)); wb.cyl(0, -0.9, 0, 0.6, 0.6, 1.8, 10, teal); wb.pop(); // ступица, ось — вдоль z
    const wheel = new THREE.Mesh(wb.build(), M.main); wheel.name = 'main:wheel'; wheel.castShadow = true; wheel.receiveShadow = true; wheel.customDepthMaterial = M.depth;
    wheel.position.set(x, hy, z); wheel.matrixAutoUpdate = false; wheel.updateMatrix(); world.group.add(wheel);
    const cb = new Batch(), cols = [pink, 0x8fd9bb, 0xffd98a, 0x5fb8ff];
    cb.box(0, -2.05, 0, 1.3, 1.05, 1.1, 0xffffff); cb.box(0, -1.0, 0, 1.36, 0.12, 1.16, 0xffffff); cb.box(0, -0.88, 0, 1.0, 0.18, 0.9, 0xffffff);
    cb.box(0, -1.78, 0.56, 1.0, 0.45, 0.02, 0x9fb8c0, { g: GL(0.5) }); cb.box(0, -1.78, -0.56, 1.0, 0.45, 0.02, 0x9fb8c0, { g: GL(0.5) }); cb.tube([[0, -0.75, 0], [0, 0, 0]], 0.04, 3, 0x5a4a5a);
    const cabins = new THREE.InstancedMesh(cb.build(), M.main, n); cabins.name = 'main:cabins'; cabins.castShadow = true; cabins.customDepthMaterial = M.depth; cabins.frustumCulled = false;
    for (let i = 0; i < n; i++) cabins.setColorAt(i, new THREE.Color(cols[i % 4]));
    world.group.add(cabins); st.wheel = wheel; st.cabins = cabins; return true;
  };
  const m4 = new THREE.Matrix4();
  const place = () => {
    for (let i = 0; i < n; i++) { const a = st.phase + i / n * 2 * PI; m4.makeTranslation(x + Math.cos(a) * Rw, hy + Math.sin(a) * Rw, z); st.cabins.setMatrixAt(i, m4); }
    st.cabins.instanceMatrix.needsUpdate = true; st.wheel.rotation.z = st.phase; st.wheel.updateMatrix();
  };
  (world.anims || (world.anims = [])).push((dt, cx, cz) => {
    if (!st.wheel) { if (!build()) return; place(); }
    if (Math.abs(x - cx) > 110 || Math.abs(z - cz) > 110) return;
    st.phase += dt * 0.09; place();
  });
  pool(ch.halo, x, z + 2, 14, 0x5a3a50); halo(ch.halo, x, hy, z, 7, 0x3a2030);
  world.wheel = st;
  return st;
}
function swanBoat(b, x, z, ang, col) {
  b.at(x, CURB - 0.02, z, ang);
  b.box(0, 0, 0, 1.4, 0.45, 2.2, 0xfff6ea, { top: shade(0xfff6ea, 0.95) }); b.box(0, 0.45, -0.2, 1.2, 0.12, 1.2, col);
  b.tube([[0, 0.45, 0.9], [0, 1.25, 1.05], [0, 1.45, 0.75]], 0.12, 5, 0xfff6ea); b.ball(0, 1.45, 0.7, 0.18, 0.16, 0.24, 0xfff6ea, { ws: 6, hs: 4 }); b.ball(0, 1.42, 0.5, 0.06, 0.05, 0.09, 0xff9a3a, { ws: 4, hs: 3 });
  b.pop();
}
function lakePark(world, A) {
  return (w, blk, R) => {
    const { x0, z0, x1, z1 } = blk, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, P = poiById('lake');
    grassRect(world, x0 + 0.4, z0 + 0.4, x1 - 0.4, z1 - 0.4, C.grass2);
    const ch = world.at(cx, cz), b = ch.main, path = 0xffe0c0;
    // озеро на западе квартала
    const lx = x0 + (x1 - x0) * 0.36, lz = cz - 3, lrx = (x1 - x0) * 0.27, lrz = (z1 - z0) * 0.25;
    b.at(lx, CURB + 0.035, lz, 0); b.push(new THREE.Matrix4().makeScale(lrx / 10, 1, lrz / 10));
    b.disc(0, 0.0, 0, 10.6, 40, 0xe9d3a6); b.disc(0, 0.012, 0, 10, 40, 0x3fbfae); b.disc(-1.2, 0.02, 0.8, 6.4, 30, 0x5fd8c0);
    b.pop(); b.pop();
    for (const t of [-0.55, 0, 0.55]) addCircle(lx + t * lrx, lz, lrz * (t ? 0.82 : 0.98), 'pond');
    // островок с беседкой, лодки-лебеди
    { const ix = lx - lrx * 0.38, iz = lz - lrz * 0.22; b.cyl(ix, CURB, iz, 2.6, 2.8, 0.12, 14, 0x9fd070, { top: 0x8fc860 }); b.cyl(ix, CURB + 0.12, iz, 1.8, 1.8, 0.1, 8, 0xfff0d6); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; b.cyl(ix + Math.cos(a) * 1.6, CURB + 0.2, iz + Math.sin(a) * 1.6, 0.08, 0.08, 2.2, 5, 0xfff6ea); } b.cyl(ix, CURB + 2.4, iz, 2.1, 0.2, 1.2, 6, 0x2f8f86); }
    for (const [dx, dz, a, c] of [[0.25, 0.35, 0.6, 0xff8fa8], [0.45, -0.25, 2.4, 0x5fb8ff], [-0.05, 0.55, -0.9, 0xffd98a]]) swanBoat(b, lx + dx * lrx, lz + dz * lrz, a, c);
    // дорожки: от ворот на юге, вдоль южного края, к колесу
    const wx = x1 - 12.5, wz = cz - 4;
    const py = CURB + 0.05; // дорожки — поверх газона (он на 3 см выше тротуара) и площадки колеса
    paveRect(world, P.stop.x - 2.0, lz + lrz + 1, P.stop.x + 2.0, z1, path, py);
    paveRect(world, x0 + 2, z1 - 6.4, x1 - 2, z1 - 3.6, path, py);
    paveRect(world, wx - 2.0, wz + 5, wx + 2.0, z1 - 6.4, path, py);
    b.cyl(wx, CURB + 0.02, wz, 6.2, 6.2, 0.02, 28, 0xffe9d0, {});
    ferrisWheel(world, wx, wz, { r: 9.0 });
    // ворота парка с буквами над входом
    { const gx = P.stop.x, gz = z1 - 0.6, Wg = 9.4, teal = 0x2f8f86;
      for (const s of [-1, 1]) { b.box(gx + s * Wg / 2, CURB, gz, 0.9, 4.6, 0.9, 0xfff3e2, { top: teal }); b.box(gx + s * Wg / 2, CURB + 4.6, gz, 1.1, 0.3, 1.1, teal); addRect(gx + s * Wg / 2 - 0.5, gz - 0.5, gx + s * Wg / 2 + 0.5, gz + 0.5, 'b'); }
      b.box(gx, CURB + 3.9, gz, Wg + 0.9, 0.5, 0.5, teal);
      ch.sign.setM(frameS(gx, gz + 0.3)); signQuad(ch.sign, A.lake, 0, 4.45, 1.05, 0); ch.sign.setM(null);
      halo(ch.halo, gx, CURB + 5.0, gz + 0.6, 5.5, 0x173a36); }
    // деревья, скамейки у воды, фонари, тележка с мороженым, гуляющие
    for (let i = 0; i < 30; i++) {
      const qx = R.range(x0 + 2.5, x1 - 2.5), qz = R.range(z0 + 2.5, z1 - 8);
      if (((qx - lx) / (lrx + 3)) ** 2 + ((qz - lz) / (lrz + 3)) ** 2 < 1 || Math.hypot(qx - wx, qz - wz) < 8.5 || Math.abs(qx - P.stop.x) < 3 || Math.abs(qx - wx) < 3) continue;
      if (R() < 0.7) tree(b, qx, qz, R); else { b.stamp(PROTO.palms[R.int(0, 4)], qx, CURB, qz, R() * 6, R.range(0.95, 1.15)); addCircle(qx, qz, 0.4, 'palm'); }
    }
    for (let i = 0; i < 6; i++) { const a = PI * 0.12 + i * PI * 0.15, bx = lx + Math.cos(a) * (lrx + 2.0), bz = lz + Math.sin(a) * (lrz + 2.0); b.stamp(PROTO.bench, bx, CURB, bz, -a - PI / 2); addCircle(bx, bz, 0.7, 'bench'); }
    for (const [qx, qz] of [[P.stop.x - 3.2, z1 - 8], [wx - 5, z1 - 8], [x0 + 6, z1 - 5], [wx + 4.5, wz + 8]]) lampAt(world, qx, qz, 0, -1, {});
    { const ix = P.stop.x + 6, iz = z1 - 5, ib = world.at(ix, iz).main; ib.box(ix, CURB + 0.35, iz, 1.6, 0.8, 0.9, 0x8fd9bb, { top: 0xfff6ea }); umbrella(ib, ix, CURB + 1.15, iz, 1.3, 1.5, 0x8fd9bb, 0xfff6ea, 0.4); addCircle(ix, iz, 1.0, 'cart'); world.person(ix - 1.3, iz - 0.2, 1.3, { top: 0xfff6ea, bottom: 0x8fd9bb, hat: 'cap', hatCol: 0x8fd9bb, apron: 0xfff6ea }); }
    for (let k = 0; k < 7; k++) world.person(P.stop.x + R.range(-4, 4), z1 - 9 - R() * 12, R() * 6, k % 2 ? { legs: 'shorts', top: 0xffc94a } : { top: 0xff8fa8, legs: 'dress' });
    pool(ch.halo, lx, lz, 20, 0x2a3a50);
    P.door = { x: P.stop.x, z: z1 + 0.6 };
  };
}

// ---------- стадион «Хумо» ----------
// Овальные трибуны уступами вокруг поля, четыре мачты прожекторов, буквы над южным входом.
function rrect(cx, cz, hx, hz, r, n = 6) {
  r = Math.min(r, hx, hz); const p = [];
  for (const [qx, qz, a0] of [[hx - r, hz - r, 0], [-(hx - r), hz - r, PI / 2], [-(hx - r), -(hz - r), PI], [hx - r, -(hz - r), 1.5 * PI]])
    for (let i = 0; i <= n; i++) { const a = a0 + (PI / 2) * i / n; p.push([cx + qx + Math.cos(a) * r, cz + qz + Math.sin(a) * r]); }
  return p;
}
function stadiumBlock(world, A) {
  return (w, blk, R) => {
    const { x0, z0, x1, z1 } = blk, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2 - 2.5, P = poiById('stadium');
    paveRect(world, x0, z0, x1, z1, 0xe9dccf);
    const ch = world.at(cx, cz), b = ch.main;
    // модель из Tripo: трибуны, навесы и прожекторы — её; перед ней буквы на стойках, свет над полем, флаги и болельщики
    const SM = model(world, 'lm-stadium', cx, cz - 1);
    if (SM) {
      const [, , , hz1] = SM.rect, sw = 1.25 * A.stadium.asp, sz = Math.min(z1 - 3.2, hz1 + 2.2);
      for (const ddx of [-sw / 2 - 0.2, sw / 2 + 0.2]) { b.cyl(cx + ddx, CURB, sz, 0.09, 0.08, 4.4, 6, 0x2f5fa0); addCircle(cx + ddx, sz, 0.16, 'post'); }
      b.box(cx, CURB + 4.1, sz, sw + 0.6, 0.16, 0.16, 0x2f5fa0);
      ch.sign.setM(frameS(cx, sz + 0.1)); signQuad(ch.sign, A.stadium, 0, 4.25 - 0.0, 1.25, 0); ch.sign.setM(null);
      halo(ch.halo, cx, CURB + 5.0, sz + 0.8, 8, 0x1a2a40);
      for (const ddx of [-11, 0, 11]) pool(ch.halo, cx + ddx, cz - 1, 22, 0x8a8a6a); // прожекторы ночью заливают поле светом
      for (let k = -2; k <= 2; k++) { if (Math.abs(k) < 1) continue; const px = cx + k * 4.2, pz = z1 - 1.0; b.cyl(px, CURB, pz, 0.06, 0.05, 7, 5, 0xe9e2d8); b.box(px + 0.75, CURB + 5.9, pz, 1.4, 0.9, 0.03, [0x2f8f86, 0x3f7fd0, 0xff8fa8, 0xffc94a, 0x2f8f86][k + 2]); addCircle(px, pz, 0.14, 'pole'); }
      for (let k = 0; k < 8; k++) world.person(cx + R.range(-14, 14), z1 - 2.0 - R() * 1.6, R() * 6, k % 3 ? { top: R.pick([0x2f8f86, 0x3f7fd0, 0xfff6ea]) } : { top: 0x3f7fd0, hat: 'cap', hatCol: 0xfff6ea });
      P.door = { x: P.stop.x, z: z1 + 0.6 };
      return;
    }
    const fx = 14.5, fz = 9.2, steps = 6, dx = 1.6, dy = 0.92, cols = [0x2f8f86, 0xfff6ea, 0x3f7fd0, 0xfff6ea, 0xff8fa8, 0xfff6ea];
    // поле с полосами и разметкой
    flat(b, [cx - fx, cz - fz], [cx + fx, cz - fz], [cx + fx, cz + fz], [cx - fx, cz + fz], CURB + 0.06, 0x5fae4a);
    for (let i = 1; i < 8; i += 2) { const a = cx - fx + i * (2 * fx / 8); flat(b, [a, cz - fz], [a + 2 * fx / 8, cz - fz], [a + 2 * fx / 8, cz + fz], [a, cz + fz], CURB + 0.065, 0x6abb52); }
    const line = (ax, az, bx2, bz2) => flat(b, [ax, az], [bx2, az], [bx2, bz2], [ax, bz2], CURB + 0.07, 0xffffff);
    const lx = fx - 1.2, lz = fz - 1.2;
    line(cx - lx, cz - lz, cx + lx, cz - lz + 0.12); line(cx - lx, cz + lz - 0.12, cx + lx, cz + lz); line(cx - lx, cz - lz, cx - lx + 0.12, cz + lz); line(cx + lx - 0.12, cz - lz, cx + lx, cz + lz); line(cx - 0.06, cz - lz, cx + 0.06, cz + lz);
    { const pts = circ(cx, cz, 2.6, 24); for (let i = 0; i < pts.length - 1; i++) { const a = pts[i], c = pts[i + 1], mx = (a[0] + c[0]) / 2 - cx, mz = (a[1] + c[1]) / 2 - cz, l = Math.hypot(mx, mz); flat(b, a, c, [c[0] - mx / l * 0.12, c[1] - mz / l * 0.12], [a[0] - mx / l * 0.12, a[1] - mz / l * 0.12], CURB + 0.07, 0xffffff); } }
    for (const s of [-1, 1]) { const gx = cx + s * (lx - 0.1); b.box(gx, CURB, cz - 1.6, 0.12, 1.2, 0.12, 0xffffff); b.box(gx, CURB, cz + 1.6, 0.12, 1.2, 0.12, 0xffffff); b.box(gx, CURB + 1.15, cz, 0.12, 0.12, 3.3, 0xffffff); }
    // трибуны: уступы от поля наружу
    let prev = rrect(cx, cz, fx + 0.6, fz + 0.6, 2.4), yPrev = CURB;
    for (let k = 0; k < steps; k++) {
      const out = rrect(cx, cz, fx + 0.6 + (k + 1) * dx, fz + 0.6 + (k + 1) * dx, 2.4 + (k + 1) * dx), y = CURB + 0.8 + k * dy;
      for (let i = 0; i < prev.length - 1; i++) { face(b, prev[i], prev[i + 1], yPrev, y, shade(0xe2d6cc, 0.9 + (k % 2) * 0.06), cx, cz); flat(b, prev[i], prev[i + 1], out[i + 1], out[i], y, cols[k % cols.length]); }
      face(b, prev[prev.length - 1], prev[0], yPrev, y, 0xe2d6cc, cx, cz); flat(b, prev[prev.length - 1], prev[0], out[0], out[out.length - 1], y, cols[k % cols.length]);
      prev = out; yPrev = y;
    }
    // наружная стена: от земли до кромки, лицом наружу; кромка и арки входов
    const yTop = yPrev + 1.1, far = (a, c) => [((a[0] + c[0]) / 2 - cx) * 3 + cx, ((a[1] + c[1]) / 2 - cz) * 3 + cz];
    for (let i = 0; i < prev.length; i++) { const a = prev[i], c = prev[(i + 1) % prev.length], f = far(a, c); face(b, a, c, CURB - 0.3, yTop, 0xfff3e2, f[0], f[1]); face(b, a, c, yPrev, yTop, 0xf2e6da, cx, cz); }
    for (let i = 0; i < prev.length; i++) { const a = prev[i], c = prev[(i + 1) % prev.length], k = 0.03; flat(b, a, c, [c[0] + (cx - c[0]) * k, c[1] + (cz - c[1]) * k], [a[0] + (cx - a[0]) * k, a[1] + (cz - a[1]) * k], yTop, 0x2f8f86); }
    const ox = fx + 0.6 + steps * dx, oz = fz + 0.6 + steps * dx;
    addRect(cx - ox, cz - oz, cx + ox, cz + oz, 'b');
    for (let k = -2; k <= 2; k++) { const gx = cx + k * 5.6; b.box(gx, CURB, cz + oz + 0.06, 2.2, 2.8, 0.1, 0x2f5f6a); b.ball(gx, CURB + 2.8, cz + oz + 0.06, 1.1, 1.1, 0.06, 0x2f5f6a, { ws: 10, hs: 4 }); }
    ch.sign.setM(frameS(cx, cz + oz + 0.14)); signQuad(ch.sign, A.stadium, 0, yTop - CURB - 2.1, 1.45, 0); ch.sign.setM(null);
    halo(ch.halo, cx, yTop - 1.2, cz + oz + 1.0, 8, 0x1a2a40);
    // мачты прожекторов по углам: ночью над полем светло
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const mx = cx + sx * (ox + 1.4), mz = cz + sz * (oz - 2.5), Hm = 19, c = world.at(mx, mz);
      c.main.cyl(mx, CURB, mz, 0.45, 0.3, Hm, 8, 0xd9dde0); c.main.box(mx, CURB + Hm, mz, 3.2, 1.8, 0.6, 0x5a5f68);
      for (let r = 0; r < 2; r++) for (let q = 0; q < 4; q++) c.main.box(mx - 1.2 + q * 0.8, CURB + Hm + 0.3 + r * 0.8, mz - sz * 0.32, 0.6, 0.6, 0.06, 0xfffbe8, { g: GL(1) });
      addCircle(mx, mz, 0.6, 'post'); halo(c.halo, mx, CURB + Hm + 0.9, mz - sz * 0.6, 7, 0x605a40);
    }
    pool(ch.halo, cx - 8, cz, 20, 0x6a6650); pool(ch.halo, cx + 8, cz, 20, 0x6a6650);
    // перед входом — площадь с флагштоками и болельщиками
    for (let k = -2; k <= 2; k++) { const px = cx + k * 3.2, pz = z1 - 1.0; b.cyl(px, CURB, pz, 0.06, 0.05, 7, 5, 0xe9e2d8); b.box(px + 0.75, CURB + 5.9, pz, 1.4, 0.9, 0.03, [0x2f8f86, 0x3f7fd0, 0xff8fa8, 0xffc94a, 0x2f8f86][k + 2]); addCircle(px, pz, 0.14, 'pole'); }
    for (let k = 0; k < 8; k++) world.person(cx + R.range(-14, 14), z1 - 2.4 - R() * 2.2, R() * 6, k % 3 ? { top: R.pick([0x2f8f86, 0x3f7fd0, 0xfff6ea]) } : { top: 0x3f7fd0, hat: 'cap', hatCol: 0xfff6ea });
    P.door = { x: P.stop.x, z: z1 + 0.6 };
  };
}

// ---------- базар «Чорсу» ----------
// Круглый зал под голубым куполом, ряды прилавков под навесами, чайхана со столиками, вывеска у тротуара.
function domeHall(world, x, z, r) {
  const ch = world.at(x, z), b = ch.main, sand = 0xf2dcbc, blue = 0x3f86d8, blue2 = 0x2f6fc0, gold = 0xffc94a, hD = 5.6;
  b.cyl(x, CURB - 0.3, z, r + 0.6, r + 0.6, 0.8, 32, 0xe8d2be, { top: 0xf2e0cc });
  b.cyl(x, CURB + 0.5, z, r, r, hD, 32, sand, { top: sand });
  for (let i = 0; i < 16; i++) { // арки по кругу
    const a = i / 16 * 2 * PI, dark = i % 4 === 1 ? 0x5a3a2c : 0x2f5f6a;
    b.push(new THREE.Matrix4().makeRotationY(PI / 2 - a).setPosition(x + Math.cos(a) * (r + 0.02), 0, z + Math.sin(a) * (r + 0.02)));
    b.box(0, CURB + 0.5, 0, 1.6, 3.2, 0.06, dark); b.ball(0, CURB + 3.7, 0, 0.8, 0.8, 0.05, dark, { ws: 10, hs: 4 });
    b.box(0, CURB + 4.9, 0, 1.9, 0.5, 0.08, i % 2 ? blue : 0xfff3e2); b.pop();
  }
  b.cyl(x, CURB + 0.5 + hD, z, r + 0.4, r + 0.4, 0.4, 32, 0xfff3e2);
  b.ball(x, CURB + 0.9 + hD, z, r * 0.98, r * 0.72, r * 0.98, blue, { ws: 32, hs: 12 });
  for (let i = 0; i < 12; i++) { const a = i / 12 * 2 * PI, pts = []; for (let k = 0; k <= 8; k++) { const t = k / 8 * PI / 2; pts.push([x + Math.cos(a) * Math.cos(t) * r * 0.995, CURB + 0.9 + hD + Math.sin(t) * r * 0.725, z + Math.sin(a) * Math.cos(t) * r * 0.995]); } b.tube(pts, 0.12, 3, i % 2 ? blue2 : 0x9fd0ff); }
  b.cyl(x, CURB + 0.9 + hD + r * 0.7, z, 1.6, 1.4, 1.2, 12, 0xfff3e2); b.ball(x, CURB + 2.4 + hD + r * 0.7, z, 1.5, 1.2, 1.5, blue2, { ws: 12, hs: 6 });
  b.cyl(x, CURB + 3.5 + hD + r * 0.7, z, 0.08, 0.02, 1.5, 6, gold); b.ball(x, CURB + 3.6 + hD + r * 0.7, z, 0.24, 0.24, 0.24, gold, { ws: 8, hs: 5 });
  addCircle(x, z, r + 0.7, 'b');
  pool(ch.halo, x, z + r + 2, 16, 0x6a4a28);
}
function bazaarBlock(world, A) {
  return (w, blk, R) => {
    const { x0, z0, x1, z1 } = blk, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, P = poiById('bazaar');
    paveRect(world, x0, z0, x1, z1, 0xf2dcc0);
    if (!model(world, 'lm-bazaar', cx + 5, z0 + 15.5)) domeHall(world, cx + 5, z0 + 15, 11.5); else pool(world.at(cx + 5, z0 + 28).halo, cx + 5, z0 + 28, 16, 0x6a4a28);
    const b = world.at(cx, cz).main;
    // два ряда прилавков на юге площади
    const cA = [0xff8fa8, 0x8fd9bb, 0xffd27a, 0x8fc8f0, 0xffb38a, 0x3f86d8];
    for (let row = 0; row < 2; row++) for (let k = 0; k < 5; k++) {
      const sx = x0 + 6 + k * 9.6, sz = z0 + 31 + row * 8.4; if (sx + 2.2 > x1 - 1) continue;
      marketStall(world.at(sx, sz), frameS(sx - 2.1, sz), 4.2, R, cA[(k + row * 2) % 6], 0xfff6ea, 'fruit');
      addRect(sx - 2.1, sz, sx + 2.1, sz + 2.0, 'stall');
    }
    // чайхана в северо-западном углу: навес, столики, вывеска
    { const tx = x0 + 8.5, tz = z0 + 12, cb = world.at(tx, tz), bb = cb.main;
      bb.box(tx, CURB, tz, 12, 0.25, 9, 0xd9b08a, { top: 0xe9c49a });
      for (const [qx, qz] of [[-5.6, -4.1], [5.6, -4.1], [-5.6, 4.1], [5.6, 4.1]]) { bb.box(tx + qx, CURB + 0.25, tz + qz, 0.3, 3.2, 0.3, 0x9a6a4a); addCircle(tx + qx, tz + qz, 0.25, 'post'); }
      bb.box(tx, CURB + 3.45, tz, 12.6, 0.25, 9.6, 0x2f6fc0, { top: 0x3f86d8 }); bb.box(tx, CURB + 3.2, tz + 4.85, 12.6, 0.28, 0.1, 0xffc94a);
      for (let k = 0; k < 4; k++) tableSet(bb, tx - 3.6 + (k % 2) * 7.2, CURB + 0.25, tz - 2 + Math.floor(k / 2) * 4.2, 400 + k, { chairs: 4 });
      cb.sign.setM(frameS(tx, tz + 4.92)); signQuad(cb.sign, A.chai, 0, 2.6, 0.6, 0.02); cb.sign.setM(null);
      for (let i = 0; i < 4; i++) world.person(tx - 4.6 + i * 3, tz - 0.6 + (i % 2) * 3.6, R() * 6, { pose: 'sit', top: R.pick([0xfff6ea, 0x3f86d8, 0xffc94a]) });
      pool(cb.halo, tx, tz, 12, 0x6a4a28); halo(cb.halo, tx, CURB + 3.0, tz + 5.2, 4, 0x4a3a18); }
    postSign(world, A.bazaar, P.stop.x + 9, z1 - 0.8, 0.9, 0x2f6fc0, 0x1a2a40);
    for (let k = 0; k < 12; k++) world.person(x0 + 4 + R() * (x1 - x0 - 8), z0 + 29 + R() * 22, R() * 6, k % 3 ? { bag: 'tote', top: R.pick([0xff8fa8, 0xfff6ea, 0x8fd9bb]) } : { hat: 'straw', top: 0xfff6ea });
    for (const [qx, qz] of [[x0 + 2.5, z1 - 2.5], [x1 - 2.5, z1 - 2.5], [x1 - 2.5, z0 + 2.5]]) tree(b, qx, qz, R, 1.1);
    P.door = { x: P.stop.x, z: z1 + 0.6 };
  };
}

// ---------- панельные дома ----------
// Высокие дома в 5–8 этажей пастельных цветов с частыми окнами.
const PANEL = [
  { wall: 0xf4efe6, trim: 0x2f8f86, acc: 0x3f86d8, awn: [0x8fd9bb, 0xfff6ea], frame: 0x2f8f86 },
  { wall: 0xf6e2d2, trim: 0xffffff, acc: 0xff8fa8, awn: [0xff8fa8, 0xfff6ea], frame: 0xffffff },
  { wall: 0xe6eef0, trim: 0x3f86d8, acc: 0xffc94a, awn: [0x5fb8ff, 0xfff6ea], frame: 0x3f86d8 },
  { wall: 0xf8ecd0, trim: 0xd9694a, acc: 0x2f8f86, awn: [0xffc94a, 0xfff6ea], frame: 0xd9694a },
];
export function panelLot(R, o = {}) { return { floors: R.pick([5, 6, 6, 7, 8]), style: R.pick(PANEL), roof: 'flat', bay: 3.0, ...o }; }

// План Нового города: чем занят каждый квартал. car — строители мест для машины из landmarks2.js (общие с центром).
export function districtPlan(world, A, car) {
  makeArt3(world.atlas, A);
  const R = rng(9202), P = (o) => panelLot(R, o);
  return {
    S00: { ov: { NW: P({ shopS: false }), NE: P({ shopS: false }), SW: P(), SE: P() } },
    S10: squareBlock(world, A),
    S20: lakePark(world, A),
    S30: { ov: { NW: P({ shopS: false }), NE: P({ shopS: false }), SW: car.gasStation(world, A, 'gas3'), SE: car.serviceShop(world, A, 'service2') } },
    S01: bazaarBlock(world, A),
    S11: { tpl: 'rows', ov: { N1: P({ shopS: false }), N2: P({ shopS: false }), S1: P(), S2: car.detailShop(world, A, 'detail3'), S3: P() } },
    S21: stadiumBlock(world, A),
    S31: { ov: { NW: P({ shopS: false }), NE: P({ shopS: false }), SW: P(), SE: car.dealer2Lot(world, A, 'dealer3') } },
  };
}
