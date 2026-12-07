// Новый год в Пальма-Бэй (этап 11.2). Праздник идёт с 1 декабря по 10 января по дате устройства
// (?ny=1 — включить в любой день, ?ny=0 — выключить): ёлка у мэрии вместо фонтана, гирлянды на пальмах,
// салют над морем по ночам, новогодняя ночь у ёлки (бьют куранты, салют над площадью, заказы к ёлке и обратно),
// Дед Мороз и Снегурочка у ёлки и среди пассажиров.
import * as THREE from 'three';
import { U, TEX, addKeepA } from './gfx.js';
import { rng, shade } from './geom.js';
import { CURB, WATER_Y, isLand, onHwy, addCircle } from './map.js';
import { halo, pool } from './props.js';

export function nySeason(d = new Date()) { const m = d.getMonth(); return m === 11 || (m === 0 && d.getDate() <= 10); }
// on — праздник идёт; year — какой год встречаем; tree — ёлка (ставит nyTree при стройке города)
export const NY = { on: false, year: 0, tree: null, season: nySeason };
{
  let q = null; try { q = new URLSearchParams(location.search).get('ny'); } catch (e) { q = null; }
  const d = new Date(); NY.on = q === '1' ? true : q === '0' ? false : nySeason(d); NY.year = d.getFullYear() + (d.getMonth() === 11 ? 1 : 0);
}

// облик Деда Мороза и Снегурочки (people.js: шапка 'santa' — колпак с белой опушкой, beard — борода)
export const SANTA_LOOK = { cast: 'suit', legs: 'pants', top: 0xd02a32, bottom: 0xd02a32, hat: 'santa', hatCol: 0xd02a32, beard: true, hair: 0xf2f0ec, skin: 0xf2c9a8, glasses: false, bagCol: 0xe8b040, hairLong: false, sleeves: true, h: 1.05 }; // мешок-подарок — чемодан пассажира (bag)
export const SNOW_LOOK = { cast: 'lady', legs: 'dress', top: 0x8fd0ff, bottom: 0x8fd0ff, hat: 'santa', hatCol: 0x8fd0ff, hair: 0xe8d090, skin: 0xf2c9a8, glasses: false, bag: null, hairLong: true, sleeves: true, h: 0.98 };

const MULTI = [0xff3a4a, 0x3aff7a, 0x3a8aff, 0xffd23a, 0xff6ad8];

