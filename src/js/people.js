// Люди: фигурки из частей, все рисуются инстансами (десяток вызовов отрисовки на всех).
import * as THREE from 'three';
import { rng } from './geom.js';

const SKIN = [0xf2c9a8, 0xe6b090, 0xd09a74, 0xb07a55, 0x8f5f42, 0x6e4630];
const HAIR = [0x2a1c1c, 0x2a1c1c, 0x4a3024, 0x7a5030, 0xc9a050, 0xe8d090, 0xb8402a, 0xd9d2cc];
const TOPS = [0xfff6ea, 0xff5a8a, 0x4fa8b8, 0xffc94a, 0x8fd9bb, 0xff7f66, 0x9a6aa8, 0x6f9fd0, 0xf5a8c8, 0x3f8f86, 0xfff0a0, 0xe8503f];
const BOTS = [0x3a4a6a, 0xfff6ea, 0x8a6a4a, 0x2a2a3a, 0xd9c8a8, 0xff8fa8, 0x4f6fa8, 0x6a8f6a];

export function randomLook(R, o = {}) {
  const t = R();
  const legs = o.legs || (t < 0.34 ? 'pants' : t < 0.7 ? 'shorts' : t < 0.86 ? 'skirt' : 'dress');
  const top = o.top !== undefined ? o.top : R.pick(TOPS);
  const hatR = R();
  return {
    skin: o.skin !== undefined ? o.skin : R.pick(SKIN), hair: o.hair !== undefined ? o.hair : R.pick(HAIR),
    hairLong: o.hairLong !== undefined ? o.hairLong : (legs === 'skirt' || legs === 'dress' ? R() < 0.8 : R() < 0.12),
    top, bottom: o.bottom !== undefined ? o.bottom : (legs === 'dress' ? top : R.pick(BOTS)), legs,
    hat: o.hat !== undefined ? o.hat : (hatR < 0.12 ? 'straw' : hatR < 0.22 ? 'cap' : hatR < 0.25 ? 'fedora' : null),
    hatCol: o.hatCol !== undefined ? o.hatCol : R.pick([0xfff6ea, 0xe35d4f, 0x4f8fd0, 0x3a2a36, 0xffc94a]),
    glasses: o.glasses !== undefined ? o.glasses : R() < 0.22,
    bag: o.bag !== undefined ? o.bag : (R() < 0.16 ? 'tote' : R() < 0.06 ? 'backpack' : null), bagCol: o.bagCol !== undefined ? o.bagCol : R.pick([0x8fd9bb, 0xff8fa8, 0xd9a070, 0x4f6fa8, 0xfff6ea, 0x62f0b4]),
    sleeves: o.sleeves !== undefined ? o.sleeves : R() < 0.5, shoes: R.pick([0xfff6ea, 0x3a2a36, 0x8a5a40, 0xff8fa8]),
    h: o.h || R.range(0.93, 1.06),
  };
}

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), _p = new THREE.Vector3(), _s = new THREE.Vector3(), _c = new THREE.Color();
const ZERO = new THREE.Matrix4().makeScale(0, 0, 0);

function boxG(w, h, d, oy) { const g = new THREE.BoxGeometry(w, h, d); g.translate(0, oy, 0); return g; }

