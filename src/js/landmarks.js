// Места с референсов: прачечная «Фламинго», рыбный рынок, театр «Рио», пирс с паромом, мосты.
import * as THREE from 'three';
import { C } from './config.js';
import { CURB, WATER_Y, CANAL, BRIDGES, Z0, addRect, addCircle, poiById, BW } from './map.js';
import { rng, shade, mixc, roundRect, wetLight } from './geom.js';
import { building, frameS, frameE, glass, win, door, awning, signQuad, flatRoof, roofStuff, porthole, FF } from './buildings.js';
import { PROTO, GW, GN, GL, billboard, halo, pool, bougainvillea, crate, lifebuoy, BR, BU } from './props.js';
import { lampAt, chainPosts } from './street.js';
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
function drawMural(g, w, h) {
  g.fillStyle = '#ff8a55'; g.fillRect(0, 0, w, h);
  const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, 'rgba(255,200,140,0.35)'); gr.addColorStop(1, 'rgba(230,80,60,0.25)'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  const leaf = (x, y, a, s, c) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(s * 0.5, -s * 0.34, s, 0); g.quadraticCurveTo(s * 0.5, s * 0.34, 0, 0); g.fill(); g.strokeStyle = 'rgba(20,70,40,0.5)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, 0); g.lineTo(s, 0); g.stroke(); g.restore(); };
  const orange = (x, y, r) => {
    g.fillStyle = '#ff8a1e'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(x, y, r * 0.88, 0, 7); g.fill();
    g.fillStyle = '#ffb22e'; g.beginPath(); g.arc(x, y, r * 0.8, 0, 7); g.fill();
    g.strokeStyle = '#ffe9b0'; g.lineWidth = r * 0.07; for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + 0.3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * r * 0.8, y + Math.sin(a) * r * 0.8); g.stroke(); }
    g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(x, y, r * 0.1, 0, 7); g.fill();
  };
  const flower = (x, y, r) => { g.fillStyle = '#fffaf0'; for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283; g.beginPath(); g.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.5, r * 0.3, a, 0, 7); g.fill(); } g.fillStyle = '#ffc93a'; g.beginPath(); g.arc(x, y, r * 0.24, 0, 7); g.fill(); };
  const fish = (cx, cy, L, a) => {
    const H = L * 0.21;
    g.save(); g.translate(cx, cy); g.rotate(a);
    g.fillStyle = '#2f5f8a'; g.beginPath(); g.moveTo(-L * 0.4, 0); g.lineTo(-L * 0.6, -H * 0.85); g.lineTo(-L * 0.52, 0); g.lineTo(-L * 0.6, H * 0.85); g.closePath(); g.fill();
    const bg = g.createLinearGradient(0, -H, 0, H); bg.addColorStop(0, '#27527c'); bg.addColorStop(0.42, '#6f9fc0'); bg.addColorStop(0.58, '#e6f0f2'); bg.addColorStop(1, '#fbfdfc');
    g.fillStyle = bg; g.beginPath(); g.moveTo(-L * 0.45, 0); g.bezierCurveTo(-L * 0.25, -H * 1.0, L * 0.25, -H * 0.95, L * 0.5, -H * 0.06); g.bezierCurveTo(L * 0.32, H * 0.8, -L * 0.2, H * 0.85, -L * 0.45, 0); g.fill();
    g.strokeStyle = '#1f4266'; g.lineWidth = L * 0.012; for (let i = 0; i < 9; i++) { const x = -L * 0.3 + i * L * 0.075; g.beginPath(); g.moveTo(x, -H * 0.72); g.quadraticCurveTo(x + L * 0.035, -H * 0.4, x + L * 0.01, -H * 0.12); g.stroke(); }
    g.strokeStyle = 'rgba(31,66,102,0.7)'; g.lineWidth = L * 0.01; g.beginPath(); g.arc(L * 0.3, 0, H * 0.62, -1.1, 1.1); g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(L * 0.39, -H * 0.16, H * 0.17, 0, 7); g.fill(); g.fillStyle = '#1a2a3a'; g.beginPath(); g.arc(L * 0.395, -H * 0.16, H * 0.09, 0, 7); g.fill();
    g.fillStyle = '#2f5f8a'; g.beginPath(); g.moveTo(-L * 0.05, -H * 0.86); g.lineTo(L * 0.08, -H * 1.3); g.lineTo(L * 0.15, -H * 0.84); g.fill();
    g.beginPath(); g.moveTo(0, H * 0.72); g.lineTo(L * 0.06, H * 1.1); g.lineTo(L * 0.14, H * 0.66); g.fill();
    g.restore();
  };
  for (const [x, y, a, s] of [[640, 120, -2.4, 90], [720, 60, -0.6, 100], [820, 200, 0.5, 110], [860, 250, 2.2, 80], [130, 150, -2.6, 100], [220, 250, 0.3, 100], [60, 250, 2.8, 70], [940, 60, -1.0, 90], [560, 250, 2.9, 80]]) leaf(x * w / 1024, y * h / 290, a, s * w / 1024, y % 3 === 0 ? '#3f9a5a' : '#57b56a');
  fish(360 * w / 1024, 100 * h / 290, 430 * w / 1024, -0.13); fish(470 * w / 1024, 200 * h / 290, 440 * w / 1024, -0.1);
  orange(730 * w / 1024, 110 * h / 290, 60 * w / 1024); orange(800 * w / 1024, 222 * h / 290, 64 * w / 1024); orange(140 * w / 1024, 218 * h / 290, 56 * w / 1024);
  flower(600 * w / 1024, 52 * h / 290, 30 * w / 1024); flower(250 * w / 1024, 50 * h / 290, 26 * w / 1024); flower(925 * w / 1024, 150 * h / 290, 30 * w / 1024); flower(660 * w / 1024, 250 * h / 290, 22 * w / 1024);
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
  A.mural = atlas.add(1024, 290, drawMural);
  A.posters = [0, 1, 2].map(k => atlas.add(128, 190, (g, w, h) => drawPoster(g, w, h, k)));
  A.rio = ['R', 'I', 'O'].map(t => atlas.neon(t, { font: 'Oswald', weight: 700, px: 170, color: '#ff4f9a', pad: 0.2, tube: 20 }));
  A.fishMarket = [letters(atlas, 'РЫБНЫЙ', { px: 96 }), letters(atlas, 'РЫНОК', { px: 96 })];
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
export function fishMarket(world, A) {
  return (w, x0, z0, x1, z1, R) => {
    const hx0 = x0 + 1.0, hx1 = x1, hz0 = z0 + 0.5, hz1 = z1, W = hx1 - hx0, D = hz1 - hz0;
    const cx = (hx0 + hx1) / 2, ch = world.at(cx, (hz0 + hz1) / 2), b = ch.main, tb = ch.sign;
    const wall = 0xff8a55, cream = 0xfff0d6, Hw = 5.4, yw = CURB + Hw, rise = 4.3;
    b.box2(hx0, CURB - 0.3, hz0, hx1, yw, hz1, wall, { f: 51 });
    addRect(hx0, hz0, hx1, hz1, 'b');
    // свод
    const N = 14, ov = 0.45, RX0 = hx0 - ov, RW = W + ov * 2, zA = hz0 - 0.3, zB = hz1 + 0.7;
    const prof = [];
    for (let i = 0; i <= N; i++) { const t = i / N * 2 - 1; prof.push([RX0 + RW * i / N, yw + rise * (1 - t * t) - 0.05]); }
    for (let i = 0; i < N; i++) {
      const p = prof[i], q = prof[i + 1], col = i % 2 ? C.roofMint : shade(C.roofMint, 0.94);
      b.quad([p[0], p[1], zB], [q[0], q[1], zB], [q[0], q[1], zA], [p[0], p[1], zA], col);
      // торцы свода
      const y0s = yw - 0.02;
      const pin = [Math.max(hx0, Math.min(hx1, p[0])), Math.max(hx0, Math.min(hx1, q[0]))];
      b.quad([pin[0], y0s, hz1], [pin[1], y0s, hz1], [pin[1], q[1] - 0.12, hz1], [pin[0], p[1] - 0.12, hz1], wall);
      b.quad([pin[1], y0s, hz0], [pin[0], y0s, hz0], [pin[0], p[1] - 0.12, hz0], [pin[1], q[1] - 0.12, hz0], wall);
      // кромка
      b.quad([p[0], p[1] - 0.22, zB], [q[0], q[1] - 0.22, zB], [q[0], q[1], zB], [p[0], p[1], zB], cream);
    }
    for (let k = 0; k <= 6; k++) { const zz = zA + (zB - zA) * k / 6; b.tube(prof.map(p => [p[0], p[1] + 0.05, zz]), 0.11, 4, cream); }
    b.box2(RX0 - 0.1, yw - 0.3, zA, RX0 + 0.35, yw - 0.02, zB, cream); b.box2(RX0 + RW - 0.35, yw - 0.3, zA, RX0 + RW + 0.1, yw - 0.02, zB, cream);
    // фонари-надстройки на коньке
    for (const zz of [hz0 + D * 0.3, hz0 + D * 0.7]) { b.box(cx, yw + rise - 0.3, zz, 2.4, 1.3, 2.0, 0xe9f4ee, { top: shade(C.roofMint, 0.9) }); b.box(cx, yw + rise + 1.0, zz, 2.8, 0.14, 2.4, cream); for (let i = 0; i < 4; i++) b.box(cx, yw + rise - 0.1 + i * 0.25, zz + 1.01, 2.0, 0.08, 0.01, 0x9fb8b0, { f: 16 }); }
    // южный фасад
    const MS = frameS(hx0, hz1);
    b.push(MS); tb.setM(MS);
    const uc = W / 2;
    b.box(uc, 0, 0.05, W, 0.45, 0.1, shade(wall, 0.75), { f: FF });
    // торговые ряды: тёмный проём с тёплым светом
    b.qn([1.4, 0.45, 0.02], [W - 1.4, 0.45, 0.02], [W - 1.4, 3.35, 0.02], [1.4, 3.35, 0.02], 0, 0, 1, 0x7a3a3a, GN(0.12));
    b.qn([1.4, 2.4, 0.025], [W - 1.4, 2.4, 0.025], [W - 1.4, 3.35, 0.025], [1.4, 3.35, 0.025], 0, 0, 1, 0xffc27a, GN(0.3));
    for (let i = 0; i < 6; i++) b.box(2.6 + i * (W - 5.2) / 5, 2.75, 0.04, 0.34, 0.24, 0.01, 0xfff3c0, { f: 16, g: GN(1) });
    for (const u of [1.3, W / 2 - 2.1, W / 2 + 2.1, W - 1.3]) b.box(u, 0, 0.12, 0.34, 3.5, 0.24, cream, { f: FF });
    b.box(uc, 3.35, 0.1, W - 2.2, 0.22, 0.2, cream, { f: FF });
    // прилавки со льдом и рыбой
    const stall = (u0, u1) => {
      b.box((u0 + u1) / 2, 0, 0.9, u1 - u0, 0.85, 1.5, 0xe9d3c4, { f: 31, top: 0xeaf6f8 });
      b.box((u0 + u1) / 2, 0.85, 0.9, u1 - u0 - 0.2, 0.06, 1.3, 0xf6fdff, { f: 31 });
      const n = Math.round((u1 - u0) / 0.42);
      for (let i = 0; i < n; i++) for (let r = 0; r < 3; r++) { const fc = R.pick([0xb9c9d2, 0xb9c9d2, 0x8fa9c0, 0xff9a8a, 0xffb07a, 0xd8e2e6]); b.ball(u0 + 0.3 + i * 0.42 + R.range(-0.05, 0.05), 0.95, 0.42 + r * 0.42, 0.17, 0.05, 0.07, fc, { ws: 6, hs: 3 }); }
    };
    stall(2.0, W / 2 - 2.6); stall(W / 2 + 2.6, W - 2.0);
    awning(b, (2.0 + W / 2 - 2.3) / 2 - 0.2, 3.65, W / 2 - 3.6, 2.3, 0.75, 0x8fd9bb, 0xfff6ea, { stripe: 0.7 });
    awning(b, (W / 2 + 2.3 + W - 2.0) / 2 + 0.2, 3.65, W / 2 - 3.6, 2.3, 0.75, 0xffb38a, 0xfff0d6, { stripe: 0.7 });
    // вывеска и арочное окно
    signQuad(tb, A.fishMarket[0], uc, 5.05, 1.2, 0.1); signQuad(tb, A.fishMarket[1], uc, 3.85, 1.2, 0.1);
    const aw = 4.3, ab = 6.45, ah = 2.5, na = 10;
    for (let i = 0; i < na; i++) {
      const a0 = Math.PI * i / na, a1 = Math.PI * (i + 1) / na;
      b.tri([uc, ab, 0.04], [uc + Math.cos(a0) * aw, ab + Math.sin(a0) * ah, 0.04], [uc + Math.cos(a1) * aw, ab + Math.sin(a1) * ah, 0.04], i % 2 ? C.glass : C.glassHi, GW[i % 4]);
      b.tube([[uc, ab, 0.07], [uc + Math.cos(a1) * aw, ab + Math.sin(a1) * ah, 0.07]], 0.04, 4, cream);
    }
    const arc = []; for (let i = 0; i <= na; i++) { const a = Math.PI * i / na; arc.push([uc + Math.cos(a) * (aw + 0.1), ab + Math.sin(a) * (ah + 0.1), 0.07]); }
    b.tube(arc, 0.1, 4, cream); b.box(uc, ab - 0.14, 0.08, aw * 2 + 0.5, 0.16, 0.16, cream, { f: FF });
    b.pop(); tb.setM(null);
    // продавец и покупатели
    world.person(hx0 + 6.2, hz1 + 0.35, 0, { top: 0xfff6ea, bottom: 0x3a4a6a, hat: 'cap', hatCol: 0xfff6ea, apron: 0x3f8f86 });
    world.person(hx0 + 5.6, hz1 + 2.4, Math.PI, { bag: 'tote' }); world.person(hx0 + W - 6.5, hz1 + 2.3, Math.PI * 0.9, {});
    // ящики, тележка
    crate(b, hx1 - 1.3, CURB, hz1 + 0.8, 1.0, 0.7, 0.8, C.wood, 0.1); crate(b, hx1 - 1.35, CURB + 0.7, hz1 + 0.8, 0.95, 0.6, 0.75, shade(C.wood, 1.1), -0.1); crate(b, hx1 - 2.5, CURB, hz1 + 0.75, 0.9, 0.55, 0.7, shade(C.wood, 0.95), 0.2);
    addRect(hx1 - 3.1, hz1 + 0.3, hx1 - 0.7, hz1 + 1.3, 'crate');
    addRect(hx0 + 1.9, hz1, hx0 + W / 2 - 2.5, hz1 + 1.7, 'stall'); addRect(hx0 + W / 2 + 2.5, hz1, hx1 - 1.9, hz1 + 1.7, 'stall');
    // восточная стена: фреска
    const ME = frameE(hx1, hz1);
    b.push(ME); tb.setM(ME);
    b.box(D / 2, 0, 0.05, D, 0.45, 0.1, shade(wall, 0.75), { f: FF });
    const mh = 4.5, mw = mh * A.mural.asp, mu = 2.2 + mw / 2;
    signQuad(tb, A.mural, mu, 0.62, mh, 0.03);
    b.box(mu, 0.52, 0.04, mw + 0.2, 0.1, 0.08, cream, { f: FF }); b.box(mu, 5.12, 0.04, mw + 0.2, 0.1, 0.08, cream, { f: FF });
    b.pop(); tb.setM(null);
    scooter(b, hx1 + 1.25, CURB, hz1 - 3.2 - mw - 1.2 + 0.4, 0.5, 0x8fd9bb); addCircle(hx1 + 1.25, hz1 - mw - 4.0, 0.7, 'scooter');
    crate(b, hx1 + 0.7, CURB, hz1 - 1.1, 0.9, 0.6, 0.8, C.wood, 0.3); crate(b, hx1 + 0.75, CURB + 0.6, hz1 - 1.1, 0.8, 0.5, 0.7, shade(C.wood, 1.1), 0.5); crate(b, hx1 + 0.8, CURB, hz1 - 2.1, 0.8, 0.55, 0.7, shade(C.wood, 0.9), -0.2);
    addRect(hx1, hz1 - 2.6, hx1 + 1.3, hz1 - 0.5, 'crate');
    for (let i = 0; i < 4; i++) { const zz = hz1 - 3 - i * 5.4; b.box(hx1 + 0.3, CURB + 5.25, zz, 0.6, 0.08, 0.08, 0x5a4a5a); b.cyl(hx1 + 0.6, CURB + 5.0, zz, 0.2, 0.08, 0.2, 6, 0x5a4a5a); b.ball(hx1 + 0.6, CURB + 4.95, zz, 0.13, 0.13, 0.13, C.lamp, { ws: 6, hs: 4, g: GL(1) }); halo(ch.halo, hx1 + 0.6, CURB + 4.9, zz, 1.6, 0xffd9a0); }
    const p = poiById('market'); p.door = { x: cx, z: hz1 + 0.5 };
    // бугенвиллия на углу
    bougainvillea(b, hx0 + 0.6, CURB + 3.2, hz1 + 0.4, 2.0, 2.6, 0.9, 311, { hang: 3 });
  };
}

