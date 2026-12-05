// Остальные места: мэрия, парк, отель, автосалон, гараж, казино, клуб, кафе, виллы, марина, пляж, маяк, лотки.
import * as THREE from 'three';
import { C } from './config.js';
import { CURB, WATER_Y, MAIN, EAST, BEACH, Z0, addRect, addCircle, poiById, blockById } from './map.js';
import { rng, shade, mixc } from './geom.js';
import { building, frameS, frameE, glass, win, door, awning, signQuad, hipRoof, porthole, FF, STYLES } from './buildings.js';
import { PROTO, GW, GN, GL, halo, pool, bougainvillea, umbrella, tableSet, crate, fruitTray, hedge } from './props.js';
import { lampAt, palmPit } from './street.js';
import { paveRect, grassRect, gardenStrip, yard, quadBlock, rowBlock } from './city.js';
import { flat } from './ground.js';
import { neonBB, neonOn, letters, stanchion, rope, scooter } from './landmarks.js';
import { carSolid } from './vehicles.js';

export function makeArt2(atlas, A) {
  A.hall = letters(atlas, 'МЭРИЯ', { px: 84, fg: '#fff6ea', stroke: '#7a3a2a' });
  A.dealer = letters(atlas, 'АВТОСАЛОН', { px: 90, fg: '#fff6ea', stroke: '#3f8f86' });
  A.garage = atlas.board('ГАРАЖ «У РАУЛЯ»', { px: 60, ls: 3, bg: '#ffc93a', fg: '#2a2230', border: '#2a2230', radius: 6, bw: 5 });
  A.casino = letters(atlas, 'КАЗИНО', { px: 84, fg: '#ffe08a', stroke: '#7a1a4a' });
  A.fortuna = atlas.neon('Фортуна', { px: 110, color: '#ffd84a', pad: 0.35 });
  A.neon = atlas.neon('Неон', { px: 120, color: '#5fe0ff', pad: 0.35 });
  A.palma = atlas.neon('Пальма', { px: 120, color: '#ff5fa2', pad: 0.35 });
  A.hotel = letters(atlas, 'ОТЕЛЬ', { px: 70, fg: '#fff6ea', stroke: '#b8405a' });
  A.cafe = atlas.board('КАФЕ «БРИЗ»', { px: 52, ls: 3, bg: '#fff6ea', fg: '#2f6f7c', border: '#8fd9bb', radius: 14, bw: 5 });
  A.marina = atlas.board('МАРИНА', { px: 56, ls: 5, bg: '#2f6f7c', fg: '#fff6ea', border: '#fff0d6', radius: 12, bw: 5 });
  A.villa = atlas.board('ВИЛЛА «ЛАЙМ»', { px: 40, ls: 2, bg: '#fff6ea', fg: '#4a7a2a', border: '#a8d04a', radius: 10, bw: 4 });
  A.fruit = atlas.board('ФРУКТЫ', { px: 44, ls: 3, bg: '#fff0d6', fg: '#b8402a', border: '#ffb22e', radius: 10, bw: 4 });
  A.ice = atlas.board('МОРОЖЕНОЕ', { px: 36, ls: 2, bg: '#fff6ea', fg: '#d8408a', border: '#ff9fc0', radius: 10, bw: 4 });
  A.bar = atlas.neon('Бар', { px: 100, color: '#62f0b4', pad: 0.35 });
  A.clock = atlas.add(128, 128, (g, w) => {
    g.fillStyle = '#fff6ea'; g.beginPath(); g.arc(w / 2, w / 2, w / 2 - 3, 0, 7); g.fill(); g.strokeStyle = '#7a3a2a'; g.lineWidth = 7; g.stroke();
    g.lineWidth = 4; for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; g.beginPath(); g.moveTo(w / 2 + Math.cos(a) * 46, w / 2 + Math.sin(a) * 46); g.lineTo(w / 2 + Math.cos(a) * 54, w / 2 + Math.sin(a) * 54); g.stroke(); }
    g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.moveTo(w / 2, w / 2); g.lineTo(w / 2 + 24, w / 2 - 22); g.moveTo(w / 2, w / 2); g.lineTo(w / 2 - 8, w / 2 - 42); g.stroke();
  });
  return A;
}

// фонтан
function fountain(world, x, z, r = 3.4) {
  const ch = world.at(x, z), b = ch.main, stone = 0xffe2cc;
  b.cyl(x, CURB, z, r + 0.35, r + 0.3, 0.55, 20, stone, { top: shade(stone, 1.04) });
  b.disc(x, CURB + 0.56, z, r, 20, 0x4fd2d0); b.disc(x, CURB + 0.565, z, r * 0.6, 16, 0x7fe6e0);
  b.cyl(x, CURB + 0.5, z, 0.5, 0.35, 1.1, 10, stone); b.cyl(x, CURB + 1.6, z, 1.3, 0.4, 0.22, 14, stone, { top: 0x7fe6e0 });
  b.cyl(x, CURB + 1.8, z, 0.14, 0.1, 0.9, 6, stone); b.ball(x, CURB + 2.8, z, 0.16, 0.16, 0.16, stone, { ws: 6, hs: 4 });
  for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283; b.tube([[x + Math.cos(a) * 0.2, CURB + 2.7, z + Math.sin(a) * 0.2], [x + Math.cos(a) * 0.75, CURB + 2.95, z + Math.sin(a) * 0.75], [x + Math.cos(a) * 1.15, CURB + 1.9, z + Math.sin(a) * 1.15]], 0.05, 4, 0xeafcff, { s: 0.04 }); }
  addCircle(x, z, r + 0.4, 'fountain');
}
function flagpole(b, x, z, h, col) {
  b.cyl(x, CURB, z, 0.14, 0.12, 0.3, 6, 0xcfc6c0); b.cyl(x, CURB + 0.3, z, 0.05, 0.035, h, 5, 0xe9e2d8, { cap: false }); b.ball(x, CURB + h + 0.36, z, 0.08, 0.08, 0.08, 0xf2d27a, { ws: 5, hs: 3 });
  const y = CURB + h - 0.2;
  b.leaf([x, y, z], [x, y - 1.2, z], [x + 1.9, y - 0.6, z + 0.2], col, col, shade(col, 0.9), 0, 0, 0.6);
  b.leaf([x, y, z], [x + 1.9, y - 0.6, z + 0.2], [x + 1.9, y + 0.6 - 0.6, z + 0.2], col, shade(col, 0.9), shade(col, 0.9), 0, 0.6, 0.6);
  addCircle(x, z, 0.18, 'pole');
}

// ---------- мэрия ----------
function hallBlock(world, A) {
  return (w, blk, R) => {
    const { x0, z0, x1, z1 } = blk, cx = poiById('hall').stop.x;
    paveRect(world, x0, z0, x1, z1, 0xffe2c2);
    const hx0 = cx - 19, hx1 = cx + 19, hz0 = z0 + 17, hz1 = z0 + 37, Wd = hx1 - hx0;
    const wall = 0xfff3dc, trim = 0xffd9a8, terr = C.terracotta;
    const info = building(world, hx0, hz0, hx1, hz1, { seed: 501, floors: 2, gh: 4.7, wall, trim, acc: 0xe8805a, frame: 0xe8a070, facS: false, shopE: false, roof: 'hip', roofTint: terr, pitch: 0.36, stripes: false, boug: 0, wkind: 2, balcony: false });
    const ch = world.at(cx, hz1), b = ch.main, tb = ch.sign, M = frameS(hx0, hz1);
    b.push(M); tb.setM(M);
    b.box(Wd / 2, 0, 0.06, Wd, 0.5, 0.12, shade(wall, 0.8), { f: FF });
    const nb = 7, bw = Wd / nb;
    for (let k = 0; k < nb; k++) {
      const u = (k + 0.5) * bw, aw = 1.55, top = 2.7, na = 8;
      b.qn([u - aw, 0.1, 0.02], [u + aw, 0.1, 0.02], [u + aw, top, 0.02], [u - aw, top, 0.02], 0, 0, 1, k === 3 ? 0xffcf8a : 0x9a6a5a, k === 3 ? GN(0.3) : GN(0.06));
      for (let i = 0; i < na; i++) { const a0 = Math.PI * i / na, a1 = Math.PI * (i + 1) / na; b.tri([u, top, 0.02], [u + Math.cos(a0) * aw, top + Math.sin(a0) * aw, 0.02], [u + Math.cos(a1) * aw, top + Math.sin(a1) * aw, 0.02], k === 3 ? 0xffcf8a : 0x9a6a5a, k === 3 ? GN(0.3) : GN(0.06)); }
      const arc = []; for (let i = 0; i <= na; i++) { const a = Math.PI * i / na; arc.push([u + Math.cos(a) * (aw + 0.08), top + Math.sin(a) * (aw + 0.08), 0.1]); }
      b.tube(arc, 0.09, 4, trim);
      b.box(u - bw / 2, 0, 0.16, 0.62, 2.8, 0.32, wall, { f: FF }); b.box(u - bw / 2, 2.8, 0.18, 0.8, 0.2, 0.36, trim, { f: FF });
      if (k !== 3) win(b, u, 5.6, 1.5, 1.9, { frame: trim, g: GW[k % 4], cross: true, shut: 0x5fb3a1 });
    }
    b.box(Wd, 0, 0.16, 0.62, 2.8, 0.32, wall, { f: FF });
    // балкон над входом, флаг
    const uc = Wd / 2;
    win(b, uc, 5.1, 1.7, 2.5, { frame: trim, g: GW[4], cross: true });
    b.box(uc, 4.75, 0.7, 5.0, 0.18, 1.4, trim, { f: 31 });
    for (let i = 0; i <= 12; i++) b.box(uc - 2.4 + i * 0.4, 4.93, 1.34, 0.1, 0.8, 0.1, 0xfff6ea, { f: 19 });
    b.box(uc, 5.73, 1.34, 5.0, 0.1, 0.14, 0xfff6ea, { f: 31 });
    b.box(Wd / 2, 4.5, 0.08, Wd, 0.22, 0.16, trim, { f: FF });
    signQuad(tb, A.hall, uc, 3.38, 0.95, 0.07);
    b.pop(); tb.setM(null);
    // ступени
    for (let i = 0; i < 2; i++) b.box(cx, CURB, hz1 + 0.6 + i * 0.5, Wd - 2 + i * 1.2, 0.14 - i * 0.07, 1.2, 0xffe9d2, { f: 55 });
    // башня с часами
    const tw = 5.4, tx = cx, tz = hz1 - 4.2, tb0 = info.H, tt = CURB + 16.5;
    b.box(tx, tb0 - 1.5, tz, tw, tt - tb0 + 1.5, tw, wall, { f: 51 });
    b.box(tx, tt - 0.5, tz, tw + 0.5, 0.3, tw + 0.5, trim);
    hipRoof(ch, tx - tw / 2, tz - tw / 2, tx + tw / 2, tz + tw / 2, tt, { tint: terr, eave: trim, pitch: 0.9, ov: 0.5 });
    b.cyl(tx, tt + 2.6, tz, 0.05, 0.03, 1.6, 4, 0xf2d27a);
    const MT = frameS(tx - tw / 2, tz + tw / 2, 0); tb.setM(MT); signQuad(tb, A.clock, tw / 2, tt - 4.2, 3.0, 0.06); tb.setM(null);
    const MT2 = frameE(tx + tw / 2, tz + tw / 2, 0); tb.setM(MT2); signQuad(tb, A.clock, tw / 2, tt - 4.2, 3.0, 0.06); tb.setM(null);
    b.push(MT); for (const u of [1.4, 4.0]) win(b, u, tb0 + 1.4, 0.8, 1.6, { frame: trim, mull: false, g: GW[1] }); b.pop();
    // площадь: фонтан, флагштоки, газоны, пальмы
    const pz = (hz1 + z1) / 2 + 1.5;
    fountain(world, cx, pz, 3.3);
    flagpole(b, cx - 6.5, hz1 + 2.2, 8.5, 0x8fd9bb); flagpole(b, cx + 6.5, hz1 + 2.2, 8.5, 0xff8fa8);
    for (const s of [-1, 1]) {
      const gx0 = s < 0 ? x0 + 1.2 : cx + 9.5, gx1 = s < 0 ? cx - 9.5 : x1 - 1.2;
      grassRect(world, gx0, hz1 + 3, gx1, z1 - 2.2, C.grass);
      for (let i = 0; i < 3; i++) { const px = gx0 + 2.5 + i * (gx1 - gx0 - 5) / 2, pz2 = hz1 + 6 + (i % 2) * 7; world.at(px, pz2).main.stamp(PROTO.palms[(i + (s > 0 ? 2 : 0)) % 5], px, CURB, pz2, i, 1.05); addCircle(px, pz2, 0.4, 'palm'); }
      bougainvillea(world.at(gx0 + 3, z1 - 4).main, (gx0 + gx1) / 2, CURB, z1 - 3.4, gx1 - gx0 - 4, 0.9, 1.3, 600 + s, { dens: 0.5 });
      const bx = cx + s * 6.2;
      world.at(bx, pz).main.stamp(PROTO.bench, bx, CURB, pz, s > 0 ? -Math.PI / 2 : Math.PI / 2); addCircle(bx, pz, 0.7, 'bench');
      lampAt(world, cx + s * 8.2, z1 - 1.2, -s, 0);
    }
    world.person(cx + 6.2, pz + 0.1, -Math.PI / 2, { pose: 'sit', hat: 'fedora' });
    // сад позади
    grassRect(world, x0 + 1, z0 + 1, x1 - 1, hz0 - 2, C.grass2);
    for (let i = 0; i < 7; i++) { const px = x0 + 4 + i * (x1 - x0 - 8) / 6, pz2 = z0 + 4 + (i % 2) * 6; world.at(px, pz2).main.stamp(PROTO.palms[i % 5], px, CURB, pz2, i * 2, 1.0); addCircle(px, pz2, 0.4, 'palm'); }
    gardenStrip(world, x0 + 1.5, hz0 - 6, hx0 - 2, hz0 - 3, R); gardenStrip(world, x0 + 0.6, hz0, hx0 - 1.4, hz1, R); gardenStrip(world, hx1 + 1.4, hz0, x1 - 0.6, hz1, R);
  };
}