export class People {
  constructor(scene, max = 200) {
    this.max = max; this.list = []; this.free = [];
    for (let i = max - 1; i >= 0; i--) this.free.push(i);
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const mk = (geo, n, cast) => { const m = new THREE.InstancedMesh(geo, mat, n); m.count = n; m.castShadow = !!cast; m.receiveShadow = false; m.frustumCulled = false; m.renderOrder = 2; for (let i = 0; i < n; i++) m.setMatrixAt(i, ZERO); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.setColorAt(0, _c.set(0xffffff)); scene.add(m); return m; };
    const brim = new THREE.CylinderGeometry(0.27, 0.29, 0.03, 10); const crown = new THREE.CylinderGeometry(0.13, 0.15, 0.12, 8); crown.translate(0, 0.07, 0);
    const hatG = mergeGeo([brim, crown]);
    const capG = mergeGeo([(() => { const g = new THREE.SphereGeometry(0.145, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2); return g; })(), (() => { const g = new THREE.BoxGeometry(0.2, 0.02, 0.16); g.translate(0, 0.01, 0.17); return g; })()]);
    const skirtG = new THREE.CylinderGeometry(0.17, 0.3, 1, 8); skirtG.translate(0, -0.5, 0);
    const hairG = new THREE.SphereGeometry(0.15, 8, 5, 0, Math.PI * 2, 0, Math.PI * 0.55); hairG.translate(0, 0.01, -0.012);
    const hairBackG = boxG(0.26, 0.34, 0.1, -0.14); hairBackG.translate(0, 0, -0.1);
    this.m = {
      torso: mk(boxG(0.38, 0.56, 0.22, 0.28), max, true), legU: mk(boxG(0.15, 0.44, 0.17, -0.22), max * 2, true), legL: mk(mergeGeo([boxG(0.125, 0.4, 0.14, -0.2), (() => { const g = new THREE.BoxGeometry(0.13, 0.08, 0.24); g.translate(0, -0.4, 0.04); return g; })()]), max * 2, true),
      armU: mk(boxG(0.11, 0.3, 0.12, -0.15), max * 2, false), armL: mk(boxG(0.09, 0.3, 0.1, -0.15), max * 2, false),
      head: mk(new THREE.SphereGeometry(0.135, 9, 7), max, true), hair: mk(hairG, max, false), hairBack: mk(hairBackG, max, false),
      hat: mk(hatG, max, false), cap: mk(capG, max, false), skirt: mk(skirtG, max, true), bag: mk(boxG(1, 1, 1, 0), max, true), glasses: mk(boxG(0.25, 0.05, 0.04, 0), max, false),
    };
    this.dirtyColors = true;
  }
  add(o = {}) {
    if (!this.free.length) return null;
    const idx = this.free.pop();
    const R = rng((o.seed || (idx * 7919 + 13)) >>> 0);
    const p = { idx, x: o.x || 0, y: o.y !== undefined ? o.y : 0.14, z: o.z || 0, a: o.a || 0, pose: o.pose || 'stand', phase: R() * 6.28, speed: 0, moving: false, look: o.look || randomLook(R, o), vis: true, hop: 0, tilt: 0, wave: 0, carry: 0, scale: 1, dirty: true, static: !!o.static, t: 0 };
    this.list.push(p); this.colors(p);
    return p;
  }
  remove(p) {
    const i = this.list.indexOf(p); if (i < 0) return;
    this.list.splice(i, 1); this.hide(p); this.free.push(p.idx);
  }
  hide(p) { const M = this.m, i = p.idx; for (const k of ['torso', 'head', 'hair', 'hairBack', 'hat', 'cap', 'skirt', 'bag', 'glasses']) { M[k].setMatrixAt(i, ZERO); M[k].instanceMatrix.needsUpdate = true; } for (const k of ['legU', 'legL', 'armU', 'armL']) { M[k].setMatrixAt(i * 2, ZERO); M[k].setMatrixAt(i * 2 + 1, ZERO); M[k].instanceMatrix.needsUpdate = true; } }
  colors(p) {
    const M = this.m, i = p.idx, L = p.look;
    const set = (k, j, c) => M[k].setColorAt(j, _c.set(c));
    set('torso', i, L.top); set('head', i, L.skin); set('hair', i, L.hair); set('hairBack', i, L.hair); set('hat', i, L.hat === 'fedora' ? 0x5a4a3a : 0xf2dca8); set('cap', i, L.hatCol);
    set('skirt', i, L.bottom); set('bag', i, L.bagCol); set('glasses', i, 0x2a2230);
    const short = L.legs === 'shorts' || L.legs === 'skirt' || L.legs === 'dress';
    for (const j of [i * 2, i * 2 + 1]) { set('legU', j, L.legs === 'skirt' || L.legs === 'dress' ? L.skin : L.bottom); set('legL', j, short ? L.skin : L.bottom); set('armU', j, L.sleeves ? L.top : L.skin); set('armL', j, L.skin); }
    for (const k in M) if (M[k].instanceColor) M[k].instanceColor.needsUpdate = true;
  }
  // обновить матрицы: неподвижные — один раз, остальные — каждый кадр
  update(dt) {
    const M = this.m; let any = false;
    for (const p of this.list) {
      if (p.static && !p.dirty) continue;
      if (!p.vis) { if (p.dirty) { this.hide(p); p.dirty = false; } continue; }
      any = true; p.dirty = false;
      if (p.moving) p.phase += dt * (5.2 + p.speed * 3.4);
      if (p.hop > 0) p.hop = Math.max(0, p.hop - dt * 2.6);
      this.pose(p);
    }
    if (any) for (const k in M) M[k].instanceMatrix.needsUpdate = true;
  }
  pose(p) {
    const M = this.m, i = p.idx, L = p.look, sc = L.h * p.scale;
    const cy = Math.cos(p.a), sy = Math.sin(p.a);
    let tilt = p.tilt, baseY = p.y + Math.sin(Math.min(1, p.hop) * Math.PI) * 0.45;
    let l1 = 0, l2 = 0, k1 = 0, k2 = 0, a1 = 0, a2 = 0, f1 = 0, f2 = 0, hipY = 0.86, lean = 0;
    const ph = p.phase;
    if (p.pose === 'sit') { l1 = l2 = -1.5; k1 = k2 = 1.5; hipY = 0.5; a1 = a2 = -0.5; f1 = f2 = -0.7; }
    else if (p.pose === 'lie') { tilt = -Math.PI / 2 + 0.12; hipY = 0.86; a1 = 0.1; a2 = -0.1; baseY -= 0.0; }
    else if (p.moving) {
      const s = Math.sin(ph), amp = Math.min(0.75, 0.42 + p.speed * 0.12);
      l1 = -s * amp; l2 = s * amp; k1 = Math.max(0, Math.cos(ph)) * 0.8 * amp; k2 = Math.max(0, -Math.cos(ph)) * 0.8 * amp;
      a1 = s * amp * 0.8; a2 = -s * amp * 0.8; f1 = f2 = -0.25;
      baseY += Math.abs(Math.cos(ph)) * 0.035; lean = Math.min(0.14, p.speed * 0.035);
    } else { a1 = 0.04; a2 = -0.04; }
    if (p.wave > 0) { a2 = -2.7 + Math.sin(p.t * 9) * 0.35; f2 = -0.3; }
    if (p.carry) { a1 = 0.12; f1 = 0; }
    const put = (mesh, j, ox, oy, oz, ax, sx = 1, syy = 1, sz = 1) => {
      const ct = Math.cos(tilt + lean), st = Math.sin(tilt + lean);
      const y2 = oy * ct - oz * st, z2 = oy * st + oz * ct;
      _p.set(p.x + (ox * cy + z2 * sy) * sc, baseY + y2 * sc, p.z + (-ox * sy + z2 * cy) * sc);
      _e.set(tilt + lean + ax, p.a, 0, 'YXZ'); _q.setFromEuler(_e); _s.set(sx * sc, syy * sc, sz * sc);
      mesh.setMatrixAt(j, _m.compose(_p, _q, _s));
    };
    const skirt = L.legs === 'skirt' || L.legs === 'dress';
    put(M.torso, i, 0, hipY, 0, 0);
    // ноги
    const legs = [[-0.1, l1, k1], [0.1, l2, k2]];
    for (let k = 0; k < 2; k++) {
      const [lx, th, kn] = legs[k];
      put(M.legU, i * 2 + k, lx, hipY, 0, th);
      put(M.legL, i * 2 + k, lx, hipY - 0.44 * Math.cos(th), -0.44 * Math.sin(th), th + kn);
    }
    // руки
    const arms = [[-0.245, a1, f1], [0.245, a2, f2]];
    for (let k = 0; k < 2; k++) {
      const [ax, th, fo] = arms[k], sh = hipY + 0.53;
      put(M.armU, i * 2 + k, ax, sh, 0, th);
      put(M.armL, i * 2 + k, ax, sh - 0.3 * Math.cos(th), -0.3 * Math.sin(th), th + fo);
    }
    const hy = hipY + 0.71;
    put(M.head, i, 0, hy, 0.01, 0, 1, 1.08, 1);
    put(M.hair, i, 0, hy + 0.005, 0, -0.12);
    if (L.hairLong) put(M.hairBack, i, 0, hy + 0.06, 0, 0.05); else M.hairBack.setMatrixAt(i, ZERO);
    if (L.hat === 'straw' || L.hat === 'fedora') put(M.hat, i, 0, hy + 0.1, 0, -0.08, L.hat === 'fedora' ? 0.8 : 1, 1, L.hat === 'fedora' ? 0.8 : 1); else M.hat.setMatrixAt(i, ZERO);
    if (L.hat === 'cap') put(M.cap, i, 0, hy + 0.035, 0.0, -0.05); else M.cap.setMatrixAt(i, ZERO);
    if (L.glasses) put(M.glasses, i, 0, hy + 0.02, 0.118, 0); else M.glasses.setMatrixAt(i, ZERO);
    if (skirt && p.pose !== 'lie') put(M.skirt, i, 0, hipY + 0.06, p.pose === 'sit' ? 0.12 : 0, p.pose === 'sit' ? -1.1 : 0, 1, L.legs === 'dress' ? 0.62 : 0.42, 1); else M.skirt.setMatrixAt(i, ZERO);
    // сумка / чемодан / рюкзак
    if (L.bag === 'suitcase') { put(M.bag, i, 0.42, 0.36, 0.05, 0, 0.36, 0.62, 0.24); }
    else if (L.bag === 'tote') { const th = arms[0][1]; put(M.bag, i, -0.3, hipY + 0.53 - 0.62 * Math.cos(th) - 0.12, -0.62 * Math.sin(th), 0, 0.1, 0.26, 0.3); }
    else if (L.bag === 'backpack') put(M.bag, i, 0, hipY + 0.2, -0.17, 0, 0.3, 0.38, 0.14);
    else M.bag.setMatrixAt(i, ZERO);
  }
}

function mergeGeo(list) {
  let n = 0; for (const g of list) n += (g.index ? g.index.count : g.attributes.position.count);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3); let o = 0;
  for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; pos.set(g.attributes.position.array, o); nor.set(g.attributes.normal.array, o); o += g.attributes.position.array.length; }
  const out = new THREE.BufferGeometry(); out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  return out;
}
