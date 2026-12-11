// Остальные места: мэрия, парк, отель, автосалон, гараж, казино, клуб, кафе, виллы, марина, пляж, маяк, лотки.
import * as THREE from 'three';
import { C } from './config.js';
import { CURB, WATER_Y, MAIN, EAST, BEACH, Z0, addRect, addCircle, poiById, blockById } from './map.js';
import { rng, shade, mixc } from './geom.js';
import { BEACH_UMB } from './streetprops.js';
import { building, frameS, frameE, glass, win, door, awning, signQuad, hipRoof, porthole, FF, STYLES } from './buildings.js';
import { rr } from './gfx.js';
import { PROTO, GW, GN, GL, halo, glowQuad, pool, bougainvillea, umbrella, tableSet, crate, fruitTray, hedge } from './props.js';
import { lampAt, palmPit } from './street.js';
import { paveRect, grassRect, gardenStrip, yard, quadBlock, rowBlock, PAD_Y, houseLot } from './city.js';
import { flat } from './ground.js';
import { neonBB, neonOn, letters, stanchion, rope, scooter, annex, stringLights, marketStall } from './landmarks.js';
import { placeModel } from './sites.js';
import { MODELS } from './models.js';
import { carSolid } from './vehicles.js';
import { districtPlan } from './district.js';
import { NY, nyTree } from './ny.js';

export function makeArt2(atlas, A) {
  A.hall = letters(atlas, 'МЭРИЯ', { px: 84, fg: '#fff6ea', stroke: '#7a3a2a' });
  if (NY.on) A.ny = atlas.board(`С НОВЫМ ${NY.year} ГОДОМ!`, { px: 50, ls: 2, bg: '#1d6a44', fg: '#fff6ea', border: '#ffcf40', radius: 12, bw: 6 }); // Новый год (этап 11.2)
  A.dealer = letters(atlas, 'АВТОСАЛОН', { px: 90, fg: '#fff6ea', stroke: '#3f8f86' });
  A.gas = atlas.board('БЕНЗИН', { px: 60, ls: 5, bg: '#fff6ea', fg: '#c8362c', border: '#3f8f86', radius: 10, bw: 6 });
  A.charge = atlas.board('ЗАРЯДКА', { px: 60, ls: 5, bg: '#17332f', fg: '#62eeae', border: '#62eeae', radius: 10, bw: 6 });
  A.garage = atlas.board('ГАРАЖ «У РАУЛЯ»', { px: 60, ls: 3, bg: '#ffc93a', fg: '#2a2230', border: '#2a2230', radius: 6, bw: 5 });
  // места для машины (этап 9.1): щиты под размер пустых щитов моделей, буквы на крыше второго автосалона
  const BD = BOARDS['lm-detail'], BS = BOARDS['lm-service'], dst = { bg: '#fff6ea', border: '#2f8f86', fg: '#2a7f78', fg2: '#4a2238' };
  A.detail = board2(atlas, 'ДЕТЕЙЛИНГ', 'БЛЕСК', BD.w / BD.h, dst);
  A.detail2 = board2(atlas, 'ДЕТЕЙЛИНГ', 'ГЛЯНЕЦ', BD.w / BD.h, dst);
  A.service = board2(atlas, 'АВТОСЕРВИС', 'ТУРБО', BS.w / BS.h, { bg: '#2a2230', border: '#ff7a2f', fg: '#ffc93a', fg2: '#fff6ea' });
  A.dealer2 = letters(atlas, 'МОДЕРН', { px: 90, fg: '#fff6ea', stroke: '#2f8f86' });
  // и в Новом городе (этап 9.2)
  A.detail3 = board2(atlas, 'ДЕТЕЙЛИНГ', 'ЮНУСАБАД', BD.w / BD.h, dst);
  A.service2 = board2(atlas, 'АВТОСЕРВИС', 'ЧИЛАНЗАР', BS.w / BS.h, { bg: '#2a2230', border: '#ff7a2f', fg: '#ffc93a', fg2: '#fff6ea' });
  A.dealer3 = letters(atlas, 'СИТИ', { px: 90, fg: '#fff6ea', stroke: '#3f86d8' });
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
    // здание с башней и часами — модель из Tripo; по бокам — одноэтажные крылья под черепицей
    const S = placeModel(world, 'lm-hall', 0, cx, hz1 - 1.2);
    if (!S) return;
    const [mx0, , mx1] = S.rect, ch = world.at(cx, hz1), b = ch.main, tb = ch.sign;
    const wing = { floors: 1, gh: 4.6, wall, trim, acc: 0xe8805a, frame: 0xe8a070, shopS: false, shopE: false, entry: false, roof: 'hip', roofTint: terr, pitch: 0.36, stripes: false, boug: 0, wkind: 2, balcony: false };
    building(world, hx0 + 2, hz0 + 5, mx0 - 0.03, hz1 - 3.6, { seed: 501, ...wing, facE: false });
    building(world, mx1 + 0.03, hz0 + 5, hx1 - 2, hz1 - 3.6, { seed: 502, ...wing });
    // вывеска на стойках у ступеней
    { const sh = 0.8, sw = sh * A.hall.asp, sx2 = cx + 9.6, sz2 = hz1 + 2.4; for (const dx of [-sw / 2 - 0.15, sw / 2 + 0.15]) { b.box(sx2 + dx, CURB, sz2, 0.16, 2.1, 0.16, trim); addCircle(sx2 + dx, sz2, 0.14, 'post'); }
      b.box(sx2, CURB + 0.95, sz2, sw + 0.3, sh + 0.3, 0.12, 0xb86a4a); const M = frameS(sx2 - sw / 2, sz2 + 0.07); tb.setM(M); signQuad(tb, A.hall, sw / 2, 1.1, sh, 0.01); tb.setM(null); }
    pool(ch.halo, cx, hz1 + 3.2, 13, 0x7a5a30);
    { const L = S.light(0); if (L) glowQuad(ch.halo, L[0], L[1], L[2], 3, 0x5a4a20); }
    // площадь: фонтан (в праздник — ёлка), флагштоки, газоны, пальмы
    const pz = (hz1 + z1) / 2 + 1.5;
    if (NY.on) nyTree(world, cx, pz); else fountain(world, cx, pz, 3.3);
    // в праздник слева от ступеней — щит «С Новым годом!», как вывеска мэрии справа
    if (NY.on && A.ny) { const sh = 0.72, sw = sh * A.ny.asp, sx2 = cx - 9.9, sz2 = hz1 + 2.4; for (const dx of [-sw / 2 - 0.15, sw / 2 + 0.15]) { b.box(sx2 + dx, CURB, sz2, 0.16, 2.1, 0.16, trim); addCircle(sx2 + dx, sz2, 0.14, 'post'); }
      b.box(sx2, CURB + 0.98, sz2, sw + 0.3, sh + 0.3, 0.12, 0xb86a4a); const M = frameS(sx2 - sw / 2, sz2 + 0.07); tb.setM(M); signQuad(tb, A.ny, sw / 2, 1.13, sh, 0.01); tb.setM(null); }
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
    world.person(cx - 3.4, z1 - 2.2, 0.5, { cop: true, glasses: true }); world.person(cx + 3.9, z1 - 2.6, -0.4, { cop: true, skin: 0x8a5a40 }); // полицейские у входа на площадь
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
    // карусель у южных ворот — модель из Tripo; крутится
    const kx = cx + 11.5, kz = z1 - 7.0;
    const KS = placeModel(world, 'lm-park', 0, kx, kz + (MODELS['lm-park'] ? MODELS['lm-park'].wall[3] : 3.6), { round: 4.5, spin: 0.22 });
    if (KS) { const kc = world.at(kx, kz); kc.main.cyl(kx, CURB + 0.03, kz, 5.2, 5.2, 0.012, 26, 0xffe9d0, {}); pool(kc.halo, kx, kz, 15, 0x7a5a2a, CURB + 0.05); for (let i = 0; i < 6; i += 2) { const L = KS.light(i); if (L) glowQuad(kc.halo, L[0], L[1], L[2], 4.5, 0x3a2a12); }
      world.person(kx + 5.2, kz + 2.4, -2.0, { top: 0xff5a8a, bottom: 0xfff6ea, legs: 'dress' }); world.person(kx + 5.9, kz + 1.6, -2.2, { h: 0.72, top: 0x8fd9bb, legs: 'shorts' }); world.person(kx - 4.4, kz + 4.4, 2.4, { top: 0xfff6ea, bottom: 0x3a4a6a, hat: 'straw' }); }
    // беседка
    const gx = cx - 14.5, gz = cz - 14;
    { const b = world.at(gx, gz).main; b.cyl(gx, CURB, gz, 3.6, 3.6, 0.4, 8, 0xfff0d6, { top: 0xf2d9b8 }); for (let i = 0; i < 8; i++) { const a = i / 8 * 6.283 + 0.39; b.cyl(gx + Math.cos(a) * 3.2, CURB + 0.4, gz + Math.sin(a) * 3.2, 0.11, 0.11, 2.7, 6, 0xfffaf0, { cap: false }); } b.cyl(gx, CURB + 3.1, gz, 4.1, 0.25, 1.9, 8, 0x8fd9bb, { flat: true }); b.cyl(gx, CURB + 3.0, gz, 4.1, 4.1, 0.12, 8, 0xfff0d6); b.ball(gx, CURB + 5.15, gz, 0.2, 0.26, 0.2, 0xf2d27a, { ws: 6, hs: 4 }); addCircle(gx, gz, 3.7, 'gazebo'); world.person(gx + 0.6, gz + 0.4, 0.6, { y: CURB + 0.4, pose: 'stand', hat: 'straw', legs: 'dress' }); world.person(gx - 0.5, gz + 0.9, 2.2, { y: CURB + 0.4 }); }
    // пруд с кувшинками и фламинго (в юго-западной четверти: юго-восточную заняла карусель)
    const px = cx - 14.5, pz = cz + 13.5;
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
      if (Math.hypot(qx - gx, qz - gz) < 6 || Math.hypot(qx - px, qz - pz) < 8.5 || Math.hypot(qx - cx, qz - cz) < 9 || (KS && Math.hypot(qx - kx, qz - kz) < 7.2)) continue;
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
    // главный корпус — модель из Tripo; по бокам — крылья в три этажа, чуть отступив от линии фасада
    const S = placeModel(world, 'lm-hotel', 0, sx, hz1 - 0.6);
    if (!S) return;
    const [mx0, mz0, mx1] = S.rect, wall = 0xe2583c, trim = 0xffe9cf;
    const wing = { floors: 3, gh: 4.4, fh: 3.3, wall, trim, acc: 0x3f8f86, frame: 0x3f8f86, shopS: false, shopE: false, entry: false, wkind: 1, roof: 'flat', pent: false, stripes: true, boug: 0, bay: 4.1 };
    building(world, hx0, hz0, mx0 - 0.03, hz1 - 2.6, { seed: 610, ...wing, facE: false });
    building(world, mx1 + 0.03, hz0, hx1, hz1 - 2.6, { seed: 611, ...wing });
    const ch = world.at(sx, hz1), b = ch.main;
    // палисадники перед крыльями, двор позади корпуса
    gardenStrip(world, hx0 + 0.6, hz1 - 2.1, mx0 - 4.4, hz1 - 0.5, R, { palms: false }); gardenStrip(world, mx1 + 1.2, hz1 - 2.1, hx1 - 0.6, hz1 - 0.5, R, { palms: false });
    for (const px of [mx0 + 3, mx1 - 3]) { world.at(px, mz0 - 3).main.stamp(PROTO.palms[R.int(0, 4)], px, CURB, mz0 - 3.2, R() * 6, 1.05); addCircle(px, mz0 - 3.2, 0.4, 'palm'); }
    pool(ch.halo, sx, hz1 + 3.2, 14, 0x8a6a40);
    for (let i = 0; i < 3; i++) { const L = S.light(i); if (L) glowQuad(ch.halo, L[0], L[1], L[2], 4, 0x3a2c12); }
    world.person(sx + 3.4, hz1 + 3.6, 0.3, { top: 0x3f8f86, bottom: 0x2a2230, hat: 'cap', hatCol: 0x3f8f86 });
    world.person(sx - 3.0, hz1 + 4.6, 1.2, { bag: 'suitcase', hat: 'straw', legs: 'dress', top: 0xfff6ea, bottom: 0xfff6ea });
    // неоновая вывеска на стойках у тротуара, слева от входа
    const nx = mx0 - 2.2, nz = hz1 + 0.2;
    for (const dx of [-2.9, 2.9]) { b.cyl(nx + dx, CURB, nz - 0.3, 0.09, 0.09, 7.6, 6, 0x6a5a6a); addCircle(nx + dx, nz - 0.3, 0.16, 'post'); }
    for (const yy of [3.6, 5.5, 7.4]) b.box(nx, CURB + yy, nz - 0.3, 5.9, 0.1, 0.1, 0x6a5a6a);
    neonBB(ch, A.palma, nx, CURB + 3.5, nz, 4.2);
    tb_sign(world, A.hotel, nx, CURB + 7.65, nz - 0.2, 0.8);
    halo(ch.halo, nx, CURB + 5.6, nz, 9, 0x4a1230);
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
    P.door = { x: sx, z: hz1 + 4.4 };
  };
}
function tb_sign(world, rect, x, y, z, h) { const ch = world.at(x, z); ch.sign.setM(new THREE.Matrix4().makeTranslation(x, y, z)); signQuad(ch.sign, rect, 0, 0, h, 0); ch.sign.setM(null); }

