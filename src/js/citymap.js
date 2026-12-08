// Карта города в 2,5D. Камера карты смотрит под тем же углом, что игровая, поэтому дома на карте объёмные — как в самом городе.
// CityBake — снимок всего города днём, кусками в текстуру, по куску за кадр: из него рисуется мини-карта.
// MapView — карта на весь экран: живой город сверху (рисует движок), поверх — подписи адресов и районов, значки, маршрут,
// своя точка. Перетаскивание и масштаб пальцами, колесом и кнопками; нажатие на улицу или адрес ставит точку, на точку — убирает.
import * as THREE from 'three';
import { CAM, CF, CR } from './config.js';
import { pois, nearestEdge, nodes, blocks, BEACH, PORT, AIR } from './map.js';
import { DISTRICTS } from './career.js';

const SP = Math.sin(CAM.pitch), CP = Math.cos(CAM.pitch);
// плоскость кадра: u — вправо по экрану, v — вверх по экрану (метры)
export const viewU = (x, z) => x * CR.x + z * CR.z;
export const viewV = (x, y, z) => (x * CF.x + z * CF.z) * SP + y * CP;
// точка кадра (u, v) → точка на земле
export function groundAt(u, v, o = { x: 0, z: 0 }) { const f = v / SP; o.x = CR.x * u + CF.x * f; o.z = CR.z * u + CF.z * f; return o; }
// город с водой по краям
export const CITY = { x0: -610, x1: 465, z0: -362, z1: 590, y1: 34 }; // с Новым городом (9.2), Приморским шоссе (10.2), Западным берегом (10.3), портом и аэропортом (10.5)
// масштаб карты на весь экран: zoom камеры движка (вид на 26,5 / zoom метров по вертикали)
export const MAPZ = { min: 0.042, max: 0.62, open: 0.13 };
export const WAY_COL = 0xa98bff; // своя точка и путь к ней — сиреневые

// ---------- оформление карты (как мини-карта GTA 6): днём светлая, к вечеру темнеет, ночью тёмно-синяя ----------
// Город на карте рисуется своими материалами: дома — ровные объёмы (верх светлее стен), улицы, тротуары, парки и вода —
// плоскими цветами; листва, вывески и разметка скрыты; ночью горят фонари и неон. uN — 0 днём, 1 ночью (сумерки — между).
const PAL = { // [день, вечер, ночь]: вечером улицы тёплые, кварталы темнеют
  road: [0xf7f7fa, 0xf0b57a, 0x3a4259], fwy: [0xf4dc86, 0xf2c27a, 0x5b5640], side: [0xdfe2e8, 0x3b3450, 0x171d2e], park: [0xa7d68b, 0x3f6a4c, 0x163430], sand: [0xf1e5c6, 0x8a6a62, 0x2b2840],
  wall: [0xc6ccd8, 0x4a4366, 0x1d2540], top: [0xf0f2f6, 0x655c86, 0x2d3757], water: [0x98cdea, 0x5a4aa0, 0x241a52],
};
const MAP_VS = `varying vec3 vN; varying vec3 vC; varying vec3 vW;
void main() { vec4 lp = vec4(position, 1.0); vec3 ln = normal; vC = vec3(1.0);
#ifdef USE_INSTANCING
  lp = instanceMatrix * lp; ln = mat3(instanceMatrix) * ln;
#endif
  vN = normalize(mat3(modelMatrix) * ln);
#ifdef USE_COLOR
  vC = color;
#endif
  vec4 w = modelMatrix * lp; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const MAP_FS = `uniform vec3 uA0; uniform vec3 uA1; uniform vec3 uA2; uniform vec3 uB0; uniform vec3 uB1; uniform vec3 uB2; uniform vec3 uS0; uniform vec3 uS1; uniform vec3 uS2; uniform float uN; uniform float uFol; uniform float uKind; uniform float uBeach;