// ---------- ёлка у мэрии ----------
// world — город, (x, z) — середина площади (там стоял фонтан). Всё неподвижное — в общей геометрии квартала:
// клумба со «снегом», ярусы-конусы, шары (вечером светятся), звезда, подарки. Гирлянда-спираль — живая (Garlands).
const TIERS = [[1.15, 3.15, 2.9], [2.95, 2.7, 2.7], [4.6, 2.25, 2.5], [6.1, 1.8, 2.3], [7.45, 1.35, 2.1], [8.65, 0.9, 1.9]]; // [низ над клумбой, радиус, высота]
export function nyTree(world, x, z) {
  const ch = world.at(x, z), b = ch.main, y0 = CURB, stone = 0xffe2cc, R = rng(2027);
  const yb = y0 + 0.5; // верх клумбы
  b.cyl(x, y0, z, 3.75, 3.7, 0.5, 20, stone, { top: shade(stone, 1.04) });
  b.disc(x, yb + 0.012, z, 3.42, 20, 0xf4f8ff); // искусственный снег
  for (let i = 0; i < 9; i++) { const a = R() * 6.283, r = 1.2 + R() * 1.9; b.ball(x + Math.cos(a) * r, yb + 0.02, z + Math.sin(a) * r, 0.42 + R() * 0.3, 0.12, 0.34 + R() * 0.25, 0xffffff, { ws: 6, hs: 3 }); } // сугробы
  b.cyl(x, yb, z, 0.36, 0.28, 1.25, 8, 0x7a4a2a);
  const green = [0x1d7448, 0x238453, 0x1b6e44, 0x268a58, 0x1f7a4c, 0x2a9460];
  TIERS.forEach(([ty, r, h], i) => {
    b.cyl(x, yb + ty, z, r, 0.02, h, 12, green[i], { flat: true, bot: true });
    b.cyl(x, yb + ty - 0.02, z, r + 0.06, r - 0.32, 0.2, 12, 0xf6f8ff, { flat: true, cap: false }); // снег на кончиках веток
  });
  const top = yb + TIERS[5][0] + TIERS[5][2];
  // шары: по кругу у нижнего края каждого яруса, цвета вперемешку; вечером светятся (GL)
  const BALL = [0xe8283a, 0xffc93a, 0x3a8cff, 0xff6ad0, 0xf2f4ff, 0x9a5aff];
  TIERS.forEach(([ty, r, h], i) => {
    const n = Math.max(4, Math.round(r * 3.1)), y = yb + ty + h * 0.16, rr = r * 0.84 + 0.04, br = 0.2 + r * 0.03;
    for (let k = 0; k < n; k++) { const a = (k + i * 0.5) / n * 6.283; b.ball(x + Math.cos(a) * rr, y, z + Math.sin(a) * rr, br, br, br, BALL[(k + i * 2) % BALL.length], { ws: 7, hs: 5, g: 0.42 }); }
  });
  // звезда: две пятиконечные крест-накрест, видна со всех сторон
  const sy = top + 0.55, so = 0.95, si = 0.4, th = 0.12, gold = 0xffcf40;
  for (const ax of [0, Math.PI / 2]) {
    const c = Math.cos(ax), s = Math.sin(ax), P = (u, v, w) => [x + u * c - w * s, sy + v, z + u * s + w * c], pts = [];
    for (let i = 0; i < 10; i++) { const a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? si : so; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
    for (let i = 0; i < 10; i++) {
      const p = pts[i], q = pts[(i + 1) % 10];
      b.tri(P(0, 0, th), P(p[0], p[1], th * 0.3), P(q[0], q[1], th * 0.3), gold, 0.95);
      b.tri(P(0, 0, -th), P(q[0], q[1], -th * 0.3), P(p[0], p[1], -th * 0.3), gold, 0.95);
      b.quad(P(p[0], p[1], th * 0.3), P(p[0], p[1], -th * 0.3), P(q[0], q[1], -th * 0.3), P(q[0], q[1], th * 0.3), shade(gold, 0.9), 0.95);
    }
  }
  b.cyl(x, top - 0.1, z, 0.06, 0.05, 0.3, 5, 0xffcf40, { g: 0.95 });
  halo(ch.halo, x, sy, z, 6.5, 0xffc860);
  // подарки на снегу
  const GIFT = [[0xe8283a, 0xfff6ea], [0x3a8cff, 0xffd23a], [0x2a9460, 0xe8283a], [0xffc93a, 0xe8283a], [0xff6ad0, 0xfff6ea], [0x9a5aff, 0xffd23a], [0xfff6ea, 0x2a9460]];
  for (let i = 0; i < 9; i++) {
    const a = -0.6 + i * 0.72 + R() * 0.2, r = 2.35 + R() * 0.55, gx = x + Math.cos(a) * r, gz = z + Math.sin(a) * r, s = 0.42 + R() * 0.32, hgt = 0.3 + R() * 0.32, [cb, cr] = GIFT[i % GIFT.length];
    b.box(gx, yb, gz, s, hgt, s, cb); b.box(gx, yb, gz, s + 0.02, hgt + 0.02, 0.07, cr); b.box(gx, yb, gz, 0.07, hgt + 0.02, s + 0.02, cr);
    b.ball(gx, yb + hgt + 0.05, gz, 0.08, 0.06, 0.08, cr, { ws: 5, hs: 3 });
  }
  pool(ch.halo, x, z, 17, 0x7a4058); // вечером — тёплое пятно света на площади
  addCircle(x, z, 3.8, 'tree');
  // радиус ёлки на высоте y — по нему вьётся гирлянда
  const env = (y) => { let m = 0; for (const [ty, r, h] of TIERS) { const u = (y - yb - ty) / h; if (u >= 0 && u <= 1) m = Math.max(m, r * (1 - u)); } return m; };
  NY.tree = { x, z, y0: yb, h: top - yb, top: sy, r: 3.75, env };
  return NY.tree;
}

// ---------- гирлянды ----------
// Лампочки — точки: ядро закрывает то, что за ним (днём — цветные бусины), вечером вокруг — ореол, ярче белого (светится).
// aP: x — фаза, y — узор (0 — ровно, 1 — мерцает, 2 — бегущие огни), z — номер в цепочке, w — размер лампочки, м
const GVS = `attribute vec3 aC; attribute vec4 aP;
uniform float uT; uniform float uN; uniform float uPx; uniform float uPersp; uniform float uLow; uniform float uHk; uniform float uFlash;
varying vec3 vC; varying float vK; varying float vR;
void main(){
  float on = aP.y < 0.5 ? 0.9 + 0.1 * sin(uT * 1.1 + aP.x) : aP.y < 1.5 ? 0.6 + 0.4 * sin(uT * (1.6 + fract(aP.x * 0.13) * 2.4) + aP.x) : 0.3 + 0.7 * step(0.5, fract(aP.z / 5.0 - uT * 1.4));
  on = min(1.6, on + uFlash);
  vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;
  float core = aP.w * uPx / (uPersp > 0.5 ? max(0.5, -mv.z) : 1.0);
  float sz = max(core * (1.0 + (uHk - 1.0) * uN * (0.55 + 0.45 * min(on, 1.0))), 1.6);
  gl_PointSize = min(sz, 56.0) * (uLow > 0.5 && fract(aP.z * 0.5) > 0.25 ? 0.0 : 1.0);
  vR = sz < 3.0 ? 1.0 : clamp(core / sz, 0.1, 1.0); vK = on; vC = aC;
}`;
const GFS = `uniform float uN; uniform float uHdr; varying vec3 vC; varying float vK; varying float vR;
void main(){
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float core = 1.0 - smoothstep(vR * 0.7, vR, r);
  float gl = max(0.0, 1.0 - r); gl *= gl * uN * vK;
  float hk = 1.0 + (uHdr - 1.0) * uN;
  vec3 col = vC * (0.45 + 0.55 * vK) * (1.0 + 2.6 * uN) * hk * core + vC * gl * 0.75 * hk;
  if (core + gl < 0.004) discard;
  gl_FragColor = vec4(col, core);
#include <colorspace_fragment>
}`;
// стиль гирлянды на пальме: доля, цвета, узор
const STYLE = [[0.4, [0xffd9a0], 1], [0.3, MULTI, 2], [0.15, [0x9fd8ff, 0xffffff], 1], [0.15, [0xff4a4a, 0xffc84a], 0]];
const hash = (x, z, k) => { const s = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s); };