// ---------- автосалон ----------
function dealerBlock(world, A) {
  return (w, blk, R) => {
    const P = poiById('dealer'), sx = P.stop.x;
    const lots = rowBlock(world, blk, R, { S1: null, S2: null });
    const fx0 = blk.x0 + 1.5, fx1 = lots.S3[0] - 0.4, z1 = blk.z1, sz0 = z1 - 16.5;
    const shx0 = fx0 + 9.5, shx1 = fx1;
    // салон со стеклянными стенами и машинами у входа — модель из Tripo; перед ним площадка, слева — машины на продажу под флажками
    const S = placeModel(world, 'lm-dealer', 0, (shx0 + shx1) / 2, z1 - 5.7);
    if (!S) return;
    const [hx0, hz0, hx1, hz1] = S.rect, ch = world.at((shx0 + shx1) / 2, z1 - 8), b = ch.main, tb = ch.sign, teal = 0x3f8f86;
    ch.tile.rect(shx0, hz1, shx1, z1 - 0.25, CURB + 0.012, 1 / 2.6, 0xffe9d0);
    if (hz0 - sz0 > 1.6) gardenStrip(world, shx0 + 0.4, sz0 + 0.3, shx1 - 0.4, hz0 - 0.5, R, { palms: false });
    // буквы на крыше над входом
    const M = frameS(hx0, hz1 + 0.5), Wd = hx1 - hx0, ry = S.meta.roofY - CURB;
    b.push(M); tb.setM(M);
    signQuad(tb, A.dealer, Wd / 2 - 1.2, ry + 0.62, 1.35, 0.3);
    b.box(Wd / 2 - 1.2, ry + 0.5, 0.3, 10.2, 0.1, 0.1, 0x6a5a6a, { f: 63 }); for (const du of [-4.6, 0, 4.6]) b.box(Wd / 2 - 1.2 + du, ry - 0.2, 0.2, 0.1, 2.3, 0.1, 0x6a5a6a, { f: 63 });
    b.pop(); tb.setM(null);
    pool(ch.halo, (hx0 + hx1) / 2, hz1 + 2.6, 15, 0x7a5a30);
    for (const px of [shx0 + 1.2, shx1 - 1.2]) { b.stamp(PROTO.plants[5], px, CURB, z1 - 1.0, 1, 1.3); addCircle(px, z1 - 1.0, 0.5, 'pot'); }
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
    world.person(sx + 1.6, z1 - 1.6, 0.2, { top: 0xfff6ea, bottom: 0x3a4a6a, bag: null }); world.person(fx0 + 7.2, z1 - 5, -1.2, { top: 0x8fd9bb, legs: 'shorts' });
    void teal;
    P.door = { x: (hx0 + hx1) / 2 - 0.4, z: z1 + 0.5 };
  };
}

