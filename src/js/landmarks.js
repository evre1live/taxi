// Места с референсов: прачечная «Фламинго», рыбный рынок, театр «Рио», пирс с паромом, мосты.
import * as THREE from 'three';
import { C } from './config.js';
import { CURB, WATER_Y, CANAL, BRIDGES, Z0, addRect, addCircle, poiById, BW } from './map.js';
import { rng, shade, mixc, roundRect, wetLight } from './geom.js';
import { building, frameS, frameE, glass, win, door, awning, signQuad, flatRoof, roofStuff, porthole, FF } from './buildings.js';
import { PROTO, GW, GN, GL, billboard, halo, pool, bougainvillea, crate, lifebuoy, umbrella, fruitTray, BR, BU } from './props.js';
import { lampAt, chainPosts, palmPit } from './street.js';
import { gardenStrip } from './city.js';
import { placeModel } from './sites.js';
import { flat } from './ground.js';

// ---------- помощники ----------
export function neonOn(ch, M, def, u, v, h, n = 0.2) {
  const w = h * def.asp;
  for (const [tb, r, dn] of [[ch.nglow, def.glow, -0.03], [ch.neon, def.core, 0]]) {
    tb.setM(M); tb.sprite([u - w / 2, v, n + dn], [u + w / 2, v, n + dn], [u + w / 2, v + h, n + dn], [u - w / 2, v + h, n + dn], r); tb.setM(null);
  }
  { const e = M.elements, y = v + h / 2; wetLight(e[0] * u + e[4] * y + e[8] * n + e[12], e[1] * u + e[5] * y + e[9] * n + e[13], e[2] * u + e[6] * y + e[10] * n + e[14], Math.min(4, w * 0.5), neonHex(def)); }
  return w;
}
export const ART = {};
// неон лицом к камере; back — тёмный щит позади (чтобы читалось и днём)
export function neonBB(ch, def, x, y, z, h, back = true) {
  if (back && ART.panel) {
    const w = h * def.asp * 0.5 * 0.9, r = BR, u = BU, y0 = h * 0.2, y1 = h * 0.8, tb = ch.neon, bx = x - u[0] * 0.02, bz = z - u[2] * 0.02;
    tb.sprite([bx - r[0] * w + u[0] * y0, y + u[1] * y0, bz - r[2] * w + u[2] * y0], [bx + r[0] * w + u[0] * y0, y + u[1] * y0, bz + r[2] * w + u[2] * y0], [bx + r[0] * w + u[0] * y1, y + u[1] * y1, bz + r[2] * w + u[2] * y1], [bx - r[0] * w + u[0] * y1, y + u[1] * y1, bz - r[2] * w + u[2] * y1], ART.panel);
  }
  billboard(ch.nglow, def.glow, x, y, z, h); billboard(ch.neon, def.core, x, y, z, h);
  wetLight(x, y + h * 0.5, z, Math.min(4, h * def.asp * 0.4), neonHex(def));
}
// цвет отражения вывески: её собственный цвет, приглушённый
function neonHex(def) { const c = parseInt(String(def.color || '#ff5fa2').slice(1), 16) || 0xff5fa2; return ((c >> 16 & 255) * 0.6 << 16) | ((c >> 8 & 255) * 0.6 << 8) | ((c & 255) * 0.6 | 0); }
export function letters(atlas, text, o = {}) { return atlas.board(text, { px: 84, ls: 4, fg: '#fff3dc', stroke: '#4a2238', sw: 9, padX: 14, padY: 6, ...o }); }
function stripes3(b, uc, Wd, top, cA, cB, n = 0.04) { for (let i = 0; i < 3; i++) b.box(uc, top - 0.3 - i * 0.3, n, Wd, 0.2, 0.06, i === 1 ? cB : cA, { f: FF }); }
// стойка с канатом (красная дорожка)
function stanchion(b, x, z, col = 0xf2d27a) { b.cyl(x, CURB, z, 0.16, 0.14, 0.05, 8, col); b.cyl(x, CURB + 0.05, z, 0.04, 0.04, 0.95, 6, col, { cap: false }); b.ball(x, CURB + 1.04, z, 0.08, 0.08, 0.08, col, { ws: 6, hs: 4 }); }
function rope(b, x0, z0, x1, z1, col = 0xc8202a) { const pts = []; for (let k = 0; k <= 5; k++) { const t = k / 5; pts.push([x0 + (x1 - x0) * t, CURB + 0.92 - Math.sin(Math.PI * t) * 0.22, z0 + (z1 - z0) * t]); } b.tube(pts, 0.035, 4, col); }
// мопед
function scooter(b, x, y, z, ry, col = 0x8fd9bb) {
  b.at(x, y, z, ry);
  for (const zz of [-0.6, 0.6]) { b.push(new THREE.Matrix4().makeRotationZ(Math.PI / 2)); b.cyl(0.24, -0.06, zz, 0.24, 0.24, 0.12, 10, C.tire, { bot: true }); b.pop(); }
  b.box(0, 0.24, -0.25, 0.42, 0.42, 0.95, col, { f: 63 }); b.ball(0, 0.62, -0.5, 0.2, 0.14, 0.32, col, { ws: 8, hs: 4 });
  b.box(0, 0.7, -0.3, 0.3, 0.1, 0.66, 0x5a3a44, { f: 63 });
  b.box(0, 0.2, 0.2, 0.34, 0.06, 0.4, shade(col, 0.85), { f: 63 });
  b.box(0, 0.24, 0.48, 0.46, 0.7, 0.07, col, { f: 63 }); b.box(0, 0.94, 0.48, 0.3, 0.16, 0.1, 0xfff6ea, { f: 63, g: GL(0.6) });
  b.box(0, 1.02, 0.4, 0.62, 0.05, 0.05, C.chrome, { f: 63 }); b.box(0, 0.5, 0.56, 0.2, 0.1, 0.12, col, { f: 63 });
  b.pop();
}
// силуэт человека за стеклом (плоский)
export function bust(b, u, v, n, skin = 0xd9a07a, shirt = 0xfff6ea, hair = 0x3a2a24, hat = 0) {
  b.box(u, v, n, 0.56, 0.42, 0.01, shirt, { f: 16 }); b.box(u, v + 0.42, n, 0.14, 0.08, 0.01, skin, { f: 16 });
  b.box(u, v + 0.5, n, 0.26, 0.28, 0.01, skin, { f: 16 }); b.box(u, v + 0.72, n, 0.28, 0.09, 0.01, hair, { f: 16 });
  if (hat) { b.box(u, v + 0.78, n, 0.3, 0.1, 0.01, hat, { f: 16 }); b.box(u + 0.08, v + 0.76, n, 0.36, 0.04, 0.01, hat, { f: 16 }); }
}
export { scooter, stanchion, rope };