export class Garlands {
  // palms — пальмы, записанные при стройке (geom.js STAMPS): { t: ствол (lx, lz, h, r0), x, y, z, ry, sc, m }; tree — ёлка
  constructor(scene, palms, tree) {
    const P = [], Cc = [], A = [], col = new THREE.Color(), v = new THREE.Vector3();
    const push = (x, y, z, hex, ph, pat, i, size) => { P.push(x, y, z); col.setHex(hex); Cc.push(col.r, col.g, col.b); A.push(ph, pat, i, size); };
    let lit = 0; this.sample = []; // sample — первые пальмы с гирляндой: где стоят и какие лампочки их (для проверок)
    for (const s of palms) {
      if (hash(s.x, s.z, 1) < 0.2) continue; // каждая пятая пальма — без гирлянды
      lit++;
      const T = s.t, u0 = hash(s.x, s.z, 2); let st = STYLE[0]; { let acc = 0; for (const q of STYLE) { acc += q[0]; if (u0 < acc) { st = q; break; } } }
      const c = Math.cos(s.ry) * s.sc, sn = Math.sin(s.ry) * s.sc, t0 = 0.07, t1 = T.h > 5 ? 0.84 : 0.8;
      const rise = T.h * (t1 - t0) * s.sc, turns = Math.max(2, rise / 0.62), len = Math.hypot(turns * 2 * Math.PI * T.r0 * 0.8 * s.sc, rise), n = Math.max(8, Math.round(len / 0.36));
      const th0 = hash(s.x, s.z, 3) * 6.283, ph0 = hash(s.x, s.z, 4) * 40;
      if (this.sample.length < 6) this.sample.push({ x: s.x, y: s.y, z: s.z, h: T.h * s.sc, i: P.length / 3, n, rot: !!s.m });
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), t = t0 + (t1 - t0) * u, th = th0 + u * turns * 2 * Math.PI;
        const r = T.r0 * (1 - 0.42 * t) + (t < 0.14 ? (0.14 - t) * 0.9 * T.r0 : 0) + 0.045 / s.sc;
        const px = T.lx * t * t + r * Math.cos(th), py = T.h * t, pz = T.lz * t * t + r * Math.sin(th);
        v.set(px * c + pz * sn + s.x, py * s.sc + s.y, -px * sn + pz * c + s.z); if (s.m) v.applyMatrix4(s.m);
        push(v.x, v.y, v.z, st[1][i % st[1].length], ph0 + i * 0.37, st[2], i, 0.11);
      }
    }
    this.palms = lit; this.palmBulbs = P.length / 3;
    if (tree) for (let k = 0; k < 2; k++) { // на ёлке — две спирали: разноцветные бегущие огни и тёплые мерцающие
      const n = 170, turns = 5.5;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), y = tree.y0 + 1.4 + u * (tree.h - 2.0), th = k * Math.PI + u * turns * 2 * Math.PI, r = tree.env(y) + 0.1;
        push(tree.x + r * Math.cos(th), y, tree.z + r * Math.sin(th), k ? 0xffd9a0 : MULTI[i % MULTI.length], i * 0.41, k ? 1 : 2, i, 0.17);
      }
    }
    this.count = P.length / 3;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(Cc, 3)); g.setAttribute('aP', new THREE.Float32BufferAttribute(A, 4));
    this.mat = new THREE.ShaderMaterial({
      uniforms: { uT: U.uTime, uN: U.uNight, uHdr: U.uHdr, uPx: { value: 12 }, uPersp: { value: 0 }, uLow: { value: 0 }, uHk: { value: 5 }, uFlash: { value: 0 } },
      vertexShader: GVS, fragmentShader: GFS, transparent: true, depthWrite: false, toneMapped: false,
      // ядро закрывает фон, ореол прибавляется; альфа кадра (метка луж для отражений) не меняется
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 6; scene.add(this.pts);
    this.flash = 0;
  }
  // px — точек экрана на метр (с перспективой — на метр на расстоянии 1 м); low — слабая графика: каждая вторая лампочка
  flush(dt, px, persp, low) {
    const u = this.mat.uniforms; u.uPx.value = px; u.uPersp.value = persp ? 1 : 0; u.uHk.value = persp ? 3.4 : 5.5; u.uLow.value = low ? 1 : 0;
    this.flash = Math.max(0, this.flash - dt * 2.2); u.uFlash.value = this.flash;
  }
}

