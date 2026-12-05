// Машина игрока: аркадная физика, столкновения, подвеска «на глаз», двери и багажник.
import * as THREE from 'three';
import { Batch, shade } from './geom.js';
import { C } from './config.js';
import { CARS, buildCar } from './vehicles.js';
import { queryColliders, surfaceR, nodes, CURB } from './map.js';
import { makeMain, TEX } from './gfx.js';

const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const DYN = 2; // порядок отрисовки подвижных объектов
let sharedMat = null, xrayMat = null, beamMat = null;
export function carMaterials() {
  if (!sharedMat) {
    sharedMat = makeMain();
    xrayMat = new THREE.MeshBasicMaterial({ color: 0x62eeae, opacity: 0.4, blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthFunc: THREE.GreaterDepth, depthWrite: false, toneMapped: false,
      stencilWrite: true, stencilRef: 1, stencilFunc: THREE.NotEqualStencilFunc, stencilZPass: THREE.ReplaceStencilOp });
    beamMat = new THREE.MeshBasicMaterial({ map: TEX.beam, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, color: 0x000000 });
  }
  return { sharedMat, xrayMat, beamMat };
}
// части кузова, которые открываются
function doorBatch(S, col, side) {
  const b = new Batch(), hw = S.W / 2, z0 = -1.0, z1 = -0.04, x = 0.035 * side;
  // панель двери (ось вращения — передняя кромка, локальный ноль)
  b.box2(Math.min(0, x), 0.34, z0 - z1, Math.max(0, x), S.belt, 0, col, { f: 63 });
  b.box2(Math.min(0, x * 0.7), S.belt, z0 - z1 + 0.05, Math.max(0, x * 0.7), S.roof - 0.1, -0.05, 0xfff0d2, { f: 63 });
  b.box2(Math.min(0, x * 0.9), S.belt + 0.06, z0 - z1 + 0.12, Math.max(0, x * 0.9), S.roof - 0.17, -0.12, C.glass, { f: 63 });
  b.box2(Math.min(0, x * 1.3), S.belt - 0.22, z0 - z1 + 0.12, Math.max(0, x * 1.3), S.belt - 0.18, z0 - z1 + 0.3, C.chrome, { f: 63 });
  return { b, pivot: [side * (hw + 0.012), 0, z1] };
}
function lidBatch(S, col, kind) {
  const b = new Batch(), hw = S.W / 2;
  if (kind === 'sedan') { b.box2(-hw + 0.12, 0, -0.82, hw - 0.12, 0.04, 0, col, { f: 63 }); return { b, pivot: [0, S.trunkY + 0.005, S.L0 + 0.92], axis: 'x', open: 1.15 }; }
  // задняя дверь универсала и минивэна
  b.box2(-hw + 0.1, -0.95, -0.05, hw - 0.1, 0, 0, col, { f: 63 }); b.box2(-hw + 0.22, -0.5, -0.07, hw - 0.22, -0.08, -0.05, C.glass, { f: 63 });
  return { b, pivot: [0, S.roof - 0.05, S.L0 - 0.01], axis: 'x', open: 1.25 };
}