// ---------- парк ----------
function parkBlock(world, A) {
  return (w, blk, R) => {
    const { x0, z0, x1, z1 } = blk, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const path = 0xffe0c0;
    grassRect(world, x0 + 0.4, z0 + 0.4, cx - 2.2, cz - 2.2, C.grass); grassRect(world, cx + 2.2, z0 + 0.4, x1 - 0.4, cz - 2.2, C.grass2);
    grassRect(world, x0 + 0.4, cz + 2.2, cx - 2.2, z1 - 0.4, C.grass2); grassRect(world, cx + 2.2, cz + 2.2, x1 - 0.4, z1 - 0.4, C.grass);
    paveRect(world, cx - 2.2, z0, cx + 2.2, z1, path); paveRect(world, x0, cz - 2.2, cx - 2.2, cz + 2.2, path); paveRect(world, cx + 2.2, cz - 2.2, x1, cz + 2.2, path);
    const cb = world.at(cx, cz).main;
    cb.cyl(cx, CURB, cz, 7.2, 7.2, 0.035, 28, 0xffe9d0, {});
    fountain(world, cx, cz, 3.6);
    // живая изгородь по краю с воротами
    const edge = (ax, az, bx, bz, key) => {
      const len = Math.hypot(bx - ax, bz - az), n = Math.round(len / 9);
      for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n; const sx = ax + (bx - ax) * t0, sz = az + (bz - az) * t0, ex = ax + (bx - ax) * t1, ez = az + (bz - az) * t1; world.at((sx + ex) / 2, (sz + ez) / 2).main.at(0, CURB, 0); hedge(world.at((sx + ex) / 2, (sz + ez) / 2).main, sx, sz, ex, ez, 1.0, key * 10 + i, i % 2 ? C.leaf : C.leafDark); world.at((sx + ex) / 2, (sz + ez) / 2).main.pop(); }
      addRect(Math.min(ax, bx) - 0.4, Math.min(az, bz) - 0.4, Math.max(ax, bx) + 0.4, Math.max(az, bz) + 0.4, 'hedge');
    };
    const gp = 3.2;
    edge(x0 + 0.6, z0 + 0.6, cx - gp, z0 + 0.6, 1); edge(cx + gp, z0 + 0.6, x1 - 0.6, z0 + 0.6, 2);
    edge(x0 + 0.6, z1 - 0.6, cx - gp, z1 - 0.6, 3); edge(cx + gp, z1 - 0.6, x1 - 0.6, z1 - 0.6, 4);
    edge(x0 + 0.6, z0 + 0.6, x0 + 0.6, cz - gp, 5); edge(x0 + 0.6, cz + gp, x0 + 0.6, z1 - 0.6, 6);
    edge(x1 - 0.6, z0 + 0.6, x1 - 0.6, cz - gp, 7); edge(x1 - 0.6, cz + gp, x1 - 0.6, z1 - 0.6, 8);
    for (const [gx, gz, hz] of [[cx, z0 + 0.6, true], [cx, z1 - 0.6, true], [x0 + 0.6, cz, false], [x1 - 0.6, cz, false]]) for (const o of [-1.9, 0, 1.9]) { const px = hz ? gx + o : gx, pz = hz ? gz : gz + o; world.at(px, pz).main.stamp(PROTO.bollard, px, CURB, pz, 0); addCircle(px, pz, 0.2, 'bollard'); }
    // беседка
    const gx = cx - 14.5, gz = cz - 14;
    { const b = world.at(gx, gz).main; b.cyl(gx, CURB, gz, 3.6, 3.6, 0.4, 8, 0xfff0d6, { top: 0xf2d9b8 }); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + 0.39; b.cyl(gx + Math.cos(a) * 3.2, CURB + 0.4, gz + Math.sin(a) * 3.2, 0.11, 0.11, 2.7, 6, 0xfffaf0, { cap: false }); } b.cyl(gx, CURB + 3.1, gz, 4.1, 0.25, 1.9, 8, 0x8fd9bb, { flat: true }); b.cyl(gx, CURB + 3.0, gz, 4.1, 4.1, 0.12, 8, 0xfff0d6); b.ball(gx, CURB + 5.15, gz, 0.2, 0.26, 0.2, 0xf2d27a, { ws: 6, hs: 4 }); addCircle(gx, gz, 3.7, 'gazebo'); world.person(gx + 0.6, gz + 0.4, 0.6, { y: CURB + 0.4, pose: 'stand', hat: 'straw', legs: 'dress' }); world.person(gx - 0.5, gz + 0.9, 2.2, { y: CURB + 0.4 }); }
    // пруд с кувшинками и фламинго
    const px = cx + 14.5, pz = cz + 13.5;
    { const b = world.at(px, pz).main; b.at(px, CURB + 0.03, pz, 0.4); b.push(new THREE.Matrix4().makeScale(1.35, 1, 0.9)); b.disc(0, 0.01, 0, 5.6, 22, 0xe9d3a6); b.disc(0, 0.02, 0, 5.0, 22, 0x3fbfae); b.disc(0.5, 0.025, -0.3, 3.0, 16, 0x5fd8c0); b.pop();
      for (let i = 0; i < 9; i++) { const a = R() * 6.283, r = R.range(0.5, 4.2); b.disc(Math.cos(a) * r * 1.3, 0.035, Math.sin(a) * r * 0.85, R.range(0.25, 0.42), 7, i % 3 ? 0x4fa64a : 0x72c257); if (i % 3 === 0) b.ball(Math.cos(a) * r * 1.3, 0.1, Math.sin(a) * r * 0.85, 0.12, 0.09, 0.12, 0xffb0d0, { ws: 5, hs: 3 }); }
      b.pop(); addCircle(px, pz, 5.2, 'pond');
      for (let i = 0; i < 5; i++) { const a = 2.2 + i * 0.5, fx = px + Math.cos(a) * (6.6 + (i % 2)), fz = pz + Math.sin(a) * (4.6 + (i % 2) * 0.6), fc = i % 2 ? 0xff7fb0 : 0xff9fc4; b.cyl(fx, CURB, fz, 0.02, 0.02, 0.8, 4, 0xffb0c8); b.ball(fx, CURB + 0.95, fz, 0.2, 0.15, 0.3, fc, { ws: 6, hs: 4 }); b.tube([[fx, CURB + 1.0, fz + 0.2], [fx, CURB + 1.35, fz + 0.36], [fx, CURB + 1.6, fz + 0.28], [fx, CURB + 1.56, fz + 0.42]], 0.035, 4, fc); }
    }
    // тележка с мороженым у южных ворот
    { const ix = cx + 4.6, iz = z1 - 4.2, ch = world.at(ix, iz), b = ch.main; b.box(ix, CURB + 0.35, iz, 1.6, 0.8, 0.9, 0xff9fc0, { top: 0xfff6ea }); b.box(ix, CURB + 0.35, iz, 1.66, 0.25, 0.96, 0xfff6ea, { f: 51 }); for (const s of [-0.6, 0.6]) b.box(ix + s, CURB, iz, 0.1, 0.36, 0.5, 0x5a4a52);
      umbrella(b, ix, CURB + 1.15, iz, 1.3, 1.5, 0xff8fa8, 0xfff6ea, 0.4); const M = frameS(ix - 0.8, iz + 0.46, CURB + 0.35); ch.sign.setM(M); signQuad(ch.sign, A.ice, 0.8, 0.22, 0.36, 0.01); ch.sign.setM(null);
      addCircle(ix, iz, 1.0, 'cart'); world.person(ix - 1.3, iz - 0.2, 1.3, { top: 0xfff6ea, bottom: 0xff9fc0, hat: 'cap', hatCol: 0xff9fc0, apron: 0xfff6ea }); world.person(ix + 0.4, iz + 1.5, Math.PI, { legs: 'shorts', top: 0xffc94a }); }
    // деревья, кусты, скамейки, фонари
    for (let i = 0; i < 22; i++) {
      const qx = i % 2 ? R.range(x0 + 3, cx - 5) : R.range(cx + 5, x1 - 3), qz = (i >> 1) % 2 ? R.range(z0 + 3, cz - 5) : R.range(cz + 5, z1 - 3);
      if (Math.hypot(qx - gx, qz - gz) < 6 || Math.hypot(qx - px, qz - pz) < 8.5 || Math.hypot(qx - cx, qz - cz) < 9) continue;
      const b = world.at(qx, qz).main, t = R();
      if (t < 0.5) { b.stamp(PROTO.palms[R.int(0, 4)], qx, CURB, qz, R() * 6, R.range(0.95, 1.2)); addCircle(qx, qz, 0.4, 'palm'); }
      else if (t < 0.7) { b.stamp(PROTO.palmSmall[R.int(0, 1)], qx, CURB, qz, R() * 6, R.range(1, 1.3)); addCircle(qx, qz, 0.3, 'palm'); }
      else if (t < 0.88) b.stamp(PROTO.bush[R.int(0, 3)], qx, CURB, qz, R() * 6, R.range(1.1, 1.6));
      else bougainvillea(b, qx, CURB, qz, 2.4, 1.2, 2.0, R.int(1, 9999), { dens: 0.6 });
    }
    for (let i = 0; i < 4; i++) { const a = i / 4 * 6.283 + 0.785; bougainvillea(world.at(cx, cz).main, cx + Math.cos(a) * 8.6, CURB, cz + Math.sin(a) * 8.6, 2.8, 0.9, 2.2, 700 + i, { dens: 0.7, cols: i % 2 ? [0xffe070, 0xffb040, 0xfff0a0] : undefined }); }
    for (const [bx, bz, ba] of [[cx - 2.9, cz - 12, Math.PI / 2], [cx + 2.9, cz - 16, -Math.PI / 2], [cx - 2.9, cz + 14, Math.PI / 2], [cx + 2.9, cz + 10, -Math.PI / 2], [cx - 13, cz - 2.9, 0], [cx + 15, cz - 2.9, 0], [cx - 16, cz + 2.9, Math.PI], [cx + 11, cz + 2.9, Math.PI]]) { world.at(bx, bz).main.stamp(PROTO.bench, bx, CURB, bz, ba); addCircle(bx, bz, 0.7, 'bench'); }
    world.person(cx - 2.9, cz - 12.2, Math.PI / 2, { pose: 'sit', top: 0xffb0b8 }); world.person(cx + 15.3, cz - 2.9, 0, { pose: 'sit', hat: 'straw', top: 0xfff6ea }); world.person(cx - 16, cz + 2.9, Math.PI, { pose: 'sit', top: 0x8fd9bb });
    lampAt(world, cx - 2.7, cz - 20, 1, 0); lampAt(world, cx + 2.7, cz + 20, -1, 0); lampAt(world, cx - 20, cz + 2.7, 0, -1); lampAt(world, cx + 20, cz - 2.7, 0, 1);
    poiById('park').door = { x: cx, z: z1 - 1.5 };
  };
}