varying vec3 vN; varying vec3 vC; varying vec3 vW;
void main() {
  if (uFol > 0.5 && vC.g > max(vC.r, vC.b) * 1.12 && vC.g > 0.22) discard; // листва пальм и кустов на карте не нужна
  float t1 = clamp(uN * 2.0, 0.0, 1.0), t2 = clamp(uN * 2.0 - 1.0, 0.0, 1.0); // день → вечер → ночь
  vec3 a = mix(mix(uA0, uA1, t1), uA2, t2), b = mix(mix(uB0, uB1, t1), uB2, t2), c;
  if (uKind < 0.5 && uBeach > 0.0 && vW.x > uBeach) a = mix(mix(uS0, uS1, t1), uS2, t2); // пляж — песок
  if (uKind > 0.5) { // дома: верх светлее, стены — темнее и с разной стороны по-разному
    float up = clamp(vN.y, 0.0, 1.0), side = dot(normalize(vN.xz + 1e-4), normalize(vec2(-0.55, 0.83)));
    c = mix(a * (0.84 + 0.16 * side), b, smoothstep(0.55, 0.95, up));
    c *= 1.0 - 0.12 * (1.0 - smoothstep(0.0, 6.0, vW.y)) * (1.0 - up); // к земле стены чуть темнее — дома «стоят»
  } else c = a;
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`;
export class MapStyle {
  constructor(world, water, signals) {
    this.world = world; this.water = water; this.signals = signals; this.on = false; this.uN = { value: 0 };
    const C = (h) => new THREE.Color(h), mk = (a, b, kind, fol, colors, beach = 0) => new THREE.ShaderMaterial({ vertexShader: MAP_VS, fragmentShader: MAP_FS, vertexColors: !!colors,
      uniforms: { uA0: { value: C(a[0]) }, uA1: { value: C(a[1]) }, uA2: { value: C(a[2]) }, uB0: { value: C(b[0]) }, uB1: { value: C(b[1]) }, uB2: { value: C(b[2]) },
        uS0: { value: C(PAL.sand[0]) }, uS1: { value: C(PAL.sand[1]) }, uS2: { value: C(PAL.sand[2]) }, uN: this.uN, uFol: { value: fol ? 1 : 0 }, uKind: { value: kind }, uBeach: { value: beach } } });
    this.M = {
      road: mk(PAL.road, PAL.road, 0), fwy: mk(PAL.fwy, PAL.fwy, 0), side: mk(PAL.side, PAL.side, 0), park: mk(PAL.park, PAL.park, 0), sand: mk(PAL.side, PAL.side, 0, false, false, BEACH.x0 - 1), water: mk(PAL.water, PAL.water, 0),
      bld: mk(PAL.wall, PAL.top, 1, true, true), bldTex: mk(PAL.wall, PAL.top, 1, false, false),
    };
    this.saved = [];
  }
  // какой материал карты у сетки города (по имени куска: road:…, grass:…, main:… — см. World.finalize), null — на карте не нужна
  pick(o, night) {
    const k = (o.name || '').split(':')[0], M = this.M;
    if (k === 'road') return M.road; if (k === 'hwy') return M.fwy; if (k === 'tile' || k === 'pave' || k === 'wood') return M.side; if (k === 'grass') return M.park; if (k === 'grain') return M.sand;
    if (k === 'main' || k === 'roof') return o.geometry && o.geometry.attributes.color ? M.bld : M.bldTex;
    if (k === 'neon' || k === 'nglow' || k === 'halo') return night ? 'keep' : null; // ночью горят фонари и неон
    if (k === 'sign' || k === 'decal' || k === 'wet' || k === 'prop') return null;
    return M.bldTex; // знаковые места (модели) и заглушки
  }
  // включить: n — время суток (0 день … 1 ночь); выключить — вернуть всё как было
  set(on, n = 0) {
    this.uN.value = n;
    if (on === this.on) { if (on) this.refresh(n); return; }
    this.on = on;
    if (on) {
      this.saved = []; const night = n > 0.35;
      this.world.group.traverse((o) => { if (!o.isMesh) return; const m = this.pick(o, night); this.saved.push([o, o.material, o.visible]); if (m === 'keep') return; if (m) o.material = m; else o.visible = false; });
      this.saved.push([this.water, this.water.material, this.water.visible]); this.water.material = this.M.water;
      this.saved.push([this.signals.group, null, this.signals.group.visible]); this.signals.group.visible = false;
    } else { for (const [o, m, v] of this.saved) { if (m) o.material = m; o.visible = v; } this.saved = []; }
  }
  refresh(n) { // время сменилось (ночь ↔ день): фонари и неон показать или спрятать
    const night = n > 0.35; for (const [o] of this.saved) { if (!o.isMesh) continue; const k = (o.name || '').split(':')[0]; if (k === 'neon' || k === 'nglow' || k === 'halo') o.visible = night; }
  }
}

// ---------- снимок города для мини-карты ----------
// Два снимка в оформлении карты — днём и ночью; мини-карта смешивает их по времени суток.
export class CityBake {
  constructor(engine, { pxm = 1.6, tile = 1024 } = {}) { // город вырос (порт и аэропорт): точек на метр меньше, чтобы холсты остались по 6 кусков
    this.E = engine; this.pxm = pxm; this.T = tile; this.ready = false; this.queue = null; this.n = 0;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const x of [CITY.x0, CITY.x1]) for (const z of [CITY.z0, CITY.z1]) for (const y of [0, CITY.y1]) {
      const u = viewU(x, z), v = viewV(x, y, z); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    this.u0 = u0; this.v1 = v1; this.W = Math.ceil((u1 - u0) * pxm); this.H = Math.ceil((v1 - v0) * pxm);
  }
  // точка мира → пиксель снимка
  px(x, y, z, o = [0, 0]) { o[0] = (viewU(x, z) - this.u0) * this.pxm; o[1] = (this.v1 - viewV(x, y, z)) * this.pxm; return o; }
  get busy() { return !!(this.queue && this.queue.length); }
  start() {
    const mk = () => { const c = document.createElement('canvas'); c.width = this.W; c.height = this.H; return c; };
    if (!this.canvas) { this.canvas = mk(); this.canvasN = mk(); }
    this.queue = []; for (const v of [0, 1]) for (let j = 0; j * this.T < this.H; j++) for (let i = 0; i * this.T < this.W; i++) this.queue.push([i, j, v]);
  }
  // один кусок за вызов. prep(v) — оформление карты днём (v = 0) или ночью (1), подвижное спрятано; возвращает «вернуть как было»
  step(scene, prep) {
    if (!this.busy) return false;
    const [i, j, v] = this.queue.shift(), E = this.E, r = E.renderer, T = this.T, m = T / this.pxm;
    if (!this.rt) {
      this.rt = new THREE.WebGLRenderTarget(T, T, { colorSpace: THREE.SRGBColorSpace, samples: this.ms === false ? 0 : 4 }); // цвет пишется сразу в sRGB: снимок как на экране; ms = false — без сглаживания
      this.cam = new THREE.OrthographicCamera(-m / 2, m / 2, m / 2, -m / 2, 5, 1500);
      this.buf = new Uint8Array(T * T * 4); this.img = new ImageData(T, T);
    }
    const uc = this.u0 + (i + 0.5) * m, vc = this.v1 - (j + 0.5) * m, g = groundAt(uc, vc), cam = this.cam, tgt = new THREE.Vector3(g.x, 0, g.z);
    cam.position.copy(tgt).addScaledVector(E.dirF, -600); cam.up.set(0, 1, 0); cam.lookAt(tgt); cam.updateMatrixWorld();
    const undo = prep(v);
    try {
      const cc = r.getClearColor(new THREE.Color()), ca = r.getClearAlpha();
      r.setRenderTarget(this.rt); r.setClearColor(v ? 0x241a52 : 0x98cdea, 1); r.clear(); r.render(scene, cam);
      r.readRenderTargetPixels(this.rt, 0, 0, T, T, this.buf); r.setRenderTarget(null); r.setClearColor(cc, ca);
    } finally { undo(); }
    // строки в буфере идут снизу вверх
    const d = this.img.data, row = T * 4; for (let y = 0; y < T; y++) d.set(this.buf.subarray((T - 1 - y) * row, (T - y) * row), y * row);
    (v ? this.canvasN : this.canvas).getContext('2d').putImageData(this.img, i * T, j * T);
    this.n++;
    if (!this.busy) { this.ready = true; this.rt.dispose(); this.rt = null; this.buf = null; this.img = null; }
    return true;
  }
}

// ---------- своя точка: место на улице ----------
// x, z — куда нажали; точка встаёт к бордюру ближней улицы на ту сторону, где нажали. Возвращает адрес для routeTo.
export function wayPoi(x, z) {
  const ne = nearestEdge(x, z, { noHwy: true }), e = ne.e, a = nodes[e.a], b = nodes[e.b], t = Math.max(0.12, Math.min(0.88, ne.t));
  const cx = a.x + (b.x - a.x) * t, cz = a.z + (b.z - a.z) * t, h = Math.abs(b.x - a.x) > Math.abs(b.z - a.z);
  const s = (h ? Math.sign(z - cz) : Math.sign(x - cx)) || 1, d = e.hw - 1.45;
  const stop = h ? { x: cx, z: cz + s * d, ang: s * Math.PI / 2, nx: 0, nz: s, kind: 'h' } : { x: cx + s * d, z: cz, ang: s < 0 ? 0 : Math.PI, nx: s, nz: 0, kind: 'v' };
  return { id: 'way', name: 'Точка на карте', short: 'Точка', stop, edge: e.id, t, way: true, door: { x: stop.x + stop.nx * 4.6, z: stop.z + stop.nz * 4.6 }, wait: { x: stop.x + stop.nx * 2.9, z: stop.z + stop.nz * 2.9 } };
}

// ---------- карта на весь экран ----------
// значки адресов, нарисованные линиями (как на мини-карте): капля — заправка, молния — зарядка, машинка — автосалон,
// ключ — автосервис (улучшения), звёздочка-блеск — детейлинг (ремонт и покраска)
const GLYPH = {
  fuel: (g, x, y, r) => { g.beginPath(); g.moveTo(x, y - r * 0.62); g.bezierCurveTo(x + r * 0.55, y, x + r * 0.45, y + r * 0.55, x, y + r * 0.55); g.bezierCurveTo(x - r * 0.45, y + r * 0.55, x - r * 0.55, y, x, y - r * 0.62); g.fill(); },
  charge: (g, x, y, r) => { g.beginPath(); g.moveTo(x + r * 0.12, y - r * 0.62); g.lineTo(x - r * 0.38, y + r * 0.1); g.lineTo(x - r * 0.02, y + r * 0.1); g.lineTo(x - r * 0.14, y + r * 0.62); g.lineTo(x + r * 0.38, y - r * 0.1); g.lineTo(x + r * 0.02, y - r * 0.1); g.closePath(); g.fill(); },
  shop: (g, x, y, r) => { rrect(g, x - r * 0.6, y - r * 0.25, r * 1.2, r * 0.5, r * 0.18); g.fill(); g.beginPath(); g.arc(x - r * 0.32, y + r * 0.3, r * 0.17, 0, 7); g.arc(x + r * 0.32, y + r * 0.3, r * 0.17, 0, 7); g.fill(); },
  service: (g, x, y, r) => { g.lineWidth = r * 0.26; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - r * 0.45, y + r * 0.45); g.lineTo(x + r * 0.15, y - r * 0.15); g.stroke(); g.beginPath(); g.arc(x + r * 0.28, y - r * 0.28, r * 0.28, 0, 7); g.stroke(); },
  detail: (g, x, y, r) => { // четырёхлучевая звёздочка и искорка рядом
    const star = (cx, cy, R) => { g.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 - Math.PI / 2, q = i % 2 ? R * 0.28 : R; g.lineTo(cx + Math.cos(a) * q, cy + Math.sin(a) * q); } g.closePath(); g.fill(); };
    star(x - r * 0.1, y + r * 0.08, r * 0.62); star(x + r * 0.42, y - r * 0.4, r * 0.26);
  },
};
export class MapView {
  // canvas — слой поверх города; H: { onTap(x, z, poi), onClear() }
  constructor(engine, canvas, H) {
    this.E = engine; this.c = canvas; this.g = canvas.getContext('2d'); this.H = H; this.on = false; this.dirty = true;
    this.x = 0; this.z = 0; this.zoom = MAPZ.open; this.drawn = 0; this.labels = [];
    const pts = new Map(); let pinch = null, down = null;
    const pos = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    canvas.addEventListener('pointerdown', (e) => {
      canvas.setPointerCapture(e.pointerId); const p = pos(e); pts.set(e.pointerId, p);
      if (pts.size === 1) down = { x: p[0], y: p[1], t: performance.now(), moved: false };
      else { down = null; const [A, B] = [...pts.values()]; pinch = { d: Math.hypot(A[0] - B[0], A[1] - B[1]) || 1, z: this.zoom }; }
    });
    canvas.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return; const p = pos(e), q = pts.get(e.pointerId); pts.set(e.pointerId, p);
      if (pts.size >= 2 && pinch) { const [A, B] = [...pts.values()], dd = Math.hypot(A[0] - B[0], A[1] - B[1]) || 1; this.zoomTo(pinch.z * dd / pinch.d, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2); return; }
      if (down && !down.moved && Math.hypot(p[0] - down.x, p[1] - down.y) > 7) down.moved = true;
      if (down && down.moved) this.pan(p[0] - q[0], p[1] - q[1]);
    });
    const up = (e) => {
      if (!pts.has(e.pointerId)) return; const p = pos(e); pts.delete(e.pointerId);
      if (pts.size < 2) pinch = null;
      if (down && !down.moved && performance.now() - down.t < 600 && pts.size === 0) this.tap(p[0], p[1]);
      if (pts.size === 0) down = null;
    };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', (e) => { pts.delete(e.pointerId); pinch = null; down = null; });
    canvas.addEventListener('wheel', (e) => { e.preventDefault(); const p = pos(e); this.zoomTo(this.zoom * Math.exp(-e.deltaY * 0.0016), p[0], p[1]); }, { passive: false });
  }
  open(x, z) { this.on = true; this.x = x; this.z = z; this.zoom = MAPZ.open; this.dirty = true; this.clampView(); }
  close() { this.on = false; }
  // размеры кадра в метрах плоскости кадра на один CSS-пиксель
  mpp() { const E = this.E; return E.halfH * 2 / Math.max(1, E.height); }
  view() { const E = this.E; return { w: E.width, h: E.height }; }
  // экранная точка (CSS-пиксели) → точка на земле
  ground(sx, sy) { const E = this.E, V = this.view(), k = this.mpp(); return groundAt(viewU(this.x, this.z) + (sx - V.w / 2) * k, viewV(this.x, 0, this.z) - (sy - V.h / 2) * k); }
  pan(dx, dy) { const k = this.mpp(), g = groundAt(viewU(this.x, this.z) - dx * k, viewV(this.x, 0, this.z) + dy * k); this.x = g.x; this.z = g.z; this.clampView(); this.dirty = true; }
  zoomTo(z, sx, sy) {
    z = Math.max(MAPZ.min, Math.min(MAPZ.max, z)); if (Math.abs(z - this.zoom) < 1e-6) return;
    const V = this.view(), before = this.ground(sx, sy); this.zoom = z; this.E.zoom = z; this.E.updateFrustum(); // точка под пальцем остаётся под пальцем
    const after = this.ground(sx, sy); this.x += before.x - after.x; this.z += before.z - after.z; void V; this.clampView(); this.dirty = true;
  }
  // середина вида не уходит за город
  clampView() { this.x = Math.max(CITY.x0 + 40, Math.min(CITY.x1 - 40, this.x)); this.z = Math.max(CITY.z0 + 40, Math.min(CITY.z1 - 40, this.z)); }
  tap(sx, sy) {
    // нажали на свою точку — убрать её; на значок адреса — точка у этого адреса; иначе — на ближней улице
    if (this.wayAt && Math.hypot(sx - this.wayAt[0], sy - this.wayAt[1]) < 26) { this.H.onClear(); this.dirty = true; return 'clear'; }
    let best = null, bd = 24; for (const L of this.labels) { const d = Math.hypot(sx - L.sx, sy - L.sy); if (d < bd) { bd = d; best = L.poi; } }
    const g = this.ground(sx, sy); this.H.onTap(g.x, g.z, best); this.dirty = true; return best ? 'poi' : 'road';
  }
  // слой поверх города. I: { car, route, routeCol, way, wayRoute, target, kind, fuel, charge, zone, gig, lvl, night }
  draw(I) {
    const c = this.c, g = this.g, E = this.E, dpr = Math.min(2, window.devicePixelRatio || 1), V = this.view(), t = I.t || 0;
    const W = Math.round(V.w * dpr), Hh = Math.round(V.h * dpr); if (c.width !== W || c.height !== Hh) { c.width = W; c.height = Hh; }
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, V.w, V.h);
    const P = (x, z, y = 0) => { const o = this._o || (this._o = { x: 0, y: 0 }); E.project(x, y, z, o); return [o.x, o.y]; };
    const k = 1 / this.mpp(); // CSS-пикселей на метр
    const nk = I.night || 0;
    // маршрут: ночью — со свечением, днём — с тёмной каймой (на светлой карте)
    const line = (r, col, w) => { if (!r || r.pts.length < 2) return; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); r.pts.forEach((p, i) => { const q = P(p[0], p[1]); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); });
      if (nk > 0.2) { g.strokeStyle = col; g.globalAlpha = 0.3 * nk; g.lineWidth = w + 12; g.stroke(); g.globalAlpha = 1; }
      g.strokeStyle = `rgba(40,14,50,${0.42 - 0.2 * nk})`; g.lineWidth = w + 4; g.stroke(); g.strokeStyle = col; g.lineWidth = w; g.stroke(); };
    // районы — крупно, полупрозрачно, посреди квартала без адресов; закрытый — с уровнем. Совсем близко подписи районов не нужны
    g.textAlign = 'center'; g.textBaseline = 'middle';
    if (k < 3.4) for (const D of DISTRICTS) for (const [A, name] of districtSpots(D)) { // порт и аэропорт — один район, но подписи у каждого свои
      const q = P(A.x, A.z), open = (I.lvl || 1) >= D.lvl, fs = Math.max(15, Math.min(34, k * 15));
      g.font = `800 ${fs}px 'Fira Sans', system-ui, sans-serif`; g.lineWidth = fs * 0.22; g.strokeStyle = 'rgba(40,14,34,.42)'; g.fillStyle = open ? 'rgba(255,244,230,.86)' : 'rgba(255,214,196,.7)';
      const txt = name.toUpperCase(); g.strokeText(txt, q[0], q[1]); g.fillText(txt, q[0], q[1]);
      if (!open) { const f2 = fs * 0.55; g.font = `700 ${f2}px 'Fira Sans', system-ui, sans-serif`; g.lineWidth = f2 * 0.25; const t2 = `откроется с ${D.lvl}-го уровня`; g.strokeText(t2, q[0], q[1] + fs * 0.95); g.fillText(t2, q[0], q[1] + fs * 0.95); }
    }
    // зона спроса и концерт
    if (I.zone) { const q = P(I.zone.x, I.zone.z), r = I.zone.r * k; g.fillStyle = 'rgba(255,194,74,.2)'; g.beginPath(); g.ellipse(q[0], q[1], r, r * SP, 0, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,214,107,.95)'; g.lineWidth = 2.5; g.setLineDash([9, 7]); g.stroke(); g.setLineDash([]); }
    // маршруты: заказ (мятный или янтарный к заправке) и путь к своей точке (сиреневый)
    if (I.wayRoute && !(I.route && I.route.pts.length > 1)) line(I.wayRoute, '#a98bff', Math.max(4, Math.min(9, k * 2.4)));
    line(I.route, I.routeCol || '#62eeae', Math.max(4, Math.min(9, k * 2.4)));
    // адреса: кружок со значком и подпись; ближе — подписи полные. Подписи не налезают друг на друга и на значки:
    // сначала встают все значки, потом подписи — над значком, а если там занято, то под ним; цель заказа — первой
    this.labels = [];
    const small = k < 1.1, fs = Math.max(11, Math.min(15, 8 + k * 3)), tid = I.targetId, placed = [];
    const hit = (r) => placed.some(q => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1]);
    const items = [];
    for (const p of [...pois].sort((a, b) => (b.id === tid) - (a.id === tid) || (!!a.svc) - (!!b.svc))) {
      const q = P(p.door ? p.door.x : p.stop.x, p.door ? p.door.z : p.stop.z); if (q[0] < -40 || q[1] < -40 || q[0] > V.w + 40 || q[1] > V.h + 40) continue;
      const svc = p.func === 'fuel' || p.func === 'charge', col = p.func === 'fuel' ? '#ffc24a' : p.func === 'charge' ? '#62eeae' : p.func ? '#ff9fc8' : '#fff3dc', r = svc ? 8 : 7;
      items.push({ p, q, r, col, svc }); placed.push([q[0] - r - 2, q[1] - r - 2, q[0] + r + 2, q[1] + r + 2]); this.labels.push({ poi: p, sx: q[0], sy: q[1] });
    }
    g.font = `700 ${fs}px 'Fira Sans', system-ui, sans-serif`;
    for (const it of items) {
      if (small && it.svc) continue; // издалека заправки и зарядки — только значки
      const txt = small ? it.p.short : it.p.name, tw = g.measureText(txt).width, bw = tw + 14, bh = fs + 8, x0 = it.q[0] - bw / 2;
      for (const y0 of [it.q[1] - it.r - bh - 3, it.q[1] + it.r + 3]) { const box = [x0, y0, x0 + bw, y0 + bh]; if (it.p.id !== tid && hit(box)) continue; placed.push(box); it.box = box; it.txt = txt; break; }
    }
    for (const it of items) {
      const { q, r, col } = it; g.fillStyle = col; g.strokeStyle = '#441c2c'; g.lineWidth = 2.5; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); g.stroke();
      if (GLYPH[it.p.func]) { g.fillStyle = '#441c2c'; g.strokeStyle = '#441c2c'; GLYPH[it.p.func](g, q[0], q[1], r); }
      if (!it.box) continue; const [bx, by, bx2] = it.box, bh = fs + 8;
      g.fillStyle = 'rgba(52,20,44,.84)'; rrect(g, bx, by, bx2 - bx, bh, bh / 2); g.fill(); g.font = `700 ${fs}px 'Fira Sans', system-ui, sans-serif`; g.fillStyle = col; g.fillText(it.txt, q[0], by + bh / 2 + 0.5);
    }
    // цель заказа: розовая булавка (куда везти) или мятный круг (где ждёт пассажир)
    if (I.target) { const q = P(I.target.x, I.target.z); if (I.kind === 'dest') pin(g, q[0], q[1], '#ff5f8a', 1 + Math.sin(t * 5) * 0.08); else { g.fillStyle = '#62eeae'; g.strokeStyle = '#441c2c'; g.lineWidth = 3; g.beginPath(); g.arc(q[0], q[1], 11 * (1 + Math.sin(t * 5) * 0.1), 0, 7); g.fill(); g.stroke(); } }
    // своя точка
    this.wayAt = null;
    if (I.way) { const q = P(I.way.stop.x, I.way.stop.z); this.wayAt = q; pin(g, q[0], q[1], '#a98bff', 1.12); }
    // машина — стрелка по направлению езды
    if (I.car) {
      const q = P(I.car.x, I.car.z), h = [Math.sin(I.car.a), Math.cos(I.car.a)], d = [viewU(h[0], h[1]), -viewV(h[0], 0, h[1])], a = Math.atan2(d[0], -d[1]);
      g.save(); g.translate(q[0], q[1]); g.rotate(a); g.fillStyle = '#62eeae'; g.strokeStyle = '#3a1728'; g.lineWidth = 3.5; g.lineJoin = 'round';
      g.beginPath(); g.moveTo(0, -17); g.lineTo(12, 12); g.lineTo(0, 5); g.lineTo(-12, 12); g.closePath(); g.stroke(); g.fill(); g.restore();
    }
    this.drawn++;
  }
}
function rrect(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function pin(g, x, y, col, s = 1) {
  g.fillStyle = col; g.strokeStyle = '#441c2c'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y + 3);
  g.bezierCurveTo(x - 17 * s, y - 14 * s, x - 11 * s, y - 31 * s, x, y - 31 * s); g.bezierCurveTo(x + 11 * s, y - 31 * s, x + 17 * s, y - 14 * s, x, y + 3); g.fill(); g.stroke();
  g.fillStyle = '#fff3dc'; g.beginPath(); g.arc(x, y - 19 * s, 5 * s, 0, 7); g.fill();
}
// место подписи района: середина квартала в его пределах, дальше всего от адресов (чтобы не спорить с их подписями)
const DIST_AT = {};
function districtSpots(D) {
  if (D.id === 'far') return [[{ x: (PORT.x0 + PORT.x1) / 2 - 20, z: (PORT.z0 + PORT.PN.z) / 2 }, 'Порт'], [{ x: (AIR.x0 + AIR.x1) / 2, z: AIR.z1 - 32 }, 'Аэропорт']]; // над штабелями и над лётным полем
  return [[districtAt(D), D.name]];
}
function districtAt(D) {
  if (DIST_AT[D.id]) return DIST_AT[D.id];
  const ps = D.pois.map(id => pois.find(p => p.id === id)).filter(Boolean), xs = ps.map(p => p.stop.x), zs = ps.map(p => p.stop.z);
  const x0 = Math.min(...xs) - 20, x1 = Math.max(...xs) + 20, z0 = Math.min(...zs) - 20, z1 = Math.max(...zs) + 20;
  let best = null, bd = -1;
  for (const b of blocks) {
    if (b.cx < x0 || b.cx > x1 || b.cz < z0 || b.cz > z1) continue;
    const d = Math.min(...pois.map(p => Math.hypot(p.stop.x - b.cx, p.stop.z - b.cz)));
    if (d > bd) { bd = d; best = b; }
  }
  return (DIST_AT[D.id] = best ? { x: best.cx, z: best.cz } : { x: xs.reduce((a, v) => a + v, 0) / xs.length, z: zs.reduce((a, v) => a + v, 0) / zs.length });
}