export class PlayerCar {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group(); this.bodyG = new THREE.Group(); this.group.add(this.bodyG);
    scene.add(this.group);
    this.x = 0; this.z = 0; this.a = 0; this.vx = 0; this.vz = 0; this.speed = 0; this.vf = 0; this.vl = 0;
    this.steer = 0; this.roll = 0; this.pitch = 0; this.rollV = 0; this.pitchV = 0; this.bump = 0; this.bumpV = 0;
    this.locked = false; this.impact = 0; this.skid = 0; this.onWalk = false; this.wheelSpin = 0;
    this.doorOpen = [0, 0]; this.doorTarget = [0, 0]; this.lidOpen = 0; this.lidTarget = 0;
    this.id = null; this.spec = null; this.up = { tires: 0, brakes: 0, engine: 0, susp: 0 };
    this.events = [];
    this._col = [];
  }
  setModel(id, up) {
    if (up) this.up = up;
    const M = carMaterials();
    this.id = id; const spec = this.spec = CARS[id];
    for (const c of [...this.bodyG.children]) { this.bodyG.remove(c); if (c.geometry) c.geometry.dispose(); }
    for (const c of [...this.group.children]) if (c !== this.bodyG) { this.group.remove(c); if (c.geometry && c.userData.own) c.geometry.dispose(); }
    const car = buildCar(spec.kind, { body: spec.body, roof: spec.roof }, { taxi: true });
    const S = this.S = car.S;
    // тёмные проёмы под дверями и багажником
    const hw = S.W / 2;
    for (const s of [-1, 1]) car.b.box2(s * (hw + 0.004) - 0.002, 0.36, -1.0, s * (hw + 0.004) + 0.002, S.roof - 0.12, -0.06, 0x2a1c26, { f: s > 0 ? 1 : 2 });
    const geo = car.b.build();
    const body = new THREE.Mesh(geo, M.sharedMat); body.castShadow = true; body.receiveShadow = true; body.renderOrder = DYN;
    // силуэт рисуется после города, но до машин и людей: просвечивает только сквозь дома и деревья
    const xr = new THREE.Mesh(geo, M.xrayMat); xr.renderOrder = DYN - 1;
    this.bodyG.add(body, xr);
    // двери (0 — левая по ходу, 1 — правая)
    this.doors = [];
    for (const side of [1, -1]) { const d = doorBatch(S, spec.body, side); const m = new THREE.Mesh(d.b.build(), M.sharedMat); m.castShadow = true; m.renderOrder = DYN; m.position.set(d.pivot[0], d.pivot[1], d.pivot[2]); m.userData.side = side; this.bodyG.add(m); this.doors.push(m); }
    const L = lidBatch(S, spec.kind === 'sedan' ? spec.body : spec.body, spec.kind); this.lid = new THREE.Mesh(L.b.build(), M.sharedMat); this.lid.position.set(L.pivot[0], L.pivot[1], L.pivot[2]); this.lid.userData.open = L.open; this.lid.castShadow = true; this.lid.renderOrder = DYN; this.bodyG.add(this.lid);
    // колёса
    const wg = car.wheel.build();
    this.wheels = car.wheels.map((w, i) => { const piv = new THREE.Group(); piv.position.set(w[0], w[1], w[2]); const m = new THREE.Mesh(wg, M.sharedMat); m.castShadow = true; m.renderOrder = DYN; piv.add(m); this.group.add(piv); piv.userData.front = i < 2; return piv; });
    // свет фар
    const bg = new THREE.PlaneGeometry(6.5, 9); bg.rotateX(-Math.PI / 2); bg.translate(0, 0.05, S.L1 + 4.2);
    this.beam = new THREE.Mesh(bg, M.beamMat); this.beam.renderOrder = 8; this.group.add(this.beam);
    this.len = S.L1 - S.L0; this.wid = S.W;
    this.recalc();
  }
  recalc() {
    const s = this.spec, u = this.up;
    this.P = { vmax: s.vmax * (1 + 0.06 * u.engine), acc: s.acc * (1 + 0.13 * u.engine), brake: s.brake * (1 + 0.2 * u.brakes), grip: s.grip * (1 + 0.16 * u.tires), wb: this.S.ax1 - this.S.ax0, rollK: 1 - 0.2 * u.susp };
  }
  place(x, z, a) { this.x = x; this.z = z; this.a = a; this.vx = this.vz = 0; this.speed = 0; this.sync(0); }
  // in: { thr:-1..1, steer:-1..1 (вправо +), hand:bool, abs:{x,z,mag}|null }
  update(dt, inp, dyn) {
    const P = this.P;
    let thr = inp.thr, st = inp.steer;
    let fx = Math.sin(this.a), fz = Math.cos(this.a);
    if (this.locked) { thr = 0; st = 0; }
    else if (inp.abs && inp.abs.mag > 0.12) {
      // «куда тянешь — туда едет»
      const want = Math.atan2(inp.abs.x, inp.abs.z);
      let d = want - this.a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI;
      const vf0 = this.vx * fx + this.vz * fz;
      if (Math.abs(d) > 2.25 && vf0 < 3.5) { // назад
        let d2 = d > 0 ? d - Math.PI : d + Math.PI;
        thr = -inp.abs.mag; st = clamp(d2 * 2.2, -1, 1);
      } else { st = clamp(-d * 2.0, -1, 1); thr = inp.abs.mag * clamp(1.25 - Math.abs(d) * 0.5, 0.4, 1); if (Math.abs(d) > 2.25) thr = -1; }
    }
    const sub = Math.max(1, Math.ceil(dt / 0.009)), h = dt / sub;
    this.impact = 0;
    for (let k = 0; k < sub; k++) {
      fx = Math.sin(this.a); fz = Math.cos(this.a);
      const lx = fz, lz = -fx; // влево
      let vf = this.vx * fx + this.vz * fz, vl = this.vx * lx + this.vz * lz;
      const sf = clamp(Math.abs(vf) / P.vmax, 0, 1);
      const maxSt = lerp(0.6, 0.15, Math.pow(sf, 0.75));
      const tgt = -st * maxSt; // положительный угол — влево (угол курса растёт)
      this.steer += (tgt - this.steer) * Math.min(1, h * (Math.abs(tgt) > Math.abs(this.steer) ? 7 : 11));
      const surf = surfaceR(this.x, this.z);
      const off = surf !== 'road';
      let a = 0;
      if (thr > 0) a = vf > -0.4 ? P.acc * thr * (1 - Math.pow(Math.max(0, vf) / P.vmax, 2.2)) : P.brake * thr;
      else if (thr < 0) a = vf > 0.5 ? P.brake * thr : P.acc * 0.7 * thr * (1 - Math.pow(Math.min(1, -vf / 6.5), 2));
      if (off && Math.abs(vf) > P.vmax * 0.62) a -= Math.sign(vf) * 5;
      a -= vf * 0.006 * Math.abs(vf) * (17 / P.vmax) + Math.sign(vf) * Math.min(Math.abs(vf) * 3, thr === 0 ? 1.5 : 0.35);
      if (inp.hand && !this.locked) a -= Math.sign(vf) * Math.min(Math.abs(vf) / h, 9);
      if (this.locked) a = -Math.sign(vf) * Math.min(Math.abs(vf) / h, 14);
      vf += a * h;
      const grip = P.grip * (inp.hand ? 0.28 : 1) * (off ? 0.85 : 1);
      vl *= Math.exp(-grip * h);
      const yaw = vf / P.wb * Math.tan(this.steer);
      this.a += yaw * h;
      this.skid = Math.abs(vl);
      // обратно в мировые координаты (с новым курсом скорость «заносит»)
      this.vx = fx * vf + lx * vl; this.vz = fz * vf + lz * vl;
      this.x += this.vx * h; this.z += this.vz * h;
      this.collide(dyn);
      // бордюр
      if (off !== this.onWalk) { this.onWalk = off; if (Math.abs(vf) > 1.5) { this.bumpV += 1.6 + Math.abs(vf) * 0.12; this.events.push({ t: 'curb', v: Math.abs(vf) }); } }
      this.vf = vf; this.vl = vl;
      // крен и клевки кузова (пружины считаем мелким шагом — устойчиво при любом dt)
      const latA = vf * yaw;
      const tr = clamp(latA * 0.012, -0.11, 0.11) * P.rollK, tp = clamp(-(thr > 0 ? 1 : thr < 0 ? -1.4 : 0) * 0.022 * (Math.abs(vf) > 0.5 || thr > 0 ? 1 : 0), -0.05, 0.05) * P.rollK;
      this.rollV += ((tr - this.roll) * 90 - this.rollV * 11) * h; this.roll += this.rollV * h;
      this.pitchV += ((tp - this.pitch) * 90 - this.pitchV * 11) * h; this.pitch += this.pitchV * h;
      this.bumpV += (-this.bump * 260 - this.bumpV * 16) * h; this.bump += this.bumpV * h;
    }
    if (!(Math.abs(this.roll) < 1)) { this.roll = this.rollV = 0; } if (!(Math.abs(this.pitch) < 1)) { this.pitch = this.pitchV = 0; } if (!(Math.abs(this.bump) < 5)) { this.bump = this.bumpV = 0; }
    this.speed = Math.hypot(this.vx, this.vz);
    // вода: возвращаем на ближайшую дорогу
    if (surfaceR(this.x, this.z) === 'water') this.rescue();
    for (let i = 0; i < 2; i++) this.doorOpen[i] += (this.doorTarget[i] - this.doorOpen[i]) * Math.min(1, dt * 9);
    this.lidOpen += (this.lidTarget - this.lidOpen) * Math.min(1, dt * 8);
    this.wheelSpin += this.vf * dt / this.S.wr;
    this.sync(dt);
  }
  collide(dyn) {
    const R = this.wid * 0.5, L = this.len;
    const fx = Math.sin(this.a), fz = Math.cos(this.a);
    const cols = queryColliders(this.x, this.z, L, this._col);
    for (let ci = 0; ci < 3; ci++) {
      const o = (ci - 1) * (L * 0.5 - R);
      let cx = this.x + fx * o, cz = this.z + fz * o;
      const hit = (nx, nz, pen, tag) => {
        this.x += nx * pen; this.z += nz * pen; cx += nx * pen; cz += nz * pen;
        const vn = this.vx * nx + this.vz * nz;
        if (vn < 0) {
          this.vx -= 1.25 * vn * nx; this.vz -= 1.25 * vn * nz;
          const tx = -nz, tz = nx, vt = this.vx * tx + this.vz * tz; this.vx -= tx * vt * 0.06; this.vz -= tz * vt * 0.06;
          if (-vn > this.impact) { this.impact = -vn; this.impactTag = tag; }
          // разворот от препятствия
          const cr = (fx * nz - fz * nx) * o;
          this.a += clamp(cr * vn * 0.012, -0.05, 0.05);
        }
      };
      for (const c of cols) {
        if (c.t === 0) {
          const px = clamp(cx, c.x0, c.x1), pz = clamp(cz, c.z0, c.z1);
          let dx = cx - px, dz = cz - pz, d2 = dx * dx + dz * dz;
          if (d2 >= R * R) continue;
          if (d2 > 1e-8) { const d = Math.sqrt(d2); hit(dx / d, dz / d, R - d, c.tag); }
          else { // центр внутри прямоугольника — выталкиваем по ближайшей стороне
            const l = cx - c.x0, r = c.x1 - cx, t = cz - c.z0, bt = c.z1 - cz, m = Math.min(l, r, t, bt);
            if (m === l) hit(-1, 0, l + R, c.tag); else if (m === r) hit(1, 0, r + R, c.tag); else if (m === t) hit(0, -1, t + R, c.tag); else hit(0, 1, bt + R, c.tag);
          }
        } else {
          const dx = cx - c.x, dz = cz - c.z, rr = R + c.r, d2 = dx * dx + dz * dz;
          if (d2 < rr * rr && d2 > 1e-8) { const d = Math.sqrt(d2); hit(dx / d, dz / d, rr - d, c.tag); }
        }
      }
      if (dyn) for (const c of dyn) {
        const dx = cx - c.x, dz = cz - c.z, rr = R + c.r, d2 = dx * dx + dz * dz;
        if (d2 < rr * rr && d2 > 1e-8) { const d = Math.sqrt(d2); hit(dx / d, dz / d, rr - d, 'car'); if (c.owner) c.owner.bumped = 1.2; }
      }
    }
  }
  rescue() {
    let best = null, bd = 1e9;
    for (const n of nodes) { const d = Math.hypot(n.x - this.x, n.z - this.z); if (d < bd) { bd = d; best = n; } }
    this.place(best.x, best.z, this.a); this.events.push({ t: 'rescue' });
  }
  sync() {
    const g = this.group; g.position.set(this.x, 0, this.z); g.rotation.y = this.a;
    const b = this.bodyG; b.position.y = this.bump * 0.06; b.rotation.z = this.roll; b.rotation.x = this.pitch;
    for (const w of this.wheels) { w.rotation.y = w.userData.front ? this.steer : 0; w.children[0].rotation.x = this.wheelSpin; }
    for (let i = 0; i < 2; i++) { const d = this.doors[i]; d.rotation.y = -this.doorOpen[i] * 1.1 * d.userData.side; }
    this.lid.rotation.x = this.lidOpen * this.lid.userData.open;
  }
  setNight(n) { if (beamMat) beamMat.color.setScalar(Math.max(0, n * 0.55 - 0.05)); }
  // точка у двери со стороны side (1 — левая по ходу, −1 — правая)
  doorPoint(side, out = {}) { const hw = this.wid / 2 + 0.75, fx = Math.sin(this.a), fz = Math.cos(this.a); out.x = this.x + fz * side * hw + fx * -0.55; out.z = this.z - fx * side * hw + fz * -0.55; return out; }
  trunkPoint(out = {}) { const fx = Math.sin(this.a), fz = Math.cos(this.a), d = this.S.L0 - 0.7; out.x = this.x + fx * d; out.z = this.z + fz * d; return out; }
}
void shade; void CURB;