// ---------- гараж ----------
function garage(world, A) {
  return (w, x0, z0, x1, z1, R) => {
    const P = poiById('garage'), mw = MODELS['lm-garage'] ? (MODELS['lm-garage'].wall[2] - MODELS['lm-garage'].wall[0]) / 2 : 5.5;
    const cx = Math.max(x0 + mw + 0.4, Math.min(x1 - mw - 0.4, P.stop.x));
    // мастерская с воротами — модель из Tripo; позади — цех, сбоку — шины, бочки и машина в очереди на ремонт
    const S = placeModel(world, 'lm-garage', 0, cx, z1 - 0.3);
    if (!S) return;
    const [hx0, hz0, hx1] = S.rect, ch = world.at(cx, z1 - 4), b = ch.main, tb = ch.sign, brick = 0xd2625c, zb = Math.max(z0, z1 - 17);
    if (hz0 - zb > 4) { const an = annex(world, x0, zb, x1, hz0 - 0.03, 5.6, brick, { seed: 31, roof: 0xc9b0a8 }); for (let i = 0; i < 5; i++) b.cyl(x0 + 6 + (i % 2) * 0.8, an.H + Math.floor(i / 2) * 0.24, zb + 5 + (i % 2) * 0.5, 0.36, 0.36, 0.24, 10, C.tire, { top: 0x4a4250 }); }
    // вывеска на двух стойках у тротуара
    const sxp = Math.min(x1 - 2.6, hx1 + 2.4), szp = z1 + 0.2, sh = 0.82, sw = sh * A.garage.asp;
    for (const dx of [-sw / 2 - 0.1, sw / 2 + 0.1]) { b.cyl(sxp + dx, CURB, szp, 0.07, 0.07, 5.3, 6, 0x5a4a5a); addCircle(sxp + dx, szp, 0.14, 'post'); }
    b.box(sxp, CURB + 4.2, szp, sw + 0.3, sh + 0.24, 0.12, 0x2a2230);
    const M = frameS(sxp - sw / 2, szp + 0.07); tb.setM(M); signQuad(tb, A.garage, sw / 2, 4.32, sh, 0.01); tb.setM(null);
    halo(ch.halo, sxp, CURB + 4.8, szp + 0.3, 3.4, 0x4a3a18);
    // шины и бочки у стены
    for (const [tx, tz, n] of [[hx1 + 0.9, z1 - 1.2, 4], [hx1 + 1.75, z1 - 1.0, 2]]) { if (tx > x1 - 0.5) continue; for (let i = 0; i < n; i++) b.cyl(tx, CURB + i * 0.24, tz, 0.36, 0.36, 0.24, 10, C.tire, { top: 0x4a4250 }); addCircle(tx, tz, 0.4, 'tires'); }
    for (const [tx, tz, c] of [[hx0 - 0.7, z1 - 0.9, 0x3f8f86], [hx0 - 0.7, z1 - 1.7, 0xe35d4f]]) { if (tx < x0 + 0.4) continue; b.cyl(tx, CURB, tz, 0.3, 0.3, 0.9, 10, c, { top: shade(c, 0.8) }); for (const yy of [0.25, 0.6]) b.cyl(tx, CURB + yy, tz, 0.315, 0.315, 0.05, 10, shade(c, 0.8), { cap: false }); addCircle(tx, tz, 0.33, 'drum'); }
    world.person(cx - 0.4, z1 + 1.5, 0.4, { top: 0x4f6fa8, bottom: 0x4f6fa8, hat: 'cap', hatCol: 0xe35d4f, skin: 0xb07a55 });
    pool(ch.halo, cx - 2.6, z1 + 1.6, 9, 0x7a5a28);
    if (zb - z0 > 6) yard(world, x0, z0, x1, zb - 0.6, R);
    P.door = { x: cx - 2.7, z: z1 + 0.6 };
  };
}

// ---------- места для машины: детейлинг, автосервис, второй автосалон (модели Tripo, этап 9.1) ----------
// Щиты на крышах моделей пустые — поверх кладётся своя вывеска. Место щита в координатах модели: x — середина, y — низ, w × h,
// z — лицо щита. Снято по сетке (вершины выше крыши, нормаль к +Z) при высоте модели H; при другом масштабе — пропорционально.
const BOARDS = {
  'lm-detail': { H: 11.53, x: 2.845, y: 9.02, w: 4.89, h: 2.47, z: -3.58 },
  'lm-service': { H: 10.24, x: -1.35, y: 8.34, w: 4.26, h: 1.87, z: -0.88 },
};
// видимые края моделей (выше тротуара) при той же высоте H; box в манифесте — вместе с плитой, которая уходит под тротуар
const VIS = { 'lm-detail': { H: 11.53, x0: -7.1, x1: 7.1, z1: 5.31 }, 'lm-service': { H: 10.24, x0: -7.29, x1: 7.35, z1: 7.1 }, 'lm-dealer2': { H: 12.99, x0: -6.94, x1: 9.75, z1: 8.54 } };
const vis = (id) => { const M = MODELS[id], V = VIS[id], k = M.H / V.H; return { x0: V.x0 * k, x1: V.x1 * k, open: V.z1 * k - M.wall[3] }; }; // open — насколько стойки, машины и пальмы выходят за фасад
// щит в две строки: сверху мелко — что за место, снизу крупно — имя
function board2(atlas, top, name, asp, o) {
  const H = 150, W = Math.round(H * asp); // щит на крыше — пара метров: больше точек в атласе не нужно
  return atlas.add(W, H, (g, w, h) => {
    g.fillStyle = o.bg; rr(g, 0, 0, w, h, 22); g.fill();
    g.strokeStyle = o.border; g.lineWidth = 12; rr(g, 9, 9, w - 18, h - 18, 16); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `700 ${Math.round(h * 0.17)}px Oswald`; g.fillStyle = o.fg2; g.fillText(top, w / 2, h * 0.3, w - 70);
    g.font = `700 ${Math.round(h * 0.42)}px Oswald`; g.fillStyle = o.fg; g.fillText(name, w / 2, h * 0.65, w - 70);
  });
}
function roofBoard(S, tb, rect) {
  const B = BOARDS[S.id], k = S.meta.H / B.H;
  tb.setM(frameS(S.x, S.z + B.z * k + 0.04, S.y)); signQuad(tb, rect, B.x * k, B.y * k, B.h * k, 0); tb.setM(null);
  return { x: S.x + B.x * k, y: S.y + (B.y + B.h / 2) * k, z: S.z + B.z * k };
}
const clampX = (v, a, b) => Math.max(a, Math.min(b, v));
// вёдра с пеной
function buckets(b, x, z, n = 2) {
  for (let i = 0; i < n; i++) { const bx = x + i * 0.55, c = i % 2 ? 0x5fb8ff : 0xff8fa8; b.cyl(bx, CURB, z, 0.2, 0.17, 0.36, 10, c, { top: shade(c, 0.85) }); b.cyl(bx, CURB + 0.36, z, 0.17, 0.12, 0.08, 10, 0xffffff); addCircle(bx, z, 0.22, 'drum'); }
}

// стоянка позади места для машины: машины клиентов ждут очереди (узкий участок — обычный двор)
function backLot(world, x0, z0, x1, z1, R) {
  const w = x1 - x0, d = z1 - z0;
  if (w < 7 || d < 5.6) { if (w >= 3 && d >= 3) yard(world, x0, z0, x1, z1, R); return; }
  paveRect(world, x0, z0, x1, z1, 0xd8cec8, PAD_Y);
  const b = world.at((x0 + x1) / 2, (z0 + z1) / 2).main, n = Math.min(5, Math.floor((w - 1.2) / 3.1)), pz = z0 + Math.min(d, 6.2) / 2 + 0.1;
  const cols = [0xff8fa8, 0x5fb8ff, 0xffd98a, 0x8fd9bb, 0xfff6ea, 0xc9a0ff, 0xff7f66], kinds = ['sedan', 'wagon', 'conv', 'van'];
  for (let i = 0; i <= n; i++) b.box(x0 + 0.6 + i * 3.1, PAD_Y + 0.004, pz, 0.1, 0.01, 4.4, 0xfff6ea, { f: 4 });
  for (let i = 0; i < n; i++) {
    if (R() < 0.35) continue;
    const px = x0 + 0.6 + (i + 0.5) * 3.1, c = carSolid(R.pick(kinds), { body: R.pick(cols) });
    b.stamp(c.b, px, CURB, pz, R() < 0.5 ? 0 : Math.PI); addRect(px - 1.0, pz - 2.45, px + 1.0, pz + 2.45, 'car');
  }
  if (d > 7.5) gardenStrip(world, x0 + 0.3, pz + 2.9, x1 - 0.3, z1 - 0.3, R, { palms: false });
}

// Детейлинг: ремонт кузова и покраска. Студия с двумя открытыми боксами; на площадке перед ней — машина, которую полируют,
// мастер, вёдра с пеной; на щите крыши — название. Ночью в боксах свет (огни модели), на площадке — пятна света.
function detailShop(world, A, id) {
  return (w, x0, z0, x1, z1, R) => {
    const P = poiById(id), M = MODELS['lm-detail'];
    if (!M) { building(world, x0, z0, x1, z1, { seed: R.int(1, 1e6), style: STYLES[4], floors: 1, shopS: true, roof: 'flat' }); return; }
    const V = vis('lm-detail'), cx = clampX(P.stop.x, x0 - V.x0 + 0.3, x1 - V.x1 - 0.3), open = V.open;
    const S = placeModel(world, 'lm-detail', 0, cx, z1 - 6.0); // перед боксами — площадка 6 м: на ней машина
    const [hx0, hz0, hx1, hz1] = S.rect, ch = world.at(cx, z1 - 3), b = ch.main, bay = (hx1 - hx0) / 4;
    paveRect(world, Math.max(x0, hx0 - 1.6), hz1 + 0.02, Math.min(x1, hx1 + 1.6), z1, 0xe4eeee, PAD_Y);
    const bd = roofBoard(S, ch.sign, A[id]);
    halo(ch.halo, bd.x, bd.y, bd.z + 1.2, 5.6, 0x173a36);
    // машина на полировке — вдоль фасада перед левым боксом
    const cz = hz1 + open + 2.4, car = carSolid(R() < 0.5 ? 'sedan' : 'conv', { body: R.pick([0xff8fa8, 0x5fb8ff, 0xffd98a, 0x8fd9bb, 0xf58fa0]) });
    b.stamp(car.b, cx - bay, CURB, cz, Math.PI / 2); addRect(cx - bay - 2.35, cz - 0.95, cx - bay + 2.35, cz + 0.95, 'car');
    world.person(cx - bay + 0.6, cz + 1.4, Math.PI, { top: 0xfff6ea, bottom: 0x2f8f86, hat: 'cap', hatCol: 0x2f8f86, skin: 0xb07a55 });
    buckets(b, cx - bay + 2.9, cz + 0.6);
    world.person(cx + bay + 0.8, hz1 + open + 1.0, -0.4, { top: 0x2f8f86, bottom: 0x3a4a6a, apron: 0xfff6ea, skin: 0xc98a6a });
    for (const s of [-1, 1]) pool(ch.halo, cx + s * bay, hz1 + 1.6, 8.5, 0x6a5a3a);
    pool(ch.halo, cx - bay, cz, 7, 0x4a4a40);
    // по бокам — цветы в кадках, позади — двор
    for (const px of [hx0 - 0.9, hx1 + 0.9]) if (px > x0 + 0.6 && px < x1 - 0.6) { b.stamp(PROTO.plants[R.int(0, 6)], px, CURB, z1 - 1.0, R() * 6, 1.2); addCircle(px, z1 - 1.0, 0.5, 'pot'); }
    if (hz0 - z0 > 4) backLot(world, x0, z0, x1, hz0 - 0.6, R);
    P.door = { x: cx + bay, z: z1 + 0.6 }; P.site = S;
  };
}

