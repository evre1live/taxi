// Модели машин из Tripo: сетка — models/<id>.mesh.json, текстура — models/<id>.webp (готовит tools/cars.py).
// Если файл не пришёл (нет сети, страница открыта с диска), игра рисует прежние машины из кода.
import * as THREE from 'three';
import MAN from '../../assets/models/manifest.json';
import { U } from './gfx.js';

export const MODELS = MAN.models;
export const TAXI_MODEL = {};   // машина игрока → модель
export const TRAFFIC_MODELS = []; // модели для потока
for (const m of Object.values(MODELS)) { if (m.car) TAXI_MODEL[m.car] = m.id; else if (m.group === 'traffic') TRAFFIC_MODELS.push(m.id); }
const BASE = 'models/';
const cache = new Map(), done = new Map();

// двоичные данные сетки лежат в JSON строкой base64
function unpack(j) { const s = atob(j.data), n = s.length, u = new Uint8Array(n); for (let i = 0; i < n; i++) u[i] = s.charCodeAt(i); return u.buffer; }
// сетка: заголовок 40 байт, затем вершины (u16×3), координаты текстуры (u16×2), нормали (i8×3), индексы
export function parseMesh(buf) {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x31435854) throw new Error('не сетка машины');
  const nv = dv.getUint32(4, true), ni = dv.getUint32(8, true), wide = dv.getUint32(12, true) & 1;
  const mn = [dv.getFloat32(16, true), dv.getFloat32(20, true), dv.getFloat32(24, true)], mx = [dv.getFloat32(28, true), dv.getFloat32(32, true), dv.getFloat32(36, true)];
  let o = 40;
  const qp = new Uint16Array(buf, o, nv * 3); o += nv * 6;
  const quv = new Uint16Array(buf, o, nv * 2); o += nv * 4;
  const qn = new Int8Array(buf, o, nv * 3); o += nv * 3; o += (4 - o % 4) % 4;
  const idx = wide ? new Uint32Array(buf, o, ni) : new Uint16Array(buf, o, ni);
  const pos = new Float32Array(nv * 3);
  for (let k = 0; k < 3; k++) { const a = mn[k], s = (mx[k] - mn[k]) / 65535; for (let i = k; i < nv * 3; i += 3) pos[i] = a + qp[i] * s; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(qn, 3, true));
  g.setAttribute('uv', new THREE.BufferAttribute(quv, 2, true));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere(); g.computeBoundingBox();
  return g;
}

// материал машины: цвет из текстуры; в альфа-канале — маска фар, фонарей и таблички (светятся в темноте).
// cut — общие для машины данные о дверях, багажнике и колёсах: кузов рисуется без них, а каждая часть — отдельно
// (та же сетка, лишние точки отбрасывает шейдер), поэтому двери открываются, а колёса крутятся без резки модели.
// keep: −1 — кузов; 0, 1 — двери; 2 — багажник; 10…13 — колёса.
export function carMat(map, opts = {}, cut = null, keep = -1) {
  const m = new THREE.MeshLambertMaterial({ map, ...opts });
  m.shadowSide = THREE.DoubleSide;
  const own = cut ? { ...cut, uKeep: { value: keep } } : null;
  if (cut) m.defines = { CAR_CUT: '' };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNight = U.uNight;
    if (own) Object.assign(sh.uniforms, own);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\n#ifdef CAR_CUT\nvarying vec3 vLoc;\n#endif')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef CAR_CUT\n vLoc = position;\n#endif');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float uNight;
#ifdef CAR_CUT
uniform vec3 uBoxMin[3]; uniform vec3 uBoxMax[3]; uniform vec3 uBoxOn; uniform vec4 uWheel[4]; uniform float uWheelHW; uniform float uKeep;
varying vec3 vLoc;
bool inBox(vec3 a, vec3 b) { return all(greaterThanEqual(vLoc, a)) && all(lessThanEqual(vLoc, b)); }
bool inWheel(vec4 w) { return abs(vLoc.x - w.x) < uWheelHW && distance(vLoc.yz, w.yz) < w.w; }
#endif`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
#ifdef CAR_CUT
  { bool wh = inWheel(uWheel[0]) || inWheel(uWheel[1]) || inWheel(uWheel[2]) || inWheel(uWheel[3]);
    if (uKeep < -0.5) { if (wh || (uBoxOn.x > 0.5 && inBox(uBoxMin[0], uBoxMax[0])) || (uBoxOn.y > 0.5 && inBox(uBoxMin[1], uBoxMax[1])) || (uBoxOn.z > 0.5 && inBox(uBoxMin[2], uBoxMax[2]))) discard; }
    else if (uKeep < 2.5) { if (wh || !(uKeep < 0.5 ? inBox(uBoxMin[0], uBoxMax[0]) : uKeep < 1.5 ? inBox(uBoxMin[1], uBoxMax[1]) : inBox(uBoxMin[2], uBoxMax[2]))) discard; }
    else if (!(uKeep < 10.5 ? inWheel(uWheel[0]) : uKeep < 11.5 ? inWheel(uWheel[1]) : uKeep < 12.5 ? inWheel(uWheel[2]) : inWheel(uWheel[3]))) discard; }
#endif`)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  { float gk = clamp((1.0 - diffuseColor.a) * 2.0, 0.0, 1.0); totalEmissiveRadiance += diffuseColor.rgb * gk * (0.15 + 1.25 * uNight); }');
  };
  m.customProgramCacheKey = () => 'carTex' + (opts.side || 0) + (cut ? 'cut' : '');
  return m;
}
// данные о частях машины для carMat: ящики дверей и багажника, цилиндры колёс
export function cutUniforms() {
  const V = (n, f) => Array.from({ length: n }, f);
  return { uBoxMin: { value: V(3, () => new THREE.Vector3()) }, uBoxMax: { value: V(3, () => new THREE.Vector3()) }, uBoxOn: { value: new THREE.Vector3() }, uWheel: { value: V(4, () => new THREE.Vector4(0, -9, 0, 0)) }, uWheelHW: { value: 0.14 } };
}
function setupTex(t) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; return t; }
const loadTex = (url) => new Promise((res, rej) => new THREE.TextureLoader().load(url, t => res(setupTex(t)), undefined, () => rej(new Error('текстура ' + url))));

