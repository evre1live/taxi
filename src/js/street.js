// Улицы: пальмы в лунках, фонари, скамейки, ограждения набережных.
import { nodes, edges, armOffsets, surface, SW, PW, CURB, pois, ISLANDS, BRIDGES, addCircle, addRect, VX, HZ, corners, WATER_Y } from './map.js';
import { C, CAM, CF, CR } from './config.js';
import { rng, shade, WET } from './geom.js';
import { PROTO, halo, pool, GL } from './props.js';
import { busStopNear } from './schedule.js';

export const lamps = []; // позиции ламп (для мини-эффектов)

// лунка с пальмой
export function palmPit(world, x, z, R, o = {}) {
  const ch = world.at(x, z), b = ch.main;
  const s = o.size || 1.5;
  b.box(x, CURB, z, s, 0.1, s, C.curb, { f: 55 });
  b.box(x, CURB + 0.1, z, s - 0.3, 0.02, s - 0.3, 0x6f8f4a, { f: 4 });
  for (let i = 0; i < 4; i++) { const a = R() * 6.28, r = R.range(0.2, 0.42); b.ball(x + Math.cos(a) * r, CURB + 0.22, z + Math.sin(a) * r, 0.24, 0.2, 0.24, R() < 0.25 ? C.boug3 : R() < 0.5 ? C.leaf2 : C.leaf, { ws: 5, hs: 3, s: 0.03 }); }
  const P = o.small ? PROTO.palmSmall : PROTO.palms;
  b.stamp(P[R.int(0, P.length - 1)], x, CURB + 0.08, z, R() * 6.28, R.range(0.9, 1.14));
  addCircle(x, z, 0.4, 'palm');
}
export function lampAt(world, x, z, vx, vz, o = {}) {
  const ch = world.at(x, z), b = ch.main, L = PROTO.lamp;
  const ry = Math.atan2(-vz, vx);
  b.stamp(L.b, x, o.y !== undefined ? o.y : CURB, z, ry);
  const gx = x + vx * L.lx, gz = z + vz * L.lx, gy = (o.y !== undefined ? o.y : CURB) + L.ly;
  halo(ch.halo, gx, gy, gz, 2.6, 0xffd9a0);
  pool(ch.halo, gx + vx * 0.3, gz + vz * 0.3, 10.5, 0x8a6030);
  if (o.collide !== false) addCircle(x, z, 0.24, 'lamp');
  lamps.push({ x: gx, y: gy, z: gz });
}

function nearStop(x, z, r) { for (const p of pois) if (Math.hypot(p.stop.x - x, p.stop.z - z) < r) return true; return false; }