// ---------- картинки для атласа ----------
function drawFlamingo(g) {
  g.beginPath();
  g.ellipse(140, 205, 80, 50, -0.22, 0, Math.PI * 2);
  g.moveTo(200, 178); g.bezierCurveTo(268, 150, 262, 66, 212, 50); g.bezierCurveTo(194, 44, 174, 54, 172, 74);
  g.lineTo(148, 100); g.lineTo(165, 106); g.lineTo(186, 86);
  g.moveTo(90, 196); g.quadraticCurveTo(140, 238, 198, 204);
  g.moveTo(138, 256); g.lineTo(138, 404); g.lineTo(170, 412);
  g.moveTo(160, 252); g.lineTo(198, 318); g.lineTo(160, 350);
  g.moveTo(64, 188); g.lineTo(40, 172);
}
function drawPoster(g, w, h, k) {
  const gr = g.createLinearGradient(0, 0, 0, h);
  const P = [['#3a1c5a', '#ff5a8a', '#ffb84a'], ['#1f4a6a', '#ff8a5a', '#ffe08a'], ['#5a1c3a', '#ff7a4a', '#ffd06a']][k % 3];
  gr.addColorStop(0, P[0]); gr.addColorStop(0.55, P[1]); gr.addColorStop(1, P[2]); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff3c0'; g.beginPath(); g.arc(w * 0.5, h * 0.56, w * 0.24, 0, 7); g.fill();
  g.fillStyle = '#2a1230'; g.fillRect(0, h * 0.72, w, h * 0.28);
  g.strokeStyle = '#2a1230'; g.lineWidth = w * 0.035; g.beginPath(); g.moveTo(w * 0.3, h * 0.75); g.quadraticCurveTo(w * 0.36, h * 0.5, w * 0.3, h * 0.3); g.stroke();
  for (let i = 0; i < 6; i++) { const a = -2.6 + i * 0.75; g.beginPath(); g.moveTo(w * 0.3, h * 0.3); g.quadraticCurveTo(w * 0.3 + Math.cos(a) * w * 0.16, h * 0.3 + Math.sin(a) * w * 0.2 - 4, w * 0.3 + Math.cos(a) * w * 0.28, h * 0.3 + Math.sin(a) * w * 0.2 + w * 0.12); g.stroke(); }
  g.fillStyle = '#fff3dc'; g.fillRect(w * 0.14, h * 0.8, w * 0.72, h * 0.055); g.fillRect(w * 0.26, h * 0.89, w * 0.48, h * 0.03);
  g.strokeStyle = '#f2d27a'; g.lineWidth = 6; g.strokeRect(3, 3, w - 6, h - 6);
}

export function makeArt(atlas) {
  const A = {};
  A.panel = ART.panel = atlas.add(96, 48, (g, w, h) => { g.fillStyle = '#3a1c34'; g.beginPath(); g.roundRect ? g.roundRect(1, 1, w - 2, h - 2, 9) : g.rect(1, 1, w - 2, h - 2); g.fill(); g.strokeStyle = '#6a4a62'; g.lineWidth = 2; g.stroke(); });
  A.flamingo = atlas.neonShape(300, 440, '#ff4f9a', drawFlamingo, 13);
  A.posters = [0, 1, 2].map(k => atlas.add(128, 190, (g, w, h) => drawPoster(g, w, h, k)));
  A.laundry = letters(atlas, 'ПРАЧЕЧНАЯ', { px: 80 });
  A.ferry = atlas.board('ПАРОМ', { px: 78, ls: 5, bg: '#fff0d6', fg: '#4a2238', border: '#3f8f86', radius: 18, bw: 6 });
  A.tickets = atlas.board('БИЛЕТЫ', { px: 44, ls: 3, bg: '#fff6ea', fg: '#4a2238', border: '#ff7f66', radius: 8, bw: 4 });
  return A;
}

// ---------- прачечная «Фламинго» ----------
export function laundromat(world, A) {
  return (w, x0, z0, x1, z1, R) => {
    const fx0 = x0, fx1 = Math.min(x1, x0 + 21.5), fz0 = z1 - 15.5, fz1 = z1, rr = 3.6;
    const ch = world.at((fx0 + fx1) / 2, (fz0 + fz1) / 2), b = ch.main, tb = ch.sign;
    const wall = 0x74bba9, pinkC = 0xffa3b4, cream = 0xfff0d6, Hh = 5.5, H = CURB + Hh;
    const pts = roundRect(fx0, fz0, fx1, fz1, rr, 6, 4);
    b.poly(pts, CURB - 0.3, H, wall, { smooth: true, cap: false });
    addRect(fx0, fz0, fx1, fz1, 'b');
    const washers = (u0, u1) => {
      const n = Math.max(2, Math.floor((u1 - u0) / 1.0)), st = (u1 - u0) / n;
      for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) {
        const u = u0 + (i + 0.5) * st, v = 0.72 + r * 1.22;
        b.box(u, v, 0.035, st - 0.12, 1.1, 0.01, r ? 0xfdf8ee : 0xf2ece2, { f: 16, g: GN(0.12) });
        porthole(b, u, v + 0.5, 0.27, C.chrome, 0, 0.045, { rim: 0.07, c0: 0x2f4f7a, c1: 0x4f86b8, n: 8 });
        b.box(u, v + 0.95, 0.045, st - 0.3, 0.07, 0.01, 0x8fd9bb, { f: 16 });
      }
    };
    const bay = (M, u0, u1, withDoor) => {
      b.push(M); tb.setM(M);
      const Wd = u1 - u0, uc = (u0 + u1) / 2;
      b.box(uc, 0, 0.05, Wd, 0.5, 0.1, shade(wall, 0.78), { f: FF });
      const nb = Math.max(1, Math.round(Wd / 5.2)), bw = Wd / nb;
      for (let k = 0; k < nb; k++) {
        const u = u0 + (k + 0.5) * bw, ww = bw - 1.0;
        if (withDoor && k === nb - 1) { door(b, u, 2.0, 2.7, { double: true, col: 0xfff6ea, frame: cream }); glass(b, u - 1.0, 2.86, u + 1.0, 3.3, 0.02, GW[4]); continue; }
        b.qn([u - ww / 2, 0.6, 0.02], [u + ww / 2, 0.6, 0.02], [u + ww / 2, 3.3, 0.02], [u - ww / 2, 3.3, 0.02], 0, 0, 1, 0xffe6b0, GN(0.3));
        washers(u - ww / 2 + 0.15, u + ww / 2 - 0.15);
        b.box(u - ww / 2 - 0.07, 0.5, 0.06, 0.14, 2.9, 0.12, cream, { f: FF }); b.box(u + ww / 2 + 0.07, 0.5, 0.06, 0.14, 2.9, 0.12, cream, { f: FF });
        b.box(u, 3.3, 0.06, ww + 0.28, 0.14, 0.12, cream, { f: FF }); b.box(u, 0.5, 0.07, ww + 0.28, 0.1, 0.14, cream, { f: FF });
      }
      stripes3(b, uc, Wd, Hh, pinkC, cream);
      b.pop(); tb.setM(null);
    };
    const MS = frameS(fx0, fz1), ME = frameE(fx1, fz1);
    bay(MS, 0.4, fx1 - fx0 - rr, true); bay(ME, rr, fz1 - fz0 - 0.4, false);
    tb.setM(MS); signQuad(tb, A.laundry, (fx1 - fx0 - rr) / 2, 3.62, 0.86, 0.09); tb.setM(null);
    // скруглённый угол: стекло и полосы
    const ccx = fx1 - rr, ccz = fz1 - rr, n = 6;
    for (let i = 0; i < n; i++) {
      const a0 = Math.PI / 2 * i / n, a1 = Math.PI / 2 * (i + 1) / n, r2 = rr + 0.03;
      const p0 = [ccx + Math.cos(a0) * r2, ccz + Math.sin(a0) * r2], p1 = [ccx + Math.cos(a1) * r2, ccz + Math.sin(a1) * r2];
      b.quad([p1[0], CURB + 0.6, p1[1]], [p0[0], CURB + 0.6, p0[1]], [p0[0], CURB + 3.3, p0[1]], [p1[0], CURB + 3.3, p1[1]], 0xffe6b0, GN(0.3));
    }
    b.cyl(ccx, CURB + 3.3, ccz, rr + 0.12, rr + 0.12, 0.14, n, cream, { a0: 0, a1: Math.PI / 2 });
    b.cyl(ccx, CURB, ccz, rr + 0.1, rr + 0.1, 0.6, n, shade(wall, 0.78), { a0: 0, a1: Math.PI / 2 });
    for (let i = 0; i < 3; i++) b.cyl(ccx, H - 0.5 - i * 0.3, ccz, rr + 0.045, rr + 0.045, 0.2, n, i === 1 ? cream : pinkC, { a0: 0, a1: Math.PI / 2, cap: false });
    flatRoof(b, pts, H, { cap: 0xffc9c2, roof: 0xbfaab8, tb: ch.grain, ph: 0.6 });
    roofStuff(ch, fx0 + 1, fz0 + 1, fx1 - 9, fz1 - 1.5, H, R, { hut: false });
    // неоновый фламинго на раме
    const sx = fx1 - 5.2, sz = fz1 - 5.0, sy = H + 0.6;
    for (const dx of [-1.1, 1.1]) { b.box(sx + dx - 0.5, H, sz - 0.6, 0.12, 4.6, 0.12, 0x5a4a5a); b.tube([[sx + dx - 0.5, H, sz - 2.2], [sx + dx - 0.5, H + 3.2, sz - 0.6]], 0.05, 4, 0x5a4a5a); }
    for (const yy of [1.2, 2.6, 4.0]) b.box(sx - 0.5, H + yy, sz - 0.6, 2.4, 0.1, 0.1, 0x5a4a5a);
    b.box(sx - 0.5, H, sz - 0.6, 3.0, 0.25, 1.0, 0x6a5a6a);
    neonBB(ch, A.flamingo, sx, sy - 0.3, sz, 5.8, false);
    halo(ch.halo, sx, sy + 2.6, sz, 9, 0x4a1230);
    pool(ch.halo, sx - 2, sz - 2, 13, 0x50142e, H + 0.05);
    // пристройка и двор за прачечной
    if (fz0 - z0 > 9) building(world, x0, z0, x0 + (fx1 - fx0) * 0.6, fz0 - 3.4, { seed: 771, floors: 1, shopS: false, shopE: false, roof: 'hip', wall: 0xffd9a0, trim: 0xfff6ea, acc: 0x5fb3a1, frame: 0xffffff });
    if (x1 - fx1 > 4.5) building(world, fx1 + 0.03, fz1 - 12, x1, fz1, { seed: 772, floors: 2, shopS: true, facE: false, sign: 'ХИМЧИСТКА', wall: 0xffe9c8, trim: 0xff7f66, acc: 0xff7f66, frame: 0xff7f66, awn: [0xff8fa8, 0xfff6ea], roof: 'flat', pent: false });
    b.stamp(PROTO.bench, fx0 + 6, CURB, fz1 + 0.75, Math.PI); addCircle(fx0 + 6, fz1 + 0.75, 0.7, 'bench');
    world.person(fx0 + 6.3, fz1 + 0.78, 0, { pose: 'sit', top: 0xfff6ea, bottom: 0x6a8fd0, hat: 'straw' });
    b.stamp(PROTO.plants[4], fx0 + 1.2, CURB, fz1 + 0.7, 1, 1.2); b.stamp(PROTO.plants[5], fx1 - rr - 0.5, CURB, fz1 + 0.75, 2, 1.2);
    const p = poiById('laundry'); p.door = { x: fx0 + (fx1 - fx0 - rr) * 0.86, z: fz1 + 0.4 };
  };
}