// ---------- отель «Пальма» ----------
function hotelBlock(world, A) {
  return (w, blk, R) => {
    const { x0, z0, x1, z1 } = blk, P = poiById('hotel'), sx = P.stop.x;
    paveRect(world, x0, z0, x1, z1, 0xffe6c8);
    const hx0 = sx - 21, hx1 = sx + 21, hz0 = z1 - 19.5, hz1 = z1;
    const wall = 0xff9f8e, trim = 0xfffaf0;
    const info = building(world, hx0, hz0, hx1, hz1, { seed: 610, floors: 4, gh: 4.8, fh: 3.2, wall, trim, acc: 0x8fd9bb, frame: 0xfffaf0, shopS: false, shopE: false, entry: false, wkind: 1, roof: 'flat', pent: false, stripes: true, boug: 0, bay: 4.2, terrace: true });
    const ch = world.at(sx, hz1), b = ch.main, M = frameS(hx0, hz1), uc = sx - hx0;
    b.push(M);
    // вход со стеклянными дверями и навесом
    b.qn([uc - 3.4, 0, 0.03], [uc + 3.4, 0, 0.03], [uc + 3.4, 3.5, 0.03], [uc - 3.4, 3.5, 0.03], 0, 0, 1, 0xffd9a0, GN(0.36));
    door(b, uc - 1.6, 2.6, 3.0, { double: true, col: 0xfffaf0, frame: 0xf2d27a }); door(b, uc + 1.6, 2.6, 3.0, { double: true, col: 0xfffaf0, frame: 0xf2d27a });
    b.box(uc, 3.9, 2.1, 8.4, 0.35, 4.2, trim, { f: 31 }); b.box(uc, 3.98, 4.21, 8.4, 0.16, 0.02, 0x62f0b4, { f: 16, g: GN(1) }); b.box(uc - 4.21, 3.98, 2.1, 0.02, 0.16, 4.2, 0x62f0b4, { f: 2, g: GN(1) }); b.box(uc + 4.21, 3.98, 2.1, 0.02, 0.16, 4.2, 0x62f0b4, { f: 1, g: GN(1) });
    for (const s of [-1, 1]) b.cyl(uc + s * 3.8, 0, 3.8, 0.2, 0.2, 3.9, 8, trim, { cap: false });
    b.pop();
    for (const s of [-1, 1]) { addCircle(sx + s * 3.8, hz1 + 3.8, 0.26, 'col'); b.stamp(PROTO.plants[5], sx + s * 4.6, CURB, hz1 + 0.8, s, 1.4); addCircle(sx + s * 4.6, hz1 + 0.8, 0.5, 'pot'); }
    pool(ch.halo, sx, hz1 + 2.6, 13, 0x8a6a40);
    tb_sign(world, A.hotel, sx, CURB + 3.95 + 0.4, hz1 + 4.25, 0.8);
    world.person(sx + 2.6, hz1 + 0.6, 0.3, { top: 0x3f8f86, bottom: 0x2a2230, hat: 'cap', hatCol: 0x3f8f86 });
    world.person(sx - 2.4, hz1 + 1.6, 1.2, { bag: 'suitcase', hat: 'straw', legs: 'dress', top: 0xfff6ea, bottom: 0xfff6ea });
    // неоновая вывеска на крыше
    const ry = info.H + 0.6, rz = hz1 - 1.4;
    for (const dx of [-4.5, 0, 4.5]) { b.box(sx + dx, info.H, rz - 0.5, 0.14, 4.0, 0.14, 0x6a5a6a); b.tube([[sx + dx, info.H, rz - 2.2], [sx + dx, info.H + 2.8, rz - 0.5]], 0.05, 4, 0x6a5a6a); }
    for (const yy of [1.0, 2.4, 3.8]) b.box(sx, info.H + yy, rz - 0.5, 9.4, 0.1, 0.1, 0x6a5a6a);
    neonBB(ch, A.palma, sx, ry - 0.9, rz, 5.6);
    halo(ch.halo, sx, ry + 1.8, rz, 12, 0x4a1230);
    // бассейн во дворе
    const px0 = sx - 13, px1 = sx + 9, pz0 = z0 + 7, pz1 = z0 + 19;
    const pb = world.at((px0 + px1) / 2, (pz0 + pz1) / 2).main;
    pb.box2(px0 - 0.7, CURB, pz0 - 0.7, px1 + 0.7, CURB + 0.1, pz1 + 0.7, 0xfff6e6, { f: 55 });
    pb.box2(px0, CURB + 0.101, pz0, px1, CURB + 0.105, pz1, 0x45cfd0, { f: 4 }); pb.box2(px0 + 1, CURB + 0.106, pz0 + 1, px1 - 6, CURB + 0.107, pz1 - 4, 0x74e4e0, { f: 4 });
    for (let i = 1; i < 4; i++) pb.box2(px0 + 0.5, CURB + 0.108, pz0 + i * 3 - 0.06, px1 - 0.5, CURB + 0.109, pz0 + i * 3 + 0.06, 0xe8fbff, { f: 4 });
    addRect(px0, pz0, px1, pz1, 'pool');
    const ucol = [0xff8fa8, 0x8fd9bb, 0xffc94a];
    for (let i = 0; i < 6; i++) { const lx = px0 + 1.5 + i * 3.8, lz = pz1 + 2.2; pb.stamp(PROTO.lounger[i % 3], lx, CURB, lz, Math.PI); if (i % 2 === 0) umbrella(pb, lx + 1.0, CURB, lz + 0.3, 1.5, 2.4, ucol[(i / 2) % 3], 0xfff6ea, i); if (i % 3 === 1) world.person(lx, lz + 0.15, Math.PI, { pose: 'lie', y: CURB + 0.32, legs: 'shorts', top: i % 2 ? 0xff5a8a : 0x4fa8b8 }); }
    for (let i = 0; i < 5; i++) { const lx = px0 + 2.5 + i * 4.4, lz = pz0 - 2.4; pb.stamp(PROTO.lounger[(i + 1) % 3], lx, CURB, lz, 0); if (i % 2) umbrella(pb, lx - 1.0, CURB, lz, 1.5, 2.4, ucol[i % 3], 0xfff6ea, i * 2); }
    // бар у бассейна
    const bx = px1 + 6.5, bz = pz0 + 5;
    { const cb = world.at(bx, bz), b2 = cb.main; b2.cyl(bx, CURB, bz, 2.2, 2.2, 1.1, 10, 0xd9a070, { top: 0xfff0d6 }); b2.cyl(bx, CURB + 1.1, bz, 0.12, 0.12, 2.0, 5, 0x9a6a48); b2.cyl(bx, CURB + 2.9, bz, 3.4, 0.3, 1.6, 12, 0xe2c27a, { flat: true }); b2.cyl(bx, CURB + 2.8, bz, 3.4, 3.4, 0.12, 12, 0xcfa85a); addCircle(bx, bz, 2.3, 'bar'); neonBB(cb, A.bar, bx, CURB + 4.3, bz, 2.4); world.person(bx - 0.3, bz + 0.2, 0.8, { top: 0xfff6ea, y: CURB, hat: null }); world.person(bx - 2.9, bz + 1.4, -1.9, { legs: 'shorts', top: 0xffc94a }); }
    for (const [qx, qz] of [[px0 - 3, pz0 - 3], [px1 + 2.5, pz1 + 4], [px0 - 3.5, pz1 + 3], [x1 - 3, z0 + 3], [x0 + 3, z0 + 4], [x1 - 4, pz1 + 6]]) { world.at(qx, qz).main.stamp(PROTO.palms[R.int(0, 4)], qx, CURB, qz, R() * 6, 1.1); addCircle(qx, qz, 0.4, 'palm'); }
    gardenStrip(world, x0 + 0.5, z0 + 0.4, x1 - 0.5, z0 + 2.2, R); gardenStrip(world, x0 + 0.5, hz0 + 1, hx0 - 1.2, z1 - 0.5, R); gardenStrip(world, hx1 + 1.2, hz0 + 1, x1 - 0.5, z1 - 0.5, R);
    P.door = { x: sx, z: hz1 + 0.6 };
  };
}
function tb_sign(world, rect, x, y, z, h) { const ch = world.at(x, z); ch.sign.setM(new THREE.Matrix4().makeTranslation(x, y, z)); signQuad(ch.sign, rect, 0, 0, h, 0); ch.sign.setM(null); }

