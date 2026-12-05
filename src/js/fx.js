// Стрелки маршрута на дороге, рамка остановки, катера со следом.
import * as THREE from 'three';
import { Batch } from './geom.js';
import { canvasTex } from './gfx.js';
import { WATER_Y } from './map.js';
import { carMaterials } from './car.js';

export class RouteFx {
  constructor(scene) {
    // «шеврон» остриём вперёд (+z)
    const g = new THREE.BufferGeometry(), w = 0.95, t = 0.42, l = 0.62;
    const P = [[-w, 0, -l], [0, 0, l - t * 0.2], [0, 0, l + t], [-w, 0, -l + t * 1.2], [w, 0, -l], [0, 0, l - t * 0.2], [0, 0, l + t], [w, 0, -l + t * 1.2]];
    const idx = [0, 3, 2, 0, 2, 1, 4, 5, 6, 4, 6, 7];
    const pos = []; for (const i of idx) pos.push(...P[i]);
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.N = 16;
    this.mat = new THREE.MeshBasicMaterial({ color: 0x62eeae, transparent: true, opacity: 0.86, depthWrite: false, side: THREE.DoubleSide, toneMapped: false });
    this.mesh = new THREE.InstancedMesh(g, this.mat, this.N); this.mesh.frustumCulled = false; this.mesh.renderOrder = 4; scene.add(this.mesh);
    this.ph = 0; this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._p = new THREE.Vector3(); this._s = new THREE.Vector3(); this._e = new THREE.Euler();
    // рамка остановки
    const tex = canvasTex(512, 192, (c, W, H) => {
      c.clearRect(0, 0, W, H);
      c.fillStyle = 'rgba(130,255,200,0.07)'; rr(c, 8, 8, W - 16, H - 16, 26); c.fill();
      c.save(); rr(c, 8, 8, W - 16, H - 16, 26); c.clip(); c.shadowColor = 'rgba(120,255,196,0.95)'; c.shadowBlur = 34; c.strokeStyle = 'rgba(120,255,196,0.55)'; c.lineWidth = 12; for (let i = 0; i < 2; i++) { rr(c, 2, 2, W - 4, H - 4, 30); c.stroke(); } c.restore();
      c.strokeStyle = 'rgba(98,238,174,0.7)'; c.lineWidth = 5; rr(c, 8, 8, W - 16, H - 16, 26); c.stroke();
      c.strokeStyle = '#62eeae'; c.lineWidth = 11; c.lineCap = 'round';
      const k = 54; for (const [x, y, sx, sy] of [[10, 10, 1, 1], [W - 10, 10, -1, 1], [W - 10, H - 10, -1, -1], [10, H - 10, 1, -1]]) { c.beginPath(); c.moveTo(x, y + sy * k); c.lineTo(x, y + sy * 20); c.quadraticCurveTo(x, y, x + sx * 20, y); c.lineTo(x + sx * k, y); c.stroke(); }
      c.fillStyle = '#62eeae'; c.beginPath(); c.moveTo(W / 2, H / 2 + 44); c.bezierCurveTo(W / 2 - 46, H / 2 - 6, W / 2 - 30, H / 2 - 50, W / 2, H / 2 - 50); c.bezierCurveTo(W / 2 + 30, H / 2 - 50, W / 2 + 46, H / 2 - 6, W / 2, H / 2 + 44); c.fill();
      c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.arc(W / 2, H / 2 - 16, 13, 0, 7); c.fill(); c.globalCompositeOperation = 'source-over';
    }, false);
    const zg = new THREE.PlaneGeometry(8.0, 3.0); zg.rotateX(-Math.PI / 2);
    this.zmat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
    this.zone = new THREE.Mesh(zg, this.zmat); this.zone.renderOrder = 3; this.zone.visible = false; scene.add(this.zone);
  }
  setZone(poi) {
    if (!poi) { this.zone.visible = false; return; }
    const st = poi.stop; this.zone.visible = true; this.zone.position.set(st.x, 0.03, st.z); this.zone.rotation.y = st.kind === 'h' ? 0 : Math.PI / 2;
  }
  update(dt, route, show, t) {
    this.ph = (this.ph + dt * 4.2) % 3.6;
    this.zmat.opacity = 0.78 + Math.sin(t * 4.5) * 0.2;
    const M = this.mesh; let n = 0;
    if (route && show && route.pts.length > 1) {
      let d = 5.5 + this.ph, acc = 0; const pts = route.pts, end = route.len - 5;
      for (let i = 1; i < pts.length && n < this.N; i++) {
        const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1e-4) continue;
        while (d <= acc + L && n < this.N && d < Math.min(60, end)) {
          const k = (d - acc) / L, fade = Math.min(1, (d - 4) / 5) * Math.min(1, (Math.min(60, end) - d) / 9 + 0.25);
          this._p.set(a[0] + (b[0] - a[0]) * k, 0.035, a[1] + (b[1] - a[1]) * k);
          this._e.set(0, Math.atan2(b[0] - a[0], b[1] - a[1]), 0); this._q.setFromEuler(this._e); const sc = 0.55 + 0.45 * Math.max(0, fade); this._s.set(sc, 1, sc);
          M.setMatrixAt(n++, this._m.compose(this._p, this._q, this._s)); d += 3.6;
        }
        acc += L;
      }
    }
    M.count = n; M.instanceMatrix.needsUpdate = true;
  }
}
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r); g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h); g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r); g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y); g.closePath(); }