// ---------- рыбный рынок ----------

// прилавок под полосатым навесом; M — его место: u — вдоль прилавка, n — к покупателю; kind: 'fish' — лёд и рыба, иначе — лотки с фруктами
function marketStall(ch, M, w, R, cA, cB, kind) {
  const b = ch.main, d = 1.9, hB = 2.95, hF = 2.45, post = 0xfff0d6;
  b.push(M);
  for (const u of [-w / 2 + 0.07, w / 2 - 0.07]) { b.box(u, 0, 0.07, 0.11, hB, 0.11, post); b.box(u, 0, d - 0.07, 0.11, hF, 0.11, post); }
  b.box(0, 0, 0.05, w - 0.25, 1.05, 0.07, shade(C.wood, 0.9));
  awning(b, 0, hB + 0.02, w + 0.5, d + 0.55, hB - hF + 0.18, cA, cB, { stripe: 0.62 });
  if (kind === 'fish') {
    b.box(0, 0, 1.15, w - 0.5, 0.85, 1.15, 0xe9d3c4, { top: 0xeaf6f8 }); b.box(0, 0.85, 1.15, w - 0.7, 0.06, 0.98, 0xf6fdff);
    const n = Math.round((w - 0.9) / 0.42);
    for (let i = 0; i < n; i++) for (let r = 0; r < 2; r++) b.ball(-(w - 0.9) / 2 + 0.2 + i * 0.42 + R.range(-0.05, 0.05), 0.95, 0.9 + r * 0.42, 0.17, 0.05, 0.07, R.pick([0xb9c9d2, 0xb9c9d2, 0x8fa9c0, 0xff9a8a, 0xffb07a, 0xd8e2e6]), { ws: 6, hs: 3 });
  } else {
    b.box(0, 0, 1.15, w - 0.5, 0.62, 1.15, shade(C.wood, 1.05), { top: shade(C.wood, 0.8) });
    const n = Math.max(2, Math.round((w - 0.7) / 0.95)), cols = [0xff8a3c, 0xffd23c, 0xe8404a, 0x8fd04a, 0xff6f91, 0xffb03c];
    for (let i = 0; i < n; i++) fruitTray(b, -(w - 0.7) / 2 + (i + 0.5) * (w - 0.7) / n, 0.62, 1.15, 0.8, 0.85, cols[(i + R.int(0, 5)) % 6], 0, R.int(1, 999));
  }
  b.ball(0, hF - 0.32, 1.0, 0.11, 0.11, 0.11, C.lamp, { ws: 6, hs: 4, g: GL(1) });
  b.pop();
  const p = new THREE.Vector3(0, hF - 0.32, 1.0).applyMatrix4(M), g = new THREE.Vector3(0, 0, 1.7).applyMatrix4(M);
  halo(ch.halo, p.x, p.y, p.z, 1.5, 0xffd9a0); pool(ch.halo, g.x, g.z, 6.5, 0x70481f);
}
// гирлянда лампочек между двумя столбиками
function stringLights(ch, xa, za, xb, zb, y, R) {
  const b = ch.main, L = Math.hypot(xb - xa, zb - za), n = Math.max(4, Math.round(L / 0.95)), pts = [];
  for (const [x, z] of [[xa, za], [xb, zb]]) { b.cyl(x, CURB, z, 0.06, 0.05, y - CURB + 0.1, 6, 0x5a4a5a); addCircle(x, z, 0.14, 'post'); }
  for (let i = 0; i <= n; i++) { const t = i / n; pts.push([xa + (xb - xa) * t, y - Math.sin(Math.PI * t) * 0.55, za + (zb - za) * t]); }
  b.tube(pts, 0.018, 3, 0x4a3a44);
  const cols = [0xffe9a0, 0xffb0c8, 0xa8f0d0, 0xffe9a0];
  for (let i = 1; i < n; i++) { const q = pts[i]; b.ball(q[0], q[1] - 0.09, q[2], 0.085, 0.1, 0.085, cols[i % 4], { ws: 5, hs: 3, g: GL(1) }); if (i % 4 === 2) halo(ch.halo, q[0], q[1] - 0.09, q[2], 1.3, 0xd9b070); }
}
// Рыбный рынок: зал со сводом и фреской — модель из Tripo; рядом — торговая площадь с прилавками и гирляндами, позади — склад
export function fishMarket(world, A) {
  return (w, x0, z0, x1, z1, R) => {
    const P = poiById('market'), cxw = P.stop.x;
    const S = placeModel(world, 'lm-market', 0, cxw, z1 - 1.0);
    if (!S) return;
    const [hx0, hz0, hx1, hz1] = S.rect;
    const ch = world.at((x0 + x1) / 2, (z0 + z1) / 2), b = ch.main;
    const wall = 0xff8a55, cream = 0xfff0d6, mint = 0x8fd9bb;
    // склад позади зала
    const ax0 = x0 + 0.5, ax1 = hx1 + 0.6, az0 = z0 + 0.4, az1 = hz0 - 0.6, Ha = 4.7;
    if (az1 - az0 > 4) {
      const pts = [[ax0, az0], [ax1, az0], [ax1, az1], [ax0, az1]];
      b.poly(pts, CURB - 0.3, CURB + Ha, wall, { smooth: true, cap: false });
      addRect(ax0, az0, ax1, az1, 'b');
      flatRoof(b, pts, CURB + Ha, { cap: cream, roof: 0xc9b9a8, tb: ch.grain, ph: 0.45 });
      roofStuff(ch, ax0 + 1, az0 + 1, ax1 - 1, az1 - 1, CURB + Ha, R, {});
      const ME = frameE(ax1, az1), D = az1 - az0;
      b.push(ME);
      b.box(D / 2, 0, 0.05, D, 0.45, 0.1, shade(wall, 0.75), { f: FF });
      for (const u of [D * 0.3, D * 0.72]) { b.box(u, 0.45, 0.04, 2.7, 2.75, 0.08, cream, { f: FF }); for (let i = 0; i < 8; i++) b.box(u, 0.55 + i * 0.32, 0.09, 2.4, 0.26, 0.03, i % 2 ? mint : shade(mint, 0.92), { f: FF }); }
      b.box(D / 2, Ha - 0.5, 0.05, D, 0.22, 0.08, cream, { f: FF });
      b.pop();
      const MS = frameS(ax0, az1), W = ax1 - ax0;
      b.push(MS); b.box(W / 2, 0, 0.05, W, 0.45, 0.1, shade(wall, 0.75), { f: FF }); b.box(W / 2, Ha - 0.5, 0.05, W, 0.22, 0.08, cream, { f: FF }); b.pop();
    }
    // фонари над фреской на восточной стене зала
    for (let i = 0; i < 3; i++) { const zz = hz1 - 2.2 - i * 4.6; b.box(hx1 + 0.3, CURB + 5.5, zz, 0.6, 0.08, 0.08, 0x5a4a5a); b.cyl(hx1 + 0.6, CURB + 5.25, zz, 0.2, 0.08, 0.2, 6, 0x5a4a5a); b.ball(hx1 + 0.6, CURB + 5.2, zz, 0.13, 0.13, 0.13, C.lamp, { ws: 6, hs: 4, g: GL(1) }); halo(ch.halo, hx1 + 0.6, CURB + 5.15, zz, 1.6, 0xffd9a0); }
    pool(ch.halo, hx1 + 2.2, (hz0 + hz1) / 2, 13, 0x6a4a28);
    // торговая площадь к востоку от зала
    const sx0 = hx1 + 3.2, sx1 = x1 - 0.5, sz0 = z0 + 0.8, sz1 = z1 - 0.4;
    const stalls = [
      [frameS((sx0 + sx1) / 2 - 2.6, sz1 - 2.3), 4.2, 0x8fd9bb, 0xfff6ea, 'fish'], [frameS((sx0 + sx1) / 2 + 2.5, sz1 - 2.3), 4.0, 0xffb38a, 0xfff0d6, 'fruit'],
      [frameE(sx1 - 2.3, sz1 - 5.6), 4.2, 0xff8fa8, 0xfff6ea, 'fruit'], [frameE(sx1 - 2.3, sz1 - 11.2), 4.2, 0x8fc8f0, 0xfff6ea, 'fish'], [frameE(sx1 - 2.3, sz1 - 16.8), 4.0, 0xffd27a, 0xfff6ea, 'fruit'],
      [frameS(sx0 + 2.9, sz0 + 0.6), 4.4, 0xffb38a, 0xfff0d6, 'fish'],
    ];
    for (const [M, sw, cA, cB, kind] of stalls) marketStall(ch, M, sw, R, cA, cB, kind);
    addRect((sx0 + sx1) / 2 - 4.7, sz1 - 2.3, (sx0 + sx1) / 2 - 0.5, sz1 - 0.4, 'stall'); addRect((sx0 + sx1) / 2 + 0.5, sz1 - 2.3, (sx0 + sx1) / 2 + 4.5, sz1 - 0.4, 'stall');
    for (const dz of [5.6, 11.2, 16.8]) addRect(sx1 - 2.3, sz1 - dz - 2.2, sx1 - 0.4, sz1 - dz + 0.1, 'stall');
    addRect(sx0 + 0.7, sz0 + 0.6, sx0 + 5.1, sz0 + 2.5, 'stall');
    // зонты с ящиками посреди площади, мопед, пальма
    const um = [[sx0 + 1.7, sz1 - 7.4, 0xff8fa8], [sx0 + 2.3, sz1 - 13.4, 0x8fd9bb]];
    um.forEach(([ux, uz, uc], i) => {
      umbrella(b, ux, CURB, uz, 1.5, 2.5, uc, 0xfff6ea, i + 3);
      crate(b, ux - 0.6, CURB, uz + 0.5, 0.95, 0.6, 0.75, C.wood, 0.2 + i); crate(b, ux + 0.55, CURB, uz + 0.35, 0.9, 0.55, 0.7, shade(C.wood, 1.08), -0.3); crate(b, ux + 0.5, CURB + 0.55, uz + 0.35, 0.8, 0.45, 0.62, shade(C.wood, 0.92), 0.15);
      fruitTray(b, ux - 0.6, CURB + 0.6, uz + 0.5, 0.8, 0.62, i ? 0xffd23c : 0xff8a3c, 0.2 + i, 40 + i);
      addCircle(ux, uz + 0.3, 1.0, 'crate');
    });
    scooter(b, sx0 + 0.4, CURB, sz1 - 18.2, 0.5, mint); addCircle(sx0 + 0.4, sz1 - 18.2, 0.7, 'scooter');
    palmPit(world, sx0 + 4.6, sz1 - 19.6, R);
    // гирлянды над площадью
    const ly = CURB + 4.3, lx0 = hx1 + 0.9, lx1 = sx1 - 2.6;
    stringLights(ch, lx0, sz1 - 3.4, lx1, sz1 - 8.4, ly, R); stringLights(ch, lx1, sz1 - 8.4, lx0, sz1 - 14.0, ly, R); stringLights(ch, lx0, sz1 - 14.0, lx1, sz1 - 19.4, ly, R);
    // продавцы и покупатели
    world.person((sx0 + sx1) / 2 - 2.6, sz1 - 1.75, 0, { top: 0xfff6ea, bottom: 0x3a4a6a, hat: 'cap', hatCol: 0xfff6ea, apron: 0x3f8f86 });
    world.person((sx0 + sx1) / 2 + 2.5, sz1 - 1.75, 0, { top: 0xffd27a, bottom: 0x5a4a3a, apron: 0xb8222c });
    world.person(sx1 - 1.75, sz1 - 11.2, Math.PI / 2, { top: 0xfff6ea, bottom: 0x3a4a6a, apron: 0x3f8f86, hat: 'straw' });
    world.person(sx1 - 3.6, sz1 - 5.9, -Math.PI / 2, { bag: 'tote' }); world.person(sx1 - 3.7, sz1 - 16.4, -Math.PI / 2 + 0.3, { top: 0xff5a8a, bottom: 0xfff6ea, legs: 'dress' });
    world.person(sx0 + 2.6, sz1 - 10.4, 0.6, { top: 0x4f6fa8, bottom: 0x2a2a3a }); world.person(sx0 + 3.2, sz0 + 3.6, Math.PI, { top: 0xf3e2c0, bottom: 0x8a6a4a, hat: 'straw' });
    // у входа в зал: продавец за прилавком модели, покупатели, ящики
    world.person(cxw + 1.6, z1 + 0.9, Math.PI, { bag: 'tote' }); world.person(cxw - 1.9, z1 + 1.1, Math.PI * 0.9, {});
    crate(b, hx0 - 1.2, CURB, hz1 - 0.6, 1.0, 0.7, 0.8, C.wood, 0.1); crate(b, hx0 - 1.25, CURB + 0.7, hz1 - 0.6, 0.9, 0.55, 0.72, shade(C.wood, 1.1), -0.1); addCircle(hx0 - 1.2, hz1 - 0.6, 0.7, 'crate');
    bougainvillea(b, hx0 - 0.2, CURB + 2.6, hz1 - 2.4, 0.9, 2.4, 2.6, 311, { hang: 3 });
    P.door = { x: cxw, z: z1 + 0.6 };
  };
}