// ---------- салют ----------
// Искры — точки на видеокарте: место считается по времени (начало, скорость, сопротивление воздуха, падение), меняются только новые.
const FVS = `attribute vec3 aV; attribute vec4 aB; attribute vec4 aC; attribute vec2 aS;
uniform float uT; uniform float uPx; uniform float uPersp; varying vec4 vC;
float hash(float n){ return fract(sin(n) * 43758.5453); }
void main(){
  float age = uT - aB.x, k = clamp(age / aB.y, 0.0, 1.0), live = step(0.0, age) * step(age, aB.y);
  float e = aB.z > 0.001 ? (1.0 - exp(-aB.z * age)) / aB.z : age;
  vec3 p = position + aV * e; p.y -= 0.5 * aB.w * age * age;
  float tw = aC.a > 1.5 ? step(0.42, hash(floor(uT * 22.0) + aV.x * 13.7 + aV.z * 7.3 + aV.y)) : 1.0;
  vC = vec4(aC.rgb, pow(1.0 - k, 1.3) * tw * live);
  vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
  gl_PointSize = live * clamp(mix(aS.x, aS.y, k) * uPx / (uPersp > 0.5 ? max(1.0, -mv.z) : 1.0), 1.5, 48.0);
}`;
const FFS = `uniform float uHdr; varying vec4 vC;
void main(){
  float r = length(gl_PointCoord - 0.5) * 2.0, a = 1.0 - smoothstep(0.0, 1.0, r); a *= a;
  float core = 1.0 - smoothstep(0.0, 0.4, r);
  if (a * vC.a < 0.003) discard;
  gl_FragColor = vec4((vC.rgb * (3.0 + 2.5 * core) + vec3(core * 1.5)) * uHdr, a * vC.a);
#include <colorspace_fragment>
}`;
const FCOL = [[1, 0.25, 0.3], [0.3, 1, 0.45], [0.35, 0.6, 1], [1, 0.82, 0.3], [1, 0.4, 0.85], [0.75, 0.45, 1], [0.4, 0.95, 1], [1, 1, 1]];
const TYPES = ['peony', 'peony', 'ring', 'willow', 'glitter', 'peony2'];

