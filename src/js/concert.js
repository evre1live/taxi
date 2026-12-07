// Концерт у «Рио»: что видно на улице — публика у театра, лучи прожекторов с крыши и цветной свет на тротуаре.
// Когда концерт идёт и какие заказы он даёт, решает events.js (Concert); здесь только картинка.
import * as THREE from 'three';
import { TEX, addKeepA, canvasTex } from './gfx.js';
import { rng } from './geom.js';
import { CURB } from './map.js';
import { CONCERT } from './events.js';

export const BPM = 124;                 // тот же темп у музыки концерта (audio.js)
const N = 24;                           // сколько зрителей приходит к театру
// что делает зритель, пока идёт концерт: движения из общего набора клипов (models/mocap.json)
const ACTS = [['dance1', 'cheer', 'dance2', 'clap'], ['dance2', 'dance1', 'cheer'], ['clap', 'cheer', 'dance1'], ['cheer', 'dance2', 'clap', 'dance1']];
const BEAMS = [0xff4fa0, 0x40e0ff, 0xffd060, 0xa070ff];
const UP = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3();

export class ConcertShow {
  // site — участок театра (rect: x0, z0, x1, z1; meta.H — высота здания), poi — адрес (door — вход, stop — остановка),
  // blocked(x, z) — занято ли место (столбик, пальма, человек из постоянной очереди у входа)
  constructor(scene, people, site, poi, blocked = () => false) {
    this.people = people; this.k = 0; this.ph = 'none'; this.onScare = null;
    const r = site.rect, door = poi.door || { x: (r[0] + r[2]) / 2, z: r[3] + 0.8 }, R = rng(86117);
    this.x = door.x; this.z = r[3] + 2; this.door = door;
    // --- места зрителей: по обе стороны от ковровой дорожки, в три ряда вдоль фасада
    const z0 = r[3] + 1.1, lane = Math.min(poi.stop.z - 1.75, r[3] + 4.45), slots = [];
    for (const side of [-1, 1]) for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) {
      const x = door.x + side * (3.3 + i * 1.05) + (R() - 0.5) * 0.4, z = z0 + j * 1.08 + (R() - 0.5) * 0.3;
      if (blocked(x, z)) continue;
      slots.push({ x, z, side, a: Math.atan2(door.x - x, r[3] - 3 - z) + (R() - 0.5) * 0.5, w: i + R() * 5 }); // лицом ко входу, плюс-минус
    }
    slots.sort((a, b) => a.w - b.w);
    this.crowd = slots.slice(0, N).map((s, i) => {
      // дорога к месту: слева — вдоль бордюра с запада, справа — с севера по тротуару боковой улицы
      const path = s.side < 0 ? [{ x: r[0] - 12 - R() * 9, z: lane }, { x: s.x, z: lane }, s] : [{ x: r[2] + 5.4 + R() * 0.8, z: r[1] - 6 - R() * 10 }, { x: r[2] + 5.4 + R() * 0.8, z: s.z }, s];
      return { i, slot: s, path, st: 'gone', p: null, wait: 0, leg: 0, v: 1.25 + R() * 0.4, cool: 0, seed: 7000 + i * 131, r0: R(), r1: R() };
    });
    // --- свет: прожекторы на крыше. Четыре светят вниз — цветные пятна ходят по тротуару и дороге, к каждому тянется луч;
    // три луча шарят по небу, их видно издалека
    const g = this.fx = new THREE.Group(); g.visible = false; scene.add(g);
    const grad = canvasTex(8, 128, (c, w, h) => { const q = c.createLinearGradient(0, 0, 0, h); q.addColorStop(0, '#ffffff'); q.addColorStop(0.2, '#b0b0b0'); q.addColorStop(0.7, '#555555'); q.addColorStop(1, '#262626'); c.fillStyle = q; c.fillRect(0, 0, w, h); }, false);
    const cone = new THREE.ConeGeometry(1, 1, 14, 1, true); cone.rotateX(Math.PI); cone.translate(0, 0.5, 0); // вершина — в прожекторе, раструб единичный: растягивается под каждый луч
    const top = ((site.meta && (site.meta.roofY || site.meta.H)) || 9) + 0.2;
    const beam = (col) => { const m = new THREE.Mesh(cone, addKeepA(new THREE.MeshBasicMaterial({ map: grad, color: col, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false, fog: false }))); m.renderOrder = 8; m.frustumCulled = false; g.add(m); return m; };
    const quad = new THREE.PlaneGeometry(1, 1); quad.rotateX(-Math.PI / 2);
    this.spots = BEAMS.map((col, i) => {
      const lamp = new THREE.Vector3(r[0] + (r[2] - r[0]) * (0.14 + 0.24 * i), top, r[3] - 0.9), b = beam(col); b.position.copy(lamp);
      const d = new THREE.Mesh(quad, addKeepA(new THREE.MeshBasicMaterial({ map: TEX.glow, color: col, transparent: true, opacity: 0, depthWrite: false, toneMapped: false, fog: false }))); d.renderOrder = 8; d.scale.set(10.5, 1, 10.5); g.add(d);
      return { lamp, beam: b, disc: d, w1: 0.43 + i * 0.09, w2: 0.61 - i * 0.07, f1: i * 1.9, f2: i * 2.7 + 0.6 };
    });
    this.sky = [0xff4fa0, 0x40e0ff, 0xffd060].map((col, i) => { const b = beam(col); b.position.set(r[0] + (r[2] - r[0]) * (0.26 + 0.24 * i), top, r[3] - 3.2); b.scale.set(3.2, 38, 3.2); return b; });
    this.front = r[3];
  }
  get here() { return this.crowd.filter(m => m.p).length; }               // сколько зрителей сейчас на улице
  get dancing() { return this.crowd.filter(m => m.p && m.p.acts).length; } // из них танцуют
  spawn(m, at) {
    const p = this.people.add({ x: at.x, z: at.z, a: m.slot.a, seed: m.seed, bag: null }); if (!p) return false;
    m.p = p; return true;
  }
  drop(m) { if (m.p) { this.people.remove(m.p); m.p = null; } m.st = 'gone'; }
  // шаг к очередной точке пути; true — дошёл до конца
  walk(m, dt, path) {
    const p = m.p, to = path[m.leg], dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz), s = m.v * dt;
    if (d <= s) { p.x = to.x; p.z = to.z; m.leg++; if (m.leg >= path.length) { p.moving = false; p.speed = 0; p.dirty = true; return true; } return false; }
    p.x += dx / d * s; p.z += dz / d * s; p.a = Math.atan2(dx, dz); p.moving = true; p.speed = m.v; p.dirty = true; return false;
  }
  // C — концерт (events.js), time — игровое время, night — 0…1, car — машина игрока, far — камера далеко от театра (людей можно ставить и убирать разом)
  update(dt, C, time, night, car, far) {
    const ph = C.phase, was = this.ph; this.ph = ph;
    if (ph !== was) for (const m of this.crowd) {
      if (ph === 'soon') { if (m.st === 'gone') { m.st = 'wait'; m.wait = m.r0 * Math.max(4, CONCERT.soon - 16); } }
      else if (ph === 'show') { if (m.st === 'gone' || m.st === 'wait') { if (far || was !== 'soon') { if (this.spawn(m, m.slot)) m.st = 'stand'; } else { m.st = 'wait'; m.wait = m.r0 * 6; } } } // опоздавшие подходят уже под музыку
      else if (m.st === 'wait') m.st = 'gone';
      else if (m.st === 'stand' || m.st === 'come') { m.wait = ph === 'out' ? 3 + m.r1 * 34 : m.r1 * 4; if (m.st === 'come') { m.back = m.path.slice(0, Math.max(1, m.leg)).reverse(); m.st = 'go'; m.leg = 0; } } // шёл на концерт, а тот кончился — поворачивает обратно
    }
    const show = ph === 'show';
    for (const m of this.crowd) {
      const p = m.p;
      if (m.st === 'wait') { m.wait -= dt; if (m.wait <= 0 && this.spawn(m, m.path[0])) { m.st = 'come'; m.leg = 1; } continue; }
      if (!p) continue;
      if (far && ph === 'none') { this.drop(m); continue; } // концерта нет и театра не видно — публику можно убрать разом
      if (m.st === 'come') { if (this.walk(m, dt, m.path)) { m.st = 'stand'; p.a = m.slot.a; } continue; }
      if (m.st === 'go') { if (this.walk(m, dt, m.back)) this.drop(m); continue; }
      // стоит на месте: танцует, пока идёт концерт; потом расходится (или исчезает, если его никто не видит)
      if (show) { if (!p.acts) { p.acts = ACTS[m.i % ACTS.length]; p.dirty = true; } }
      else if (ph !== 'soon') {
        if (p.acts) { p.acts = null; p.dirty = true; }
        m.wait -= dt; if (m.wait <= 0) { m.st = 'go'; m.leg = 0; m.back = [m.path[1], m.path[0]]; continue; }
      }
      // машина игрока едет прямо на зрителя — он отскакивает; это такой же «напуганный пешеход»
      if (m.cool > 0) { m.cool -= dt; const k = Math.max(0, Math.min(1, (2.2 - m.cool) / 0.25) * Math.min(1, m.cool / 0.5)); p.x = m.slot.x + m.jx * k; p.z = m.slot.z + m.jz * k; p.dirty = true; }
      else if (car && car.speed > 2.2) {
        const rx = p.x - car.x, rz = p.z - car.z, d2 = rx * rx + rz * rz;
        if (d2 < 60) { const fx = Math.sin(car.a), fz = Math.cos(car.a), ahead = rx * fx + rz * fz, side = rx * fz - rz * fx;
          if (ahead > -1 && ahead < 1.6 + car.speed * 0.55 && Math.abs(side) < 1.55) { const sg = side >= 0 ? 1 : -1; m.jx = fz * sg * 1.2; m.jz = -fx * sg * 1.2; m.cool = 2.2; p.hop = 1; if (this.onScare) this.onScare(p, Math.sqrt(d2)); } }
      }
    }
    // свет: плавно загорается с началом концерта и гаснет с концом; днём он слабее
    this.k += ((show ? 1 : 0) - this.k) * Math.min(1, dt * 1.4);
    const on = this.k > 0.01 && !far; this.fx.visible = on;
    if (on) {
      const beat = (time * BPM / 60) % 1, pulse = 0.7 + 0.3 * (1 - beat) * (1 - beat), lum = this.k * (0.3 + 0.7 * night);
      for (const s of this.spots) { // пятно ходит перед театром: по тротуару и ближней половине дороги
        const x = this.door.x + Math.sin(time * s.w1 + s.f1) * 11.5, z = this.front + 4.4 + Math.sin(time * s.w2 + s.f2) * 3.9;
        s.disc.position.set(x, CURB + 0.07, z); s.disc.material.opacity = lum * 0.95 * pulse;
        _v.set(x - s.lamp.x, CURB - s.lamp.y, z - s.lamp.z); const len = _v.length(); s.beam.quaternion.setFromUnitVectors(UP, _v.divideScalar(len)); s.beam.scale.set(3.1, len, 3.1); s.beam.material.opacity = lum * 0.5 * pulse;
      }
      this.sky.forEach((q, i) => { q.rotation.z = Math.sin(time * (0.5 + i * 0.14) + i * 1.7) * 0.62; q.rotation.x = 0.05 + Math.cos(time * (0.37 + i * 0.11) + i) * 0.34; q.material.opacity = lum * 0.6 * (1.7 - pulse); });
    }
  }
}
