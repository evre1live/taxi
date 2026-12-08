// Розовые фламинго (этап 12.2): 30 садовых фигурок спрятаны по городу — во дворах, у причалов, в парках, в аэропорту.
// Проехать рядом — подобрать: +$15, все 30 — ещё $300. Найденные — в S.flam (номера). Места нашёл поиск по городу:
// туда можно доехать от дорог, вокруг 4 м свободно, от дороги 6–40 м, не у адресов заказов и не на дорожках трамплинов.
import * as THREE from 'three';
import { Batch } from './geom.js';
import { carMaterials } from './car.js';
import { CURB } from './map.js';
import { S, save } from './save.js';

export const FLAM = { r: 3.4, pay: 15, all: 300, near: 70, spots: [
  [-14.6, 59], [-454.6, 463], [-478.6, -121], [329.4, -61], [-346.6, 171], [117.4, 299], [-130.6, 303], [-246.6, -205], [-318.6, -17], [-270.6, 463],
  [-486.6, 71], [-54.6, -101], [-438.6, 303], [-22.6, 203], [-370.6, -185], [117.4, 83], [61.4, -73], [-122.6, 3], [-326.6, 287], [341.4, 51],
  [-254.6, 111], [-422.6, -17], [-482.6, 175], [-370.6, 391], [-298.6, -121], [-342.6, 71], [257.4, -9], [57.4, 231], [-402.6, 119], [-486.6, 251]] };

// фигурка: тело-капля, шея дугой, голова с клювом, ноги-палочки, подставка; розовое светится в темноте
function flamGeo() {
  const b = new Batch(), P = 0xff6fa8, P2 = 0xe2457f, K = 0x2a2230, Y = 0xffd27a;
  b.ball(0, 1.05, 0, 0.42, 0.3, 0.26, P, { g: 0.45, col2: P2, ws: 10, hs: 6 });
  b.ball(-0.34, 1.16, 0, 0.18, 0.1, 0.14, P2, { g: 0.35 }); // хвост
  b.tube([[0.28, 1.15, 0], [0.42, 1.45, 0], [0.36, 1.78, 0], [0.46, 1.98, 0]], 0.07, 6, P, { g: 0.45 });
  b.ball(0.5, 2.02, 0, 0.13, 0.11, 0.11, P, { g: 0.45 });
  b.tube([[0.6, 2.02, 0], [0.74, 1.94, 0], [0.78, 1.86, 0]], 0.04, 5, K); // клюв
  b.ball(0.55, 2.06, 0.07, 0.025, 0.025, 0.025, K); b.ball(0.55, 2.06, -0.07, 0.025, 0.025, 0.025, K);
  for (const z of [-0.09, 0.09]) b.tube([[0.02, 0.78, z], [0.04, 0.42, z], [0.0, 0.06, z]], 0.028, 4, Y);
  b.cyl(0, 0, 0, 0.32, 0.36, 0.08, 10, 0xf6efe4);
  return b.build();
}

export class Flamingos {
  constructor(scene) {
    this.scene = scene; this.events = []; this.t = 0; this.off = false;
    const geo = flamGeo(), n = FLAM.spots.length;
    this.mesh = new THREE.InstancedMesh(geo, carMaterials().sharedMat, n); this.mesh.castShadow = true; this.mesh.name = 'flamingos';
    this.mesh.frustumCulled = false; scene.add(this.mesh); this.m = new THREE.Matrix4(); this.q = new THREE.Quaternion(); this.v = new THREE.Vector3(); this.s = new THREE.Vector3();
    this.place(0);
  }
  get got() { return S.flam || (S.flam = []); }
  has(i) { return this.got.includes(i); }
  get found() { return this.got.length; }
  // стоят на подставке, покачиваются и медленно поворачиваются; найденные пропадают
  place(t) {
    const up = new THREE.Vector3(0, 1, 0);
    FLAM.spots.forEach(([x, z], i) => {
      const k = this.has(i) ? 0 : 1, a = t * 0.6 + i * 1.7;
      this.q.setFromAxisAngle(up, a); this.v.set(x, CURB + Math.sin(t * 2 + i) * 0.05, z); this.s.set(k * 1.25, k * 1.25, k * 1.25);
      this.mesh.setMatrixAt(i, this.m.compose(this.v, this.q, this.s));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
  // car — такси; рядом — подобрать
  update(dt, car) {
    this.t += dt; if (this.off) return;
    this.acc = (this.acc || 0) + dt; if (this.acc > 1 / 20) { this.acc = 0; this.place(this.t); }
    if (!car || car.fly) return;
    FLAM.spots.forEach(([x, z], i) => {
      if (this.has(i) || Math.abs(car.x - x) > FLAM.r || Math.abs(car.z - z) > FLAM.r || Math.hypot(car.x - x, car.z - z) > FLAM.r) return;
      this.got.push(i); const all = this.found === FLAM.spots.length;
      this.events.push({ t: 'flam', i, n: this.found, of: FLAM.spots.length, pay: FLAM.pay + (all ? FLAM.all : 0), all }); save(); this.place(this.t);
    });
  }
  // для мини-карты: ещё не найденные рядом с такси
  near(car, out = []) { out.length = 0; FLAM.spots.forEach(([x, z], i) => { if (!this.has(i) && Math.hypot(car.x - x, car.z - z) < FLAM.near) out.push({ x, z }); }); return out; }
}
