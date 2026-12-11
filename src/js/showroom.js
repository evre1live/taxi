// Автосалон и гараж: отдельные сцены с машиной на подиуме и на подъёмнике.
import * as THREE from 'three';
import { Batch, shade } from './geom.js';
import { makeMain, makeDepth, canvasTex, U } from './gfx.js';
import { CARS, CAR_ORDER, carSolid } from './vehicles.js';
import { PROTO, GN, GL } from './props.js';
import { taxiModel, carMat, paintUniforms, setPaint } from './models.js';

const PI = Math.PI;
function sunsetTex() {
  return canvasTex(256, 400, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h * 0.62); s.addColorStop(0, '#7a6ad0'); s.addColorStop(0.45, '#ff9ab8'); s.addColorStop(1, '#ffd08a'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff0c0'; g.beginPath(); g.arc(w * 0.62, h * 0.5, 34, 0, 7); g.fill();
    g.fillStyle = '#c98ab8'; g.beginPath(); g.moveTo(0, h * 0.62); g.quadraticCurveTo(w * 0.3, h * 0.44, w * 0.62, h * 0.6); g.lineTo(w, h * 0.62); g.fill();
    for (let i = 0; i < 12; i++) { g.fillStyle = ['#ffd9c0', '#ffb0a0', '#fff0d6', '#9fe0c8'][i % 4]; g.fillRect(8 + i * 13, h * 0.6 - 10 - (i * 37 % 22), 10, 12 + (i * 37 % 22)); }
    const sea = g.createLinearGradient(0, h * 0.62, 0, h); sea.addColorStop(0, '#3fb8b0'); sea.addColorStop(1, '#1f7f8a'); g.fillStyle = sea; g.fillRect(0, h * 0.62, w, h * 0.38);
    g.fillStyle = 'rgba(255,240,200,0.5)'; for (let i = 0; i < 14; i++) g.fillRect(w * 0.5 + (i * 53 % 60) - 20, h * 0.65 + i * 9, 30 - i, 3);
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w * 0.2, h * 0.74); g.lineTo(w * 0.2, h * 0.66); g.lineTo(w * 0.26, h * 0.74); g.fill(); g.fillRect(w * 0.17, h * 0.74, 22, 4);
    g.strokeStyle = '#2a4a3a'; g.lineWidth = 7; g.beginPath(); g.moveTo(w * 0.9, h); g.quadraticCurveTo(w * 0.8, h * 0.6, w * 0.86, h * 0.3); g.stroke();
    g.lineWidth = 5; for (let i = 0; i < 7; i++) { const a = -2.9 + i * 0.5; g.beginPath(); g.moveTo(w * 0.86, h * 0.3); g.quadraticCurveTo(w * 0.86 + Math.cos(a) * 40, h * 0.3 + Math.sin(a) * 40 - 10, w * 0.86 + Math.cos(a) * 70, h * 0.3 + Math.sin(a) * 46 + 20); g.stroke(); }
  }, false);
}
function nightTex() {
  return canvasTex(256, 400, (g, w, h) => {
    const s = g.createLinearGradient(0, 0, 0, h * 0.6); s.addColorStop(0, '#1c1a4a'); s.addColorStop(1, '#6a3a8a'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    g.fillStyle = '#3a2a6a'; g.beginPath(); g.moveTo(0, h * 0.6); g.quadraticCurveTo(w * 0.4, h * 0.4, w, h * 0.56); g.lineTo(w, h * 0.6); g.fill();
    for (let i = 0; i < 46; i++) { g.fillStyle = ['#ffd98a', '#ff9ab8', '#fff0d6', '#8fe0ff'][i % 4]; g.fillRect((i * 97) % w, h * 0.47 + (i * 53 % 50), 3, 3); }
    const sea = g.createLinearGradient(0, h * 0.6, 0, h); sea.addColorStop(0, '#2a3a7a'); sea.addColorStop(1, '#151a40'); g.fillStyle = sea; g.fillRect(0, h * 0.6, w, h * 0.4);
    g.fillStyle = 'rgba(255,200,140,0.5)'; for (let i = 0; i < 16; i++) g.fillRect((i * 71) % w, h * 0.63 + i * 8, 16, 2);
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(w * 0.7, h * 0.72); g.lineTo(w * 0.7, h * 0.63); g.lineTo(w * 0.77, h * 0.72); g.fill();
  }, false);
}
function neonPalmTex(glow) {
  return canvasTex(256, 320, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.lineCap = 'round'; g.lineJoin = 'round';
    const path = () => { g.beginPath(); g.moveTo(w * 0.5, h * 0.92); g.quadraticCurveTo(w * 0.42, h * 0.62, w * 0.5, h * 0.4);
      for (let i = 0; i < 7; i++) { const a = -PI + i * PI / 6, r = 92; g.moveTo(w * 0.5, h * 0.4); g.quadraticCurveTo(w * 0.5 + Math.cos(a) * r * 0.6, h * 0.4 + Math.sin(a) * r * 0.75 - 18, w * 0.5 + Math.cos(a) * r, h * 0.4 + Math.sin(a) * r * 0.55 + 34); } };
    if (glow) { g.shadowColor = '#62f0b4'; g.shadowBlur = 26; g.strokeStyle = '#62f0b4'; g.lineWidth = 16; path(); g.stroke(); path(); g.stroke(); }
    else { g.strokeStyle = '#62f0b4'; g.lineWidth = 10; path(); g.stroke(); g.strokeStyle = 'rgba(255,255,255,0.9)'; g.lineWidth = 3.4; path(); g.stroke(); }
  }, false);
}