// ---------- автосалон ----------
function dealerBlock(world, A) {
  return (w, blk, R) => {
    const P = poiById('dealer'), sx = P.stop.x;
    const lots = rowBlock(world, blk, R, { S1: null, S2: null });
    const fx0 = blk.x0 + 1.5, fx1 = lots.S3[0] - 0.4, z1 = blk.z1, sz0 = z1 - 16.5;
    const shx0 = fx0 + 9.5, shx1 = fx1, Wd = shx1 - shx0, Hh = 6.3, H = CURB + Hh;
    const ch = world.at((shx0 + shx1) / 2, z1 - 8), b = ch.main, tb = ch.sign, white = 0xfff6ea, teal = 0x3f8f86;
    b.box2(shx0, CURB - 0.3, sz0, shx1, H, z1, white, { f: 51 });
    addRect(shx0, sz0, shx1, z1, 'b');
    const M = frameS(shx0, z1);
    b.push(M); tb.setM(M);
    b.box(Wd / 2, 0, 0.06, Wd, 0.45, 0.12, teal, { f: FF });
    const nb = Math.max(3, Math.round(Wd / 5.6)), bw = Wd / nb, vt = 4.7;
    const looks = [[0xf58fa0, 0xfff6ea], [0x7fb5a0, 0x7fb5a0], [0xffc94a, 0xfff6ea], [0x9a6aa8, 0x9a6aa8], [0x6f9fd0, 0xfff6ea]];
    for (let k = 0; k < nb; k++) {
      const u = (k + 0.5) * bw, ww = bw - 0.5;
      b.qn([u - ww / 2, 0.45, 0.02], [u + ww / 2, 0.45, 0.02], [u + ww / 2, vt, 0.02], [u - ww / 2, vt, 0.02], 0, 0, 1, 0xffe9bc, GN(0.32));
      if (k === Math.floor(nb / 2)) { door(b, u, 2.4, 2.9, { double: true, col: white, frame: teal }); }
      else { // силуэт машины за стеклом
        const [cb, cr] = looks[k % looks.length];
        b.box(u, 0.75, 0.035, 3.6, 0.62, 0.01, cb, { f: 16, g: GN(0.12) }); b.box(u - 0.15, 1.37, 0.035, 1.9, 0.5, 0.01, cr, { f: 16, g: GN(0.12) }); b.box(u - 0.15, 1.42, 0.04, 1.6, 0.36, 0.01, C.glass, { f: 16 });
        porthole(b, u - 1.1, 0.75, 0.3, C.chrome, 0, 0.045, { c0: C.tire, c1: C.rubber, rim: 0.05, n: 8 }); porthole(b, u + 1.1, 0.75, 0.3, C.chrome, 0, 0.045, { c0: C.tire, c1: C.rubber, rim: 0.05, n: 8 });
        b.box(u, 0.45, 0.035, 4.2, 0.12, 0.01, 0xd9c8b8, { f: 16 });
      }
      b.box(u - bw / 2, 0.45, 0.07, 0.22, vt - 0.45, 0.14, white, { f: FF });
    }
    b.box(Wd, 0.45, 0.07, 0.22, vt - 0.45, 0.14, white, { f: FF }); b.box(Wd / 2, vt, 0.07, Wd, 0.2, 0.14, white, { f: FF });
    b.box(Wd / 2, vt + 0.5, 0.5, Wd + 0.6, 0.18, 1.0, teal, { f: 31 }); b.box(Wd / 2, vt + 0.56, 1.005, Wd + 0.6, 0.08, 0.01, 0x62f0b4, { f: 16, g: GN(1) });
    signQuad(tb, A.dealer, Wd / 2, Hh + 0.72, 1.5, 0.3);
    b.box(Wd / 2, Hh + 0.6, 0.3, 11.4, 0.1, 0.1, 0x6a5a6a, { f: 63 }); for (const du of [-5, 0, 5]) b.box(Wd / 2 + du, Hh, 0.2, 0.1, 2.3, 0.1, 0x6a5a6a, { f: 63 });
    b.pop(); tb.setM(null);
    const ME = frameE(shx1, z1); b.push(ME); for (let i = 0; i < 2; i++) { const u = 2.2 + i * 6.5; b.qn([u - 2.4, 0.45, 0.02], [u + 2.4, 0.45, 0.02], [u + 2.4, vt, 0.02], [u - 2.4, vt, 0.02], 0, 0, 1, 0xffe9bc, GN(0.32)); b.box(u - 2.5, 0.45, 0.07, 0.2, vt - 0.45, 0.14, white, { f: FF }); b.box(u + 2.5, 0.45, 0.07, 0.2, vt - 0.45, 0.14, white, { f: FF }); } b.pop();
    b.poly([[shx0, sz0], [shx1, sz0], [shx1, z1], [shx0, z1]], H, H + 0.45, white, { cap: false }); ch.grain.rect(shx0 + 0.3, sz0 + 0.3, shx1 - 0.3, z1 - 0.3, H + 0.1, 1 / 6, 0xd9c8c8);
    b.box2(shx0, H + 0.1, sz0, shx1, H + 0.45, sz0 + 0.3, white); b.box2(shx0, H + 0.1, z1 - 0.3, shx1, H + 0.45, z1, white); b.box2(shx0, H + 0.1, sz0, shx0 + 0.3, H + 0.45, z1, white); b.box2(shx1 - 0.3, H + 0.1, sz0, shx1, H + 0.45, z1, white);
    for (const [ax, az] of [[shx0 + 4, sz0 + 4], [shx1 - 6, sz0 + 5], [shx0 + 14, sz0 + 9]]) b.stamp(PROTO.ac, ax, H + 0.1, az, 0);
    // площадка с машинами на продажу
    const fb = world.at(fx0 + 4, z1 - 8).main;
    const cars = [carSolid('conv', { body: 0xf58fa0 }), carSolid('sedan', { body: 0x7fb5a0 }), carSolid('wagon', { body: 0xffd98a })];
    cars.forEach((c, i) => { const px = fx0 + 4.2, pz = z1 - 3.4 - i * 4.8; fb.box(px, CURB, pz, 3.4, 0.14, 5.6, 0xfff0d6, { f: 55 }); fb.stamp(c.b, px, CURB + 0.14, pz, 0.5 - i * 0.12); addRect(px - 1.7, pz - 2.6, px + 1.7, pz + 2.6, 'car'); });
    // гирлянда флажков
    const fl = [0xff8fa8, 0x8fd9bb, 0xffc94a, 0xff7f66, 0x7fb5d0];
    for (const [ax, az, bx2, bz] of [[fx0 + 0.6, z1 - 0.8, fx0 + 8.4, z1 - 0.8], [fx0 + 0.6, z1 - 0.8, fx0 + 0.6, sz0 + 1]]) {
      fb.cyl(ax, CURB, az, 0.06, 0.05, 4.6, 5, 0xe9e2d8); fb.cyl(bx2, CURB, bz, 0.06, 0.05, 4.6, 5, 0xe9e2d8);
      const n = Math.round(Math.hypot(bx2 - ax, bz - az) / 0.55);
      for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, sag = t => CURB + 4.5 - Math.sin(Math.PI * t) * 0.6; const p0 = [ax + (bx2 - ax) * t0, sag(t0), az + (bz - az) * t0], p1 = [ax + (bx2 - ax) * t1, sag(t1), az + (bz - az) * t1]; fb.leaf(p0, p1, [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 - 0.5, (p0[2] + p1[2]) / 2], fl[i % 5], fl[i % 5], shade(fl[i % 5], 0.9), 0, 0, 0.5); }
      addCircle(ax, az, 0.14, 'pole'); addCircle(bx2, bz, 0.14, 'pole');
    }
    world.person(sx + 3, z1 + 0.6, 0.2, { top: 0xfff6ea, bottom: 0x3a4a6a, bag: null }); world.person(fx0 + 7.2, z1 - 5, -1.2, { top: 0x8fd9bb, legs: 'shorts' });
    P.door = { x: shx0 + (Math.floor(nb / 2) + 0.5) * bw, z: z1 + 0.5 };
  };
}

// ---------- гараж ----------
function garage(world, A) {
  return (w, x0, z0, x1, z1, R) => {
    const ch = world.at((x0 + x1) / 2, (z0 + z1) / 2), b = ch.main, tb = ch.sign, Wd = x1 - x0, Hh = 5.7, H = CURB + Hh;
    const wall = 0xf6dcb4, teal = 0x3f8f86, zb = Math.max(z0, z1 - 17);
    b.box2(x0, CURB - 0.3, zb, x1, H, z1, wall, { f: 51 }); addRect(x0, zb, x1, z1, 'b');
    const M = frameS(x0, z1); b.push(M); tb.setM(M);
    b.box(Wd / 2, 0, 0.05, Wd, 0.6, 0.1, teal, { f: FF });
    const nd = Wd > 17 ? 3 : 2, dw = Math.min(4.6, (Wd - 3.4) / nd - 0.5), u0 = 0.9;
    for (let k = 0; k < nd; k++) {
      const u = u0 + dw / 2 + k * (dw + 0.6);
      if (k === 0) { // открытые ворота: машина на подъёмнике
        b.qn([u - dw / 2, 0, 0.02], [u + dw / 2, 0, 0.02], [u + dw / 2, 3.8, 0.02], [u - dw / 2, 3.8, 0.02], 0, 0, 1, 0x4a3040, GN(0.08));
        b.box(u, 1.0, 0.03, 1.9, 0.75, 0.01, 0xffb820, { f: 16, g: GN(0.15) }); b.box(u, 1.75, 0.03, 1.6, 0.5, 0.01, 0xfff0d2, { f: 16, g: GN(0.12) }); b.box(u, 1.8, 0.035, 1.3, 0.36, 0.01, C.glass, { f: 16 });
        for (const s of [-1, 1]) { b.box(u + s * 0.7, 1.05, 0.035, 0.3, 0.14, 0.01, 0xe8352f, { f: 16, g: GN(0.5) }); b.box(u + s * 1.15, 0, 0.035, 0.12, 1.0, 0.01, 0x6a5a6a, { f: 16 }); }
        b.box(u, 3.2, 0.03, 0.5, 0.2, 0.01, 0xfff3c0, { f: 16, g: GN(1) });
        b.box(u, 3.3, 0.04, dw, 0.5, 0.02, 0xd9d2cc, { f: 16 });
      } else {
        b.qn([u - dw / 2, 0, 0.02], [u + dw / 2, 0, 0.02], [u + dw / 2, 3.8, 0.02], [u - dw / 2, 3.8, 0.02], 0, 0, 1, 0xe2dbd4, 0);
        for (let i = 1; i < 11; i++) b.box(u, i * 0.345, 0.03, dw, 0.04, 0.01, 0xb8b0aa, { f: 16 });
        b.box(u, 1.6, 0.035, dw * 0.5, 0.4, 0.01, C.glassHi, { f: 16, g: GW[k] });
      }
      b.box(u - dw / 2 - 0.12, 0, 0.07, 0.24, 4.0, 0.14, teal, { f: FF }); b.box(u + dw / 2 + 0.12, 0, 0.07, 0.24, 4.0, 0.14, teal, { f: FF }); b.box(u, 3.8, 0.07, dw + 0.48, 0.22, 0.14, teal, { f: FF });
    }
    const du = u0 + nd * (dw + 0.6) + 0.7;
    if (du < Wd - 0.9) { door(b, du, 1.1, 2.4, { col: teal, frame: 0xfff0d6 }); if (du + 1.8 < Wd - 0.7) win(b, Math.min(Wd - 1.2, du + 1.9), 1.2, 1.2, 1.3, { frame: 0xfff0d6, g: GW[4] }); }
    const sh = Math.min(1.15, (Wd - 1.2) / A.garage.asp);
    signQuad(tb, A.garage, Wd / 2, 4.25, sh, 0.08);
    for (let i = 0; i < 3; i++) b.box(Wd / 2, Hh - 0.12 - i * 0.07, 0.03, Wd, 0.05, 0.06, i % 2 ? 0xfff0d6 : teal, { f: FF });
    b.pop(); tb.setM(null);
    b.poly([[x0, zb], [x1, zb], [x1, z1], [x0, z1]], H, H + 0.5, wall, { cap: false }); ch.grain.rect(x0 + 0.3, zb + 0.3, x1 - 0.3, z1 - 0.3, H + 0.08, 1 / 6, 0xcdbdb8);
    b.box2(x0, H + 0.08, z1 - 0.3, x1, H + 0.5, z1, shade(wall, 1.05)); b.box2(x0, H + 0.08, zb, x1, H + 0.5, zb + 0.3, shade(wall, 1.05)); b.box2(x0, H + 0.08, zb, x0 + 0.3, H + 0.5, z1, shade(wall, 1.05)); b.box2(x1 - 0.3, H + 0.08, zb, x1, H + 0.5, z1, shade(wall, 1.05));
    b.stamp(PROTO.ac, x0 + 3, H + 0.08, zb + 4, 0); b.stamp(PROTO.vent, x1 - 3, H + 0.08, zb + 5, 0, 1.2);
    for (let i = 0; i < 5; i++) b.cyl(x0 + 6 + (i % 2) * 0.8, H + 0.08 + Math.floor(i / 2) * 0.24, zb + 9 + (i % 2) * 0.5, 0.36, 0.36, 0.24, 10, C.tire, { top: 0x4a4250 });
    // шины и бочки у стены
    for (const [tx, tz, n] of [[x1 - 1.1, z1 + 0.55, 4], [x1 - 1.95, z1 + 0.6, 2]]) { for (let i = 0; i < n; i++) b.cyl(tx, CURB + i * 0.24, tz, 0.36, 0.36, 0.24, 10, C.tire, { top: 0x4a4250 }); addCircle(tx, tz, 0.4, 'tires'); }
    for (const [tx, tz, c] of [[x0 + 0.5, z1 + 0.5, 0x3f8f86], [x0 + 0.5, z1 + 1.25, 0xe35d4f]]) { b.cyl(tx, CURB, tz, 0.3, 0.3, 0.9, 10, c, { top: shade(c, 0.8) }); for (const yy of [0.25, 0.6]) b.cyl(tx, CURB + yy, tz, 0.315, 0.315, 0.05, 10, shade(c, 0.8), { cap: false }); addCircle(tx, tz, 0.33, 'drum'); }
    world.person(x0 + 0.9 + dw + 0.3, z1 + 0.9, 0.4, { top: 0x4f6fa8, bottom: 0x4f6fa8, hat: 'cap', hatCol: 0xe35d4f, skin: 0xb07a55 });
    if (zb - z0 > 6) yard(world, x0, z0, x1, zb - 0.6, R);
    poiById('garage').door = { x: x0 + Math.min(Wd - 1, du), z: z1 + 0.5 };
  };
}