// Автосервис: улучшения. Мастерская с двумя подъёмниками (машины в боксах — часть модели); перед ней бетон с пятнами масла,
// механик; на щите крыши — название; позади — цех.
function serviceShop(world, A, id) {
  return (w, x0, z0, x1, z1, R) => {
    const P = poiById(id), M = MODELS['lm-service'];
    if (!M) { building(world, x0, z0, x1, z1, { seed: R.int(1, 1e6), style: STYLES[0], floors: 1, shopS: true, roof: 'flat' }); return; }
    const V = vis('lm-service'), cx = clampX(P.stop.x, x0 - V.x0 + 0.3, x1 - V.x1 - 0.3), open = V.open;
    const S = placeModel(world, 'lm-service', 0, cx, z1 - open - 0.4);
    const [hx0, hz0, hx1, hz1] = S.rect, ch = world.at(cx, z1 - 3), b = ch.main, bay = (hx1 - hx0) / 4;
    paveRect(world, Math.max(x0, hx0 - 0.8), hz1 + 0.02, Math.min(x1, hx1 + 0.8), z1, 0xd2c4bc, PAD_Y);
    for (const [ox, oz, r] of [[-bay - 0.6, 1.4, 0.6], [bay + 0.4, 2.2, 0.5], [0.3, 0.9, 0.35]]) b.disc(cx + ox, PAD_Y + 0.012, hz1 + oz, r, 9, 0x8a7068, { f: 4 });
    const bd = roofBoard(S, ch.sign, A[id]);
    halo(ch.halo, bd.x, bd.y, bd.z + 1.2, 5.2, 0x4a2a10);
    world.person(cx + 0.2, hz1 + open + 0.5, 0.3, { top: 0x2a2230, bottom: 0x2a2230, hat: 'cap', hatCol: 0xff7a2f, apron: 0xff7a2f, skin: 0xb07a55 });
    for (const s of [-1, 1]) pool(ch.halo, cx + s * bay, hz1 + 1.4, 9, 0x7a5a28);
    // позади — цех со стопкой шин на крыше
    const zb = Math.max(z0, hz0 - 12);
    if (hz0 - zb > 4) { const an = annex(world, x0, zb, x1, hz0 - 0.03, 5.2, 0xd9733a, { seed: 47, roof: 0xc9b0a8 }); for (let i = 0; i < 4; i++) b.cyl(x0 + 3 + (i % 2) * 0.8, an.H + Math.floor(i / 2) * 0.24, zb + 3 + (i % 2) * 0.5, 0.36, 0.36, 0.24, 10, C.tire, { top: 0x4a4250 }); }
    if (zb - z0 > 4) backLot(world, x0, z0, x1, zb - 0.6, R);
    P.door = { x: cx, z: z1 + 0.6 }; P.site = S;
  };
}