// ---------- театр «Рио» ----------

// Театр «Рио»: вход с пилоном и козырьком — модель из Tripo; за ним — зрительный зал, сбоку — садик
export function rioTheatre(world, A) {
  return (w, x0, z0, x1, z1, R) => {
    const P = poiById('rio'), cxw = P.stop.x;
    const S = placeModel(world, 'lm-rio', 0, cxw, z1 - 0.2);
    if (!S) return;
    const [hx0, hz0, hx1] = S.rect;
    const ch = world.at((x0 + x1) / 2, (z0 + z1) / 2), b = ch.main, tb = ch.sign;
    const wall = 0xf0705a, cream = 0xfff0d6, mint = 0x7fd0b4, gold = 0xf2d27a, teal = 0x3f8f86;
    // зрительный зал позади входа: высокая простая коробка в цвет театра
    const az1 = hz0 - 0.03, Hh = 11.4, H = CURB + Hh, W = x1 - x0, D = az1 - z0;
    const pts = [[x0, z0], [x1, z0], [x1, az1], [x0, az1]];
    b.poly(pts, CURB - 0.3, H, wall, { smooth: true, cap: false });
    addRect(x0, z0, x1, az1, 'b');
    let k = 0;
    const MS = frameS(x0, az1);
    b.push(MS); tb.setM(MS);
    b.box(W / 2, 0, 0.05, W, 0.55, 0.1, 0x9a3040, { f: FF });
    stripes3(b, W / 2, W, Hh + 0.1, mint, cream);
    // по бокам от входа — афиши в рамах и узкие окна
    for (const [u0, u1] of [[0.4, hx0 - x0 - 0.3], [hx1 - x0 + 0.3, W - 0.4]]) {
      const wd = u1 - u0; if (wd < 2.4) continue;
      const n = Math.max(1, Math.floor(wd / 2.7));
      for (let i = 0; i < n; i++) {
        const u = u0 + (i + 0.5) * wd / n;
        b.box(u, 0.9, 0.06, 1.9, 2.7, 0.12, gold, { f: FF }); signQuad(tb, A.posters[k++ % 3], u, 1.02, 2.46, 0.13); b.box(u, 3.75, 0.2, 0.5, 0.12, 0.2, gold, { f: FF, g: GL(1) });
        win(b, u, 5.6, 0.95, 2.8, { frame: cream, g: GW[i % 4], mull: false });
      }
    }
    // над крышей входа — ряд окон фойе второго яруса
    const nu = 7; for (let i = 0; i < nu; i++) { const u = hx0 - x0 + 1.2 + i * (hx1 - hx0 - 2.4) / (nu - 1); if (Math.abs(u - (cxw - x0)) < 2.6) continue; win(b, u, 8.75, 0.9, 1.5, { frame: cream, g: GW[(i + 2) % 4], mull: false }); }
    b.pop(); tb.setM(null);
    const ME = frameE(x1, az1);
    b.push(ME); tb.setM(ME);
    b.box(D / 2, 0, 0.05, D, 0.55, 0.1, 0x9a3040, { f: FF });
    for (let i = 0; i < 4; i++) { const u = 1.8 + i * (D - 3.6) / 3; win(b, u, 5.6, 0.95, 2.8, { frame: cream, g: GW[(i + 1) % 4], mull: false }); if (i < 3) b.box(u + (D - 3.6) / 6, 5.1, 0.14, 0.3, Hh - 5.4, 0.28, cream, { f: FF }); }
    for (const u of [2.6, 7.4]) { if (u > D - 2) continue; b.box(u, 0.9, 0.06, 1.9, 2.7, 0.12, gold, { f: FF }); signQuad(tb, A.posters[k++ % 3], u, 1.02, 2.46, 0.13); }
    door(b, Math.min(D - 2.2, 11.6), 1.6, 2.5, { col: teal, frame: cream, glass: false });
    stripes3(b, D / 2, D, Hh + 0.1, mint, cream);
    b.pop(); tb.setM(null);
    flatRoof(b, pts, H, { cap: cream, roof: 0xc9aab4, tb: ch.grain, ph: 0.7 });
    roofStuff(ch, x0 + 1.2, z0 + 1.2, x1 - 1.6, az1 - 1.6, H, R, {});
    // садик слева от входа
    if (hx0 - x0 > 3.4) gardenStrip(world, x0 + 0.6, az1 + 0.8, hx0 - 1.0, z1 - 1.4, R);
    // свет: розовое зарево вывески и тёплое пятно у входа
    halo(ch.halo, cxw, CURB + 11, z1 + 1.4, 13, 0x3a0c22);
    pool(ch.halo, cxw, z1 + 3.4, 17, 0x8a5a30);
    // красная дорожка, швейцар, очередь
    const zc = z1 + 0.3, zc1 = z1 + 4.6;
    flat(b, [cxw - 1.6, zc], [cxw + 1.6, zc], [cxw + 1.6, zc1], [cxw - 1.6, zc1], CURB + 0.014, 0xd3222c);
    flat(b, [cxw - 1.6, zc], [cxw - 1.45, zc], [cxw - 1.45, zc1], [cxw - 1.6, zc1], CURB + 0.016, gold); flat(b, [cxw + 1.45, zc], [cxw + 1.6, zc], [cxw + 1.6, zc1], [cxw + 1.45, zc1], CURB + 0.016, gold);
    for (const s of [-1, 1]) { const zs = [1.0, 2.3, 3.6]; zs.forEach((dz, i) => { stanchion(b, cxw + s * 2.0, z1 + dz); if (i) rope(b, cxw + s * 2.0, z1 + zs[i - 1], cxw + s * 2.0, z1 + dz); addCircle(cxw + s * 2.0, z1 + dz, 0.16, 'post'); }); }
    world.person(cxw + 2.75, z1 + 0.75, -0.4, { top: 0xb8222c, bottom: 0x2a2230, hat: 'cap', hatCol: 0xb8222c, skin: 0xc98a6a });
    const qcols = [[0xfff6ea, 0x3a4a6a], [0xff5a8a, 0xff5a8a], [0xf3e2c0, 0x8a6a4a], [0x4f6fa8, 0x2a2a3a], [0xfffaf0, 0xfffaf0]];
    for (let i = 0; i < 5; i++) world.person(cxw - 2.9 - i * 0.95, z1 + 1.35 + (i % 2) * 0.25, Math.PI / 2 + (i % 2 ? 0.3 : -0.2), { top: qcols[i][0], bottom: qcols[i][1], legs: i === 1 || i === 4 ? 'dress' : 'pants', hat: i === 0 ? 'straw' : null });
    P.door = { x: cxw, z: z1 + 0.6 };
  };
}