// ---------- казино ----------
function casinoBlock(world, A) {
  return (w, blk, R) => {
    const P = poiById('casino'), sx = P.stop.x, { x0, x1, z0, z1 } = blk;
    const lots = rowBlock(world, blk, R, { S1: null, S2: null, S3: null });
    void lots;
    const cx0 = sx - 20, cx1 = Math.min(x1 - 6, sx + 20), cz0 = z1 - 20;
    const cream = 0xfff0d6, gold = 0xf2d27a, mag = 0xff4f9a;
    const info = building(world, cx0, cz0, cx1, z1, { seed: 808, floors: 2, gh: 5.4, fh: 4.0, wall: cream, trim: gold, acc: mag, frame: gold, shopS: true, shopE: true, awnKind: 2, roof: 'flat', pent: true, stripes: true, boug: 0, bay: 5.0, awn: null });
    const ch = world.at(sx, z1), b = ch.main, tb = ch.sign, M = frameS(cx0, z1), uc = sx - cx0;
    b.push(M); tb.setM(M);
    b.box(uc, 3.6, 2.2, 9.5, 0.5, 4.4, mag, { f: 31, top: 0xff7ab8 });
    for (let i = 0; i <= 14; i++) b.ball(uc - 4.6 + i * 0.657, 4.18, 4.3, 0.11, 0.11, 0.11, 0xffe9a0, { ws: 5, hs: 3, g: GN(1) });
    for (let i = 0; i <= 6; i++) for (const s of [-1, 1]) b.ball(uc + s * 4.65, 4.18, 0.3 + i * 0.66, 0.11, 0.11, 0.11, 0xffe9a0, { ws: 5, hs: 3, g: GN(1) });
    for (const s of [-1, 1]) b.cyl(uc + s * 4.3, 0, 4.0, 0.22, 0.22, 3.6, 8, gold, { cap: false });
    signQuad(tb, A.casino, uc, 5.75, 1.25, 0.12);
    b.pop(); tb.setM(null);
    for (const s of [-1, 1]) addCircle(sx + s * 4.3, z1 + 4.0, 0.28, 'col');
    // красная дорожка
    flat(b, [sx - 1.7, z1 + 0.02], [sx + 1.7, z1 + 0.02], [sx + 1.7, z1 + 4.45], [sx - 1.7, z1 + 4.45], CURB + 0.014, 0xd3222c);
    for (const s of [-1, 1]) { [0.7, 2.1, 3.4].forEach((dz, i, arr) => { stanchion(b, sx + s * 2.1, z1 + dz); if (i) rope(b, sx + s * 2.1, z1 + arr[i - 1], sx + s * 2.1, z1 + dz); }); }
    world.person(sx + 2.9, z1 + 0.6, -0.3, { top: 0x2a2230, bottom: 0x2a2230, glasses: true, skin: 0x8a5a40 }); world.person(sx - 3.0, z1 + 0.7, 0.4, { top: 0xff4f9a, bottom: 0xff4f9a, legs: 'dress' }); world.person(sx - 3.9, z1 + 0.9, 0.9, { top: 0xfff6ea, bottom: 0x2a2230, hat: 'fedora' });
    pool(ch.halo, sx, z1 + 2.6, 15, 0x8a4a50);
    // купол и неон на крыше
    const dx = (cx0 + cx1) / 2 - 9, dz = cz0 + 7;
    b.cyl(dx, info.H, dz, 4.2, 4.2, 1.0, 16, cream, { cap: false }); b.ball(dx, info.H + 1.0, dz, 4.2, 3.6, 4.2, 0xff9fc4, { ws: 16, hs: 6, col2: 0xff9fc4 }); b.cyl(dx, info.H + 4.5, dz, 0.3, 0.1, 1.0, 6, gold);
    const ny = info.H + 0.7, nz = z1 - 1.6, nx = sx + 5;
    for (const ddx of [-4, 0, 4]) b.box(nx + ddx, info.H, nz - 0.5, 0.14, 3.6, 0.14, 0x6a5a6a);
    for (const yy of [1.0, 2.2, 3.4]) b.box(nx, info.H + yy, nz - 0.5, 8.4, 0.1, 0.1, 0x6a5a6a);
    neonBB(ch, A.fortuna, nx, ny - 0.8, nz, 5.0); halo(ch.halo, nx, ny + 1.6, nz, 12, 0x4a3a10);
    for (const s of [-1, 1]) { const px = s < 0 ? cx0 - 3 : cx1 + 3; if (px > x0 + 1 && px < x1 - 1) { palmPit(world, px, z1 - 3, R, { size: 1.8 }); palmPit(world, px, z1 - 10, R, { size: 1.8 }); gardenStrip(world, Math.min(px - 2, px + 2), cz0, Math.max(px - 2, px + 2), cz0 + 4, R); } }
    void z0;
    P.door = { x: sx, z: z1 + 0.5 };
  };
}

// ---------- клуб «Неон» ----------
function clubBlock(world, A) {
  return (w, blk, R) => {
    const P = poiById('club'), sz = P.stop.z;
    const lots = quadBlock(world, blk, R, { NE: null, SE: null });
    const ex0 = lots.NE[0], x1 = blk.x1, cz0 = sz - 14, cz1 = sz + 14;
    const wall = 0x5a2a62, trim = 0x3a1c44;
    const info = building(world, ex0, cz0, x1, cz1, { seed: 909, floors: 2, gh: 5.0, fh: 3.6, wall, trim, acc: 0x5fe0ff, frame: 0x8a5a9a, facS: true, shopS: false, shopE: false, entry: false, wkind: 0, balcony: false, roof: 'flat', pent: false, stripes: false, boug: 0, roofCol: 0x8a7090 });
    const ch = world.at(x1, sz), b = ch.main, M = frameE(x1, cz1), uc = cz1 - sz, De = cz1 - cz0;
    b.push(M);
    b.qn([uc - 1.7, 0, 0.03], [uc + 1.7, 0, 0.03], [uc + 1.7, 3.2, 0.03], [uc - 1.7, 3.2, 0.03], 0, 0, 1, 0xff5fa2, GN(0.5));
    door(b, uc, 2.4, 2.8, { double: true, col: 0x2a1a34, frame: 0x5fe0ff, glass: false });
    b.box(uc, 3.4, 1.5, 6.0, 0.3, 3.0, 0x2a1a34, { f: 31 }); b.box(uc, 3.46, 3.01, 6.0, 0.14, 0.02, 0x5fe0ff, { f: 16, g: GN(1) }); b.box(uc - 3.01, 3.46, 1.5, 0.02, 0.14, 3.0, 0xff5fa2, { f: 2, g: GN(1) }); b.box(uc + 3.01, 3.46, 1.5, 0.02, 0.14, 3.0, 0xff5fa2, { f: 1, g: GN(1) });
    for (let i = 0; i < 3; i++) b.box(De / 2, info.Hw - 0.4 - i * 0.45, 0.04, De - 1, 0.12, 0.08, i % 2 ? 0xff5fa2 : 0x5fe0ff, { f: FF, g: GN(1) });
    b.box(De / 2, 4.4, 0.04, De - 1, 0.1, 0.08, 0xff5fa2, { f: FF, g: GN(1) });
    b.pop();
    const MS = frameS(ex0, cz1); b.push(MS); for (let i = 0; i < 3; i++) b.box((x1 - ex0) / 2, info.Hw - 0.4 - i * 0.45, 0.04, x1 - ex0 - 1, 0.12, 0.08, i % 2 ? 0xff5fa2 : 0x5fe0ff, { f: FF, g: GN(1) }); b.pop();
    // очередь у входа
    for (const dz of [1.2, 2.4]) { stanchion(b, x1 + 0.7, sz - 2.0 - dz, 0xcfc6d8); stanchion(b, x1 + 0.7, sz + 2.0 + dz, 0xcfc6d8); }
    rope(b, x1 + 0.7, sz - 3.2, x1 + 0.7, sz - 4.4, 0x5a2a8a); rope(b, x1 + 0.7, sz + 3.2, x1 + 0.7, sz + 4.4, 0x5a2a8a);
    world.person(x1 + 0.7, sz - 2.1, Math.PI / 2, { top: 0x2a2230, bottom: 0x2a2230, glasses: true, skin: 0x8a5a40, h: 1.08 });
    const qc = [[0xff5fa2, 'dress'], [0x5fe0ff, 'pants'], [0xfff6ea, 'shorts'], [0xffd84a, 'skirt']];
    for (let i = 0; i < 4; i++) world.person(x1 + 1.5, sz + 3.0 + i * 0.95, Math.PI + (i % 2 ? 0.4 : -0.3), { top: qc[i][0], bottom: i % 2 ? 0x2a2230 : qc[i][0], legs: qc[i][1] });
    pool(ch.halo, x1 + 2.2, sz, 13, 0x6a2a7a);
    // неон на крыше
    const nx = x1 - 4.5, nz = sz + 1, ny = info.H + 0.6;
    for (const dd of [-2.6, 2.6]) b.box(nx + dd - 0.4, info.H, nz - 0.5, 0.14, 3.6, 0.14, 0x4a3a5a);
    for (const yy of [1.0, 2.2, 3.4]) b.box(nx - 0.4, info.H + yy, nz - 0.5, 5.6, 0.1, 0.1, 0x4a3a5a);
    neonBB(ch, A.neon, nx, ny - 0.9, nz, 5.2); halo(ch.halo, nx, ny + 1.6, nz, 11, 0x103a4a);
    for (const [ax, az] of [[ex0 + 3, cz0 + 3], [ex0 + 6, cz1 - 5]]) b.stamp(PROTO.ac, ax, info.H, az, 0);
    // соседи с севера и юга
    if (cz0 - blk.z0 > 9) building(world, ex0, blk.z0 + 1.9, x1, cz0 - 3.4, { seed: 911, floors: 2, shopS: false, shopE: true, signE: 'КАССЕТЫ', roof: 'flat', style: STYLES[7] });
    if (blk.z1 - cz1 > 7) building(world, ex0, cz1 + 3.4, x1, blk.z1, { seed: 912, floors: 2, shopS: true, shopE: true, sign: 'КОКТЕЙЛИ', signE: 'БАР', roof: 'flat', round: 3.2, style: STYLES[4] });
    P.door = { x: x1 + 0.5, z: sz };
  };
}