export class Fireworks {
  constructor(scene, n = 6000) {
    this.n = n; this.i = 0; this.t = 0; this.tails = true; this.rockets = []; this.flashes = []; this.R = rng(1231); this.count = { rockets: 0, bursts: 0, sparks: 0 }; this.onSound = null;
    const g = this.geo = new THREE.BufferGeometry();
    const A = (k, size) => { const a = new THREE.BufferAttribute(new Float32Array(n * size), size); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; };
    this.p = A('position', 3); this.v = A('aV', 3); this.b = A('aB', 4); this.c = A('aC', 4); this.s = A('aS', 2);
    for (let i = 0; i < n; i++) this.b.setXYZW(i, -1e6, 1, 0, 0);
    this.attrs = [this.p, this.v, this.b, this.c, this.s]; this.lo = n; this.hi = -1; this.wrap = true;
    this.mat = addKeepA(new THREE.ShaderMaterial({ uniforms: { uT: { value: 0 }, uPx: { value: 12 }, uPersp: { value: 0 }, uHdr: U.uHdr }, vertexShader: FVS, fragmentShader: FFS, transparent: true, depthWrite: false, toneMapped: false }));
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.renderOrder = 9; scene.add(this.pts);
    // вспышка внизу: цветное пятно света на земле или воде под разрывом — его видно и в классическом виде, где неба нет
    const quad = new THREE.PlaneGeometry(1, 1); quad.rotateX(-Math.PI / 2);
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(quad, addKeepA(new THREE.MeshBasicMaterial({ map: TEX.glow, color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false })));
      m.renderOrder = 8; m.visible = false; m.frustumCulled = false; scene.add(m); this.flashes.push({ m, k: 0, col: new THREE.Color() });
    }
  }
  get live() { return this.rockets.length + this.flashes.filter(f => f.k > 0.01).length; }
  // искра разрыва с хвостом: две копии рождаются на 0,05 и 0,1 с позже и идут тем же путём — получается полоска
  spark(x, y, z, vx, vy, vz, life, drag, grav, r, gg, b, flag, s0, s1) {
    this.add(x, y, z, vx, vy, vz, life, drag, grav, r, gg, b, flag, s0, s1);
    if (this.tails) for (const [lag, k] of [[0.05, 0.6], [0.1, 0.35]]) this.add(x, y, z, vx, vy, vz, life - lag, drag, grav, r * k, gg * k, b * k, flag, s0 * (0.4 + k * 0.6), s1 * (0.4 + k * 0.6), lag);
  }
  add(x, y, z, vx, vy, vz, life, drag, grav, r, gg, b, flag, s0, s1, dt0 = 0) {
    const i = this.i; this.i = (i + 1) % this.n; if (this.i === 0) this.wrap = true;
    this.p.setXYZ(i, x, y, z); this.v.setXYZ(i, vx, vy, vz); this.b.setXYZW(i, this.t + dt0, life, drag, grav); this.c.setXYZW(i, r, gg, b, flag); this.s.setXY(i, s0, s1);
    if (i < this.lo) this.lo = i; if (i > this.hi) this.hi = i; this.count.sparks++;
  }
  // ракета с земли (x, y0, z): взлетает и рвётся на высоте y1; type — узор разрыва; col, col2 — цвета; delay — через сколько секунд старт
  launch(x, z, y0, y1, type, col, col2, delay = 0, sea = false) {
    const gr = 14, vy = Math.sqrt(2 * gr * Math.max(6, y1 - y0)), R = this.R;
    this.rockets.push({ t0: this.t + delay, x, z, y0, vy, gr, tb: vy / gr, vx: (R() - 0.5) * 1.6, vz: (R() - 0.5) * 1.6, type, col, col2, acc: 0, sea, said: false });
  }
  burst(r) {
    const R = this.R, x = r.x + r.vx * r.tb, z = r.z + r.vz * r.tb, y = r.y0 + r.vy * r.tb - 0.5 * r.gr * r.tb * r.tb, [cr, cg, cb] = r.col, [dr, dg, db] = r.col2 || r.col;
    this.count.bursts++;
    const sph = () => { const u = 2 * R() - 1, f = R() * 6.283, s = Math.sqrt(1 - u * u); return [s * Math.cos(f), u, s * Math.sin(f)]; };
    if (r.type === 'ring') { // кольцо в случайной плоскости
      const a = R() * 6.283, tilt = 0.4 + R() * 0.9, n = 64;
      for (let i = 0; i < n; i++) { const f = i / n * 6.283, ux = Math.cos(f), uz = Math.sin(f), dx = ux * Math.cos(a) - uz * Math.sin(a) * Math.cos(tilt), dy = uz * Math.sin(tilt), dz = ux * Math.sin(a) + uz * Math.cos(a) * Math.cos(tilt), sp = 16;
        this.spark(x, y, z, dx * sp, dy * sp, dz * sp, 1.8 + R() * 0.3, 1.4, 4, cr, cg, cb, 0, 0.85, 0.3); }
      for (let i = 0; i < 30; i++) { const d = sph(), sp = 5 + R() * 3; this.spark(x, y, z, d[0] * sp, d[1] * sp, d[2] * sp, 1.2, 1.6, 3, dr, dg, db, 0, 0.6, 0.2); }
    } else if (r.type === 'willow') { // золотая ива: долго висит и стекает вниз, искры мигают
      for (let i = 0; i < 95; i++) { const d = sph(), sp = 8 + R() * 3; this.spark(x, y, z, d[0] * sp, d[1] * sp + 2, d[2] * sp, 3.0 + R() * 0.8, 1.0, 6.5, 1, 0.72, 0.28, 2, 0.6, 0.22); }
    } else if (r.type === 'glitter') { // мерцающий шар
      for (let i = 0; i < 120; i++) { const d = sph(), sp = 11 + R() * 4; this.spark(x, y, z, d[0] * sp, d[1] * sp, d[2] * sp, 2.1 + R() * 0.6, 1.3, 4.5, i % 3 ? 1 : cr, i % 3 ? 0.95 : cg, i % 3 ? 0.8 : cb, 2, 0.7, 0.25); }
    } else { // пион: шар одного цвета (peony2 — с ядром другого цвета)
      const two = r.type === 'peony2';
      for (let i = 0; i < 110; i++) { const d = sph(), inner = two && i % 3 === 0, sp = (inner ? 7 : 15) * (0.88 + R() * 0.12); this.spark(x, y, z, d[0] * sp, d[1] * sp, d[2] * sp, 1.7 + R() * 0.5, 1.5, 4.5, inner ? dr : cr, inner ? dg : cg, inner ? db : cb, 0, 0.9, 0.3); }
    }
    // вспышка: пятно на земле (на воде — у салюта над морем) тем ярче, чем ниже разрыв
    const f = this.flashes.reduce((a, q) => q.k < a.k ? q : a, this.flashes[0]);
    f.k = 1; f.col.setRGB(cr, cg, cb); f.m.position.set(x, (r.sea ? WATER_Y + 0.06 : CURB + 0.09), z); const s = 46 + (y - r.y0) * 0.6; f.m.scale.set(s, 1, s); f.amp = Math.min(1, 34 / Math.max(20, y - r.y0)); f.m.visible = true;
    if (this.onSound) this.onSound(r.type === 'glitter' || r.type === 'willow' ? 'fw_crackle' : 'fw_boom', x, y, z);
  }
  update(dt) {
    this.t += dt; const t = this.t, R = this.R;
    for (let k = this.rockets.length - 1; k >= 0; k--) {
      const r = this.rockets[k], age = t - r.t0; if (age < 0) continue;
      if (!r.said) { r.said = true; this.count.rockets++; if (this.onSound) this.onSound('fw_launch', r.x, r.y0, r.z); }
      if (age >= r.tb) { this.burst(r); this.rockets.splice(k, 1); continue; }
      // след ракеты: тёплые искры, гаснут за полсекунды
      r.acc += dt * 46;
      while (r.acc >= 1) { r.acc -= 1; const a = Math.max(0, age - r.acc / 46), x = r.x + r.vx * a, z = r.z + r.vz * a, y = r.y0 + r.vy * a - 0.5 * r.gr * a * a;
        this.add(x, y, z, (R() - 0.5) * 0.8, -1 - R(), (R() - 0.5) * 0.8, 0.42 + R() * 0.2, 2, 2, 1, 0.75, 0.45, 0, 0.42, 0.1); }
    }
    for (const f of this.flashes) if (f.k > 0) { f.k = Math.max(0, f.k - dt * 1.9); f.m.material.color.copy(f.col); f.m.material.opacity = f.k * f.k * 0.55 * (f.amp || 1); if (f.k <= 0.01) { f.k = 0; f.m.visible = false; } }
  }
  flush(px, persp) {
    const u = this.mat.uniforms; u.uT.value = this.t; u.uPx.value = px; u.uPersp.value = persp ? 1 : 0;
    if (this.hi < 0 && !this.wrap) return;
    for (const a of this.attrs) {
      a.clearUpdateRanges();
      if (!this.wrap && this.hi >= this.lo) a.addUpdateRange(this.lo * a.itemSize, (this.hi - this.lo + 1) * a.itemSize);
      a.needsUpdate = true;
    }
    this.lo = this.n; this.hi = -1; this.wrap = false;
  }
}

