// Встречные машины: едут по полосам, уступают на перекрёстках, тормозят перед игроком и пешеходами.
import * as THREE from 'three';
import { nodes, edges, armOffsets, boxHalf, SW, turnPath } from './map.js';
import { rng, Batch } from './geom.js';
import { carSolid, TRAFFIC_LOOKS } from './vehicles.js';
import { carMaterials, DYN } from './car.js';
import { model, carMat, repaint, sigUniforms, lampGlow, glassMat, carSeats } from './models.js';
import { C } from './config.js';

// модели из Tripo и цвета, в которые их красим; порядок — как машины выходят на улицы
const LOOKS = [
  ['traffic-sedan', C.carPurple], ['traffic-hatch', C.carMint], ['traffic-van', C.carWhite], ['traffic-conv', C.carPink], ['traffic-coupe', C.carRed], ['traffic-sedan', C.carTeal],
  ['traffic-hatch', 0xffd98a], ['traffic-sedan', C.carCream], ['traffic-van', 0x7fb5d0], ['traffic-coupe', 0xfff0d6], ['traffic-conv', 0xffd98a], ['traffic-hatch', C.carBlue], ['traffic-sedan', 0xf5a8c8],
];

const other = (e, n) => e.a === n ? e.b : e.a;

export class Traffic {
  // люди в машинах потока: водитель в каждой, у каждой третьей — ещё и пассажир; в кабриолете двое всегда.
  // Пока люди — модели, фигурки из коробок в кабриолете не рисуются
  addRiders(people) {
    this.people = people;
    this.cars.forEach((c, i) => { if (!c.seats) return; c.riders = [people.addRider(c, 0, { seed: 7001 + i * 13 })]; if (c.conv || i % 3 === 1) c.riders.push(people.addRider(c, 1, { seed: 9001 + i * 17 })); });
  }
  constructor(scene, count = 16) {
    this.scene = scene; this.cars = []; this.dyn = []; this.R = rng(555); this.events = [];
    const M = carMaterials();
    // если модели из Tripo загрузились — поток из них (кузов перекрашивается), иначе прежние машины из кода
    this.protos = [];
    const GM = glassMat(); // стёкла у всего потока одни
    for (const [id, col] of LOOKS) { const m = model(id); if (m) this.protos.push({ model: id, geo: m.geo, glass: m.glassGeo, tex: repaint(m.tex, m.meta.paint, col), meta: m.meta, len: m.meta.L1 - m.meta.L0, wid: m.meta.W, L1: m.meta.L1, L0: m.meta.L0 }); }
    if (this.protos.length < 6) this.protos = TRAFFIC_LOOKS.map(([k, col]) => { const c = carSolid(k, col); return { geo: c.b.build(), mat: M.sharedMat, len: c.S.L1 - c.S.L0, wid: c.S.W, L1: c.S.L1, L0: c.S.L0 }; });
    // в кабриолете из Tripo пусто — сажаем двоих, как в прежней машине из кода
    const pb = new Batch();
    for (const [sx, hair, shirt, skin] of [[0.38, 0x4a3024, 0xfff6ea, 0xc98a6a], [-0.38, 0x2a1c1c, 0xff5a8a, 0xe0a888]]) {
      pb.box(sx, 0.84, -0.15, 0.42, 0.32, 0.22, shirt, { f: 63 });
      pb.ball(sx, 1.28, -0.13, 0.125, 0.135, 0.125, skin, { ws: 7, hs: 5 });
      pb.ball(sx, 1.335, -0.165, 0.135, 0.115, 0.145, hair, { ws: 7, hs: 4 });
    }
    const peopleGeo = pb.build();
    for (const n of nodes) n.lock = null;
    const R = this.R; let tries = 0;
    while (this.cars.length < count && tries++ < 400) {
      const e = edges[R.int(0, edges.length - 1)]; if (e.bridge) continue;
      const fwd = R() < 0.5, from = fwd ? e.a : e.b, to = fwd ? e.b : e.a;
      const sIn = boxHalf(nodes[from], e.dx, e.dz) + SW * 0.5 + 6, sOut = e.len - boxHalf(nodes[to], e.dx, e.dz) - SW * 0.5 - 14;
      const s = R.range(sIn, Math.max(sIn + 1, sOut));
      const lane = e.lanes === 2 ? (R() < 0.5 ? 0 : 1) : 0;
      if (this.cars.some(c => c.e === e && c.from === from && c.lane === lane && Math.abs(c.s - s) < 9)) continue;
      const pi = this.cars.length % this.protos.length, P = this.protos[pi];
      // у каждой машины свой материал (текстура и программа общие): так у неё свои стоп-сигналы и поворотники
      const sig = P.tex ? sigUniforms(P.meta) : null;
      const mesh = new THREE.Mesh(P.geo, P.tex ? carMat(P.tex, {}, null, -1, sig) : P.mat); mesh.castShadow = true; mesh.receiveShadow = true; mesh.renderOrder = DYN; scene.add(mesh);
      { const sg = new THREE.PlaneGeometry(P.wid + 1.5, P.len + 1.7); sg.rotateX(-Math.PI / 2); sg.translate(0, 0.035, (P.L0 + P.L1) / 2); const blob = new THREE.Mesh(sg, M.blobMat); blob.renderOrder = 1; mesh.add(blob); if (sig) mesh.add(lampGlow(P.L0, P.L1, P.wid, sig, 0.85)); }
      let boxPeople = null;
      if (P.model === 'traffic-conv') { const pp = boxPeople = new THREE.Mesh(peopleGeo, M.sharedMat); pp.renderOrder = DYN; mesh.add(pp); }
      if (P.glass) { const gl = new THREE.Mesh(P.glass, GM); gl.renderOrder = DYN; mesh.add(gl); }
      const bg = new THREE.PlaneGeometry(5.5, 8); bg.rotateX(-Math.PI / 2); bg.translate(0, 0.05, P.L1 + 3.8);
      const beam = new THREE.Mesh(bg, M.beamMat); beam.renderOrder = 8; mesh.add(beam);
      const c = { mesh, sig: sig ? sig.uSig.value : null, e, from, to, s, lane, v: 0, st: 'edge', turn: null, next: null, hold: null, wait: 0, bumped: 0, x: 0, z: 0, a: 0, len: P.len, wid: P.wid, k: R.range(0.86, 1.1), honk: 0, boxPeople, seats: P.meta ? carSeats(P.meta) : null, seat(i) { return this.seats ? this.seats[i] || null : null; }, seatObj() { return this.mesh; }, conv: P.model === 'traffic-conv' };
      this.cars.push(c); this.place(c);
      c.a = Math.atan2(c.fx, c.fz); mesh.rotation.y = c.a;
    }
  }
  off(e, lane) { return e.lanes === 2 ? (lane ? e.lw * 1.5 : e.lw * 0.5) : e.hw * 0.5; }
  place(c) {
    const e = c.e, a = nodes[c.from], b = nodes[c.to];
    const dx = Math.sign(b.x - a.x), dz = Math.sign(b.z - a.z), o = this.off(e, c.lane);
    c.x = a.x + dx * c.s - dz * o; c.z = a.z + dz * c.s + dx * o; c.fx = dx; c.fz = dz;
  }
  update(dt, player, peds) {
    if (this.people) { const folk = this.people.folk && this.people.folkOk; for (const c of this.cars) if (c.boxPeople) c.boxPeople.visible = !(folk && c.riders); }
    const R = this.R;
    this.dyn.length = 0;
    for (const c of this.cars) {
      const e = c.e, T = nodes[c.to];
      if (c.bumped > 0) { c.bumped -= dt; c.v = 0; }
      let vT = (e.type === 'ave' ? 10.5 : 8.6) * c.k, turnSide = 0; // turnSide: 1 — готовится повернуть влево, −1 — вправо
      const sStop = e.len - armOffsets(T, e).stop - c.len / 2 - 0.5, sOut = e.len - boxHalf(T, e.dx, e.dz) - SW * 0.5;
      if (c.st === 'edge') {
        // выбрать следующее ребро заранее
        if (!c.next) { const opts = T.out.filter(i => i !== e.id); c.next = opts.length ? edges[opts[R.int(0, opts.length - 1)]] : e; const nl = c.next.lanes === 2 ? (R() < 0.5 ? 0 : 1) : 0; c.nextLane = nl; }
        const nd = nodes[other(c.next, c.to)];
        const straight = Math.sign(nd.x - T.x) === c.fx && Math.sign(nd.z - T.z) === c.fz;
        // занять перекрёсток
        if (c.hold !== T && c.s > sStop - 12) {
          // перекрёсток занимает только первый в очереди, иначе задний запрёт переднего
          let first = true; for (const o of this.cars) if (o !== c && o.e === e && o.to === c.to && o.st === 'edge' && o.lane === c.lane && o.s > c.s) { first = false; break; }
          const L = T.lock;
          if (first && (!L || L === c)) { T.lock = c; c.hold = T; }
          else if (first && L && L.st === 'edge' && L.hold === T && (c.idle || 0) > 12 && (L.idle || 0) > 8) { L.hold = null; T.lock = c; c.hold = T; } // хозяин застрял — забираем
        }
        if (c.hold !== T) { const d = sStop - c.s; vT = Math.min(vT, d > 0 ? Math.sqrt(2 * 3.6 * d) : 0); }
        if (!straight) { const d = sOut - c.s; vT = Math.min(vT, Math.sqrt(4.6 * 4.6 + 2 * 3 * Math.max(0, d))); if (d < 26) turnSide = Math.sign((nd.x - T.x) * c.fz - (nd.z - T.z) * c.fx) || 0; c.turnSide = turnSide; }
      } else { vT = Math.min(vT, c.turn.straight ? 8 : 4.6); if (!c.turn.straight) turnSide = c.turnSide || 0; }
      // препятствия впереди: другие машины, игрок, пешеходы
      let gap = 99;
      const chk = (ox, oz, ol) => { const rx = ox - c.x, rz = oz - c.z, ah = rx * c.fx + rz * c.fz, sd = Math.abs(rx * c.fz - rz * c.fx); if (ah > 0.5 && ah < 18 && sd < 1.75) gap = Math.min(gap, ah - (c.len + ol) / 2); };
      for (const o of this.cars) if (o !== c) chk(o.x, o.z, o.len);
      let blockedByPlayer = false;
      if (player) { const g0 = gap; chk(player.x, player.z, player.len); if (gap < g0 && gap < 6) blockedByPlayer = true; }
      if (peds && c.v > 0.2 && peds.crossingNear(c.x + c.fx * (c.len / 2 + 3), c.z + c.fz * (c.len / 2 + 3), 3.4)) gap = Math.min(gap, 0.5);
      if (gap < 30) vT = Math.min(vT, gap > 1.6 ? Math.sqrt(2 * 3.4 * (gap - 1.6)) : 0);
      if (c.bumped > 0) vT = 0;
      const v0 = c.v;
      c.v += Math.max(-7 * dt, Math.min(2.6 * dt, vT - c.v)); if (c.v < 0) c.v = 0;
      if (c.sig) { const br = c.v < v0 - 0.35 * dt || c.v < 0.25 ? 1 : 0; c.sig.x += (br - c.sig.x) * Math.min(1, dt * 14); c.sig.y = turnSide > 0 ? 1 : 0; c.sig.z = turnSide < 0 ? 1 : 0; }
      // сигналит, если игрок долго мешает
      if (blockedByPlayer && c.v < 0.3) { c.wait += dt; if (c.wait > 3.5 && c.honk <= 0) { this.events.push({ t: 'honk', x: c.x, z: c.z }); c.honk = 5 + R() * 4; } } else c.wait = Math.max(0, c.wait - dt * 2);
      c.honk -= dt; c.idle = c.v < 0.05 ? (c.idle || 0) + dt : 0;
      const ds = c.v * dt;
      if (c.st === 'edge') {
        c.s += ds;
        if (c.s >= sOut && c.hold === T) {
          const pts = []; turnPath(c.to, e, c.next, this.off(e, c.lane), this.off(c.next, c.nextLane), pts, 8);
          const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
          c.turn = { pts, L, d: 0, straight: pts.length === 2 }; c.st = 'turn';
        } else if (c.s >= sOut) c.s = sOut; else this.place(c);
      }
      if (c.st === 'turn') {
        const t = c.turn; t.d += ds;
        const tot = t.L[t.L.length - 1];
        if (t.d >= tot) {
          const ne = c.next, from = c.to, to = other(ne, from);
          c.e = ne; c.from = from; c.to = to; c.lane = c.nextLane; c.next = null; c.st = 'edge'; c.turn = null;
          c.s = boxHalf(nodes[from], ne.dx, ne.dz) + SW * 0.5 + (t.d - tot);
          c.rel = nodes[from]; this.place(c);
        } else {
          let i = 1; while (i < t.L.length - 1 && t.L[i] < t.d) i++;
          const k = (t.d - t.L[i - 1]) / Math.max(1e-6, t.L[i] - t.L[i - 1]), a = t.pts[i - 1], b = t.pts[i];
          c.x = a[0] + (b[0] - a[0]) * k; c.z = a[1] + (b[1] - a[1]) * k;
          const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; c.fx = (b[0] - a[0]) / l; c.fz = (b[1] - a[1]) / l;
        }
      }
      // отпустить перекрёсток, когда уехали
      if (c.rel && c.st === 'edge' && c.s > boxHalf(c.rel, c.e.dx, c.e.dz) + SW * 0.5 + 5) { if (c.rel.lock === c) c.rel.lock = null; if (c.hold === c.rel) c.hold = null; c.rel = null; }
      const ta = Math.atan2(c.fx, c.fz); let d = ta - c.a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; c.a += d * Math.min(1, dt * 9);
      c.mesh.position.set(c.x, 0, c.z); c.mesh.rotation.y = c.a;
      if (player) { const dx = c.x - player.x, dz = c.z - player.z; if (dx * dx + dz * dz < 900) { const r = c.wid * 0.5, o = c.len * 0.5 - r, sx = Math.sin(c.a), sz = Math.cos(c.a); for (const k of [-1, 0, 1]) this.dyn.push({ x: c.x + sx * o * k, z: c.z + sz * o * k, r, owner: c }); } }
    }
  }
  // едет ли кто-то рядом с точкой (для пешеходов у перехода)
  near(x, z, r = 10) { for (const c of this.cars) if (c.v > 1) { const dx = c.x - x, dz = c.z - z; if (dx * dx + dz * dz < r * r) return true; } return false; }
}