// ---------- театр «Рио» ----------
export function rioTheatre(world, A) {
  return (w, x0, z0, x1, z1, R) => {
    const rr = 5, Hh = 9.6, H = CURB + Hh, W = x1 - x0, D = z1 - z0;
    const ch = world.at((x0 + x1) / 2, (z0 + z1) / 2), b = ch.main, tb = ch.sign;
    const wall = 0xff6c54, cream = 0xfff0d6, mint = 0x7fd0b4, pink = 0xffa3b4, teal = 0x3f8f86, gold = 0xf2d27a;
    const pts = roundRect(x0, z0, x1, z1, rr, 8, 4);
    b.poly(pts, CURB - 0.3, H, wall, { smooth: true, cap: false });
    addRect(x0, z0, x1, z1, 'b');
    const P = poiById('rio');
    const uE = P.stop.x - x0;
    const MS = frameS(x0, z1);
    b.push(MS); tb.setM(MS);
    const Wd = W - rr, uc = Wd / 2;
    b.box(uc, 0, 0.05, Wd, 0.55, 0.1, 0x9a3040, { f: FF });
    // вход: освещённое фойе и двери
    b.qn([uE - 3.3, 0, 0.02], [uE + 3.3, 0, 0.02], [uE + 3.3, 3.7, 0.02], [uE - 3.3, 3.7, 0.02], 0, 0, 1, 0xffcf8a, GN(0.36));
    door(b, uE - 1.55, 2.5, 3.0, { double: true, col: teal, frame: gold }); door(b, uE + 1.55, 2.5, 3.0, { double: true, col: teal, frame: gold });
    b.box(uE - 3.4, 0, 0.1, 0.3, 3.9, 0.2, cream, { f: FF }); b.box(uE + 3.4, 0, 0.1, 0.3, 3.9, 0.2, cream, { f: FF });
    // афиши
    let k = 0;
    for (const u of [uE - 5.4, uE + 5.4, uE - 8.2]) {
      if (u < 1.2 || u > Wd - 1.2) continue;
      b.box(u, 0.9, 0.06, 1.9, 2.7, 0.12, gold, { f: FF });
      signQuad(tb, A.posters[k++ % 3], u, 1.02, 2.46, 0.13);
      b.box(u, 3.75, 0.2, 0.5, 0.12, 0.2, gold, { f: FF, g: GL(1) });
    }
    // козырёк-полукруг с неоном и лампочками
    const cr = 5.0, cy0 = 4.1;
    b.cyl(uE, cy0, 0, cr, cr, 0.95, 16, cream, { a0: 0, a1: Math.PI, bot: false });
    for (let i = 0; i < 3; i++) b.cyl(uE, cy0 + 0.12 + i * 0.27, 0, cr + 0.04, cr + 0.04, 0.11, 16, C.neonPink, { a0: 0, a1: Math.PI, cap: false, g: GN(1) });
    for (let i = 0; i <= 26; i++) { const a = Math.PI * i / 26; b.ball(uE + Math.cos(a) * (cr - 0.22), cy0 + 1.0, Math.sin(a) * (cr - 0.22), 0.1, 0.1, 0.1, 0xffe9a0, { ws: 5, hs: 3, g: GN(1) }); }
    b.cyl(uE, cy0 - 0.12, 0, cr - 0.3, cr - 0.1, 0.12, 16, 0xffd9a0, { a0: 0, a1: Math.PI, cap: false, g: GN(0.5) });
    // верх фасада: узкие окна, пилястры, полосы
    for (let i = 0; i < 9; i++) {
      const u = 1.4 + i * (Wd - 2.8) / 8;
      if (Math.abs(u - uE) < 3.4) continue;
      win(b, u, 5.5, 0.95, 2.6, { frame: cream, g: GW[i % 4], mull: false });
      b.box(u + (Wd - 2.8) / 16, 5.1, 0.14, 0.3, Hh - 5.4, 0.28, cream, { f: FF });
    }
    stripes3(b, uc, Wd, Hh + 0.1, mint, cream);
    // пилон с буквами RIO
    const py = 5.0, pt = 17.2;
    b.box(uE, py, 0.6, 3.1, pt - py, 1.2, mint, { f: 63 });
    b.box(uE - 2.0, py, 0.45, 0.9, pt - py - 2.2, 0.9, cream, { f: 63 }); b.box(uE + 2.0, py, 0.45, 0.9, pt - py - 2.2, 0.9, cream, { f: 63 });
    b.box(uE - 2.85, py, 0.32, 0.8, pt - py - 4.6, 0.64, pink, { f: 63 }); b.box(uE + 2.85, py, 0.32, 0.8, pt - py - 4.6, 0.64, pink, { f: 63 });
    b.box(uE, pt, 0.6, 2.2, 0.55, 1.2, cream, { f: 63 }); b.box(uE, pt + 0.55, 0.6, 1.3, 0.45, 1.2, pink, { f: 63 });
    for (const s of [-1, 1]) b.box(uE + s * 1.42, py + 0.3, 1.21, 0.1, pt - py - 0.6, 0.02, C.neonPink, { f: FF, g: GN(1) });
    b.pop(); tb.setM(null);
    const lh = 5.3;
    [13.25, 10.05, 6.85].forEach((v, i) => neonOn(ch, MS, A.rio[i], uE, v - lh * 0.22, lh, 1.23));
    halo(ch.halo, x0 + uE, CURB + 11, z1 + 1.4, 13, 0x3a0c22);
    pool(ch.halo, x0 + uE, z1 + 3.4, 17, 0x8a5a30);
    // восточный фасад
    const ME = frameE(x1, z1);
    b.push(ME); tb.setM(ME);
    const De = D - rr - 0.3, ue = rr + De / 2;
    b.box(ue, 0, 0.05, De, 0.55, 0.1, 0x9a3040, { f: FF });
    for (let i = 0; i < 5; i++) { const u = rr + 1.6 + i * (De - 3.2) / 4; win(b, u, 5.5, 0.95, 2.6, { frame: cream, g: GW[(i + 1) % 4], mull: false }); if (i < 4) b.box(u + (De - 3.2) / 8, 5.1, 0.14, 0.3, Hh - 5.4, 0.28, cream, { f: FF }); }
    for (const u of [rr + 3, rr + 8.5, rr + 14]) { if (u > D - 2) continue; b.box(u, 0.9, 0.06, 1.9, 2.7, 0.12, gold, { f: FF }); signQuad(tb, A.posters[k++ % 3], u, 1.02, 2.46, 0.13); }
    door(b, rr + 11.2, 1.6, 2.5, { col: teal, frame: cream, glass: false });
    stripes3(b, ue, De, Hh + 0.1, mint, cream);
    b.pop(); tb.setM(null);
    // скруглённый угол
    const ccx = x1 - rr, ccz = z1 - rr, n = 8;
    for (let i = 0; i < n; i++) {
      const a0 = Math.PI / 2 * i / n, a1 = Math.PI / 2 * (i + 1) / n, r2 = rr + 0.03;
      const p0 = [ccx + Math.cos(a0) * r2, ccz + Math.sin(a0) * r2], p1 = [ccx + Math.cos(a1) * r2, ccz + Math.sin(a1) * r2];
      b.quad([p1[0], CURB + 5.5, p1[1]], [p0[0], CURB + 5.5, p0[1]], [p0[0], CURB + 8.1, p0[1]], [p1[0], CURB + 8.1, p1[1]], i % 2 ? C.glass : C.glassHi, GW[i % 4]);
      b.quad([p1[0], CURB + 0.7, p1[1]], [p0[0], CURB + 0.7, p0[1]], [p0[0], CURB + 3.4, p0[1]], [p1[0], CURB + 3.4, p1[1]], 0xffcf8a, GN(0.33));
    }
    b.cyl(ccx, CURB, ccz, rr + 0.1, rr + 0.1, 0.7, n, 0x9a3040, { a0: 0, a1: Math.PI / 2 });
    for (const yy of [3.4, 5.3, 8.1]) b.cyl(ccx, CURB + yy, ccz, rr + 0.14, rr + 0.14, 0.16, n, cream, { a0: 0, a1: Math.PI / 2 });
    b.cyl(ccx, CURB + 4.1, ccz, rr + 0.9, rr + 0.9, 0.3, n, cream, { a0: 0, a1: Math.PI / 2 });
    b.cyl(ccx, CURB + 4.18, ccz, rr + 0.94, rr + 0.94, 0.12, n, C.neonPink, { a0: 0, a1: Math.PI / 2, cap: false, g: GN(1) });
    for (let i = 0; i < 3; i++) b.cyl(ccx, H - 0.2 - i * 0.3, ccz, rr + 0.045, rr + 0.045, 0.2, n, i === 1 ? cream : mint, { a0: 0, a1: Math.PI / 2, cap: false });
    flatRoof(b, pts, H, { cap: cream, roof: 0xc9aab4, tb: ch.grain, ph: 0.7 });
    roofStuff(ch, x0 + 1.2, z0 + 1.2, x1 - 2.5, z1 - 4.5, H, R, {});
    // красная дорожка, стойки, швейцар, очередь
    const cxw = P.stop.x, zc = z1 + 0.02, zc1 = z1 + 4.45;
    flat(b, [cxw - 1.6, zc], [cxw + 1.6, zc], [cxw + 1.6, zc1], [cxw - 1.6, zc1], CURB + 0.014, 0xd3222c);
    flat(b, [cxw - 1.6, zc], [cxw - 1.45, zc], [cxw - 1.45, zc1], [cxw - 1.6, zc1], CURB + 0.016, gold); flat(b, [cxw + 1.45, zc], [cxw + 1.6, zc], [cxw + 1.6, zc1], [cxw + 1.45, zc1], CURB + 0.016, gold);
    for (const s of [-1, 1]) { const zs = [0.7, 2.0, 3.3]; zs.forEach((dz, i) => { stanchion(b, cxw + s * 2.0, z1 + dz); if (i) rope(b, cxw + s * 2.0, z1 + zs[i - 1], cxw + s * 2.0, z1 + dz); addCircle(cxw + s * 2.0, z1 + dz, 0.16, 'post'); }); }
    world.person(cxw + 2.75, z1 + 0.55, -0.4, { top: 0xb8222c, bottom: 0x2a2230, hat: 'cap', hatCol: 0xb8222c, skin: 0xc98a6a });
    const qcols = [[0xfff6ea, 0x3a4a6a], [0xff5a8a, 0xff5a8a], [0xf3e2c0, 0x8a6a4a], [0x4f6fa8, 0x2a2a3a], [0xfffaf0, 0xfffaf0]];
    for (let i = 0; i < 5; i++) world.person(cxw - 2.9 - i * 0.95, z1 + 1.15 + (i % 2) * 0.25, Math.PI / 2 + (i % 2 ? 0.3 : -0.2), { top: qcols[i][0], bottom: qcols[i][1], legs: i === 1 || i === 4 ? 'dress' : 'pants', hat: i === 0 ? 'straw' : null });
    for (const s of [-1, 1]) { b.stamp(PROTO.plants[5], cxw + s * 4.3, CURB, z1 + 0.8, s, 1.35); addCircle(cxw + s * 4.3, z1 + 0.8, 0.5, 'pot'); bougainvillea(b, cxw + s * 4.3, CURB + 0.7, z1 + 0.8, 0.9, 0.5, 0.9, 40 + s, { dens: 2 }); }
    P.door = { x: cxw, z: z1 + 0.5 };
    // двор за театром
    void lampAt;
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