// ---------- пирс с паромом ----------
export function buildPier(world, A) {
  const P = poiById('pier');
  const qz = Z0, dx0 = -48, dx1 = -32, dz0 = Z0 - 13;
  const ch = world.at(-40, Z0 - 6), b = ch.main;
  // настил причала
  ch.wood.rect(dx0, dz0, dx1, qz, CURB, 1 / 3.2, 0xe2b98c);
  b.box2(dx0 - 0.15, CURB - 0.5, dz0 - 0.15, dx1 + 0.15, CURB - 0.02, qz, C.woodDark, { f: 51 });
  b.box2(dx0, CURB, dz0, dx0 + 0.25, CURB + 0.16, qz, C.woodDark); b.box2(dx1 - 0.25, CURB, dz0, dx1, CURB + 0.16, qz, C.woodDark); b.box2(dx0, CURB, dz0, dx1, CURB + 0.16, dz0 + 0.25, C.woodDark);
  for (const x of [dx0, (dx0 + dx1) / 2, dx1]) for (const z of [dz0, dz0 + 6.5, qz - 0.6]) { b.cyl(x, WATER_Y - 0.8, z, 0.24, 0.22, CURB - WATER_Y + 1.5, 8, 0x8a5e40, { top: 0xa87850 }); }
  for (const [x, z, a] of [[dx0, dz0, 1], [dx1, dz0, 4], [dx1, dz0 + 6.5, 2]]) b.stamp(PROTO.gull, x, CURB + 0.7, z, a);
  // столбики у входа на причал (машинам нельзя)
  for (let x = dx0 + 0.8; x <= dx1 - 0.7; x += 2.05) { b.stamp(PROTO.bollard, x, CURB, qz + 0.5, 0); addCircle(x, qz + 0.5, 0.22, 'bollard'); }
  addRect(dx0 - 0.3, dz0 - 0.3, dx0, qz, 'rail'); addRect(dx1, dz0 - 0.3, dx1 + 0.3, qz, 'rail'); addRect(dx0, dz0 - 0.3, dx1, dz0, 'rail');
  chainPosts(world, -82, qz + 0.4, dx0 - 0.4, qz + 0.4);
  chainPosts(world, dx1 + 0.4, qz + 0.4, -30.4, qz + 0.4);
  // паром
  const F = world.at(-65, Z0 - 6).main, fz = Z0 - 5.6;
  F.at(-65, 0, fz, 0);
  const hull = [[15, -3.6], [14.3, -4], [-8, -4], [-12.5, -2.7], [-15, 0], [-12.5, 2.7], [-8, 4], [14.3, 4], [15, 3.6]];
  const red = 0xe8503f, white = 0xfff8ee, deck = 0xead9c4;
  F.poly(hull, WATER_Y - 0.5, -0.9, red, { cap: false, smooth: true });
  F.poly(hull, -0.9, 0.7, white, { top: deck, smooth: true });
  F.poly(hull.map(p => [p[0] * 1.012, p[1] * 1.03]), 0.38, 0.52, 0x4a3a4a, { cap: false, smooth: true });
  // фальшборт
  const rail = hull.map(p => [p[0] * 0.985, 1.62, p[1] * 0.96]); rail.push(rail[0]);
  F.tube(rail, 0.045, 4, white);
  for (let i = 0; i < hull.length; i++) { const p = hull[i], q = hull[(i + 1) % hull.length]; const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = Math.max(1, Math.round(L / 1.7)); for (let k = 0; k < n; k++) { const t = k / n; F.box((p[0] + (q[0] - p[0]) * t) * 0.985, 0.7, (p[1] + (q[1] - p[1]) * t) * 0.96, 0.06, 0.92, 0.06, white); } }
  // надстройка
  F.box2(-8.5, 0.7, -2.8, 10.5, 3.2, 2.8, white, {});
  const MSf = frameS(-8.5, 2.8, 0.7);
  F.push(MSf);
  for (let i = 0; i < 9; i++) win(F, 1.4 + i * 2.05, 0.95, 1.2, 0.95, { frame: 0x3f8f86, g: GW[i % 4], mull: false });
  F.box(9.5, 2.0, 0.03, 19, 0.16, 0.06, red, { f: FF });
  for (const u of [3.4, 9.6, 15.8]) lifebuoy(F, u, 0.35, 0.04, 0.36);
  F.pop();
  const MEf = frameE(10.5, 2.8, 0.7);
  F.push(MEf); for (let i = 0; i < 2; i++) win(F, 1.5 + i * 2.6, 0.95, 1.3, 0.95, { frame: 0x3f8f86, g: GW[i], mull: false }); F.pop();
  // верхняя палуба со скамьями
  F.box2(-9.2, 3.2, -3.2, 11.2, 3.4, 3.2, deck, {});
  const ur = [[-9.1, 4.3, -3.1], [11.1, 4.3, -3.1], [11.1, 4.3, 3.1], [-9.1, 4.3, 3.1], [-9.1, 4.3, -3.1]];
  F.tube(ur, 0.04, 4, white);
  for (let x = -9.1; x <= 11.2; x += 2.02) for (const z of [-3.1, 3.1]) F.box(x, 3.4, z, 0.06, 0.9, 0.06, white);
  for (let x = -3.4; x <= 9.4; x += 1.75) { F.box(x, 3.4, 0, 0.5, 0.42, 4.6, red, {}); F.box(x - 0.22, 3.82, 0, 0.08, 0.42, 4.6, shade(red, 0.9), { f: 63 }); }
  // рубка
  F.box2(-8.4, 3.4, -2.0, -4.6, 5.7, 2.0, white, {});
  const MSw = frameS(-8.4, 2.0, 3.4); F.push(MSw); for (let i = 0; i < 2; i++) win(F, 1.0 + i * 1.8, 1.0, 1.3, 0.9, { frame: 0x3f8f86, mull: false, g: GW[0] }); F.pop();
  const MEw = frameE(-4.6, 2.0, 3.4); F.push(MEw); for (let i = 0; i < 2; i++) win(F, 1.0 + i * 2.0, 1.0, 1.4, 0.9, { frame: 0x3f8f86, mull: false, g: GW[1] }); F.pop();
  F.box2(-8.8, 5.7, -2.4, -4.2, 5.9, 2.4, red, {});
  F.cyl(3.5, 3.4, 0, 0.85, 0.75, 2.7, 10, red, { top: 0x3a2a36 }); F.cyl(3.5, 5.5, 0, 0.8, 0.78, 0.45, 10, 0x3a2a36, { cap: false });
  F.cyl(-6.5, 5.9, 0, 0.05, 0.04, 2.6, 5, white); F.tri([-6.5, 8.4, 0], [-6.5, 7.8, 0], [-5.4, 8.1, 0.2], 0xff5a8a); F.tri([-6.5, 8.4, 0], [-5.4, 8.1, 0.2], [-6.5, 7.8, 0], 0xff5a8a);
  F.pop();
  // сходни с причала на паром
  const gz = fz + 1.2;
  b.box2(-50.6, CURB - 0.05, gz - 0.8, dx0 + 0.3, CURB + 0.06, gz + 0.8, 0xd9d2cc, {});
  for (const zz of [gz - 0.8, gz + 0.8]) { b.tube([[-50.6, CURB + 0.95, zz], [dx0 + 0.3, CURB + 0.95, zz]], 0.04, 4, 0xfff8ee); for (const xx of [-50.5, -49.3, dx0 + 0.2]) b.box(xx, CURB, zz, 0.05, 0.95, 0.05, 0xfff8ee); }
  // касса «ПАРОМ»
  const kx = -26.2, kz = Z0 + 2.2, K = world.at(kx, kz), kb = K.main;
  kb.box(kx, CURB, kz, 3.4, 2.9, 2.6, 0xff9a8a, { top: 0xf2c7b8 }); kb.box(kx, CURB, kz, 3.5, 0.7, 2.7, 0x8fd9bb, { f: 51 });
  kb.box(kx, CURB + 2.9, kz, 3.8, 0.16, 3.0, 0xfff0d6);
  addRect(kx - 1.7, kz - 1.3, kx + 1.7, kz + 1.3, 'b');
  const MK = frameS(kx - 1.7, kz + 1.3);
  kb.push(MK); K.sign.setM(MK);
  kb.qn([0.5, 1.0, 0.02], [2.9, 1.0, 0.02], [2.9, 2.15, 0.02], [0.5, 2.15, 0.02], 0, 0, 1, 0xffe0a0, GN(0.35));
  bust(kb, 1.5, 1.0, 0.03, 0xd9a07a, 0x3f8f86, 0x3a2a24, 0xfff6ea);
  kb.box(1.7, 0.92, 0.2, 2.7, 0.08, 0.4, 0xfff0d6, { f: 31 });
  for (const u of [0.42, 2.98]) kb.box(u, 1.0, 0.05, 0.12, 1.25, 0.1, 0xfff0d6, { f: FF });
  awning(kb, 1.7, 2.75, 3.3, 1.1, 0.42, 0x8fd9bb, 0xfff6ea, { stripe: 0.42 });
  signQuad(K.sign, A.tickets, 1.7, 0.2, 0.58, 0.07);
  kb.pop(); K.sign.setM(null);
  // арка-вывеска на крыше
  kb.box(kx, CURB + 3.06, kz + 1.0, 3.5, 1.15, 0.2, 0xff9a8a, { f: 63 });
  const arcp = []; for (let i = 0; i <= 8; i++) { const a = Math.PI * i / 8; arcp.push([kx + Math.cos(a) * 1.75, CURB + 4.2 + Math.sin(a) * 0.5, kz + 1.0]); }
  kb.tube(arcp, 0.1, 4, 0xfff0d6);
  K.sign.setM(new THREE.Matrix4().makeTranslation(kx, CURB + 3.2, kz + 1.11)); signQuad(K.sign, A.ferry, 0, 0, 0.88, 0); K.sign.setM(null);
  bougainvillea(kb, kx + 1.5, CURB + 2.9, kz - 0.2, 1.8, 0.9, 2.2, 55, { hang: 3 });
  kb.stamp(PROTO.benchW, kx + 4.4, CURB, kz + 0.2, 0); addCircle(kx + 4.4, kz + 0.2, 0.7, 'bench');
  lampAt(world, dx1 + 1.2, qz + 1.3, 0, 1);
  // ожидающие с багажом на причале
  world.person(-37.5, qz - 4.5, 2.6, { bag: 'suitcase', top: 0xfff6ea, bottom: 0xff8fa8, legs: 'skirt' }); world.person(-43.2, qz - 8.0, 0.4, { hat: 'straw', top: 0x8fd9bb, legs: 'shorts' }); world.person(-42.2, qz - 8.3, -0.8, { top: 0xffc94a, legs: 'shorts', bag: 'backpack' });
  crate(b, -34, CURB, qz - 10.8, 1.1, 0.8, 0.9, C.wood, 0.2); crate(b, -35.3, CURB, qz - 11.2, 0.9, 0.6, 0.8, shade(C.wood, 0.9), -0.3); crate(b, -34.2, CURB + 0.8, qz - 10.9, 0.9, 0.55, 0.7, shade(C.wood, 1.1), 0.5);
  P.door = { x: -40, z: qz - 1.2 };
  return { gaps: [[-82.3, -30.1]] };
}