// ---------- кафе «Бриз» ----------
function cafeBlock(world, A) {
  return (w, blk, R) => {
    const P = poiById('cafe'), sz = P.stop.z;
    const lots = quadBlock(world, blk, R, { NE: null, SE: null });
    const ex0 = lots.NE[0] + 2, x1 = blk.x1, cz0 = sz - 11.5, cz1 = sz + 11.5;
    const st = { wall: 0x9fe0c8, trim: 0xfffaf0, acc: 0xff8fa8, awn: [0x8fd9bb, 0xfff6ea], frame: 0xfffaf0 };
    const info = building(world, ex0, cz0, x1, cz1, { seed: 404, floors: 2, style: st, shopS: false, shopE: true, awnKind: 0, roof: 'flat', pent: false, terrace: true, stripes: true, wkind: 1, boug: 0.9 });
    const ch = world.at(x1, sz), b = ch.main, tb = ch.sign, M = frameE(x1, cz1), De = cz1 - cz0;
    tb.setM(M); const sh = 0.92; b.push(M); b.box(De / 2, 3.47, 0.06, sh * A.cafe.asp + 0.2, sh + 0.12, 0.12, 0xfff0d6, { f: FF }); b.pop(); signQuad(tb, A.cafe, De / 2, 3.53, sh, 0.13); tb.setM(null);
    void info;
    // столики на тротуаре
    for (let i = 0; i < 4; i++) {
      const tz = cz0 + 3 + i * 5.6, tx = x1 + 1.5;
      const seats = tableSet(b, tx, CURB, tz, 40 + i, { chairs: 2 });
      umbrella(b, tx, CURB, tz, 1.25, 2.35, i % 2 ? 0xff8fa8 : 0x8fd9bb, 0xfff6ea, i);
      addCircle(tx, tz, 1.0, 'table');
      if (i !== 2) seats.forEach((s, k) => { if ((i + k) % 3 !== 2) world.person(s.x, s.z, s.a, { pose: 'sit', hat: k ? null : 'straw', top: [0xfff6ea, 0xff5a8a, 0x4fa8b8, 0xffc94a][(i + k) % 4] }); });
    }
    b.stamp(PROTO.plants[4], x1 + 0.8, CURB, cz0 + 0.3, 1, 1.2); b.stamp(PROTO.plants[5], x1 + 0.8, CURB, cz1 - 0.3, 2, 1.2);
    // соседи
    if (cz0 - blk.z0 > 9) building(world, ex0 - 2, blk.z0 + 1.9, x1, cz0 - 0.03, { seed: 405, floors: 3, shopS: false, shopE: true, signE: 'ПЛАСТИНКИ', roof: 'flat', style: STYLES[5] });
    if (blk.z1 - cz1 > 7) building(world, ex0 - 2, cz1 + 0.03, x1, blk.z1, { seed: 406, floors: 3, shopS: true, shopE: true, sign: 'МОДА', signE: 'ЧАСЫ', roof: 'flat', round: 3.4, fin: true, style: STYLES[0] });
    P.door = { x: x1 + 0.5, z: sz + 2.8 };
  };
}

// ---------- кварталы вилл ----------
function villaBlock(world, A, lime) {
  return (w, blk, R) => {
    const { x0, z0, x1, z1 } = blk;
    paveRect(world, x0, z0, x1, z1, 0xffe2c2);
    const nx = 3, nz = 3, lw = (x1 - x0) / nx, ld = (z1 - z0) / nz;
    const walls = [0xfff3dc, 0xffd9a0, 0xffb9a8, 0x9fe0c8, 0xc9a9e6, 0xffe9c8, 0x9cc9ef, 0xffc49a, 0xf6a0b0];
    const P = lime ? poiById('villa') : null;
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      const lx0 = x0 + i * lw, lz0 = z0 + j * ld, lx1 = lx0 + lw, lz1 = lz0 + ld;
      const isLime = lime && i === nx - 1 && j === 1;
      const hw = R.range(10, 12.5), hd = R.range(9.5, 12);
      // дом прижат к улице, двор — внутрь квартала
      const bx0 = i === nx - 1 ? lx1 - hw - 2.6 : lx0 + 2.2, bz0 = j === nz - 1 ? lz1 - hd - 2.6 : lz0 + 2.4;
      const st = STYLES[R.int(0, 11)];
      const wall = isLime ? 0xcfe86a : walls[(i * 3 + j + (lime ? 0 : 4)) % walls.length];
      const fl = isLime ? 2 : R.pick([1, 2, 2]);
      building(world, bx0, bz0, bx0 + hw, bz0 + hd, { seed: R.int(1, 1e6), floors: fl, gh: 3.5, fh: 3.1, wall, trim: 0xfffaf0, acc: isLime ? 0x5fa83a : st.acc, frame: 0xfffaf0, shopS: false, shopE: false, roof: R() < 0.72 || isLime ? 'hip' : 'gable', roofTint: R.pick([C.terracotta, C.terracotta2, 0xe8805a]), wkind: R.pick([0, 0, 1, 3]), stripes: false, boug: 0.55, pent: false });
      // участок: газон, бассейн или сад, изгородь
      const ch = world.at((lx0 + lx1) / 2, (lz0 + lz1) / 2), b = ch.main;
      const yx0 = i === nx - 1 ? lx0 + 1 : bx0 + hw + 1, yx1 = i === nx - 1 ? bx0 - 1 : lx1 - 1;
      if (yx1 - yx0 > 4) yard(world, yx0, lz0 + 1.2, yx1, lz1 - 1.2, R);
      const yz0 = j === nz - 1 ? lz0 + 1 : bz0 + hd + 1, yz1 = j === nz - 1 ? bz0 - 1 : lz1 - 1;
      if (yz1 - yz0 > 3.5) { const gx0 = i === nx - 1 ? bx0 : lx0 + 1.2, gx1 = i === nx - 1 ? lx1 - 1.2 : bx0 + hw; grassRect(world, gx0, yz0, gx1, yz1, R() < 0.5 ? C.grass : C.grass2); for (let k = 0; k < 2; k++) { const px = R.range(gx0 + 1, gx1 - 1), pz = R.range(yz0 + 1, yz1 - 1); if (R() < 0.6) { b.stamp(PROTO.palmSmall[R.int(0, 1)], px, CURB, pz, R() * 6, R.range(0.9, 1.3)); addCircle(px, pz, 0.3, 'palm'); } else b.stamp(PROTO.bush[R.int(0, 3)], px, CURB, pz, R() * 6, 1.2); } }
      if (i > 0) { hedge(b, lx0 + 0.1, lz0 + 1, lx0 + 0.1, lz1 - 1, 1.2, R.int(1, 999)); addRect(lx0 - 0.3, lz0 + 1, lx0 + 0.5, lz1 - 1, 'hedge'); }
      if (j > 0) { hedge(b, lx0 + 1, lz0 + 0.1, lx1 - 1, lz0 + 0.1, 1.2, R.int(1, 999)); addRect(lx0 + 1, lz0 - 0.3, lx1 - 1, lz0 + 0.5, 'hedge'); }
      if (isLime) {
        const gz = (bz0 + bz0 + hd) / 2;
        const M = frameE(x1 - 0.4, gz + 1.6); b.box(x1 - 0.5, CURB, gz - 2.3, 0.5, 1.5, 0.5, 0xfffaf0); b.box(x1 - 0.5, CURB, gz + 2.3, 0.5, 1.5, 0.5, 0xfffaf0);
        b.box(x1 - 0.5, CURB, gz + 0.9, 0.3, 1.0, 2.2, 0xfffaf0, {});
        ch.sign.setM(M); signQuad(ch.sign, A.villa, 0.75, 0.3, 0.5, 0.17); ch.sign.setM(null);
        hedge(b, x1 - 0.7, lz0 + 1.5, x1 - 0.7, gz - 2.9, 1.1, 77); hedge(b, x1 - 0.7, gz + 2.9, x1 - 0.7, lz1 - 1.5, 1.1, 78);
        P.door = { x: x1 + 0.4, z: gz - 0.8 };
      }
    }
  };
}

// ---------- лодки ----------
function sailboat(b, x, z, ry, col, len = 8.5) {
  b.at(x, 0, z, ry);
  const k = len / 8.5, hull = [[4.6 * k, 0], [3 * k, -1.25], [-3.4 * k, -1.35], [-4.2 * k, -0.9], [-4.2 * k, 0.9], [-3.4 * k, 1.35], [3 * k, 1.25]];
  b.poly(hull, WATER_Y - 0.3, WATER_Y + 0.35, col, { cap: false, smooth: true });
  b.poly(hull, WATER_Y + 0.35, WATER_Y + 0.85, 0xfffaf0, { top: 0xead9c4, smooth: true });
  b.box(-0.6 * k, WATER_Y + 0.85, 0, 3.2 * k, 0.6, 1.7, 0xfffaf0, { top: 0xf2e6d2 });
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) b.box(-1.5 * k + i * 0.9 * k, WATER_Y + 1.05, s * 0.86, 0.6 * k, 0.24, 0.02, C.glass, { f: s > 0 ? 16 : 32 });
  b.cyl(0.8 * k, WATER_Y + 0.85, 0, 0.08, 0.05, 9.5 * k, 5, 0xe9e2d8, { cap: false });
  b.tube([[0.8 * k, WATER_Y + 1.9, 0], [-3.6 * k, WATER_Y + 2.0, 0]], 0.06, 4, 0xe9e2d8);
  b.tube([[0.6 * k, WATER_Y + 2.1, 0], [-3.4 * k, WATER_Y + 2.2, 0]], 0.2, 5, 0xfff0d6);
  b.tube([[0.8 * k, WATER_Y + 10.2 * k, 0], [4.5 * k, WATER_Y + 0.95, 0]], 0.02, 3, 0xb8b0b0); b.tube([[0.8 * k, WATER_Y + 10.2 * k, 0], [-4.1 * k, WATER_Y + 0.95, 0]], 0.02, 3, 0xb8b0b0);
  b.pop();
}
function motorboat(b, x, z, ry, col) {
  b.at(x, 0, z, ry);
  const hull = [[5.2, 0], [3.4, -1.6], [-4.4, -1.7], [-4.8, -1.2], [-4.8, 1.2], [-4.4, 1.7], [3.4, 1.6]];
  b.poly(hull, WATER_Y - 0.3, WATER_Y + 0.4, col, { cap: false, smooth: true });
  b.poly(hull, WATER_Y + 0.4, WATER_Y + 1.1, 0xfffaf0, { top: 0xead9c4, smooth: true });
  b.box(-0.4, WATER_Y + 1.1, 0, 4.4, 1.0, 2.5, 0xfffaf0, { top: 0xf6ecd8 });
  b.box(-0.9, WATER_Y + 2.1, 0, 2.4, 0.85, 2.1, 0xfffaf0, { top: col });
  for (const s of [-1, 1]) { b.box(-0.4, WATER_Y + 1.42, s * 1.26, 3.8, 0.42, 0.02, C.glass, { f: s > 0 ? 16 : 32 }); b.box(-0.9, WATER_Y + 2.34, s * 1.06, 2.0, 0.4, 0.02, C.glassHi, { f: s > 0 ? 16 : 32 }); }
  b.box(1.82, WATER_Y + 1.42, 0, 0.02, 0.42, 2.2, C.glass, { f: 1 }); b.box(0.32, WATER_Y + 2.34, 0, 0.02, 0.4, 1.8, C.glassHi, { f: 1 });
  b.cyl(-1.6, WATER_Y + 2.95, 0, 0.03, 0.02, 1.6, 4, 0xb8b0b0);
  b.pop();
}