// загрузка модели: { id, meta, geo, tex, mat } или null, если не вышло
export function loadModel(id) {
  if (!MODELS[id]) return Promise.resolve(null);
  if (!cache.has(id)) cache.set(id, (async () => {
    try {
      const [buf, tex] = await Promise.all([fetch(BASE + id + '.mesh.json').then(r => { if (!r.ok) throw new Error('сетка ' + r.status); return r.json(); }).then(unpack), loadTex(BASE + id + '.webp')]);
      const m = { id, meta: MODELS[id], geo: parseMesh(buf), tex };
      m.mat = carMat(tex);
      done.set(id, m);
      return m;
    } catch (e) { console.warn('Модель ' + id + ' не загрузилась — рисуем машину из кода.', e && e.message); return null; }
  })());
  return cache.get(id);
}
export const loadModels = (ids) => Promise.all(ids.map(loadModel));
// уже загруженная модель (или null)
export const model = (id) => done.get(id) || null;
export const taxiModel = (carId) => (TAXI_MODEL[carId] ? model(TAXI_MODEL[carId]) : null);

// ---------- перекраска кузова для потока ----------
const rgb2hsv = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0; if (d > 1e-6) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; } return [h, mx > 0 ? d / mx : 0, mx]; };
const hsv2rgb = (h, s, v) => { const c = v * s, x = c * (1 - Math.abs((h / 60) % 2 - 1)), m = v - c; const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return [r + m, g + m, b + m]; };
// paint — цвет краски в текстуре модели [h, s, v]; color — новый цвет (0xRRGGBB). Блики и тени краски сохраняются.
export function repaint(tex, paint, color) {
  const img = tex.image, w = img.width, h = img.height;
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const id = g.getImageData(0, 0, w, h), d = id.data;
  const [ph, ps, pv] = paint, T = rgb2hsv((color >> 16 & 255) / 255, (color >> 8 & 255) / 255, (color & 255) / 255);
  for (let i = 0; i < d.length; i += 4) {
    const [hh, s, v] = rgb2hsv(d[i] / 255, d[i + 1] / 255, d[i + 2] / 255);
    let dh = Math.abs(hh - ph); if (dh > 180) dh = 360 - dh;
    const k = Math.min(1, Math.max(0, (42 - dh) / 14)) * Math.min(1, Math.max(0, (s - 0.1) / 0.14));
    if (k <= 0) continue;
    const ns = Math.min(1, s / ps * T[1]), nv = Math.min(1, v / pv * T[2]);
    const [r, gg, b] = hsv2rgb(T[0], ns, nv);
    d[i] += (r * 255 - d[i]) * k; d[i + 1] += (gg * 255 - d[i + 1]) * k; d[i + 2] += (b * 255 - d[i + 2]) * k;
  }
  g.putImageData(id, 0, 0);
  return setupTex(new THREE.CanvasTexture(cv));
}