export function buildStreets(world) {
  const R = rng(4242);
  for (const e of edges) {
    if (e.bridge || e.hwy || e.gen) continue; // на мостах и шоссе — свои фонари и ограждения, улицы Западного берега обставляет westside.js
    const a = nodes[e.a], bn = nodes[e.b], dx = e.dx, dz = e.dz;
    const P = (s, l) => [a.x + dx * s - dz * l, a.z + dz * s + dx * l];
    const oa = armOffsets(a, e), ob = armOffsets(bn, e);
    const s0 = oa.stop + 2.2, s1 = e.len - ob.stop - 2.2;
    for (const side of [-1, 1]) {
      const mid = P(e.len / 2, side * (e.hw + SW + 1.2));
      const prom = surface(mid[0], mid[1]) !== 'block';
      const vx = side * dz, vz = -side * dx; // к оси дороги
      const n = Math.max(2, Math.round((s1 - s0) / 6.9)), step = (s1 - s0) / n;
      let k = side > 0 ? 0 : 2;
      for (let i = 0; i <= n; i++, k++) {
        const s = s0 + i * step;
        const p = P(s, side * (e.hw + 1.0));
        const bus = busStopNear(p[0], p[1]), stopNear = nearStop(p[0], p[1], 6.8) || bus; // у автобусной остановки — свободный путь к двери (этап 11.9)
        const m = k % 4;
        if (m === 0 || m === 2) { if (!stopNear) palmPit(world, p[0], p[1], R); }
        else if (m === 1) { if (!bus) lampAt(world, p[0], p[1], vx, vz); }
        else if (!stopNear) {
          const b = world.at(p[0], p[1]).main, t = R();
          const ang = Math.atan2(-vx, -vz); // спиной к дороге
          if (t < 0.22) { b.stamp(PROTO.bench, p[0], CURB, p[1], ang); addCircle(p[0], p[1], 0.7, 'bench'); }
          else if (t < 0.38) { b.stamp(PROTO.bin, p[0], CURB, p[1], 0); addCircle(p[0], p[1], 0.32, 'bin'); }
          else if (t < 0.5) { b.stamp(PROTO.hydrant, p[0], CURB, p[1], R() * 6); addCircle(p[0], p[1], 0.22, 'hyd'); }
          else if (t < 0.6) { b.stamp(PROTO.news[R.int(0, 2)], p[0], CURB, p[1], ang); addCircle(p[0], p[1], 0.35, 'news'); }
          else if (t < 0.67) { b.stamp(PROTO.booth, p[0], CURB, p[1], ang); addCircle(p[0], p[1], 0.65, 'booth'); }
          else if (t < 0.86) { b.stamp(PROTO.plants[R.int(4, 6)], p[0], CURB, p[1], R() * 6, R.range(0.95, 1.25)); addCircle(p[0], p[1], 0.5, 'pot'); }
        }
      }
      // набережная: скамейки лицом к воде
      if (prom) {
        for (let s = s0 + 9; s < s1 - 4; s += 21) {
          const p = P(s + R.range(-3, 3), side * (e.hw + PW - 1.5));
          const ang = Math.atan2(-vx, -vz);
          const b = world.at(p[0], p[1]).main;
          b.stamp(PROTO.benchW, p[0], CURB, p[1], ang); addCircle(p[0], p[1], 0.7, 'bench');
        }
      }
    }
  }
}

// балюстрада вдоль прямой; n — нормаль «наружу» (к воде)
export function balustrade(world, x0, z0, x1, z1, o = {}) {
  const len = Math.hypot(x1 - x0, z1 - z0); if (len < 0.5) return;
  const ux = (x1 - x0) / len, uz = (z1 - z0) / len;
  const col = o.col || 0xfffaf0, y = o.y !== undefined ? o.y : CURB, h = o.h || 1.0;
  const np = Math.max(1, Math.round(len / 2.6)), st = len / np;
  const ang = Math.atan2(-uz, ux);
  for (let i = 0; i < np; i++) {
    const cx = x0 + ux * (i + 0.5) * st, cz = z0 + uz * (i + 0.5) * st;
    const b = world.at(cx, cz).main;
    b.at(cx, y, cz, ang);
    b.box(0, h - 0.1, 0, st, 0.12, 0.2, col); b.box(0, 0.06, 0, st, 0.1, 0.16, col);
    b.box(-st / 2, 0, 0, 0.24, h + 0.08, 0.24, col);
    if (i === np - 1) b.box(st / 2, 0, 0, 0.24, h + 0.08, 0.24, col);
    const nb = Math.max(2, Math.round(st / 0.42));
    for (let k = 1; k < nb; k++) b.box(-st / 2 + k * st / nb, 0.16, 0, 0.09, h - 0.26, 0.09, shade(col, 0.96), { f: 51 });
    b.pop();
  }
  if (o.collide !== false) addRect(Math.min(x0, x1) - 0.18, Math.min(z0, z1) - 0.18, Math.max(x0, x1) + 0.18, Math.max(z0, z1) + 0.18, 'rail');
}
// столбики с цепью
export function chainPosts(world, x0, z0, x1, z1, o = {}) {
  const len = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / len, uz = (z1 - z0) / len;
  const np = Math.max(1, Math.round(len / 2.8)), st = len / np, y = o.y !== undefined ? o.y : CURB;
  for (let i = 0; i <= np; i++) {
    const px = x0 + ux * i * st, pz = z0 + uz * i * st, b = world.at(px, pz).main;
    b.stamp(PROTO.mooring, px, y, pz, 0);
    if (i < np) { const pts = []; for (let k = 0; k <= 5; k++) { const t = k / 5; pts.push([px + ux * st * t, y + 0.72 - Math.sin(Math.PI * t) * 0.3, pz + uz * st * t]); } b.tube(pts, 0.04, 4, 0x4a4250); }
  }
  if (o.collide !== false) addRect(Math.min(x0, x1) - 0.2, Math.min(z0, z1) - 0.2, Math.max(x0, x1) + 0.2, Math.max(z0, z1) + 0.2, 'rail');
}