// ---------- мосты ----------
export function buildBridges(world) {
  const x0 = CANAL.x0, x1 = CANAL.x1, L = x1 - x0;
  for (const B of BRIDGES) {
    const zN = B.z - B.half, zS = B.z + B.half;
    const stone = 0xf0a898, stoneD = 0xcf8a80, green = 0xb9cf9c, greenD = 0x7fa07c;
    // тело моста и опоры
    const piers = B.kind === 'truss' ? [x0 + L * 0.3, x0 + L * 0.7] : [x0 + L / 3, x0 + L * 2 / 3];
    {
      const b = world.at((x0 + x1) / 2, B.z).main;
      b.box2(x0, -1.25, zN, x1, -0.03, zS, B.kind === 'truss' ? greenD : stone, { f: 59 });
      b.box2(x0, CURB - 0.5, zN - 0.02, x1, CURB - 0.01, zN + 0.3, B.kind === 'truss' ? green : shade(stone, 1.05), { f: 51 }); b.box2(x0, CURB - 0.5, zS - 0.3, x1, CURB - 0.01, zS + 0.02, B.kind === 'truss' ? green : shade(stone, 1.05), { f: 51 });
      for (const px of piers) { b.box2(px - 1.8, WATER_Y - 1, zN - 1.2, px + 1.8, -1.2, zS + 1.2, stone, {}); b.box2(px - 2.1, WATER_Y - 1, zN - 1.5, px + 2.1, WATER_Y + 0.5, zS + 1.5, stoneD, {}); }
    }
    if (B.kind === 'truss') {
      // перила, тумбы с цветами и фонарями
      for (const [zz, s] of [[zN + 0.22, -1], [zS - 0.22, 1]]) {
        const cols = [x0 + 0.7, ...piers, x1 - 0.7];
        for (let i = 0; i < cols.length; i++) {
          const px = cols[i], b = world.at(px, zz).main;
          b.box(px, CURB, zz, 1.5, 1.5, 1.3, stone, { top: shade(stone, 1.08) }); b.box(px, CURB + 1.5, zz, 1.7, 0.16, 1.5, shade(stone, 1.1));
          b.box(px, CURB + 1.66, zz, 1.1, 0.4, 0.9, 0xd9694a, { top: 0x5a3a2c });
          bougainvillea(b, px, CURB + 2.0, zz, 1.2, 0.7, 1.0, 900 + i + (s > 0 ? 10 : 0), { dens: 1.6, hang: 2 });
          b.stamp(PROTO.bush[1], px, CURB + 2.0, zz, i, 0.8);
          addRect(px - 0.75, zz - 0.65, px + 0.75, zz + 0.65, 'pier');
          if (i < cols.length - 1) {
            const qx = cols[i + 1];
            const bb = world.at((px + qx) / 2, zz).main;
            for (const yy of [0.35, 0.72, 1.08]) bb.box((px + qx) / 2, CURB + yy, zz, qx - px - 1.5, 0.09, 0.09, greenD, { f: 63 });
            const n = Math.round((qx - px - 1.5) / 1.5);
            for (let k = 1; k < n; k++) bb.box(px + 0.75 + k * (qx - px - 1.5) / n, CURB, zz, 0.1, 1.12, 0.1, greenD);
            addRect(px, zz - 0.15, qx, zz + 0.15, 'rail');
          }
        }
        for (const px of [x0 + L * 0.5]) lampAt(world, px, zz - s * 0.9, 0, -s, { collide: false });
      }
      // арочные фермы между проезжей частью и тротуарами
      const tx0 = x0 + 6, tx1 = x1 - 6, n = 10, top = 7.4, bot = 0.5;
      const yT = t => CURB + bot + 0.5 + (top - bot - 0.5) * (1 - Math.pow(2 * t - 1, 2));
      for (const zz of [B.z - B.hw - 0.28, B.z + B.hw + 0.28]) {
        const b = world.at((tx0 + tx1) / 2, zz).main;
        const up = [], dn = [];
        for (let i = 0; i <= n; i++) { const t = i / n, x = tx0 + (tx1 - tx0) * t; up.push([x, yT(t), zz]); dn.push([x, CURB + bot, zz]); }
        b.tube(up, 0.2, 4, green); b.tube(dn, 0.16, 4, green);
        for (let i = 0; i <= n; i++) {
          b.tube([dn[i], up[i]], 0.11, 4, green);
          if (i < n) { const a = i < n / 2 ? dn[i] : up[i], c = i < n / 2 ? up[i + 1] : dn[i + 1]; b.tube([a, c], 0.09, 4, greenD); }
        }
        b.box(tx0, CURB, zz, 0.9, 1.4, 0.7, stone); b.box(tx1, CURB, zz, 0.9, 1.4, 0.7, stone);
        addRect(tx0 - 0.4, zz - 0.25, tx1 + 0.4, zz + 0.25, 'truss');
      }
      {
        // поперечные связи над дорогой
        const b = world.at((tx0 + tx1) / 2, B.z).main;
        for (let i = 2; i <= n - 2; i++) { const t = i / n, x = tx0 + (tx1 - tx0) * t, y = yT(t); if (y < CURB + 5.2) continue; b.tube([[x, y, B.z - B.hw - 0.28], [x, y, B.z + B.hw + 0.28]], 0.1, 4, green); if (i < n - 2 && yT((i + 1) / n) >= CURB + 5.2) { const x2 = tx0 + (tx1 - tx0) * (i + 1) / n, y2 = yT((i + 1) / n); b.tube([[x, y, B.z - B.hw - 0.28], [x2, y2, B.z + B.hw + 0.28]], 0.06, 4, greenD); } }
        // разводной шов
        const sx = (x0 + x1) / 2;
        flat(b, [sx - 0.4, B.z - B.hw], [sx + 0.4, B.z - B.hw], [sx + 0.4, B.z + B.hw], [sx - 0.4, B.z + B.hw], 0.014, 0x6a5a66);
        for (let k = 0; k < 16; k++) { const zz = B.z - B.hw + k * (B.hw * 2 / 16); flat(b, [sx - 0.62, zz], [sx - 0.4, zz], [sx - 0.4, zz + B.hw / 8], [sx - 0.62, zz + B.hw / 8], 0.015, k % 2 ? 0xe8452f : 0xfff6ea); flat(b, [sx + 0.4, zz], [sx + 0.62, zz], [sx + 0.62, zz + B.hw / 8], [sx + 0.4, zz + B.hw / 8], 0.015, k % 2 ? 0xfff6ea : 0xe8452f); }
      }
      // будка смотрителя на опоре с северной стороны
      {
        const bx = piers[0], bz = zN - 3.4, K = world.at(bx, bz), b = K.main;
        b.box2(bx - 3.2, WATER_Y - 1, bz - 2.9, bx + 3.2, CURB, zN, stone, { top: 0xffd9c8 });
        b.box2(bx - 3.5, WATER_Y - 1, bz - 3.2, bx + 3.5, WATER_Y + 0.5, zN, stoneD, {});
        const kh = 3.2;
        b.box(bx, CURB, bz - 0.2, 3.6, kh, 3.6, 0xf79a8e, { top: 0xf2c7b8 });
        b.box(bx, CURB, bz - 0.2, 3.7, 0.8, 3.7, 0xfbbfb0, { f: 51 });
        const MS = frameS(bx - 1.8, bz + 1.6); b.push(MS);
        for (let i = 0; i < 2; i++) win(b, 0.95 + i * 1.7, 1.25, 1.25, 1.35, { frame: 0xfff0d6, g: GW[4] });
        bust(b, 2.6, 1.3, 0.03, 0xc98a6a, 0xfff6ea, 0x2a2024, 0x3a4a6a);
        b.pop();
        const ME = frameE(bx + 1.8, bz + 1.6); b.push(ME);
        win(b, 1.1, 1.25, 1.3, 1.35, { frame: 0xfff0d6, g: GW[4] }); door(b, 2.75, 0.95, 2.2, { col: 0x3f8f86, frame: 0xfff0d6, glass: false });
        b.pop();
        b.box(bx, CURB + kh, bz - 0.2, 4.5, 0.2, 4.5, 0x9fe0c0); b.box(bx, CURB + kh + 0.2, bz - 0.2, 3.6, 0.22, 3.6, 0x8fd4b4); b.box(bx, CURB + kh + 0.42, bz - 0.2, 1.2, 0.5, 1.2, 0xbfb0b0, { top: 0x8f8088 });
        b.cyl(bx - 1.2, CURB + kh + 0.42, bz - 1.2, 0.03, 0.03, 2.2, 4, 0x6a5a66); b.cyl(bx - 0.9, CURB + kh + 0.42, bz - 1.3, 0.03, 0.03, 1.5, 4, 0x6a5a66);
        // рупор
        b.at(bx + 1.95, CURB + kh - 0.5, bz + 1.0, 0); b.push(new THREE.Matrix4().makeRotationZ(-Math.PI / 2)); b.cyl(0, 0, 0, 0.1, 0.32, 0.6, 8, 0xe9e2d8, { cap: false }); b.pop(); b.pop();
        // ограждение площадки и круг
        const rb = 0xb9cf9c;
        for (const [ax, az, cx2, cz2] of [[bx - 3.1, bz - 2.8, bx + 3.1, bz - 2.8], [bx + 3.1, bz - 2.8, bx + 3.1, zN - 0.3], [bx - 3.1, bz - 2.8, bx - 3.1, zN - 0.3]]) {
          for (const yy of [0.5, 1.0]) b.tube([[ax, CURB + yy, az], [cx2, CURB + yy, cz2]], 0.04, 4, rb);
          const Ln = Math.hypot(cx2 - ax, cz2 - az), nn = Math.round(Ln / 1.2); for (let k = 0; k <= nn; k++) b.box(ax + (cx2 - ax) * k / nn, CURB, az + (cz2 - az) * k / nn, 0.07, 1.02, 0.07, rb);
        }
        b.push(new THREE.Matrix4().makeRotationY(Math.PI / 2).setPosition(bx + 3.14, CURB, bz - 0.4)); lifebuoy(b, 0, 0.62, 0, 0.36); b.pop();
        // лесенка с тротуара
        b.box2(bx + 1.2, CURB - 0.02, zN - 0.3, bx + 2.8, CURB + 0.02, zN + 0.3, 0xffd9c8, {});
      }
    } else {
      // каменный мост: сплошные парапеты с тумбами
      for (const [zz, s] of [[zN + 0.25, -1], [zS - 0.25, 1]]) {
        const b = world.at((x0 + x1) / 2, zz).main;
        b.box2(x0, CURB, zz - 0.25, x1, CURB + 0.95, zz + 0.25, stone, { top: shade(stone, 1.1) });
        b.box2(x0, CURB + 0.95, zz - 0.32, x1, CURB + 1.07, zz + 0.32, 0xffd9c8, {});
        addRect(x0, zz - 0.3, x1, zz + 0.3, 'rail');
        const cols = [x0 + 0.8, ...piers, x1 - 0.8];
        cols.forEach((px, i) => {
          b.box(px, CURB, zz, 1.3, 1.5, 1.0, shade(stone, 0.96), { top: 0xffd9c8 }); b.box(px, CURB + 1.5, zz, 1.5, 0.14, 1.2, 0xffd9c8);
          if (i === 0 || i === cols.length - 1) { b.box(px, CURB + 1.64, zz, 1.0, 0.36, 0.8, 0xd9694a, { top: 0x5a3a2c }); bougainvillea(b, px, CURB + 2.0, zz, 1.1, 0.6, 0.9, 950 + i, { dens: 1.6, hang: 2 }); }
          else { b.cyl(px, CURB + 1.64, zz, 0.07, 0.06, 2.4, 6, C.lampPost, { cap: false }); b.ball(px, CURB + 4.2, zz, 0.3, 0.3, 0.3, C.lamp, { ws: 8, hs: 5, g: GL(1) }); halo(world.at(px, zz).halo, px, CURB + 4.2, zz, 2.4, 0xffd9a0); pool(world.at(px, zz).halo, px, zz - s * 2.5, 9, 0x8a6030); }
        });
      }
    }
  }
  void BW; void mixc; void rng;
}