export class Showroom {
  constructor(engine) {
    this.engine = engine; this.mode = null; this.carId = null; this.part = 'tires'; this.t = 0; this.spin = -0.32;
    this.mat = makeMain(); this.matBack = makeMain({ side: THREE.BackSide }); this.depth = makeDepth();
    this.cam = new THREE.PerspectiveCamera(30, 1, 0.5, 120);
    this.cars = {};
    // машины из кода — запас на случай, если модели из Tripo не загрузились
    for (const id of CAR_ORDER) { const c = CARS[id], s = carSolid(c.kind, { body: c.body, roof: c.roof }, { taxi: true }), S = s.S; this.cars[id] = { geo: s.b.build(), col: c.body, mat: this.mat, matBack: this.matBack, wheels: s.wheels, wr: S.wr, W: S.W, hood: { y: S.hoodF + 0.05, z0: (S.cab ? S.cab[3] : 0.9) + 0.12, z1: S.L1 - 0.14 } }; }
    this.neon = neonPalmTex(false); this.neonGlow = neonPalmTex(true);
    this.buildShop(); this.buildGarage();
  }
  mesh(b, opt = {}) { const m = new THREE.Mesh(b.build(), opt.mat || this.mat); m.castShadow = opt.cast !== false; m.receiveShadow = true; m.customDepthMaterial = this.depth; return m; }
  neonPalm(scene, x, y, z, ry, h) {
    const g = new THREE.PlaneGeometry(h * 0.8, h);
    const a = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.neonGlow, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); a.position.set(x, y, z); a.rotation.y = ry; a.scale.setScalar(1.25); scene.add(a);
    const c = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: this.neon, transparent: true, depthWrite: false, toneMapped: false })); c.position.set(x, y, z); c.rotation.y = ry; c.translateZ(0.02); scene.add(c);
  }
  lights(scene, o) {
    const h = new THREE.HemisphereLight(0xffffff, 0xffffff, PI); h.color.setRGB(...o.sky); h.groundColor.setRGB(...o.ground); scene.add(h);
    const d = new THREE.DirectionalLight(0xffffff, PI); d.color.setRGB(...o.key); d.position.set(...o.pos); d.castShadow = true; d.shadow.mapSize.set(2048, 2048);
    const sc = d.shadow.camera; sc.left = -9; sc.right = 9; sc.top = 9; sc.bottom = -9; sc.near = 1; sc.far = 50; d.shadow.bias = -0.0006; d.shadow.normalBias = 0.04; d.shadow.radius = 3; scene.add(d);
    const f = new THREE.DirectionalLight(0xffffff, PI); f.color.setRGB(...o.fill); f.position.set(...o.fpos); scene.add(f);
    scene.userData.sunW = new THREE.Vector3(...o.pos).normalize(); // откуда светит главная лампа — для блика на лаке (этап 13)
  }
  buildShop() {
    const sc = this.shop = new THREE.Scene(); sc.background = new THREE.Color(0xf7b8a0);
    this.lights(sc, { sky: [0.62, 0.5, 0.52], ground: [0.6, 0.42, 0.36], key: [0.62, 0.55, 0.42], pos: [3, 12, 10], fill: [0.2, 0.14, 0.2], fpos: [-8, 4, 2] });
    const b = new Batch(), wall = 0xffa9a0, wall2 = 0xf79088, cream = 0xfff0d6, gold = 0xf2d27a;
    // подиум с огоньками по краю
    const PR = 3.45;
    b.cyl(0, 0, 0, PR + 0.12, PR + 0.12, 0.1, 44, gold); b.cyl(0, 0.1, 0, PR, PR, 0.2, 44, 0xffe9b0, { g: GN(0.5), cap: false }); b.cyl(0, 0.3, 0, PR + 0.08, PR + 0.08, 0.08, 44, gold, { top: 0xfff0dc });
    for (let i = 0; i < 36; i++) { const a = i / 36 * PI * 2; b.ball(Math.cos(a) * (PR + 0.03), 0.2, Math.sin(a) * (PR + 0.03), 0.06, 0.06, 0.06, 0xfff6d0, { ws: 5, hs: 3, g: GN(1) }); }
    // дуга стены за машиной: арки с видом на закат, пилястры, бра
    const R = 11.5, A0 = 0.678, DA = 0.34, SWd = 4.02;
    const at = (al, r = R) => [-Math.sin(al) * r, -Math.cos(al) * r];
    this.winMat = new THREE.MeshBasicMaterial({ map: sunsetTex(), toneMapped: false });
    for (let i = -4; i <= 4; i++) {
      const al = A0 + i * DA, [x, z] = at(al), neon = i === -1;
      b.at(x, 0, z, al);
      b.box(0, 0, 0, SWd, 7.6, 0.5, wall, { f: 63 });
      b.box(-SWd / 2, 0, 0.25, 0.62, 7.6, 0.56, cream, { f: 63 }); b.box(-SWd / 2, 0, 0.3, 0.8, 0.5, 0.7, gold, { f: 63 }); b.box(-SWd / 2, 5.5, 0.3, 0.8, 0.3, 0.7, gold, { f: 63 });
      b.box(0, 5.9, 0.3, SWd, 0.36, 0.4, cream, { f: 63 }); b.box(0, 0, 0.3, SWd, 0.55, 0.3, gold, { f: 63 });
      b.box(-SWd / 2, 3.0, 0.56, 0.2, 0.9, 0.2, gold, { f: 63 }); b.box(-SWd / 2, 3.15, 0.68, 0.28, 0.62, 0.16, 0xfff0c0, { f: 63, g: GN(1) });
      // арка
      const n = 12, arc = [], hw = 1.25, y0 = 0.9, y1 = 3.7;
      for (let k = 0; k <= n; k++) { const t = PI * k / n; arc.push([Math.cos(t) * hw, y1 + Math.sin(t) * 1.05, 0.32]); }
      b.tube(arc, 0.11, 5, cream); b.box(-hw, y0, 0.32, 0.2, y1 - y0, 0.2, cream, { f: 63 }); b.box(hw, y0, 0.32, 0.2, y1 - y0, 0.2, cream, { f: 63 }); b.box(0, y0 - 0.16, 0.36, hw * 2 + 0.6, 0.18, 0.3, cream, { f: 63 });
      if (neon) { b.box(0, y0, 0.27, hw * 2, y1 - y0 + 0.2, 0.04, 0x8a3a5a, { f: 16 }); for (let k = 0; k < n; k++) { const t0 = PI * k / n, t1 = PI * (k + 1) / n; b.tri([0, y1, 0.29], [Math.cos(t0) * hw, y1 + Math.sin(t0) * 1.05, 0.29], [Math.cos(t1) * hw, y1 + Math.sin(t1) * 1.05, 0.29], 0x8a3a5a); } }
      else { for (const yy of [1.9, 2.85]) b.box(0, yy, 0.3, hw * 2, 0.07, 0.07, cream, { f: 63 }); b.box(0, y0, 0.3, 0.07, y1 - y0 + 1.0, 0.07, cream, { f: 63 }); }
      b.pop();
      if (!neon) { const m = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, 4.0), this.winMat); m.position.set(x, 2.9, z); m.rotation.y = al; m.translateZ(0.26); sc.add(m); b.at(x, 0, z, al); b.box(0, y1 + 1.05, 0.262, hw * 2 + 0.4, 0.3, 0.02, wall, { f: 16 }); for (const sgn of [-1, 1]) { for (let k = 0; k < 6; k++) { const t0 = PI / 2 * k / 6, t1 = PI / 2 * (k + 1) / 6; const P = [sgn * hw, y1 + 1.2, 0.3], A = [sgn * Math.cos(t0) * hw, y1 + Math.sin(t0) * 1.05, 0.3], B = [sgn * Math.cos(t1) * hw, y1 + Math.sin(t1) * 1.05, 0.3]; if (sgn > 0) b.tri(P, B, A, wall); else b.tri(P, A, B, wall); } } b.pop(); }
      else this.neonPalm(sc, x + Math.sin(al) * 0.34, 2.9, z + Math.cos(al) * 0.34, al, 3.4);
    }
    void wall2;
    // пальмы в вазах и цветы
    for (const [k, r, pk] of [[-2.5, 9.6, 0], [1.5, 9.6, 1], [3.6, 8.2, 0], [-3.7, 8.4, 1]]) { const [x, z] = at(A0 + k * DA, r); b.cyl(x, 0, z, 0.42, 0.62, 1.0, 12, 0x7fd0b4, { top: 0x4a3a2c }); b.cyl(x, 1.0, z, 0.68, 0.68, 0.1, 12, gold, { top: 0x4a3a2c }); b.stamp(PROTO.palmSmall[pk], x, 1.0, z, k * 2, 1.05); }
    for (const [k, r] of [[-1.55, 6.3], [2.35, 6.0]]) { const [x, z] = at(A0 + k * DA * 2, r); b.cyl(x, 0, z, 0.45, 0.6, 0.75, 10, 0x7fd0b4, { top: 0x4a3a2c }); b.cyl(x, 0.75, z, 0.64, 0.64, 0.08, 10, gold, { top: 0x4a3a2c }); for (let i = 0; i < 9; i++) b.ball(x + Math.cos(i * 2.4) * 0.42, 1.05 + (i % 3) * 0.24, z + Math.sin(i * 2.4) * 0.42, 0.38, 0.34, 0.38, i % 3 ? 0xff3f9a : 0x4fa64a, { ws: 6, hs: 4 }); }
    sc.add(this.mesh(b));
    // пол: терраццо, полупрозрачный — под ним отражение
    const ft = canvasTex(512, 512, (g, w) => { g.fillStyle = '#ffe0bc'; g.fillRect(0, 0, w, w); for (let i = 0; i < 900; i++) { g.fillStyle = ['#ffb8a0', '#fff6e6', '#f2c890', '#9fe0c8', '#f0a0b0'][i % 5]; const x = (i * 193) % w, y = (i * 389) % w; g.beginPath(); g.ellipse(x, y, 3 + i % 5, 2 + i % 3, i, 0, 7); g.fill(); } g.strokeStyle = 'rgba(200,140,110,0.5)'; g.lineWidth = 2; g.strokeRect(0, 0, w, w); });
    ft.repeat.set(12, 12);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(70, 70).rotateX(-PI / 2), new THREE.MeshLambertMaterial({ map: ft, transparent: true, opacity: 0.74 })); floor.receiveShadow = true; floor.renderOrder = 2; sc.add(floor);
    // машина, отражение и соседи по залу
    this.shopCar = new THREE.Group(); sc.add(this.shopCar); this.shopMirror = new THREE.Group(); this.shopMirror.scale.y = -1; sc.add(this.shopMirror);
    const pm = new Batch(); pm.cyl(0, 0, 0, PR + 0.12, PR + 0.12, 0.38, 44, gold, { cap: false }); this.shopMirror.add(new THREE.Mesh(pm.build(), this.matBack));
    this.extras = {};
    for (const [id, k, r, ry] of [['palma', 2.75, 8.6, 2.3], ['costa', -3.05, 8.8, -0.4], ['marina', 2.75, 8.6, 2.3]]) { const [x, z] = at(A0 + k * DA, r); const m = new THREE.Mesh(this.cars[id].geo, this.cars[id].mat); m.position.set(x, 0, z); m.rotation.y = ry; m.castShadow = true; sc.add(m); this.extras[id] = m; }
  }
  buildGarage() {
    const sc = this.gar = new THREE.Scene(); sc.background = new THREE.Color(0x2a1830);
    this.lights(sc, { sky: [0.34, 0.24, 0.42], ground: [0.3, 0.18, 0.24], key: [0.7, 0.56, 0.36], pos: [3, 12, 6], fill: [0.1, 0.22, 0.2], fpos: [8, 3, 6] });
    const b = new Batch(), wall = 0xe07a62, green = 0x5fa08a, dark = 0x3a2c3a, ZW = -7.4;
    // пол
    const ft = canvasTex(256, 256, (g, w) => { g.fillStyle = '#6a5868'; g.fillRect(0, 0, w, w); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const v = 108 + ((i * 7 + j * 13) % 5) * 5; g.fillStyle = `rgb(${v + 18},${v - 8},${v + 14})`; g.fillRect(i * 64 + 1.5, j * 64 + 1.5, 61, 61); } for (let i = 0; i < 500; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,0.08)' : 'rgba(255,255,255,0.06)'; g.fillRect((i * 97) % w, (i * 57) % w, 2, 2); } });
    ft.repeat.set(12, 12);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(56, 56).rotateX(-PI / 2), new THREE.MeshLambertMaterial({ map: ft })); floor.receiveShadow = true; sc.add(floor);
    // стены, цоколь, колонны и фермы
    b.box(0, 0, ZW, 44, 9, 0.5, wall, { f: 63 }); b.box(-15.5, 0, 0, 0.5, 9, 18, shade(wall, 0.9), { f: 63 });
    b.box(0, 0, ZW + 0.3, 44, 0.95, 0.3, 0x8a4a4a, { f: 63 });
    for (const x of [-13.2, -7.9, -2.9, 2.1, 7.1]) b.box(x, 0, ZW + 0.4, 0.42, 9, 0.42, green, { f: 63 });
    b.box(0, 5.6, ZW + 0.8, 44, 0.34, 0.34, green, { f: 63 }); b.box(0, 6.6, ZW + 0.8, 44, 0.28, 0.28, green, { f: 63 });
    for (let x = -15; x < 9; x += 1.5) b.tube([[x, 5.75, ZW + 0.8], [x + 0.75, 6.65, ZW + 0.8], [x + 1.5, 5.75, ZW + 0.8]], 0.06, 4, green);
    // окна с ночной бухтой
    const wm = new THREE.MeshBasicMaterial({ map: nightTex(), toneMapped: false });
    for (const x of [-5.4, 4.6]) {
      const hw = 2.0, y0 = 1.35, y1 = 4.0;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(hw * 2, 4.2), wm); m.position.set(x, 3.3, ZW + 0.27); sc.add(m);
      const n = 12, arc = []; for (let k = 0; k <= n; k++) { const t = PI * k / n; arc.push([x + Math.cos(t) * hw, y1 + Math.sin(t) * 1.25, ZW + 0.35]); } b.tube(arc, 0.13, 5, green);
      b.box(x - hw, y0, ZW + 0.35, 0.24, y1 - y0, 0.24, green, { f: 63 }); b.box(x + hw, y0, ZW + 0.35, 0.24, y1 - y0, 0.24, green, { f: 63 }); b.box(x, y0 - 0.14, ZW + 0.4, hw * 2 + 0.6, 0.24, 0.4, green, { f: 63 });
      b.box(x, y0, ZW + 0.35, 0.12, y1 - y0 + 1.2, 0.12, green, { f: 63 }); for (const yy of [2.25, 3.15, 4.0]) b.box(x, yy, ZW + 0.35, hw * 2, 0.12, 0.12, green, { f: 63 });
      for (const sgn of [-1, 1]) for (let k = 0; k < 6; k++) { const t0 = PI / 2 * k / 6, t1 = PI / 2 * (k + 1) / 6; const P = [x + sgn * hw, y1 + 1.4, ZW + 0.3], A = [x + sgn * Math.cos(t0) * hw, y1 + Math.sin(t0) * 1.25, ZW + 0.3], B = [x + sgn * Math.cos(t1) * hw, y1 + Math.sin(t1) * 1.25, ZW + 0.3]; if (sgn > 0) b.tri(P, B, A, wall); else b.tri(P, A, B, wall); }
      b.box(x, y1 + 1.25, ZW + 0.29, hw * 2 + 0.5, 0.3, 0.02, wall, { f: 16 });
    }
    // доска с инструментами и верстак
    const TX = -10.5;
    b.box(TX, 2.3, ZW + 0.35, 4.4, 2.0, 0.12, dark, { f: 63 });
    for (let i = 0; i < 7; i++) { const h = 0.9 + (i % 3) * 0.16; b.box(TX - 1.8 + i * 0.34, 2.85, ZW + 0.44, 0.1, h, 0.05, 0xcfd6da, { f: 63 }); b.box(TX - 1.8 + i * 0.34, 2.85 + h, ZW + 0.44, 0.2, 0.16, 0.05, 0xcfd6da, { f: 63 }); }
    for (let i = 0; i < 4; i++) { b.box(TX + 0.9 + i * 0.36, 3.0, ZW + 0.44, 0.07, 0.7, 0.05, 0xcfd6da, { f: 63 }); b.box(TX + 0.9 + i * 0.36, 2.6, ZW + 0.44, 0.14, 0.4, 0.07, 0xe8452f, { f: 63 }); }
    b.box(TX + 1.4, 3.95, ZW + 0.44, 1.2, 0.1, 0.05, 0xcfd6da, { f: 63 });
    b.box(TX, 0, ZW + 1.0, 5.0, 1.25, 1.4, 0x6fb7a0, { top: 0xc98a5a });
    for (let i = 0; i < 3; i++) { b.box(TX - 1.64 + i * 1.64, 0.2, ZW + 1.71, 1.44, 0.4, 0.02, 0x5fa08a, { f: 16 }); b.box(TX - 1.64 + i * 1.64, 0.7, ZW + 1.71, 1.44, 0.4, 0.02, 0x5fa08a, { f: 16 }); b.box(TX - 1.64 + i * 1.64, 0.36, ZW + 1.74, 0.4, 0.06, 0.04, 0xcfd6da, { f: 63 }); b.box(TX - 1.64 + i * 1.64, 0.86, ZW + 1.74, 0.4, 0.06, 0.04, 0xcfd6da, { f: 63 }); }
    b.box(TX - 1.3, 1.25, ZW + 1.1, 0.5, 0.4, 0.4, 0x5a7aa0); b.box(TX - 1.3, 1.65, ZW + 1.1, 0.7, 0.14, 0.2, 0x8c949a); b.cyl(TX, 1.25, ZW + 0.9, 0.2, 0.2, 0.5, 8, 0xcfd6da, { top: 0xe8452f }); b.cyl(TX + 0.5, 1.25, ZW + 1.1, 0.16, 0.16, 0.36, 8, 0xe8452f); b.box(TX + 1.5, 1.25, ZW + 1.1, 0.8, 0.12, 0.5, 0xfff0d6);
    // неоновая пальма, шашечки и шланг
    const NX = -0.6;
    for (let i = 0; i < 9; i++) for (let r = 0; r < 2; r++) b.box(NX - 1.6 + i * 0.4, 1.5 + r * 0.4, ZW + 0.28, 0.4, 0.4, 0.02, (i + r) % 2 ? 0xfff0d6 : dark, { f: 16 });
    { const hx = 1.35; b.geo(new THREE.TorusGeometry(0.62, 0.13, 6, 18), 0xff8a3a, { m: new THREE.Matrix4().makeTranslation(hx, 3.1, ZW + 0.5) }); b.geo(new THREE.TorusGeometry(0.38, 0.12, 6, 14), 0xff8a3a, { m: new THREE.Matrix4().makeTranslation(hx, 3.1, ZW + 0.58) }); b.box(hx, 3.7, ZW + 0.4, 0.4, 0.5, 0.3, dark, { f: 63 }); b.tube([[hx, 2.5, ZW + 0.5], [hx + 0.1, 1.6, ZW + 0.6], [hx - 0.2, 1.1, ZW + 0.6]], 0.07, 5, 0xff8a3a); }
    b.box(-2.9, 3.6, ZW + 0.66, 0.34, 0.8, 0.26, 0xf2d27a, { f: 63 }); b.box(-2.9, 3.7, ZW + 0.82, 0.26, 0.56, 0.06, 0xfff0c0, { f: 63, g: GN(1) });
    // лампы над подъёмником
    for (const [x, z] of [[-2.4, 1.6], [1.5, -2.4]]) { const y = 4.75; b.cyl(x, y + 0.6, z, 0.03, 0.03, 4, 4, dark); b.cyl(x, y, z, 1.0, 0.24, 0.62, 16, 0x4a4250, { cap: true }); b.cyl(x, y - 0.02, z, 0.92, 0.92, 0.03, 16, 0xfff0c0, { g: GN(1) }); const cone = new THREE.Mesh(new THREE.ConeGeometry(3.6, y, 20, 1, true).translate(0, -y / 2, 0), new THREE.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })); cone.position.set(x, y, z); sc.add(cone); }
    // подъёмник
    const lift = 1.28;
    b.box(0, 0, 0, 2.6, 0.12, 5.4, 0x4a3d4d); b.box(0, lift, 0, 2.3, 0.14, 5.2, 0x8a7a8a, { top: 0x9a8a9a, f: 63 });
    for (const s of [-1, 1]) { b.box(s * 1.05, 0.12, 0, 0.16, 0.14, 5.2, 0x6a5a6a); for (const k of [-1, 1]) { b.at(s * 1.05, 0.7, 0, 0); b.push(new THREE.Matrix4().makeRotationX(k * 0.43)); b.box(0, -0.07, 0, 0.13, 0.14, 2.75, 0x55495a, { f: 63 }); b.pop(); b.pop(); } b.cyl(s * 1.05, 0.62, 0, 0.12, 0.12, 0.2, 8, 0xcfd6da); }
    for (let i = 0; i < 10; i++) for (const s of [-1, 1]) b.box(s * 1.22, lift - 0.02, -2.4 + i * 0.53, 0.14, 0.17, 0.27, i % 2 ? 0xf2c230 : dark, { f: 63 });
    for (const [x0, z0, x1, z1] of [[-2.5, 3.5, 2.5, 3.5], [-2.5, -3.5, 2.5, -3.5], [-2.5, -3.5, -2.5, 3.5], [2.5, -3.5, 2.5, 3.5]]) { const n = Math.round(Math.hypot(x1 - x0, z1 - z0) / 0.5); for (let i = 0; i < n; i++) if (i % 2 === 0) b.box(x0 + (x1 - x0) * (i + 0.5) / n, 0.005, z0 + (z1 - z0) * (i + 0.5) / n, x1 === x0 ? 0.14 : 0.5, 0.012, z1 === z0 ? 0.14 : 0.5, 0xf2c230, { f: 4 }); }
    // тележка с инструментом
    { const cx = 3.35, cz = 0.5; b.box(cx, 0.2, cz, 1.5, 1.2, 0.9, 0x4a3a4a, { top: 0xcfd6da }); for (let i = 0; i < 4; i++) { b.box(cx, 0.28 + i * 0.28, cz + 0.46, 1.36, 0.22, 0.02, 0x5a4a5a, { f: 16 }); b.box(cx, 0.37 + i * 0.28, cz + 0.48, 0.5, 0.05, 0.03, 0xcfd6da, { f: 63 }); } for (let i = 0; i < 6; i++) b.cyl(cx - 0.5 + i * 0.2, 1.4, cz - 0.1, 0.06, 0.06, 0.12, 6, 0xcfd6da); b.cyl(cx + 0.5, 1.4, cz + 0.1, 0.16, 0.16, 0.34, 8, 0xe8452f, { top: 0xcfd6da }); b.box(cx, 1.42, cz + 0.25, 0.7, 0.03, 0.3, 0xffb0a0); for (const [x, z] of [[-0.65, -0.35], [0.65, -0.35], [-0.65, 0.35], [0.65, 0.35]]) b.cyl(cx + x, 0, cz + z, 0.1, 0.1, 0.2, 6, dark); }
    sc.add(this.mesh(b));
    this.neonPalm(sc, NX, 4.0, ZW + 0.3, 0, 2.9);
    this.garCar = new THREE.Group(); this.garCar.position.y = lift + 0.14; this.garCar.rotation.y = 0; sc.add(this.garCar);
    // подсветка выбранной детали
    this.hl = new THREE.Group(); this.garCar.add(this.hl);
    this.hlMat = new THREE.MeshBasicMaterial({ color: 0x62eeae, toneMapped: false, transparent: true, opacity: 0.95 });
    this.hlGlow = new THREE.MeshBasicMaterial({ color: 0x62eeae, toneMapped: false, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false });
  }
  // подставляет загруженные модели из Tripo; true — если что-то изменилось
  useModels() {
    let ch = false;
    for (const id of CAR_ORDER) {
      const tm = taxiModel(id), c = this.cars[id];
      if (!tm || c.model === tm.id) continue;
      const me = tm.meta;
      const pu = paintUniforms(me); // краска и диски: у каждой машины салона свои (версии одного кузова красятся по-разному)
      this.cars[id] = { model: tm.id, geo: tm.geo, paintU: pu, mat: carMat(tm.tex, {}, null, -1, null, null, pu), matBack: carMat(tm.tex, { side: THREE.BackSide }, null, -1, null, null, pu), wheels: me.wheels, wr: me.wr, W: me.W, hood: { y: me.hood.y + 0.05, z0: me.hood.z0 + 0.1, z1: me.hood.z1 } };
      if (this.extras && this.extras[id]) { this.extras[id].geometry = tm.geo; this.extras[id].material = tm.mat; }
      if (this.lookOf) { const L = this.lookOf(id); setPaint(pu, L.body, L.rim); }
      ch = true;
    }
    if (ch && this.carId) this.setCar(this.carId);
    return ch;
  }
  // грязь показанной машины (этап 11.11): в детейлинге видно, что мыть
  setDirt(id, d) { const c = this.cars[id]; if (c && c.paintU) c.paintU.uDirt.value.x = d; }
  // краска и диски показанной машины: цвета или null; без цветов — как сохранено (lookOf задаёт main.js)
  setLook(id, body, rim) {
    const c = this.cars[id]; if (!c) return; if (body === undefined && this.lookOf) { const L = this.lookOf(id); body = L.body; rim = L.rim; }
    if (c.paintU) { setPaint(c.paintU, body, rim); return; }
    // машина из кода (модели не пришли): цвет запечён в вершинах — кузов собираем заново
    const q = CARS[id], col = body == null ? q.body : body; if (c.col === col) return;
    c.geo.dispose(); c.geo = carSolid(q.kind, { body: col, roof: q.roof }, { taxi: true }).b.build(); c.col = col;
    if (this.carId === id) for (const m of [this.shopCar.children[0], this.garCar.children.find(ch => ch !== this.hl), this.mcar]) if (m && m.isMesh) m.geometry = c.geo;
  }
  setCar(id) {
    this.carId = id; const c = this.cars[id]; this.setLook(id); this.envDirty = true; // другие машины в зале сменились — отражения переснять
    for (const g of [this.shopCar, this.garCar]) { for (const ch of [...g.children]) if (ch !== this.hl) g.remove(ch); const m = new THREE.Mesh(c.geo, c.mat); m.castShadow = true; m.receiveShadow = true; g.add(m); }
    this.shopCar.position.y = 0.38;
    if (this.extras) { this.extras.palma.visible = id !== 'palma'; this.extras.marina.visible = id === 'palma'; this.extras.costa.visible = id !== 'costa'; }
    for (const ch of [...this.shopMirror.children].slice(1)) this.shopMirror.remove(ch);
    const mm = new THREE.Mesh(c.geo, c.matBack); mm.position.y = 0.38; this.mcar = mm; this.shopMirror.add(mm);
    this.setPart(this.part);
  }
  setPart(key) {
    this.part = key; const hl = this.hl; for (const ch of [...hl.children]) { hl.remove(ch); ch.geometry.dispose(); }
    const c = this.cars[this.carId]; if (!c || key === 'repair' || key === 'look') return; // у ремонта и покраски подсвечивать нечего: машину видно целиком
    // деталь подсвечивается мятным контуром и мягким ореолом
    const add = (g, glow, x, y, z, rx = 0, ry = 0) => { for (const [geo, mat] of [[g, this.hlMat], [glow, this.hlGlow]]) { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, 0); hl.add(m); } };
    if (key === 'tires' || key === 'brakes') { const r = key === 'tires' ? c.wr + 0.07 : c.wr * 0.56; for (const w of c.wheels) add(new THREE.TorusGeometry(r, 0.04, 8, 28), new THREE.TorusGeometry(r, 0.1, 8, 28), w[0] + Math.sign(w[0]) * 0.14, w[1], w[2], 0, PI / 2); }
    else if (key === 'engine') {
      const z0 = c.hood.z0, z1 = c.hood.z1, w = c.W / 2 - 0.14, y = c.hood.y, r = 0.16;
      const pts = []; for (const [cx, cz, a0] of [[w - r, z1 - r, 0], [-(w - r), z1 - r, PI / 2], [-(w - r), z0 + r, PI], [w - r, z0 + r, PI * 1.5]]) for (let k = 0; k <= 4; k++) { const a = a0 + k / 4 * PI / 2; pts.push(new THREE.Vector3(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r)); }
      const curve = new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.01);
      add(new THREE.TubeGeometry(curve, 64, 0.035, 6, true), new THREE.TubeGeometry(curve, 64, 0.09, 6, true), 0, 0, 0);
    } else { for (const w of c.wheels) for (let i = 0; i < 4; i++) add(new THREE.TorusGeometry(0.13, 0.03, 6, 14), new THREE.TorusGeometry(0.13, 0.07, 6, 14), w[0] - Math.sign(w[0]) * 0.02, w[1] + 0.3 + i * 0.1, w[2], PI / 2, 0); }
  }
  show(mode, id) { this.mode = mode; this.setCar(id); this.t = 0; this.spin = -0.32; this.envDirty = true; }
  update(dt) {
    this.t += dt;
    if (this.mode === 'shop') { this.spin += dt * 0.2; this.shopCar.rotation.y = this.spin; if (this.mcar) this.mcar.rotation.y = this.spin; }
    else { const k = 0.72 + Math.sin(this.t * 4) * 0.28; this.hlMat.opacity = 0.55 + k * 0.45; this.hlGlow.opacity = 0.15 + k * 0.2; }
  }
  render() {
    const e = this.engine, w = e.width, h = e.height, port = h > w, cam = this.cam;
    cam.aspect = w / h;
    if (this.mode === 'shop') { cam.fov = port ? 44 : 30; const d = port ? 1.3 : 1; cam.position.set(6.6 * d, 2.15 * d, 8.2 * d); cam.lookAt(0, 1.2, 0); cam.setViewOffset(w, h, port ? 0 : -w * 0.135, port ? h * 0.2 : h * 0.07, w, h); }
    else { cam.fov = port ? 46 : 31; const d = port ? 1.3 : 1; cam.position.set(8.2 * d, 4.2 * d, 9.6 * d); cam.lookAt(0, 2.0, 0); cam.setViewOffset(w, h, port ? 0 : w * 0.02, port ? h * 0.2 : h * 0.03, w, h); }
    cam.updateProjectionMatrix();
    const n = U.uNight.value, lk = U.uLmK.value; U.uNight.value = this.mode === 'shop' ? 0.35 : 1; U.uLmK.value = 0; // свет фонарей города сюда не доходит
    e.viewport = null; e.renderer.setScissorTest(false); e.renderer.setViewport(0, 0, w, h); e.renderer.shadowMap.needsUpdate = true;
    // отражения на машине (этап 13): панорама самого зала — снимается при входе и смене машины; блик — от главной лампы зала
    const shop = this.mode === 'shop', sc = shop ? this.shop : this.gar, env = e.env;
    if (this.envDirty) { this.envDirty = false; this.envTex = env.snapshot(sc, 0, (shop ? this.shopCar : this.garCar).position.y + 1.0, 0, shop ? [this.shopCar, this.shopMirror] : [this.garCar]); e.renderer.shadowMap.needsUpdate = true; }
    const uE = U.uEnv.value; _sun.copy(U.uSunW.value);
    if (this.envTex) { U.uEnv.value = this.envTex; U.uEnvK.value.set(1, 1, 0, 0); U.uSunW.value.copy(sc.userData.sunW); }
    e.render(sc, cam);
    U.uEnv.value = uE; U.uEnvK.value.copy(env.K); U.uSunW.value.copy(_sun);
    U.uNight.value = n; U.uLmK.value = lk;
  }
  // миниатюры машин для карточек магазина
  thumbs() {
    const r = this.engine.renderer, W = 400, H = 208, out = {};
    const rt = new THREE.WebGLRenderTarget(W, H, { samples: 4 });
    const sc = new THREE.Scene(); const hm = new THREE.HemisphereLight(0xffffff, 0xffffff, PI); hm.color.setRGB(0.6, 0.52, 0.56); hm.groundColor.setRGB(0.5, 0.36, 0.34); sc.add(hm);
    const d = new THREE.DirectionalLight(0xffffff, PI); d.color.setRGB(0.6, 0.55, 0.42); d.position.set(-4, 8, 6); sc.add(d);
    const cam = new THREE.PerspectiveCamera(20.5, W / H, 0.5, 50); cam.position.set(6.2, 3.1, 7.4); cam.lookAt(0, 0.66, 0);
    const buf = new Uint8Array(W * H * 4), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const g = cv.getContext('2d'), img = g.createImageData(W, H);
    const prev = r.getRenderTarget(), col = new THREE.Color(); r.getClearColor(col); const al = r.getClearAlpha();
    const n = U.uNight.value, lk = U.uLmK.value, ek = U.uEnvK.value.x; U.uNight.value = 0.2; U.uLmK.value = 0; U.uEnvK.value.x = 0; // карточки — без отражений: они не должны зависеть от места и времени суток
    for (const id of CAR_ORDER) {
      const m = new THREE.Mesh(this.cars[id].geo, this.cars[id].mat); m.rotation.y = -0.42; sc.add(m);
      r.setRenderTarget(rt); r.setClearColor(0x000000, 0); r.clear(); r.render(sc, cam); r.readRenderTargetPixels(rt, 0, 0, W, H, buf); sc.remove(m);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const s = ((H - 1 - y) * W + x) * 4, t = (y * W + x) * 4, a = buf[s + 3] / 255; for (let k = 0; k < 3; k++) { const lin = a > 0 ? buf[s + k] / 255 / a : 0; img.data[t + k] = Math.min(255, Math.pow(Math.min(1, lin), 1 / 2.2) * 255); } img.data[t + 3] = buf[s + 3]; }
      g.putImageData(img, 0, 0); out[id] = cv.toDataURL('image/png');
    }
    U.uNight.value = n; U.uLmK.value = lk; U.uEnvK.value.x = ek; r.setRenderTarget(prev); r.setClearColor(col, al); rt.dispose();
    return out;
  }
}
const _sun = new THREE.Vector3();
void GL;