// ---------- где и когда салют ----------
// Над морем: по ночам, залп из 2–5 ракет с воды недалеко от берега — там, где его будет видно в кадре.
// В новогоднюю ночь — над площадью мэрии, после двенадцатого удара курантов, с финалом.
export class NySky {
  constructor(fw, tree) { this.fw = fw; this.tree = tree; this.R = rng(9001); this.next = 5; this.showT = 0; this.salvos = 0; this.lastSea = null; }
  // night — 0…1; eve — новогодняя ночь (NyEve); view — { iso, f: направление «вверх по экрану» на земле, cx, cz — середина кадра, ok(x, y, z) — точка в кадре }
  update(dt, night, eve, view) {
    const fw = this.fw, R = this.R;
    if (eve && eve.phase === 'show' && this.tree) {
      const T = this.tree, el = eve.dur - eve.left; // сколько идёт праздник
      if (el > NYE.chimes) {
        this.showT -= dt;
        if (this.showT <= 0) {
          const fin = eve.left < 12; this.showT = fin ? 0.18 + R() * 0.22 : 0.55 + R() * 0.75;
          const h = view.iso ? 30 + R() * 20 : 24 + R() * 14, col = FCOL[R.int(0, FCOL.length - 1)], col2 = FCOL[R.int(0, FCOL.length - 1)], type = fin && R() < 0.5 ? 'glitter' : TYPES[R.int(0, TYPES.length - 1)];
          // в классическом виде разрыв должен встать над площадью на экране: точка под ним — ближе к камере на h / tg 50°
          let bx, bz;
          if (view.iso) { const d = h * 0.84; bx = T.x - view.f.x * d + view.r.x * (R() - 0.5) * 26; bz = T.z - view.f.z * d + view.r.z * (R() - 0.5) * 26; }
          else { // в остальных видах — в небе за ёлкой, если смотреть от машины: не ближе 85 м, иначе разрыв над камерой и его не видно
            const dx = T.x - view.cx, dz = T.z - view.cz, l = Math.hypot(dx, dz) || 1, D = Math.max(l + 22, 85) + R() * 25, j = (R() - 0.5) * 50;
            bx = view.cx + dx / l * D - dz / l * j; bz = view.cz + dz / l * D + dx / l * j;
          }
          fw.launch(bx, bz, CURB, CURB + h, type, col, col2);
        }
      }
      return;
    }
    if (night < 0.55) { this.next = Math.max(this.next, 3); return; }
    this.next -= dt; if (this.next > 0) return;
    // залп над морем: место на воде, у берега (суша в 90 м, но не ближе 26 м), разрыв — в кадре
    let site = null;
    for (let k = 0; k < 36 && !site; k++) {
      const a = R() * 6.283, d = 40 + R() * 200, x = view.cx + Math.cos(a) * d, z = view.cz + Math.sin(a) * d;
      if (isLand(x, z) || onHwy(x, z)) continue;
      let clear = true, near = false;
      for (let i = 0; i < 8; i++) { const b = i / 8 * 6.283, c = Math.cos(b), s = Math.sin(b); if (isLand(x + c * 26, z + s * 26) || onHwy(x + c * 26, z + s * 26)) { clear = false; break; } if (isLand(x + c * 90, z + s * 90)) near = true; }
      if (!clear || !near) continue;
      const h = view.iso ? 24 + R() * 12 : 34 + R() * 18;
      if (!view.ok(x, WATER_Y + h, z)) continue;
      site = { x, z, h };
    }
    if (!site) { this.next = 3; return; }
    this.salvos++; this.lastSea = site; this.next = 9 + R() * 13;
    const n = R.int(2, 5);
    for (let i = 0; i < n; i++) {
      const col = FCOL[R.int(0, FCOL.length - 1)], col2 = FCOL[R.int(0, FCOL.length - 1)];
      fw.launch(site.x + (R() - 0.5) * 16, site.z + (R() - 0.5) * 16, WATER_Y + 0.6, WATER_Y + site.h + (R() - 0.5) * 8, TYPES[R.int(0, TYPES.length - 1)], col, col2, i * (0.35 + R() * 0.5), true);
    }
  }
}

