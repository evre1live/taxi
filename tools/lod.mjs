// Облегчённые сетки моделей (LOD): упрощённые индексы поверх тех же вершин — поле lod в assets/models/<id>.mesh.json.
// Упрощает meshoptimizer из поставки three (examples/jsm/libs/meshopt_simplifier.module.js): ставить ничего не нужно.
// Запуск: node tools/lod.mjs [id…] — без списка все модели. После новой модели (cars.py, props.py, fauna.py) — запустить снова.
// Дальние дома, машины потока и прохожие рисуются облегчёнными; на слабой графике — всегда (см. LOD в models.js).
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MeshoptSimplifier } from 'three/examples/jsm/libs/meshopt_simplifier.module.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dir = join(root, 'assets/models');
// доля треугольников и предельная ошибка (доля размера модели) по виду модели. Ошибку облегчённой сетки знает игра (lodErr):
// облегчённая рисуется, только когда эта ошибка на экране меньше пикселя-двух (см. lodPx в models.js)
const RULE = [
  [/^(lm|hs|pt|ap|pr)-/, 0.25, 0.03], // здания и большие предметы
  [/^(taxi|traffic)-/, 0.3, 0.03],     // машины
  [/^pd-/, 0.4, 0.02],                 // прохожие
  [/^(bt|fa)-/, 0.35, 0.03],           // лодки, птицы, дельфины
];
const MIN_TRIS = 1500; // мелочь (скамейка, урна) не трогаем

await MeshoptSimplifier.ready;
const only = process.argv.slice(2);
let total0 = 0, total1 = 0;
for (const f of readdirSync(dir).filter(f => f.endsWith('.mesh.json')).sort()) {
  const id = f.replace('.mesh.json', '');
  if (only.length && !only.includes(id)) continue;
  const rule = RULE.find(r => r[0].test(id));
  const p = join(dir, f), j = JSON.parse(readFileSync(p, 'utf8'));
  if (!rule || !j.data) continue;
  const b = Buffer.from(j.data, 'base64'), buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.length), dv = new DataView(buf);
  const nv = dv.getUint32(4, true), ni = dv.getUint32(8, true), wide = dv.getUint32(12, true) & 1;
  if (ni / 3 < MIN_TRIS) { if (j.lod) { delete j.lod; delete j.lodErr; writeFileSync(p, JSON.stringify(j)); } continue; }
  const mn = [0, 1, 2].map(k => dv.getFloat32(16 + k * 4, true)), mx = [0, 1, 2].map(k => dv.getFloat32(28 + k * 4, true));
  let o = 40;
  const qp = new Uint16Array(buf, o, nv * 3); o += nv * 6;
  const quv = new Uint16Array(buf, o, nv * 2); o += nv * 4;
  const qn = new Int8Array(buf, o, nv * 3); o += nv * 3; o += (4 - o % 4) % 4;
  const idx = new Uint32Array(wide ? new Uint32Array(buf, o, ni) : new Uint16Array(buf, o, ni));
  const pos = new Float32Array(nv * 3);
  for (let i = 0; i < nv * 3; i++) { const k = i % 3; pos[i] = mn[k] + qp[i] * (mx[k] - mn[k]) / 65535; }
  // нормали и развёртка тоже держат форму: стыки текстуры и острые грани не сминаются
  const at = new Float32Array(nv * 5);
  for (let i = 0; i < nv; i++) { at[i * 5] = qn[i * 3] / 127; at[i * 5 + 1] = qn[i * 3 + 1] / 127; at[i * 5 + 2] = qn[i * 3 + 2] / 127; at[i * 5 + 3] = quv[i * 2] / 65535; at[i * 5 + 4] = quv[i * 2 + 1] / 65535; }
  const target = Math.max(3, Math.floor(ni * rule[1] / 3) * 3);
  const [out, err] = MeshoptSimplifier.simplifyWithAttributes(idx, pos, 3, at, 5, [0.3, 0.3, 0.3, 1, 1], null, target, rule[2]);
  if (out.length > ni * 0.8) { console.log(id, 'не упрощается', ni / 3, '→', out.length / 3); if (j.lod) { delete j.lod; delete j.lodErr; writeFileSync(p, JSON.stringify(j)); } continue; }
  const arr = wide ? new Uint32Array(out) : new Uint16Array(out);
  j.lod = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength).toString('base64'); j.lodErr = +err.toFixed(5);
  writeFileSync(p, JSON.stringify(j));
  total0 += ni / 3; total1 += out.length / 3;
  console.log(id.padEnd(20), String(ni / 3).padStart(6), '→', String(out.length / 3).padStart(6), (out.length / ni * 100).toFixed(0) + '%', 'ошибка', err.toFixed(4));
}
console.log('всего треугольников', total0, '→', total1);