// Второй автосалон «Модерн»: стеклянный салон в два этажа с машинами внутри, перед ним столб-вывеска и пальмы — модель из Tripo;
// слева — площадка с машинами на продажу под флажками, на крыше — буквы.
function dealer2Lot(world, A, id) {
  return (w, x0, z0, x1, z1, R) => {
    const P = poiById(id), M = MODELS['lm-dealer2'];
    if (!M) { building(world, x0, z0, x1, z1, { seed: R.int(1, 1e6), style: STYLES[1], floors: 2, shopS: true, roof: 'flat' }); return; }
    const V = vis('lm-dealer2'), cx = clampX(P.stop.x, x0 - V.x0 + 7.5, x1 - V.x1 - 0.3), open = V.open;
    const S = placeModel(world, 'lm-dealer2', 0, cx, z1 - open - 0.4);
    const [hx0, hz0, hx1, hz1] = S.rect, ch = world.at(cx, z1 - 4), b = ch.main, tb = ch.sign;
    paveRect(world, x0, hz1 + 0.02, Math.min(x1, hx1 + 3.4), z1, 0xf0e4d6, PAD_Y);
    // буквы на краю крыши
    const ry = M.H - CURB - 0.08;
    tb.setM(frameS(cx, hz1 + 0.06)); signQuad(tb, A[id], (M.wall[0] + M.wall[2]) / 2, ry, 1.25, 0); tb.setM(null);
    halo(ch.halo, cx, M.H + 0.6, hz1 + 1.0, 7.5, 0x173a36);
    // площадка с машинами на продажу
    const fb = world.at((x0 + cx + V.x0) / 2, z1 - 4).main, cols = [0xff8fa8, 0x5fb8ff, 0xffd98a, 0x8fd9bb, 0xfff6ea], kinds = ['conv', 'sedan', 'wagon'];
    const lx = cx + V.x0 - 0.3, n = Math.max(0, Math.min(3, Math.floor((lx - x0 - 0.6) / 4.1)));
    for (let i = 0; i < n; i++) {
      const px = lx - 1.8 - i * 4.1, pz = z1 - 4.2, c = carSolid(kinds[(i + 1) % 3], { body: cols[(i * 2 + 1) % 5] });
      fb.box(px, CURB, pz, 3.4, 0.14, 5.6, 0xfff0d6, { f: 55 }); fb.stamp(c.b, px, CURB + 0.14, pz, -0.25 + i * 0.18); addRect(px - 1.7, pz - 2.8, px + 1.7, pz + 2.8, 'car');
    }
    if (n) { // гирлянда флажков над площадкой
      const fl = [0x2f8f86, 0xfff6ea, 0xff8fa8, 0xffc94a], ax = x0 + 0.6, bx2 = lx - 0.2, az = z1 - 0.8;
      fb.cyl(ax, CURB, az, 0.06, 0.05, 4.6, 5, 0xe9e2d8); fb.cyl(bx2, CURB, az, 0.06, 0.05, 4.6, 5, 0xe9e2d8); addCircle(ax, az, 0.14, 'pole'); addCircle(bx2, az, 0.14, 'pole');
      const m = Math.round((bx2 - ax) / 0.55);
      for (let i = 0; i < m; i++) { const t0 = i / m, t1 = (i + 1) / m, sag = t => CURB + 4.5 - Math.sin(Math.PI * t) * 0.6; const p0 = [ax + (bx2 - ax) * t0, sag(t0), az], p1 = [ax + (bx2 - ax) * t1, sag(t1), az]; fb.leaf(p0, p1, [(p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 - 0.5, az], fl[i % 4], fl[i % 4], shade(fl[i % 4], 0.9), 0, 0, 0.5); }
      pool(ch.halo, (x0 + lx) / 2, z1 - 4, 10, 0x5a5040);
    }
    // свет: в салоне (стёкла первого этажа светятся от пятна на полу) и перед входом
    pool(ch.halo, cx - 3, (hz0 + hz1) / 2 + 1.5, 11, 0xa08c66); pool(ch.halo, cx + 3, (hz0 + hz1) / 2 + 1.5, 11, 0xa08c66); pool(ch.halo, cx, hz1 + 2.4, 12, 0x6a5a40);
    world.person(cx - 2.2, hz1 + 1.6, 0.2, { top: 0xfff6ea, bottom: 0x2a3a5a, bag: null }); world.person(cx + 3.4, hz1 + 3.0, -2.6, { top: 0xff8fa8, legs: 'shorts' });
    if (hz0 - z0 > 5) backLot(world, x0, z0, x1, hz0 - 0.8, R);
    P.door = { x: cx, z: z1 + 0.6 }; P.site = S;
  };
}

// ---------- заправка ----------
// Будка с двумя колонками у тротуара — модель из Tripo; машина встаёт в карман у бордюра напротив колонок.
// Зарядная станция для электромобилей и гибридов: навес с солнечными панелями, две колонки у бордюра, вывеска.
// Строится из кода (модель из Tripo встанет на её место позже); позади — обычный дом с витриной.
function chargeStation(world, A, id) {
  return (w, x0, z0, x1, z1, R) => {
    const P = poiById(id), cx = Math.max(x0 + 6.4, Math.min(x1 - 6.4, P.stop.x)), deep = 8.6;
    building(world, x0, z0, x1, z1 - deep, { seed: R.int(1, 1e6), style: STYLES[1 % STYLES.length], floors: 2, shopS: true, roof: 'flat' });
    const ch = world.at(cx, z1 - 3), b = ch.main, tb = ch.sign, WH = 0xf6f1e8, MINT = 0x62eeae, DARK = 0x2a3340;
    paveRect(world, Math.max(x0, cx - 8), z1 - deep, Math.min(x1, cx + 8), z1, 0xd3e6dd, PAD_Y);
    // навес: четыре стойки, плита с мятной кромкой, сверху солнечные панели
    const cz = z1 - 4.1, hw = 4.6, hd = 2.7, top = CURB + 3.25;
    for (const [dx, dz] of [[-hw + 0.3, -hd + 0.3], [hw - 0.3, -hd + 0.3], [-hw + 0.3, hd - 0.3], [hw - 0.3, hd - 0.3]]) { b.cyl(cx + dx, CURB, cz + dz, 0.11, 0.11, 3.25, 8, WH); addCircle(cx + dx, cz + dz, 0.18, 'post'); }
    b.box(cx, top, cz, hw * 2, 0.2, hd * 2, WH); b.box(cx, top + 0.02, cz, hw * 2 + 0.14, 0.09, hd * 2 + 0.14, MINT);
    for (const dx of [-3.05, 0, 3.05]) b.box(cx + dx, top + 0.22, cz, 2.8, 0.05, hd * 2 - 0.7, 0x27406e, { top: 0x35579a });
    // под навесом: шкаф с батареями и скамья
    b.box(cx - 2.4, CURB, cz - 1.5, 2.4, 1.7, 0.8, 0xe4e9e6); b.box(cx - 2.4, CURB + 1.1, cz - 1.08, 2.4, 0.16, 0.03, MINT); addCircle(cx - 2.4, cz - 1.5, 1.0, 'box');
    b.box(cx + 2.3, CURB + 0.42, cz - 1.5, 2.0, 0.08, 0.5, 0xc98a5a); for (const dx of [-0.85, 0.85]) b.box(cx + 2.3 + dx, CURB, cz - 1.5, 0.08, 0.42, 0.44, DARK);
    // две колонки на тротуаре у бордюра: корпус, тёмный экран, мятная полоса, кабель с вилкой
    for (const dx of [-1.9, 1.9]) {
      const px = cx + dx, pz = z1 + 1.75;
      b.box(px, CURB, pz, 0.46, 1.55, 0.34, WH); b.box(px, CURB + 1.55, pz, 0.52, 0.09, 0.4, MINT);
      b.box(px, CURB + 1.02, pz + 0.175, 0.3, 0.3, 0.02, 0x16222e); b.box(px, CURB + 0.78, pz + 0.175, 0.3, 0.05, 0.02, MINT);
      b.box(px + 0.27, CURB + 0.62, pz, 0.08, 0.5, 0.1, DARK); b.cyl(px + 0.31, CURB + 0.2, pz + 0.05, 0.035, 0.035, 0.45, 6, DARK);
      addCircle(px, pz, 0.3, 'post'); halo(ch.halo, px, CURB + 1.2, pz + 0.3, 1.5, 0x1c4a3c);
    }
    // вывеска «ЗАРЯДКА» на двух стойках
    const sxp = Math.min(x1 - 2.6, cx + 6.2), szp = z1 + 0.2, sh = 0.9, sw = sh * A.charge.asp;
    for (const dx of [-sw / 2 - 0.1, sw / 2 + 0.1]) { b.cyl(sxp + dx, CURB, szp, 0.07, 0.07, 5.2, 6, 0x2f6f66); addCircle(sxp + dx, szp, 0.14, 'post'); }
    b.box(sxp, CURB + 4.1, szp, sw + 0.3, sh + 0.24, 0.12, 0x17332f);
    const Mx = frameS(sxp - sw / 2, szp + 0.07); tb.setM(Mx); signQuad(tb, A.charge, sw / 2, 4.22, sh, 0.01); tb.setM(null);
    halo(ch.halo, sxp, CURB + 4.7, szp + 0.3, 3.4, 0x1c4a3c); halo(ch.halo, cx, top - 0.4, cz, 4.6, 0x15382e);
    pool(ch.halo, cx, z1 + 1.6, 10, 0x1f5a48);
    P.door = { x: cx, z: z1 + 1.2 };
  };
}
function gasStation(world, A, id) {
  return (w, x0, z0, x1, z1, R) => {
    const P = poiById(id), M = MODELS['lm-gas'], mw = M ? (M.wall[2] - M.wall[0]) / 2 : 3;
    const cx = Math.max(x0 + mw + 1.4, Math.min(x1 - mw - 1.4, P.stop.x));
    const S = placeModel(world, 'lm-gas', 0, cx, z1 - 0.75);
    if (!S) { building(world, x0, z0, x1, z1, { seed: R.int(1, 1e6), style: STYLES[0], floors: 1, shopS: true, roof: 'flat' }); return; }
    const [hx0, hz0, hx1] = S.rect, ch = world.at(cx, z1 - 3), b = ch.main, tb = ch.sign;
    // площадка под будкой и вокруг — тёмная плитка с пятнами масла
    paveRect(world, Math.max(x0, hx0 - 4.5), hz0 - 1.2, Math.min(x1, hx1 + 4.5), z1, 0xd9b7a6, PAD_Y);
    for (const [ox, oz, r] of [[-3.6, -1.4, 0.7], [3.9, -2.2, 0.55], [1.2, -0.5, 0.4]]) b.disc(cx + ox, PAD_Y + 0.012, z1 + oz, r, 9, 0x8a6a66, { f: 4 });
    // вывеска «БЕНЗИН» на двух стойках у тротуара
    const sxp = Math.min(x1 - 2.4, hx1 + 3.0), szp = z1 + 0.2, sh = 0.9, sw = sh * A.gas.asp;
    for (const dx of [-sw / 2 - 0.1, sw / 2 + 0.1]) { b.cyl(sxp + dx, CURB, szp, 0.07, 0.07, 5.2, 6, 0x3f8f86); addCircle(sxp + dx, szp, 0.14, 'post'); }
    b.box(sxp, CURB + 4.1, szp, sw + 0.3, sh + 0.24, 0.12, 0x2a2230);
    const Mx = frameS(sxp - sw / 2, szp + 0.07); tb.setM(Mx); signQuad(tb, A.gas, sw / 2, 4.22, sh, 0.01); tb.setM(null);
    halo(ch.halo, sxp, CURB + 4.7, szp + 0.3, 3.4, 0x4a3a18);
    // шины, бочки и канистры по бокам
    for (const [tx, tz, n] of [[hx0 - 1.3, z1 - 1.3, 3], [hx0 - 2.2, z1 - 1.0, 2]]) { if (tx < x0 + 0.5) continue; for (let i = 0; i < n; i++) b.cyl(tx, CURB + i * 0.24, tz, 0.36, 0.36, 0.24, 10, C.tire, { top: 0x4a4250 }); addCircle(tx, tz, 0.4, 'tires'); }
    for (const [tx, tz, c] of [[hx1 + 2.3, z1 - 2.6, 0x3f8f86], [hx1 + 3.0, z1 - 2.9, 0xe35d4f], [hx1 + 2.6, z1 - 3.5, 0xffc93a]]) { if (tx > x1 - 0.5) continue; b.cyl(tx, CURB, tz, 0.3, 0.3, 0.9, 10, c, { top: shade(c, 0.8) }); for (const yy of [0.25, 0.6]) b.cyl(tx, CURB + yy, tz, 0.315, 0.315, 0.05, 10, shade(c, 0.8), { cap: false }); addCircle(tx, tz, 0.33, 'drum'); }
    // заправщик у колонок и свет под навесом
    world.person(cx + 0.35, z1 + 1.25, 0.25, { top: 0xfff6ea, bottom: 0x3f8f86, hat: 'cap', hatCol: 0xe35d4f, apron: 0x3f8f86, skin: 0xc98a6a });
    pool(ch.halo, cx, z1 + 1.4, 10, 0x7a5a28);
    P.door = { x: cx + 0.35, z: z1 + 1.25 }; P.site = S;
    if (hz0 - z0 > 7) yard(world, x0, z0, x1, hz0 - 1.8, R);
  };
}

// ---------- казино ----------
function casinoBlock(world, A) {
  return (w, blk, R) => {
    const P = poiById('casino'), sx = P.stop.x, { x0, x1, z1 } = blk;
    rowBlock(world, blk, R, { S1: null, S2: null, S3: null });
    const cx0 = sx - 20, cx1 = Math.min(x1 - 6, sx + 20), cz0 = z1 - 20;
    // парадный вход с розовым козырьком — модель из Tripo; по бокам — игровые залы в два этажа
    const S = placeModel(world, 'lm-casino', 0, sx, z1 - 0.5);
    if (!S) return;
    const [mx0, , mx1] = S.rect, peach = 0xf2c7a0, cream = 0xfff0d6, gold = 0xf2d27a, mag = 0xff4f9a;
    const wing = { floors: 2, gh: 5.0, fh: 3.8, wall: peach, trim: gold, acc: mag, frame: gold, shopS: true, shopE: true, awnKind: 2, roof: 'flat', pent: false, stripes: true, boug: 0, bay: 4.6, awn: null };
    const wW = building(world, cx0, cz0, mx0 - 0.03, z1 - 2.4, { seed: 808, ...wing, facE: false });
    building(world, mx1 + 0.03, cz0, cx1, z1 - 2.4, { seed: 809, ...wing });
    const ch = world.at(sx, z1), b = ch.main;
    // красная дорожка под козырьком, охрана и гости
    flat(b, [sx - 1.7, z1 + 0.3], [sx + 1.7, z1 + 0.3], [sx + 1.7, z1 + 4.5], [sx - 1.7, z1 + 4.5], CURB + 0.014, 0xd3222c);
    world.person(sx + 2.6, z1 + 2.4, -0.3, { cast: 'suit', legs: 'pants', top: 0x2a2230, bottom: 0x2a2230, glasses: true, skin: 0x8a5a40 }); world.person(sx - 2.8, z1 + 3.2, 0.4, { top: 0xff4f9a, bottom: 0xff4f9a, legs: 'dress' }); world.person(sx - 3.7, z1 + 3.5, 0.9, { top: 0xfff6ea, bottom: 0x2a2230, hat: 'fedora' });
    pool(ch.halo, sx, z1 + 3.0, 15, 0x8a4a50);
    for (let i = 0; i < 3; i++) { const L = S.light(i); if (L) glowQuad(ch.halo, L[0], L[1], L[2], 5, i ? 0x3a2a10 : 0x4a1238); }
    // купол на западном зале
    const dx = (cx0 + mx0) / 2, dz = cz0 + 7;
    b.cyl(dx, wW.H, dz, 3.6, 3.6, 1.0, 16, cream, { cap: false }); b.ball(dx, wW.H + 1.0, dz, 3.6, 3.1, 3.6, 0xff9fc4, { ws: 16, hs: 6, col2: 0xff9fc4 }); b.cyl(dx, wW.H + 4.0, dz, 0.3, 0.1, 1.0, 6, gold);
    // неоновая вывеска на стойках справа от входа
    const nx = mx1 + 3.4, nz = z1 + 0.1;
    for (const ddx of [-3.6, 3.6]) { b.cyl(nx + ddx, CURB, nz - 0.3, 0.09, 0.09, 7.4, 6, 0x6a5a6a); addCircle(nx + ddx, nz - 0.3, 0.16, 'post'); }
    for (const yy of [3.5, 5.4, 7.2]) b.box(nx, CURB + yy, nz - 0.3, 7.3, 0.1, 0.1, 0x6a5a6a);
    neonBB(ch, A.fortuna, nx, CURB + 3.4, nz, 4.0); halo(ch.halo, nx, CURB + 5.4, nz, 10, 0x4a3a10);
    tb_sign(world, A.casino, nx, CURB + 7.45, nz - 0.2, 0.9);
    for (const s2 of [-1, 1]) { const px = s2 < 0 ? cx0 - 3 : cx1 + 3; if (px > x0 + 1 && px < x1 - 1) { palmPit(world, px, z1 - 3, R, { size: 1.8 }); palmPit(world, px, z1 - 10, R, { size: 1.8 }); gardenStrip(world, Math.min(px - 2, px + 2), cz0, Math.max(px - 2, px + 2), cz0 + 4, R); } }
    gardenStrip(world, cx0 + 0.6, z1 - 1.9, mx0 - 1.2, z1 - 0.5, R, { palms: false }); gardenStrip(world, mx1 + 8.2, z1 - 1.9, cx1 - 0.6, z1 - 0.5, R, { palms: false });
    P.door = { x: sx, z: z1 + 4.6 };
  };
}

// ---------- клуб «Неон» ----------
function clubBlock(world, A) {
  return (w, blk, R) => {
    const P = poiById('club'), sz = P.stop.z;
    const lots = quadBlock(world, blk, R, { NE: null, SE: null });
    const ex0 = lots.NE[0], x1 = blk.x1, cz0 = sz - 14, cz1 = sz + 14;
    // вход с неоновым козырьком — модель из Tripo, фасадом к улице (на восток); позади — зал, по бокам — низкие крылья
    const S = placeModel(world, 'lm-club', 1, x1 - 0.3, sz);
    if (!S) return;
    const [hx0, hz0, hx1, hz1] = S.rect, navy = 0x2c3552, pink = 0xff5fa2, cyan = 0x5fe0ff;
    const ch = world.at(x1, sz), b = ch.main;
    annex(world, ex0, cz0, hx0 - 0.03, cz1, 9.6, navy, { neon: [pink, cyan, pink], roof: 0x6a6480, cap: 0x3a4466, trim: 0x3a4466, seed: 909 });
    const wN = annex(world, hx0, cz0, hx1 - 2.4, hz0 - 0.03, 5.2, 0x343e60, { neon: [cyan], roof: 0x6a6480, cap: 0x3a4466, stuff: false });
    const wS = annex(world, hx0, hz1 + 0.03, hx1 - 2.4, cz1, 5.2, 0x343e60, { neon: [pink], roof: 0x6a6480, cap: 0x3a4466, stuff: false });
    // двери служебного входа и афиши на крыльях
    for (const [u0, M] of [[cz1 - hz1, frameE(hx1 - 2.4, cz1)], [hz0 - cz0, frameE(hx1 - 2.4, hz0 - 0.03)]]) { b.push(M); door(b, u0 / 2, 1.5, 2.5, { col: 0x1c2238, frame: cyan, glass: false }); b.pop(); }
    b.stamp(PROTO.ac, hx0 + 2.5, wN.H, cz0 + 2.2, 0);
    // вышибала и очередь
    world.person(hx1 + 2.6, sz - 2.6, Math.PI / 2, { cast: 'suit', legs: 'pants', top: 0x2a2230, bottom: 0x2a2230, glasses: true, skin: 0x8a5a40, h: 1.08 });
    const qc = [[0xff5fa2, 'dress'], [0x5fe0ff, 'pants'], [0xfff6ea, 'shorts'], [0xffd84a, 'skirt']];
    for (let i = 0; i < 4; i++) world.person(hx1 + 3.2, sz + 3.4 + i * 0.95, Math.PI + (i % 2 ? 0.4 : -0.3), { top: qc[i][0], bottom: i % 2 ? 0x2a2230 : qc[i][0], legs: qc[i][1] });
    pool(ch.halo, hx1 + 3.4, sz, 14, 0x6a2a7a);
    for (let i = 0; i < 3; i++) { const L = S.light(i); if (L) glowQuad(ch.halo, L[0], L[1], L[2], 5, i ? 0x3a2a10 : 0x4a1238); }
    // неоновая вывеска на крыше южного крыла — к зрителю ближе всего
    const nx = hx1 - 5.2, nz = (hz1 + cz1) / 2 + 0.4, ny = wS.H + 0.5;
    for (const dd of [-2.6, 2.6]) b.box(nx + dd - 0.4, wS.H, nz - 0.5, 0.14, 3.6, 0.14, 0x4a3a5a);
    for (const yy of [1.0, 2.2, 3.4]) b.box(nx - 0.4, wS.H + yy, nz - 0.5, 5.6, 0.1, 0.1, 0x4a3a5a);
    neonBB(ch, A.neon, nx, ny - 0.9, nz, 5.2); halo(ch.halo, nx, ny + 1.6, nz, 11, 0x103a4a);
    // соседи с севера и юга
    if (cz0 - blk.z0 > 9) building(world, ex0, blk.z0 + 1.9, x1, cz0 - 3.4, { seed: 911, floors: 2, shopS: false, shopE: true, signE: 'КАССЕТЫ', roof: 'flat', style: STYLES[7] });
    if (blk.z1 - cz1 > 7) building(world, ex0, cz1 + 3.4, x1, blk.z1, { seed: 912, floors: 2, shopS: true, shopE: true, sign: 'КОКТЕЙЛИ', signE: 'БАР', roof: 'flat', round: 3.2, style: STYLES[4] });
    P.door = { x: hx1 + 2.2, z: sz + 2.4 };
  };
}

// ---------- кафе «Бриз» ----------
function cafeBlock(world, A) {
  return (w, blk, R) => {
    const P = poiById('cafe'), sz = P.stop.z;
    const lots = quadBlock(world, blk, R, { NE: null, SE: null });
    const ex0 = lots.NE[0] + 2, x1 = blk.x1, cz0 = sz - 11.5, cz1 = sz + 11.5;
    // кафе — модель из Tripo в северной половине участка, фасадом к улице (на восток); южнее — терраса со столиками
    const mw = MODELS['lm-cafe'] ? (MODELS['lm-cafe'].wall[2] - MODELS['lm-cafe'].wall[0]) / 2 : 5;
    const S = placeModel(world, 'lm-cafe', 1, x1 - 0.4, cz0 + 0.5 + mw);
    if (!S) return;
    const [hx0, hz0, hx1, hz1] = S.rect, ch = world.at(x1 - 5, sz + 4), b = ch.main, tb = ch.sign;
    annex(world, ex0, cz0, hx0 - 0.03, hz1, 4.4, 0xe0705a, { seed: 404, roof: 0xd9b0a0 }); // кухня позади
    // терраса: дощатый настил, живая изгородь, столики под зонтами, гирлянды
    const tx0 = Math.max(ex0 + 2.5, hx0 - 3), tx1 = x1 - 0.6, tz0 = hz1 + 0.8, tz1 = cz1 - 0.6;
    ch.wood.rect(tx0, tz0, tx1, tz1, CURB + 0.02, 1 / 3.2, 0xf0c9a0);
    b.box2(tx0 - 0.12, CURB, tz0 - 0.12, tx1 + 0.12, CURB + 0.015, tz1 + 0.12, 0xb98a6a, { f: 55 });
    hedge(b, tx0 - 0.5, tz0, tx0 - 0.5, tz1, 1.0, 71); hedge(b, tx0 - 0.5, tz1 + 0.5, tx1 - 3.2, tz1 + 0.5, 1.0, 72);
    addRect(tx0 - 0.95, tz0 - 0.4, tx0 - 0.1, tz1 + 0.9, 'hedge'); addRect(tx0 - 0.9, tz1 + 0.1, tx1 - 2.8, tz1 + 0.9, 'hedge');
    let k = 0;
    for (const tz of [tz0 + 2.0, tz0 + 5.6, tz0 + 9.2]) for (const tx of [tx1 - 2.0, tx1 - 5.6]) {
      if (tz > tz1 - 1.4 || tx < tx0 + 1.4) continue;
      const seats = tableSet(b, tx, CURB + 0.02, tz, 40 + k, { chairs: k % 3 === 0 ? 3 : 2 });
      umbrella(b, tx, CURB + 0.02, tz, 1.3, 2.4, [0xff8fa8, 0x8fd9bb, 0xfff0b8][k % 3], 0xfff6ea, k);
      addCircle(tx, tz, 1.0, 'table');
      if (k !== 3) seats.forEach((s2, q) => { if ((k + q) % 3 !== 2) world.person(s2.x, s2.z, s2.a, { pose: 'sit', hat: q ? null : 'straw', top: [0xfff6ea, 0xff5a8a, 0x4fa8b8, 0xffc94a][(k + q) % 4] }); });
      k++;
    }
    world.person(tx1 - 3.8, tz0 + 3.9, 1.2, { top: 0xfff6ea, bottom: 0x2a2230, apron: 0x2a2230 }); // официант
    stringLights(ch, tx0 + 0.3, tz0 + 0.4, tx1 - 0.2, tz0 + 4.2, CURB + 3.9, R); stringLights(ch, tx1 - 0.2, tz0 + 4.2, tx0 + 0.3, tz0 + 8.0, CURB + 3.9, R); stringLights(ch, tx0 + 0.3, tz0 + 8.0, tx1 - 0.2, tz1 - 0.3, CURB + 3.9, R);
    pool(ch.halo, (tx0 + tx1) / 2, (tz0 + tz1) / 2, 15, 0x6a4a24);
    // вывеска на арке у входа на террасу, лицом к улице
    const az = tz1 - 1.5, M = frameE(tx1 + 0.35, az + 1.9);
    for (const zz of [az - 1.9, az + 1.9]) { b.box(tx1 + 0.3, CURB, zz, 0.16, 3.3, 0.16, 0xfff0d6); addCircle(tx1 + 0.3, zz, 0.16, 'post'); }
    const sh = 0.8; b.push(M); b.box(1.9, 2.55, 0, sh * A.cafe.asp + 0.24, sh + 0.2, 0.14, 0xfff0d6, { f: 63 }); b.pop(); tb.setM(M); signQuad(tb, A.cafe, 1.9, 2.65, sh, 0.08); tb.setM(null);
    halo(ch.halo, tx1 + 0.6, CURB + 3.0, az, 3.2, 0x4a3a20);
    b.stamp(PROTO.plants[4], hx1 + 0.6, CURB, hz0 + 0.4, 1, 1.2); b.stamp(PROTO.plants[5], tx1 + 0.3, CURB, tz0 - 0.1, 2, 1.1);
    // соседи
    if (cz0 - blk.z0 > 9) building(world, ex0 - 2, blk.z0 + 1.9, x1, cz0 - 0.03, { seed: 405, floors: 3, shopS: false, shopE: true, signE: 'ПЛАСТИНКИ', roof: 'flat', style: STYLES[5] });
    if (blk.z1 - cz1 > 7) building(world, ex0 - 2, cz1 + 1.4, x1, blk.z1, { seed: 406, floors: 3, shopS: true, shopE: true, sign: 'МОДА', signE: 'ЧАСЫ', roof: 'flat', round: 3.4, fin: true, style: STYLES[0] });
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
      const VS = isLime ? placeModel(world, 'lm-villa', 1, bx0 + hw, bz0 + hd / 2) : null; // вилла-адрес — модель из Tripo, фасадом к улице
      if (VS) { R.int(1, 1e6); R(); R.pick([0]); R.pick([0]); const vl = world.at(bx0 + hw, bz0 + hd / 2); pool(vl.halo, bx0 + hw + 2.2, bz0 + hd / 2, 9, 0x6a4a28); } else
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
  // яхт-клуб на настиле над водой — модель из Tripo, входом к набережной
  const dk0 = qx - 12.6, dz0 = zc - 7, dz1 = zc + 7, K = world.at(qx - 6, zc), kb = K.main, dy = CURB - 0.1;
  K.wood.rect(dk0, dz0, qx, dz1, dy, 1 / 3.2, 0xe2b98c);
  kb.box2(dk0 - 0.15, CURB - 0.5, dz0 - 0.15, qx, dy - 0.02, dz1 + 0.15, C.woodDark, { f: 51 });
  for (let x = dk0; x <= qx - 0.5; x += 4.15) for (const z of [dz0, zc, dz1]) kb.cyl(x, WATER_Y - 0.8, z, 0.22, 0.2, dy - WATER_Y + 0.8, 8, 0x8a5e40, { top: 0xa87850 });
  const S = placeModel(world, 'lm-marina', 1, qx - 3.3, zc, { y: -0.1 });
  // перила настила со стороны воды, столбики со стороны набережной (машинам нельзя)
  const rail = [[qx - 0.2, dz0 + 0.12], [dk0 + 0.12, dz0 + 0.12], [dk0 + 0.12, dz1 - 0.12], [qx - 0.2, dz1 - 0.12]];
  kb.tube(rail.map(p => [p[0], dy + 0.95, p[1]]), 0.04, 4, 0xfff8ee);
  for (let k2 = 0; k2 < 3; k2++) { const a = rail[k2], c2 = rail[k2 + 1], L = Math.hypot(c2[0] - a[0], c2[1] - a[1]), n = Math.round(L / 2.1); for (let i = 0; i <= n; i++) kb.box(a[0] + (c2[0] - a[0]) * i / n, dy, a[1] + (c2[1] - a[1]) * i / n, 0.07, 0.95, 0.07, 0xfff8ee); }
  addRect(dk0 - 0.3, dz0 - 0.3, dk0, dz1 + 0.3, 'rail'); addRect(dk0, dz0 - 0.3, qx, dz0, 'rail'); addRect(dk0, dz1, qx, dz1 + 0.3, 'rail');
  for (let z = dz0 + 0.5; z <= dz1 - 0.4; z += 1.75) { world.at(qx + 0.4, z).main.stamp(PROTO.bollard, qx + 0.45, CURB, z, 0); addCircle(qx + 0.45, z, 0.2, 'bollard'); }
  if (S) { pool(K.halo, qx - 1.2, zc, 9, 0x6a4a28, dy + 0.03); world.person(qx - 1.3, zc + 2.6, 1.3, { y: dy, hat: 'cap', hatCol: 0xfff6ea, top: 0x2f5f8a, legs: 'shorts' }); }
  { const sh = 0.62, sw = sh * A.marina.asp, mz = zc - 4.4, M = frameE(qx + 0.2, mz + sw / 2); for (const o of [-sw / 2 - 0.12, sw / 2 + 0.12]) kb.box(qx + 0.12, CURB, mz + o, 0.12, 2.9, 0.12, 0xfff8ee); K.sign.setM(M); signQuad(K.sign, A.marina, sw / 2, 2.2, sh, 0.02); K.sign.setM(null); }
  kb.stamp(PROTO.benchW, dk0 + 1.2, dy, zc - 4.6, Math.PI / 2); kb.stamp(PROTO.plants[4], qx - 1.0, dy, dz1 - 1.0, 1, 1.1);
  P.door = { x: qx + 1.6, z: zc + 1.2 };
  return { gaps: [[zc - 18.6, zc - 15.4], [zc - 7.3, zc + 7.3], [zc + 15.4, zc + 18.6]] };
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
  // бар под соломенной крышей — модель из Tripo
  const barX = x0 + 9.2, barZ = P.stop.z - 10.5, barY = -0.02 - (barX - x0) * 0.012;
  const BS = placeModel(world, 'lm-beach', 0, barX, barZ + (MODELS['lm-beach'] ? MODELS['lm-beach'].wall[3] : 2.5), { y: barY });
  if (BS) { const bc = world.at(barX, barZ); pool(bc.halo, barX, barZ, 11, 0x7a5a28, CURB + barY + 0.03); world.person(barX + 0.2, barZ - 0.2, 0.6, { y: CURB + barY, top: 0xfff6ea, bottom: 0x2a2230, hat: 'straw', apron: 0xfff6ea }); world.person(barX + 3.5, barZ + 2.4, -2.2, { beach: true, y: CURB + barY, legs: 'shorts', top: 0xff5a8a }); world.person(barX - 3.3, barZ + 2.9, -0.9, { beach: true, y: CURB + barY, legs: 'shorts', top: 0x62f0b4, hat: 'cap', hatCol: 0xfff6ea }); }
  for (let i = 0; i < 26; i++) {
    const ux = x0 + R.range(3.5, 14.5), uz = z0 + 6 + i * ((z1 - z0 - 12) / 25) + R.range(-1.5, 1.5);
    if (Math.abs(uz - P.stop.z) < 7 && ux < x0 + 8) continue;
    if (BS && Math.hypot(ux - barX, uz - barZ) < 7.5) continue;
    const ch = world.at(ux, uz), b = ch.main, y = CURB - 0.02 - (ux - x0) * 0.012, c = uc[i % 5];
    umbrella(b.prop || b, ux, y, uz, 1.55, 2.3, c[0], c[1], i); if (b.prop) BEACH_UMB.push([ux, y, uz, i * 0.7, i % 5]); // зонт из кода — в слой мелочей; модель ставит streetprops.js (этап 11.9)
    b.at(0, y, 0); b.pop();
    b.stamp(PROTO.lounger[i % 3], ux + 1.2, y, uz + 0.8, Math.PI / 2 + R.range(-0.3, 0.3));
    if (i % 2) b.stamp(PROTO.lounger[(i + 1) % 3], ux + 1.3, y, uz - 0.9, Math.PI / 2 + R.range(-0.3, 0.3));
    else { const tc = R.pick([0xff5a8a, 0x4fa8b8, 0xffc94a, 0xfff6ea]); flat(b, [ux + 0.6, uz - 1.5], [ux + 2.5, uz - 1.4], [ux + 2.5, uz - 0.5], [ux + 0.6, uz - 0.6], y + 0.03, tc); flat(b, [ux + 1.2, uz - 1.47], [ux + 1.5, uz - 1.45], [ux + 1.5, uz - 0.55], [ux + 1.2, uz - 0.57], y + 0.035, 0xfffaf0); }
    if (i % 3 === 0) world.person(ux + 1.2, uz + 0.8, Math.PI / 2, { beach: true, pose: 'lie', y: y + 0.32, legs: 'shorts', top: R.pick([0xff5a8a, 0x4fa8b8, 0xfff6ea, 0xffc94a]) });
    if (i % 4 === 1) world.person(ux + R.range(3, 6), uz + R.range(-2, 2), R() * 6.28, { beach: true, y: y - 0.05, legs: 'shorts', hat: R() < 0.4 ? 'straw' : null });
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
    world.person(lx + 0.5, lz + 1.3, 1.2, { beach: true, y: y + 2.36, top: 0xe8352f, legs: 'shorts', bottom: 0xe8352f, glasses: true });
  }
  // доски для сёрфа
  { const bx = x0 + 2.2, bz = P.stop.z - 12, b = world.at(bx, bz).main; [0xff5a8a, 0x62f0b4, 0xffd84a, 0x6fb8e0].forEach((c, i) => { b.at(bx, CURB - 0.05, bz + i * 0.7, 0.1 * i); b.push(new THREE.Matrix4().makeRotationZ(0.16)); b.ball(0, 1.05, 0, 0.07, 1.1, 0.28, c, { ws: 6, hs: 6 }); b.pop(); b.pop(); }); b.box(bx - 0.25, CURB - 0.05, bz + 1.05, 0.1, 1.0, 2.6, 0x9a6a48, {}); }
  // волейбол
  { const vx = x0 + 11, vz = z1 - 26, b = world.at(vx, vz).main, y = CURB - 0.15; b.cyl(vx, y, vz - 4.5, 0.06, 0.06, 2.5, 5, 0xfff6ea); b.cyl(vx, y, vz + 4.5, 0.06, 0.06, 2.5, 5, 0xfff6ea); b.quad([vx, y + 1.5, vz + 4.5], [vx, y + 1.5, vz - 4.5], [vx, y + 2.45, vz - 4.5], [vx, y + 2.45, vz + 4.5], 0xfff6ea); b.quad([vx, y + 1.5, vz - 4.5], [vx, y + 1.5, vz + 4.5], [vx, y + 2.45, vz + 4.5], [vx, y + 2.45, vz - 4.5], 0xfff6ea);
    world.person(vx - 3, vz - 1, 1.5, { beach: true, y, legs: 'shorts', top: 0xff5a8a }); world.person(vx + 3.2, vz + 1.5, -1.6, { beach: true, y, legs: 'shorts', top: 0x62f0b4 }); world.person(vx + 2.5, vz - 2.5, -1.2, { beach: true, y, legs: 'shorts', top: 0xffc94a }); }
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
  b.box2(lx - 2.6, WATER_Y - 1, lz + 8.6, lx + 2.6, CURB - 0.02, z0, stone, { f: 51 }); ch.pave.rect(lx - 2.6, lz + 8.6, lx + 2.6, z0, CURB - 0.02, 1 / 8, 0xffe2c8);
  const c2 = world.at(lx, lz), bb = c2.main;
  bb.cyl(lx, WATER_Y - 1, lz, 10.4, 9.8, CURB - WATER_Y + 1, 22, stone, { top: 0xffe2c8 });
  for (let i = 0; i < 20; i++) { const a = i / 20 * 6.283, r = 10.8 + (i % 3) * 0.5; bb.ball(lx + Math.cos(a) * r, WATER_Y + 0.1, lz + Math.sin(a) * r, 1.1 + (i % 2) * 0.4, 0.8, 1.0, i % 2 ? 0xcf9a90 : 0xe0aa9c, { ws: 6, hs: 4 }); }
  // башня с фонарём и домик смотрителя — модель из Tripo, дверью к берегу
  const S = placeModel(world, 'lm-light', 0, lx, lz + (MODELS['lm-light'] ? MODELS['lm-light'].wall[3] : 3.2));
  if (S) { let top = null; for (let i = 0; i < 10; i++) { const L = S.light(i); if (!L) break; if (!top || L[1] > top[1]) top = L; } if (top) glowQuad(c2.halo, top[0], top[1], top[2], 10, 0xffe0a0); pool(c2.halo, lx + 2.5, lz + 5.6, 9, 0x6a4a28); }
  for (const s of [-1, 1]) { addRect(lx + s * 2.6 - 0.2, lz + 9, lx + s * 2.6 + 0.2, z0, 'rail'); for (let z = lz + 10.2; z < z0; z += 2.6) bb.stamp(PROTO.bollard, lx + s * 2.3, CURB - 0.02, z, 0); }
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
    M32: { tpl: 'rows', ov: { S1: houseLot('tw-hotel', 0), S2: garage(world, A), S3: houseLot('hs-mint', 0) } }, E10: { ov: { SW: gasStation(world, A, 'gas2'), SE: dealer2Lot(world, A, 'dealer2'), NE: houseLot('hs-white', 1) } }, E11: casinoBlock(world, A), E02: clubBlock(world, A), M11: cafeBlock(world, A),
    M02: villaBlock(world, A, true), E00: villaBlock(world, A, false),
    M00: { tpl: 'rows', ov: { S1: houseLot('tw-bank', 0), S2: chargeStation(world, A, 'charge'), S3: detailShop(world, A, 'detail2') } }, M31: { tpl: 'rows', ov: { S1: houseLot('hs-yellow', 0), S2: gasStation(world, A, 'gas'), S3: houseLot('tw-store', 0) } }, M22: { tpl: 'rows', ov: { S1: houseLot('hs-pink', 0), S2: houseLot('tw-colonial', 0), S3: houseLot('hs-diner', 0) } },
    E12: { tpl: 'rows', ov: { S1: houseLot('tw-condo', 0), S2: chargeStation(world, A, 'charge2'), S3: serviceShop(world, A, 'service'), N2: houseLot('hs-motel', 1) } },
    M20: { ov: { SE: detailShop(world, A, 'detail') } }, // прачечная в SW этого квартала — в main.js
    // этап 12.3: центр города — ещё семь зданий из Tripo (отель, банк, стеклянная башня, жёлтый дом, испанский дом, радиостанция,
    // универмаг) на южных и восточных участках; два из них — в main.js (M20 и M30)
    // дома моделями из Tripo (этап 11.12) — входом на юг или восток, к классической камере: у Южной набережной, на Мятной,
    // у канала, у пляжа; ещё два — в main.js (M30, E01)
    ...districtPlan(world, A, { gasStation, serviceShop, detailShop, dealer2Lot }), // Новый город (district.js)
  };
  return { plan, shore };
}
void glass; void awning; void mixc; void scooter; void neonOn; void tableSet; void blockById; void EAST;