// ---------- новогодняя ночь у ёлки ----------
// Каждую ночь праздника: сперва город едет к ёлке (заказы «К ёлке»), потом бьют куранты и гремит салют, потом все разъезжаются
// (заказы «С праздника»). at — на какой секунде суток начинается; soon, show, out — сколько длится каждая часть; chimes — куранты в начале показа
export const NYE = { poi: 'hall', at: 255, soon: 40, show: 90, out: 55, inK: 0.45, outK: 0.7, chimes: 14.5 };
export class NyEve {
  constructor() { this.phase = 'none'; this.left = 0; this.dur = 0; this.off = !NY.on; this.events = []; this.eve = -1; this.n = 0; this.strikes = 0; }
  get on() { return this.phase !== 'none'; }
  update(dt, t, day) {
    if (this.off) { if (this.phase !== 'none') this.set('none'); return; }
    if (this.phase === 'none') {
      const eve = Math.floor(t / day), x = t - eve * day;
      if (eve !== this.eve && x >= NYE.at && x < NYE.at + 20) { this.eve = eve; this.set('soon'); }
      return;
    }
    this.left -= dt;
    if (this.phase === 'show') { // удары курантов: первый — через полторы секунды, дальше через 1,1 с; после двенадцатого — «С Новым годом!»
      const el = this.dur - this.left, k = Math.min(12, Math.floor((el - 1.5) / 1.1) + 1);
      while (this.strikes < k) { this.strikes++; this.events.push({ t: 'strike', k: this.strikes }); if (this.strikes === 12) this.events.push({ t: 'midnight' }); }
    }
    if (this.left <= 0) this.set(this.phase === 'soon' ? 'show' : this.phase === 'show' ? 'out' : 'none');
  }
  set(ph, dur) { this.phase = ph; this.dur = this.left = ph === 'none' ? 0 : (dur || NYE[ph]); if (ph === 'show') { this.n++; this.strikes = 0; } this.events.push({ t: ph }); }
  start(ph = 'show', dur) { this.set(ph, dur); return this; } // для проверок: сразу нужная часть
  // какой заказ подбросит праздник: 'nyto' — к ёлке (пока не пробили куранты), 'nyfrom' — с праздника, null — обычный
  orderKind(R) {
    const p = this.phase;
    if (p === 'soon' || (p === 'show' && this.dur - this.left < NYE.chimes)) return R() < NYE.inK ? 'nyto' : null;
    if (p === 'out') return R() < NYE.outK ? 'nyfrom' : null;
    return null;
  }
}