// катера, кружащие по воде; оставляют расходящиеся кольца пены
export class Boats {
  constructor(scene, water) {
    this.uni = water.userData.uni.uWake.value; this.list = []; this.rings = []; this.t = 0;
    const M = carMaterials();
    const mk = (col) => {
      const b = new Batch();
      const hull = [[3.6, 0], [2.2, -1.05], [-3.0, -1.1], [-3.3, -0.8], [-3.3, 0.8], [-3.0, 1.1], [2.2, 1.05]];
      b.poly(hull, WATER_Y - 0.2, WATER_Y + 0.45, col, { cap: false, smooth: true });
      b.poly(hull, WATER_Y + 0.45, WATER_Y + 0.7, 0xb8744a, { top: 0xd9955f, smooth: true });
      b.box(-0.6, WATER_Y + 0.7, 0, 2.6, 0.04, 1.5, 0x6a3f2a, { f: 4 });
      b.box(0.9, WATER_Y + 0.7, 0, 0.08, 0.5, 1.6, 0x9fd8dc, { f: 63 });
      b.box(-0.2, WATER_Y + 0.7, 0, 0.5, 0.3, 1.3, 0xfff0d6); b.box(-1.5, WATER_Y + 0.7, 0, 0.5, 0.3, 1.3, 0xfff0d6);
      b.box(-0.2, WATER_Y + 1.0, 0.3, 0.36, 0.42, 0.4, 0xfff6ea); b.ball(-0.2, WATER_Y + 1.58, 0.3, 0.15, 0.16, 0.15, 0xd9a07a, { ws: 6, hs: 4 });
      b.box(-3.35, WATER_Y + 0.3, 0, 0.3, 0.6, 0.5, 0x3a2a36);
      const m = new THREE.Mesh(b.build(), M.sharedMat); m.castShadow = true; scene.add(m); return m;
    };
    this.list.push({ m: mk(0xfff6ea), cx: -70, cz: -178, rx: 78, rz: 20, sp: 0.085, ph: 0.3 });
    this.list.push({ m: mk(0xff8fa8), cx: 60, cz: 172, rx: 120, rz: 22, sp: -0.06, ph: 2.1 });
    this.list.push({ m: mk(0x8fd9bb), cx: 420, cz: 0, rx: 16, rz: 100, sp: 0.07, ph: 4 });
    this.k = 0;
  }
  update(dt) {
    this.t += dt;
    this.list.forEach((b, i) => {
      b.ph += b.sp * dt; const x = b.cx + Math.cos(b.ph) * b.rx, z = b.cz + Math.sin(b.ph) * b.rz;
      const dx = -Math.sin(b.ph) * b.rx * b.sp, dz = Math.cos(b.ph) * b.rz * b.sp;
      b.m.position.set(x, Math.sin(this.t * 2 + i) * 0.05, z); b.m.rotation.y = Math.atan2(-dz, dx); b.m.rotation.z = Math.sin(this.t * 1.7 + i) * 0.04;
      b.x = x; b.z = z;
    });
    // кольца следа: по очереди за каждым катером
    if (this.t - (this.last || 0) > 0.55) { this.last = this.t; const b = this.list[this.k % this.list.length]; this.rings[this.k % 4] = { x: b.x, z: b.z, t: this.t }; this.k++; }
    for (let i = 0; i < 4; i++) { const r = this.rings[i], u = this.uni[i]; if (!r) { u.w = 0; continue; } const age = this.t - r.t; u.set(r.x, r.z, 1.2 + age * 3.2, Math.max(0, 0.75 - age * 0.34)); }
  }
}