// ---------- марина ----------
function buildMarina(world, A) {
  const P = poiById('marina'), qx = MAIN.x0, zc = P.stop.z;
  const cols = [0x3f8f86, 0xe8503f, 0x2f5f8a, 0xff8fa8, 0xf2c230, 0x5fb3a1];
  let k = 0;
  for (const dz of [-17, 17]) {
    const z = zc + dz, ch = world.at(qx - 14, z), b = ch.main;
    ch.wood.rect(qx - 30, z - 1.3, qx, z + 1.3, CURB - 0.1, 1 / 3.2, 0xe2b98c);
    b.box2(qx - 30, CURB - 0.45, z - 1.35, qx, CURB - 0.12, z + 1.35, C.woodDark, { f: 51 });
    for (let x = qx - 29.5; x < qx; x += 5.9) for (const s of [-1.35, 1.35]) b.cyl(x, WATER_Y - 0.8, z + s, 0.18, 0.16, CURB - WATER_Y + 1.3, 6, 0x8a5e40, { top: 0xa87850 });
    b.stamp(PROTO.gull, qx - 29.5, CURB + 0.5, z + 1.35, 2);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) {
      const bx = qx - 5.5 - i * 6.6, bz = z + s * 6.4;
      if ((i + (s > 0 ? 1 : 0) + (dz > 0 ? 1 : 0)) % 4 === 3) continue;
      const bb = world.at(bx, bz).main;
      if ((k % 3) === 2) motorboat(bb, bx, bz, s > 0 ? -Math.PI / 2 : Math.PI / 2, cols[k % 6]); else sailboat(bb, bx, bz, s > 0 ? -Math.PI / 2 : Math.PI / 2, cols[k % 6], 7.5 + (k % 3));
      k++;
    }
    for (const o of [-0.8, 0.8]) { world.at(qx + 0.4, z + o).main.stamp(PROTO.bollard, qx + 0.45, CURB, z + o, 0); addCircle(qx + 0.45, z + o, 0.2, 'bollard'); }
    world.person(qx - 12, z + 0.2, 1.2 * (dz > 0 ? 1 : -1), { y: CURB - 0.1, hat: 'cap', hatCol: 0xfff6ea, top: 0x2f5f8a, legs: 'shorts' });
  }
  // будка яхт-клуба
  const kx = qx + 3.4, kz = zc + 6.5, K = world.at(kx, kz), kb = K.main;
  kb.box(kx, CURB, kz, 3.6, 3.0, 3.2, 0xfff6ea, { top: 0xead9c4 }); kb.box(kx, CURB, kz, 3.7, 0.8, 3.3, 0x2f6f7c, { f: 51 });
  hipRoof(K, kx - 1.8, kz - 1.6, kx + 1.8, kz + 1.6, CURB + 3.0, { tint: 0x5fb3a1, pitch: 0.5, ov: 0.5 });
  addRect(kx - 1.8, kz - 1.6, kx + 1.8, kz + 1.6, 'b');
  const ME = frameE(kx + 1.8, kz + 1.6); kb.push(ME); K.sign.setM(ME); win(kb, 1.6, 1.2, 1.5, 1.1, { frame: 0x2f6f7c, g: GW[4] }); signQuad(K.sign, A.marina, 1.6, 2.38, 0.56, 0.06); kb.pop(); K.sign.setM(null);
  const MS = frameS(kx - 1.8, kz + 1.6); kb.push(MS); door(kb, 1.8, 1.0, 2.2, { col: 0x2f6f7c, frame: 0xfff0d6 }); kb.pop();
  P.door = { x: qx + 1.6, z: zc + 1.2 };
  return { gaps: [[zc - 18.6, zc - 15.4], [zc + 15.4, zc + 18.6]] };
}

// ---------- пляж ----------
function buildBeach(world, A) {
  const P = poiById('beach'), R = rng(321);
  const x0 = BEACH.x0, x1 = BEACH.x1, z0 = BEACH.z0, z1 = BEACH.z1;
  // песок с уклоном к воде
  const n = 12, st = (z1 - z0) / n;
  for (let i = 0; i < n; i++) {
    const za = z0 + i * st, zb = za + st, ch = world.at((x0 + x1) / 2, (za + zb) / 2), tb = ch.grain;
    const xm = x1 - 8, ye = WATER_Y - 0.35, ym = CURB - 0.25, s = 1 / 5;
    tb.quad([x0, CURB - 0.02, zb], [xm, ym, zb], [xm, ym, za], [x0, CURB - 0.02, za], [x0 * s, zb * s], [xm * s, zb * s], [xm * s, za * s], [x0 * s, za * s], C.sand);
    tb.quad([xm, ym, zb], [x1, ye, zb], [x1, ye, za], [xm, ym, za], [xm * s, zb * s], [x1 * s, zb * s], [x1 * s, za * s], [xm * s, za * s], C.sandWet);
  }
  { const b = world.at(x0 + 6, z0).main; b.box2(x0, WATER_Y - 1, z0 - 0.4, x1 - 6, CURB - 0.1, z0, C.quay, { f: 51 }); const b2 = world.at(x0 + 6, z1).main; b2.box2(x0, WATER_Y - 1, z1, x1 - 6, CURB - 0.1, z1 + 0.4, C.quay, { f: 51 }); }
  // зонты, шезлонги, полотенца, люди
  const uc = [[0xff8fa8, 0xfff6ea], [0x8fd9bb, 0xfff6ea], [0xffc94a, 0xfff6ea], [0xff7f66, 0xfff0d6], [0x6fb8e0, 0xfff6ea]];
  for (let i = 0; i < 26; i++) {
    const ux = x0 + R.range(3.5, 14.5), uz = z0 + 6 + i * ((z1 - z0 - 12) / 25) + R.range(-1.5, 1.5);
    if (Math.abs(uz - P.stop.z) < 7 && ux < x0 + 8) continue;
    const ch = world.at(ux, uz), b = ch.main, y = CURB - 0.02 - (ux - x0) * 0.012, c = uc[i % 5];
    umbrella(b, ux, y, uz, 1.55, 2.3, c[0], c[1], i);
    b.at(0, y, 0); b.pop();
    b.stamp(PROTO.lounger[i % 3], ux + 1.2, y, uz + 0.8, Math.PI / 2 + R.range(-0.3, 0.3));
    if (i % 2) b.stamp(PROTO.lounger[(i + 1) % 3], ux + 1.3, y, uz - 0.9, Math.PI / 2 + R.range(-0.3, 0.3));
    else { const tc = R.pick([0xff5a8a, 0x4fa8b8, 0xffc94a, 0xfff6ea]); flat(b, [ux + 0.6, uz - 1.5], [ux + 2.5, uz - 1.4], [ux + 2.5, uz - 0.5], [ux + 0.6, uz - 0.6], y + 0.03, tc); flat(b, [ux + 1.2, uz - 1.47], [ux + 1.5, uz - 1.45], [ux + 1.5, uz - 0.55], [ux + 1.2, uz - 0.57], y + 0.035, 0xfffaf0); }
    if (i % 3 === 0) world.person(ux + 1.2, uz + 0.8, Math.PI / 2, { pose: 'lie', y: y + 0.32, legs: 'shorts', top: R.pick([0xff5a8a, 0x4fa8b8, 0xfff6ea, 0xffc94a]) });
    if (i % 4 === 1) world.person(ux + R.range(3, 6), uz + R.range(-2, 2), R() * 6.28, { y: y - 0.05, legs: 'shorts', hat: R() < 0.4 ? 'straw' : null });
    if (i % 5 === 2) { b.ball(ux + 3.2, y + 0.3, uz + 1.6, 0.3, 0.3, 0.3, 0xfff6ea, { ws: 8, hs: 5, col2: 0xff5a8a }); }
  }
  // вышка спасателей
  { const lx = x0 + 9, lz = P.stop.z + 14, ch = world.at(lx, lz), b = ch.main, y = CURB - 0.15;
    for (const [sx, sz] of [[-1.3, -1.3], [1.3, -1.3], [1.3, 1.3], [-1.3, 1.3]]) b.box(lx + sx, y, lz + sz, 0.16, 2.2, 0.16, 0xfff6ea);
    b.box(lx, y + 2.2, lz, 3.6, 0.16, 3.6, 0xfff6ea); b.box(lx - 0.2, y + 2.36, lz - 0.2, 2.5, 2.0, 2.5, 0xff9fb0, { top: 0xffd84a });
    b.box(lx - 0.2, y + 4.36, lz - 0.2, 3.1, 0.14, 3.1, 0xffd84a); b.box(lx - 0.2, y + 2.36, lz - 0.2, 2.56, 0.5, 2.56, 0x8fd9bb, { f: 51 });
    b.qn([lx + 1.06, y + 3.1, lz + 0.7], [lx + 1.06, y + 3.1, lz - 1.0], [lx + 1.06, y + 3.9, lz - 1.0], [lx + 1.06, y + 3.9, lz + 0.7], 1, 0, 0, C.glass, GW[4]);
    b.tube([[lx + 1.75, y + 3.2, lz + 1.75], [lx - 1.75, y + 3.2, lz + 1.75]], 0.04, 4, 0xfff6ea); b.tube([[lx + 1.75, y + 3.2, lz + 1.75], [lx + 1.75, y + 3.2, lz - 1.75]], 0.04, 4, 0xfff6ea);
    b.quad([lx + 1.8, y + 2.2, lz + 2.6], [lx + 1.8, y + 2.2, lz + 1.8], [lx + 4.6, y, lz + 1.8], [lx + 4.6, y, lz + 2.6], 0xfff6ea);
    b.cyl(lx - 1.4, y + 4.5, lz - 1.4, 0.03, 0.03, 1.6, 4, 0xe9e2d8); b.leaf([lx - 1.4, y + 6.1, lz - 1.4], [lx - 1.4, y + 5.5, lz - 1.4], [lx - 0.4, y + 5.8, lz - 1.3], 0xe8352f, 0xe8352f, 0xe8352f, 0, 0, 0.5);
    addRect(lx - 1.5, lz - 1.5, lx + 1.5, lz + 1.5, 'tower');
    world.person(lx + 0.5, lz + 1.3, 1.2, { y: y + 2.36, top: 0xe8352f, legs: 'shorts', bottom: 0xe8352f, glasses: true });
  }
  // доски для сёрфа
  { const bx = x0 + 2.2, bz = P.stop.z - 12, b = world.at(bx, bz).main; [0xff5a8a, 0x62f0b4, 0xffd84a, 0x6fb8e0].forEach((c, i) => { b.at(bx, CURB - 0.05, bz + i * 0.7, 0.1 * i); b.push(new THREE.Matrix4().makeRotationZ(0.16)); b.ball(0, 1.05, 0, 0.07, 1.1, 0.28, c, { ws: 6, hs: 6 }); b.pop(); b.pop(); }); b.box(bx - 0.25, CURB - 0.05, bz + 1.05, 0.1, 1.0, 2.6, 0x9a6a48, {}); }
  // волейбол
  { const vx = x0 + 11, vz = z1 - 26, b = world.at(vx, vz).main, y = CURB - 0.15; b.cyl(vx, y, vz - 4.5, 0.06, 0.06, 2.5, 5, 0xfff6ea); b.cyl(vx, y, vz + 4.5, 0.06, 0.06, 2.5, 5, 0xfff6ea); b.quad([vx, y + 1.5, vz + 4.5], [vx, y + 1.5, vz - 4.5], [vx, y + 2.45, vz - 4.5], [vx, y + 2.45, vz + 4.5], 0xfff6ea); b.quad([vx, y + 1.5, vz - 4.5], [vx, y + 1.5, vz + 4.5], [vx, y + 2.45, vz + 4.5], [vx, y + 2.45, vz - 4.5], 0xfff6ea);
    world.person(vx - 3, vz - 1, 1.5, { y, legs: 'shorts', top: 0xff5a8a }); world.person(vx + 3.2, vz + 1.5, -1.6, { y, legs: 'shorts', top: 0x62f0b4 }); world.person(vx + 2.5, vz - 2.5, -1.2, { y, legs: 'shorts', top: 0xffc94a }); }
  // выходы на пляж
  const gaps = [];
  for (const gz of [P.stop.z, P.stop.z + 62, P.stop.z + 124]) { if (gz > z1 - 4) continue; gaps.push([gz - 1.9, gz + 1.9]); for (const o of [-1.3, 0, 1.3]) { world.at(x0, gz + o).main.stamp(PROTO.bollard, x0 - 0.3, CURB, gz + o, 0); addCircle(x0 - 0.3, gz + o, 0.2, 'bollard'); } }
  for (let i = 0; i < 9; i++) { const pz = z0 + 12 + i * 23, px = x0 + 1.6; if (gaps.some(g => pz > g[0] - 3 && pz < g[1] + 3)) continue; world.at(px, pz).main.stamp(PROTO.palms[i % 5], px, CURB - 0.05, pz, i, 1.1); }
  P.door = { x: x0 + 0.8, z: P.stop.z };
  return { gaps };
}