// публика у ёлки: приходит перед праздником, слушает куранты, потом хлопает и танцует под салют, расходится
const ACTS = [['cheer', 'clap', 'dance1'], ['dance2', 'cheer', 'clap'], ['clap', 'dance1', 'cheer'], ['cheer', 'dance2']];
const LISTEN = ['look', 'relax', 'look'];
const HOST = [['talk', 'cheer', 'relax', 'look'], ['relax', 'look', 'clap', 'relax']], HOST_PARTY = ['cheer', 'clap', 'dance1'];
export class NyShow {
  // tree — ёлка; poi — адрес мэрии (wait — тротуар у остановки); blocked(x, z) — место занято
  constructor(people, tree, poi, blocked = () => false) {
    this.people = people; this.x = tree.x; this.z = tree.z; this.ph = 'none'; this.onScare = null; const R = rng(31231);
    // Дед Мороз и Снегурочка стоят у ёлки весь праздник — на юго-восточной стороне, лицом к камере и улице
    const host = [[3.4, 3.1, { ...SANTA_LOOK, bag: 'suitcase' }], [1.15, 4.6, SNOW_LOOK]];
    this.hosts = host.map(([dx, dz, look], i) => { const p = people.add({ ...look, x: tree.x + dx, z: tree.z + dz, y: CURB, a: Math.atan2(0.5, 1) + (i ? -0.2 : 0.25), seed: 777 + i, static: true }); if (p) { p.acts = HOST[i]; p.host = i; } return p; }).filter(Boolean);
    const busy = (x, z) => blocked(x, z) || this.hosts.some(p => Math.hypot(p.x - x, p.z - z) < 1.1);
    const slots = [];
    for (let ring = 0; ring < 3; ring++) for (let i = 0; i < 26; i++) {
      const a = i / 26 * 6.283 + ring * 0.12, r = 5.3 + ring * 1.15 + (R() - 0.5) * 0.3, x = tree.x + Math.cos(a) * r, z = tree.z + Math.sin(a) * r;
      if (busy(x, z) || slots.some(s => Math.hypot(s.x - x, s.z - z) < 0.95)) continue;
      slots.push({ x, z, a: Math.atan2(tree.x - x, tree.z - z) + (R() - 0.5) * 0.4, w: R() + (z > tree.z ? 0 : 0.35) }); // сперва — места с юга, их лучше видно
    }
    slots.sort((p, q) => p.w - q.w);
    const sw = poi.wait.z, N = Math.min(22, slots.length);
    this.crowd = slots.slice(0, N).map((s, i) => {
      const side = s.x < tree.x ? -1 : 1, x0 = tree.x + side * (8 + R() * 12);
      return { i, slot: s, path: [{ x: x0, z: sw }, { x: tree.x + side * (1.6 + R() * 2), z: sw - 2.6 }, s], st: 'gone', p: null, wait: 0, leg: 0, v: 1.2 + R() * 0.4, cool: 0, seed: 9100 + i * 173, r0: R(), r1: R() };
    });
  }
  get here() { return this.crowd.filter(m => m.p).length; }
  get dancing() { return this.crowd.filter(m => m.p && m.p.acts === ACTS[m.i % ACTS.length]).length; }
  spawn(m, at) { const p = this.people.add({ x: at.x, z: at.z, y: CURB, a: m.slot.a, seed: m.seed, bag: null }); if (!p) return false; m.p = p; return true; }
  drop(m) { if (m.p) { this.people.remove(m.p); m.p = null; } m.st = 'gone'; }
  walk(m, dt, path) {
    const p = m.p, to = path[m.leg], dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz), s = m.v * dt;
    if (d <= s) { p.x = to.x; p.z = to.z; m.leg++; if (m.leg >= path.length) { p.moving = false; p.speed = 0; p.dirty = true; return true; } return false; }
    p.x += dx / d * s; p.z += dz / d * s; p.a = Math.atan2(dx, dz); p.moving = true; p.speed = m.v; p.dirty = true; return false;
  }
  // E — новогодняя ночь (NyEve); car — машина игрока (в игре); far — камера далеко от площади
  update(dt, E, car, far) {
    const ph = E.phase, was = this.ph; this.ph = ph;
    if (ph !== was) for (const m of this.crowd) {
      if (ph === 'soon') { if (m.st === 'gone') { m.st = 'wait'; m.wait = m.r0 * Math.max(4, NYE.soon - 14); } }
      else if (ph === 'show') { if (m.st === 'gone' || m.st === 'wait') { if (far || was !== 'soon') { if (this.spawn(m, m.slot)) m.st = 'stand'; } else { m.st = 'wait'; m.wait = m.r0 * 5; } } }
      else if (m.st === 'wait') m.st = 'gone';
      else if (m.st === 'stand' || m.st === 'come') { m.wait = ph === 'out' ? 3 + m.r1 * 30 : m.r1 * 4; if (m.st === 'come') { m.back = m.path.slice(0, Math.max(1, m.leg)).reverse(); m.st = 'go'; m.leg = 0; } }
    }
    const show = ph === 'show', party = show && E.dur - E.left > NYE.chimes;
    for (const h of this.hosts) { const want = party ? HOST_PARTY : HOST[h.host]; if (h.acts !== want) { h.acts = want; h.dirty = true; } }
    for (const m of this.crowd) {
      const p = m.p;
      if (m.st === 'wait') { m.wait -= dt; if (m.wait <= 0 && this.spawn(m, m.path[0])) { m.st = 'come'; m.leg = 1; } continue; }
      if (!p) continue;
      if (far && ph === 'none') { this.drop(m); continue; }
      if (m.st === 'come') { if (this.walk(m, dt, m.path)) { m.st = 'stand'; p.a = m.slot.a; } continue; }
      if (m.st === 'go') { if (this.walk(m, dt, m.back)) this.drop(m); continue; }
      if (show) { const want = party ? ACTS[m.i % ACTS.length] : LISTEN; if (p.acts !== want) { p.acts = want; p.dirty = true; } }
      else if (ph !== 'soon') {
        if (p.acts) { p.acts = null; p.dirty = true; }
        m.wait -= dt; if (m.wait <= 0) { m.st = 'go'; m.leg = 0; m.back = [m.path[1], m.path[0]]; continue; }
      }
      // машина игрока едет прямо на человека — он отскакивает
      if (m.cool > 0) { m.cool -= dt; const k = Math.max(0, Math.min(1, (2.2 - m.cool) / 0.25) * Math.min(1, m.cool / 0.5)); p.x = m.slot.x + m.jx * k; p.z = m.slot.z + m.jz * k; p.dirty = true; }
      else if (car && car.speed > 2.2) {
        const rx = p.x - car.x, rz = p.z - car.z, d2 = rx * rx + rz * rz;
        if (d2 < 60) { const fx = Math.sin(car.a), fz = Math.cos(car.a), ahead = rx * fx + rz * fz, side = rx * fz - rz * fx;
          if (ahead > -1 && ahead < 1.6 + car.speed * 0.55 && Math.abs(side) < 1.55) { const sg = side >= 0 ? 1 : -1; m.jx = fz * sg * 1.2; m.jz = -fx * sg * 1.2; m.cool = 2.2; p.hop = 1; if (this.onScare) this.onScare(p, Math.sqrt(d2)); } }
      }
    }
  }
}
