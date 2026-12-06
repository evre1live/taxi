// Знаковые места моделями из Tripo. Модель стоит на участке отдельной сеткой; пока её файлы в пути (или не пришли вовсе),
// на её месте — простая заглушка тех же размеров и цветов. Столкновения и огни для отражений известны заранее из манифеста.
import * as THREE from 'three';
import { Batch, wetLight, shade } from './geom.js';
import { CURB, addRect, addCircle } from './map.js';
import { MODELS } from './models.js';

// Ставит модель id входом в сторону q (0 — на +Z, 1 — на +X, 2 — на −Z, 3 — на −X); (fx, fz) — середина входа на линии фасада.
// Возвращает место: rect — стены в координатах города, to(mx, mz) — точка модели в городе.
export function placeModel(world, id, q, fx, fz, o = {}) {
  const meta = MODELS[id];
  if (!meta) return null;
  const c = [1, 0, -1, 0][q], s = [0, 1, 0, -1][q];
  const rot = (mx, mz) => [mx * c + mz * s, -mx * s + mz * c];
  const d = rot(meta.door || 0, meta.wall[3]);
  const x = fx - d[0], z = fz - d[1];
  const to = (mx, mz) => { const r = rot(mx, mz); return [x + r[0], z + r[1]]; };
  const a = to(meta.wall[0], meta.wall[1]), b = to(meta.wall[2], meta.wall[3]);
  const S = { id, meta, x, z, q, to, rect: [Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1])], mesh: null, ph: null };
  if (o.collide !== false) addRect(S.rect[0], S.rect[1], S.rect[2], S.rect[3], 'b');
  for (const p of meta.posts || []) { const w = to(p[0], p[1]); addCircle(w[0], w[1], p[2] || 0.2, 'post'); }
  for (const L of meta.lights || []) { const w = to(L[0], L[2]); wetLight(w[0], L[1], w[1], L[3], parseInt(L[4], 16)); }
  world.sites.push(S);
  return S;
}

// заглушка: коробка по стенам модели с её цветами
export function placeholder(S, mat, depth) {
  const b = new Batch(), m = S.meta, r = S.rect;
  b.box2(r[0], CURB - 0.3, r[1], r[2], m.roofY, r[3], shade(parseInt(m.cWall, 16), 1.22), { top: shade(parseInt(m.cRoof, 16), 1.15) }); // средний цвет текстуры темнее стен на свету
  const mesh = new THREE.Mesh(b.build(), mat);
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.customDepthMaterial = depth; mesh.matrixAutoUpdate = false; mesh.name = 'ph:' + S.id;
  return mesh;
}

// модель пришла: ставим её вместо заглушки
export function attachModel(world, S, m) {
  if (S.mesh || !m) return false;
  const mesh = new THREE.Mesh(m.geo, m.mat);
  mesh.rotation.y = S.q * Math.PI / 2; mesh.position.set(S.x, 0, S.z); mesh.updateMatrix(); mesh.matrixAutoUpdate = false;
  mesh.castShadow = true; mesh.receiveShadow = true; mesh.name = 'site:' + S.id;
  world.group.add(mesh); S.mesh = mesh;
  if (S.ph) { world.group.remove(S.ph); S.ph.geometry.dispose(); S.ph = null; }
  world.stats.tris += m.meta.tris;
  return true;
}