// ограждения по берегам островов с разрывами (мосты, причалы)
export function buildShores(world, gaps) {
  const inset = 0.32;
  const run = (fixed, a0, a1, horiz, key) => {
    const g = (gaps[key] || []).slice().sort((p, q) => p[0] - q[0]);
    let cur = a0;
    const seg = (s, e) => { if (e - s < 1) return; if (horiz) balustrade(world, s, fixed, e, fixed); else balustrade(world, fixed, s, fixed, e); };
    for (const [g0, g1] of g) { seg(cur, g0); cur = Math.max(cur, g1); }
    seg(cur, a1);
  };
  for (const isl of ISLANDS) { const name = isl.id;
    run(isl.z0 + inset, isl.x0 + inset, isl.x1 - inset, true, name + 'N');
    run(isl.z1 - inset, isl.x0 + inset, isl.x1 - inset, true, name + 'S');
    run(isl.x0 + inset, isl.z0 + inset, isl.z1 - inset, false, name + 'W');
    run(isl.x1 - inset, isl.z0 + inset, isl.z1 - inset, false, name + 'E');
  }
}
void GL; void BRIDGES; void VX; void HZ; void corners;

// Отражения огней в вечернем асфальте и в воде. Камера смотрит всегда под одним углом, поэтому отражение огня
// лежит на земле в одном и том же месте: от подножия огня в сторону зрителя на высоту огня, делённую на тангенс наклона камеры.
export function buildWet(world) {
  const k = 1 / Math.tan(CAM.pitch);
  for (const L of WET) {
    let h = Math.min(L.y, 18), y = 0.03, long = 2.0, dim = 1;
    if (h < 0.6) continue;
    let d = k * h, cx = L.x - CF.x * d, cz = L.z - CF.z * d, s = surface(cx, cz);
    if (s === 'water') { // под огнём в этом месте вода: отражение уходит на её гладь, оно длиннее и слабее
      d = k * (h - WATER_Y); cx = L.x - CF.x * d; cz = L.z - CF.z * d; if (surface(cx, cz) !== 'water') continue;
      y = WATER_Y + 0.04; long = 2.2; dim = 0.8;
    } else if (s === 'block') continue;      // попало внутрь квартала — под домом его не видно
    else if (s !== 'road') { y = CURB + 0.03; dim = 0.4; } // плитка тротуара отражает слабее асфальта
    const len = Math.min(11, Math.max(3, d * long)), wid = L.w * 1.5, ax = CF.x * len / 2, az = CF.z * len / 2, bx = CR.x * wid / 2, bz = CR.z * wid / 2;
    dim *= 1 / (1 + Math.max(0, h - 5) / 7); // высокие огни отражаются слабее и не длиннее одиннадцати метров
    const c = L.col, col = ((c >> 16 & 255) * dim << 16) | ((c >> 8 & 255) * dim << 8) | ((c & 255) * dim | 0);
    world.at(cx, cz).wet.quad([cx - ax - bx, y, cz - az - bz], [cx - ax + bx, y, cz - az + bz], [cx + ax + bx, y, cz + az + bz], [cx + ax - bx, y, cz + az - bz], [0, 0], [1, 0], [1, 1], [0, 1], col);
  }
}