// ---------- маяк ----------
function buildLighthouse(world, A) {
  const P = poiById('light'), lx = P.stop.x, z0 = Z0, lz = Z0 - 22;
  const ch = world.at(lx, lz + 6), b = ch.main, stone = 0xf0b8a8;
  b.box2(lx - 2.6, WATER_Y - 1, lz + 6, lx + 2.6, CURB - 0.02, z0, stone, { f: 51 }); ch.pave.rect(lx - 2.6, lz + 6, lx + 2.6, z0, CURB - 0.02, 1 / 8, 0xffe2c8);
  const c2 = world.at(lx, lz), bb = c2.main;
  bb.cyl(lx, WATER_Y - 1, lz, 8.2, 7.6, CURB - WATER_Y + 1, 18, stone, { top: 0xffe2c8 });
  for (let i = 0; i < 16; i++) { const a = i / 16 * 6.283, r = 8.6 + (i % 3) * 0.5; bb.ball(lx + Math.cos(a) * r, WATER_Y + 0.1, lz + Math.sin(a) * r, 1.1 + (i % 2) * 0.4, 0.8, 1.0, i % 2 ? 0xcf9a90 : 0xe0aa9c, { ws: 6, hs: 4 }); }
  const H = 15;
  for (let i = 0; i < 5; i++) { const y0 = CURB + i * H / 5, r0 = 2.6 - i * 0.22, r1 = 2.6 - (i + 1) * 0.22; bb.cyl(lx, y0, lz, r0, r1, H / 5, 14, i % 2 ? 0xff7f66 : 0xfffaf0, { cap: false }); }
  bb.cyl(lx, CURB + H, lz, 2.4, 2.4, 0.3, 14, 0xfff0d6);
  for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; bb.box(lx + Math.cos(a) * 2.25, CURB + H + 0.3, lz + Math.sin(a) * 2.25, 0.07, 0.9, 0.07, 0x4a3a4a); }
  const ring = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * 6.283; ring.push([lx + Math.cos(a) * 2.25, CURB + H + 1.2, lz + Math.sin(a) * 2.25]); } bb.tube(ring, 0.04, 4, 0x4a3a4a);
  bb.cyl(lx, CURB + H + 0.3, lz, 1.25, 1.25, 2.0, 10, 0xfff3c0, { cap: false, g: GL(1) });
  for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; bb.box(lx + Math.cos(a) * 1.27, CURB + H + 0.3, lz + Math.sin(a) * 1.27, 0.07, 2.0, 0.07, 0x4a3a4a); }
  bb.cyl(lx, CURB + H + 2.3, lz, 1.6, 0.15, 1.3, 10, 0xff7f66); bb.ball(lx, CURB + H + 3.7, lz, 0.18, 0.18, 0.18, 0xf2d27a, { ws: 6, hs: 4 });
  halo(c2.halo, lx, CURB + H + 1.3, lz, 9, 0xffe0a0);
  const MS = frameS(lx - 2.6, lz + 2.56); bb.push(new THREE.Matrix4().makeTranslation(lx, CURB, lz + 2.62)); door(bb, 0, 1.1, 2.3, { col: 0x3f8f86, frame: 0xfff0d6, glass: false }); bb.pop(); void MS;
  for (const yy of [5, 9.5]) { bb.push(new THREE.Matrix4().makeTranslation(lx, CURB + yy, lz + 2.68 - yy * 0.0735)); win(bb, 0, 0, 0.7, 1.1, { frame: 0xfff0d6, mull: false, g: GW[0] }); bb.pop(); }
  addCircle(lx, lz, 3.0, 'light');
  for (const s of [-1, 1]) { addRect(lx + s * 2.6 - 0.2, lz + 6, lx + s * 2.6 + 0.2, z0, 'rail'); for (let z = lz + 7; z < z0; z += 2.6) bb.stamp(PROTO.bollard, lx + s * 2.3, CURB - 0.02, z, 0); }
  for (const o of [-1.4, 0, 1.4]) { world.at(lx + o, z0 + 0.5).main.stamp(PROTO.bollard, lx + o, CURB, z0 + 0.5, 0); addCircle(lx + o, z0 + 0.5, 0.2, 'bollard'); }
  P.door = { x: lx, z: z0 + 1.2 };
  return { gaps: [[lx - 2.7, lx + 2.7]] };
}

// ---------- фруктовый лоток ----------
function fruitStand(world, A, x, z, ang, seed = 1) {
  const ch = world.at(x, z), b = ch.main, R = rng(seed);
  b.at(x, CURB, z, ang);
  crate(b, -1.1, 0, 0, 1.6, 0.75, 1.0, C.wood, 0); crate(b, 0.75, 0, 0.05, 1.6, 0.6, 1.0, shade(C.wood, 0.92), 0);
  b.push(new THREE.Matrix4().makeRotationX(0.3).setPosition(0, 0.82, 0.1));
  const fr = [0xff9a2e, 0xffd84a, 0x8fd04a, 0xe8452f, 0xffb040, 0x9a4a8a];
  for (let i = 0; i < 3; i++) fruitTray(b, -1.6 + i * 0.55, 0, 0, 0.5, 0.85, fr[i], 0, seed + i);
  b.pop();
  b.push(new THREE.Matrix4().makeRotationX(0.3).setPosition(0, 0.68, 0.15));
  for (let i = 0; i < 3; i++) fruitTray(b, 0.2 + i * 0.55, 0, 0, 0.5, 0.85, fr[3 + i], 0, seed + 5 + i);
  b.pop();
  // связки бананов на перекладине
  b.box(-1.85, 0, -0.45, 0.07, 2.2, 0.07, C.woodDark); b.box(1.5, 0, -0.45, 0.07, 2.2, 0.07, C.woodDark); b.box(-0.17, 2.1, -0.45, 3.5, 0.07, 0.07, C.woodDark);
  for (let i = 0; i < 6; i++) { const bx = -1.5 + i * 0.55; for (let k = 0; k < 4; k++) b.ball(bx + (k - 1.5) * 0.06, 1.8 - k * 0.02, -0.45, 0.05, 0.2, 0.06, k % 2 ? 0xffd84a : 0xf2c230, { ws: 5, hs: 3 }); }
  ch.sign.setM(b.m); signQuad(ch.sign, A.fruit, -0.17, 2.2, 0.46, -0.4); ch.sign.setM(null);
  umbrella(b, -0.2, 0, -1.0, 1.9, 2.9, 0xff8fa8, 0xfff0d6, 0.3);
  b.pop();
  const c = Math.cos(ang), s = Math.sin(ang);
  { const cs = [[-2.1, -1.3], [2.0, -1.3], [2.0, 0.9], [-2.1, 0.9]].map(([lx, lz]) => [x + lx * c + lz * s, z - lx * s + lz * c]); addRect(Math.min(...cs.map(q => q[0])), Math.min(...cs.map(q => q[1])), Math.max(...cs.map(q => q[0])), Math.max(...cs.map(q => q[1])), 'stand'); }
  world.person(x + (-0.2) * c + (-0.9) * s, z - (-0.2) * s + (-0.9) * c, ang, { top: 0xfff6ea, bottom: 0x8a6a4a, hat: 'straw', skin: 0xb07a55 });
  world.person(x + 0.6 * c + 1.5 * s, z - 0.6 * s + 1.5 * c, ang + Math.PI, { legs: 'shorts', bag: 'tote', top: 0xff8fa8 });
  void R;
}

export function buildPlan(world, A) {
  makeArt2(world.atlas, A);
  const shore = {};
  const marina = buildMarina(world, A), beach = buildBeach(world, A), light = buildLighthouse(world, A);
  shore.MW = marina.gaps; shore.EE = beach.gaps; shore.EN = light.gaps;
  fruitStand(world, A, 156.2, -58, -Math.PI / 2, 5);
  fruitStand(world, A, -9.7, 15.5, Math.PI / 2, 9);
  const plan = {
    M10: hallBlock(world, A), M21: parkBlock(world, A), M12: hotelBlock(world, A), M01: dealerBlock(world, A),
    M32: { tpl: 'rows', ov: { S2: garage(world, A) } }, E11: casinoBlock(world, A), E02: clubBlock(world, A), M11: cafeBlock(world, A),
    M02: villaBlock(world, A, true), E00: villaBlock(world, A, false),
    M00: { tpl: 'rows' }, M31: { tpl: 'rows' }, M22: { tpl: 'rows' }, E12: { tpl: 'rows' },
  };
  return { plan, shore };
}
void glass; void awning; void mixc; void scooter; void neonOn; void tableSet; void blockById; void EAST;
