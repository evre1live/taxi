// Контейнер города: геометрия копится по кускам (чанкам) и в конце превращается в сетки.
import * as THREE from 'three';
import { Batch, TBatch } from './geom.js';
import { makeMain, makeDepth, makeTex, TEX, U, addKeepA } from './gfx.js';
import { placeholder } from './sites.js';

const CX = 37.5, CZ = 38;

export class World {
  constructor(atlas) {
    this.atlas = atlas;
    this.chunks = new Map();
    this.group = new THREE.Group();
    this.mats = null;
    this.nightMats = [];
    this.stats = { tris: 0, meshes: 0 };
    this.statics = [];   // неподвижные люди (сидят, стоят, лежат)
    this.wetK = 0.42;     // сила отражений огней в асфальте (вечером; в дождь будет больше)
    this.lmK = 1;         // сила ночного света фонарей и неона на земле и стенах
    this.boats = [];
    this.sites = [];      // знаковые места моделями (см. sites.js)
    this.caps = [];       // запасные версии из кода для моделей Tripo (см. capture)
  }
  // Запасная версия из кода, пока модель Tripo в пути или если она не пришла: всё, что строится через возвращённый «мир»,
  // копится в своём наборе слоёв, а в finalize становится отдельной группой сеток (cap.group) — её можно убрать целиком.
  capture() {
    const c = this.mkChunk('cap' + this.caps.length); this.caps.push(c);
    const w = Object.create(this); w.at = () => c; w.cap = c;
    return w;
  }
  mkChunk(k) {
    return { k, main: new Batch(), road: new TBatch(), hwy: new TBatch(), tile: new TBatch(), pave: new TBatch(), grain: new TBatch(), grass: new TBatch(), roof: new TBatch(), wood: new TBatch(), sign: new TBatch(), decal: new TBatch(), neon: new TBatch(), nglow: new TBatch(), halo: new TBatch(), wet: new TBatch() };
  }
  person(x, z, a, o = {}) { this.statics.push({ x, z, a, y: o.y, pose: o.pose || 'stand', ...o }); }
  key(x, z) { return Math.floor((x + 150) / CX) + ',' + Math.floor((z + 114) / CZ); }
  at(x, z) {
    const k = this.key(x, z);
    let c = this.chunks.get(k);
    if (!c) { c = this.mkChunk(k); this.chunks.set(k, c); }
    return c;
  }
  makeMaterials() {
    const a = this.atlas.tex;
    this.mats = {
      main: makeMain(), depth: makeDepth(),
      road: makeTex(TEX.asphalt, { wet: 1 }), hwy: makeTex(TEX.asphalt, { wet: 1 }), tile: makeTex(TEX.tile, { wet: 2 }), pave: makeTex(TEX.pave, { wet: 2 }), grain: makeTex(TEX.grain, { wet: 3 }), grass: makeTex(TEX.grass), roof: makeTex(TEX.roof), wood: makeTex(TEX.wood, { wet: 3 }),
      sign: makeTex(a, { alphaTest: 0.4 }),
      decal: makeTex(a, { transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }),
      neon: new THREE.MeshBasicMaterial({ map: a, transparent: true, depthWrite: false, toneMapped: false, vertexColors: true }),
      nglow: addKeepA(new THREE.MeshBasicMaterial({ map: a, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, vertexColors: true })),
      halo: addKeepA(new THREE.MeshBasicMaterial({ map: TEX.glow, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, vertexColors: true })),
      // отражения огней в вечернем асфальте и в воде
      wet: addKeepA(new THREE.MeshBasicMaterial({ map: TEX.streak, transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending, vertexColors: true, color: 0x000000 })),
    };
    return this.mats;
  }
  // превратить накопленное в сетки
  finalize() {
    const M = this.mats || this.makeMaterials();
    const cfg = {
      main: { cast: true, recv: true, depth: true }, road: { recv: true }, hwy: { recv: true }, tile: { recv: true }, pave: { recv: true }, grain: { recv: true }, grass: { recv: true }, wood: { recv: true, cast: true },
      roof: { cast: true, recv: true }, sign: { recv: true }, decal: { recv: true, order: 2 }, wet: { order: 3 }, neon: { order: 5 }, nglow: { order: 6 }, halo: { order: 7 },
    };
    for (const c of [...this.chunks.values(), ...this.caps]) {
      const into = c.k.startsWith('cap') ? (c.group = new THREE.Group()) : this.group;
      if (into !== this.group) { c.group.name = c.k; this.group.add(c.group); }
      for (const name of Object.keys(cfg)) {
        const b = c[name]; if (!b || !b.pos.length) continue;
        const mesh = new THREE.Mesh(b.build(), M[name]);
        const f = cfg[name];
        mesh.castShadow = !!f.cast; mesh.receiveShadow = !!f.recv;
        if (f.depth) mesh.customDepthMaterial = M.depth;
        if (f.order) mesh.renderOrder = f.order;
        mesh.matrixAutoUpdate = false; mesh.name = name + ':' + c.k;
        into.add(mesh);
        this.stats.tris += b.tris; this.stats.meshes++;
        c[name] = null;
      }
    }
    this.chunks.clear();
    for (const S of this.sites) if (!S.mesh && !S.ph) { if (S.cap && S.cap.group) { S.ph = S.cap.group; continue; } S.ph = placeholder(S, M.main, M.depth); this.group.add(S.ph); this.stats.meshes++; }
  }
  // яркость неона и ореолов по времени суток
  setNight(n) {
    if (!this.mats) return;
    const M = this.mats;
    const hdr = U.uHdr.value, hk = 1 + (hdr - 1) * n, real = hdr > 1; // с обработкой кадра неон ярче белого и светится сам, рисованные ореолы приглушаются
    M.neon.color.setScalar((0.82 + 0.18 * n) * hk);
    M.nglow.color.setScalar((0.12 + 0.5 * n) * (real ? 0.5 : 1));
    M.halo.color.setScalar(Math.max(0, n * 1.1 - 0.1) * (real ? 0.8 : 1));
    const wetNow = U.uWet.value; // в дождь асфальт отражает огни вдвое-втрое сильнее, а зажигаются отражения раньше
    M.wet.color.setScalar(Math.max(0, n - 0.3 + 0.25 * wetNow) / 0.7 * this.wetK * (1 + 1.5 * wetNow) * (real ? 1 : 0.38) * (1 - 0.7 * Math.max(0, n - 0.5) * 2 * (1 - wetNow))); // без обработки кадра сложение цветов грубее — отражения слабее; ночью сухой асфальт блестит меньше, чем в дождь
    U.uNight.value = n;
    // свет фонарей и вывесок на земле и стенах зажигается к ночи (карта света, lightmap.js)
    const lk = Math.min(1, Math.max(0, (n - 0.4) / 0.5)); U.uLmK.value = lk * lk * (3 - 2 * lk) * this.lmK;
  }
}
