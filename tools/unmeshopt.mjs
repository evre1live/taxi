// Распаковка GLB, сжатого EXT_meshopt_compression (так хранятся модели в «Рыбаке»), в обычный GLB для tools/fauna.py.
//
//     node tools/unmeshopt.mjs <вход.glb> <выход.glb>
//
// Сжатые куски буфера раскладываются в один несжатый BIN-кусок, расширение убирается из файла. Квантование
// (KHR_mesh_quantization) и картинки webp остаются как были — их tools/cars.py (read_glb) читает сам.
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

const [inp, out] = process.argv.slice(2);
if (!inp || !out) { console.log('node tools/unmeshopt.mjs <вход.glb> <выход.glb>'); process.exit(1); }
await MeshoptDecoder.ready;
const data = readFileSync(inp);
if (data.toString('ascii', 0, 4) !== 'glTF') throw new Error('не GLB: ' + inp);
let off = 12, js = null, bin = null;
while (off < data.length) {
  const n = data.readUInt32LE(off), kind = data.toString('ascii', off + 4, off + 8);
  const chunk = data.subarray(off + 8, off + 8 + n);
  if (kind === 'JSON') js = JSON.parse(chunk.toString('utf8')); else if (kind.startsWith('BIN')) bin = chunk;
  off += 8 + n;
}
const EXT = 'EXT_meshopt_compression';
const parts = []; let size = 0;
const put = (u8) => { const at = size; parts.push(u8); size += u8.length; const pad = (4 - size % 4) % 4; if (pad) { parts.push(new Uint8Array(pad)); size += pad; } return at; };
for (const bv of js.bufferViews) {
  const ext = bv.extensions && bv.extensions[EXT];
  let u8;
  if (ext) {
    const src = new Uint8Array(bin.buffer, bin.byteOffset + (ext.byteOffset || 0), ext.byteLength);
    u8 = new Uint8Array(ext.count * ext.byteStride);
    MeshoptDecoder.decodeGltfBuffer(u8, ext.count, ext.byteStride, src, ext.mode, ext.filter || 'NONE');
    delete bv.extensions[EXT]; if (!Object.keys(bv.extensions).length) delete bv.extensions;
  } else {
    if (bv.buffer !== 0 || !bin) throw new Error('кусок буфера без сжатия вне BIN: ' + JSON.stringify(bv));
    u8 = new Uint8Array(bin.buffer, bin.byteOffset + (bv.byteOffset || 0), bv.byteLength).slice();
  }
  bv.buffer = 0; bv.byteOffset = put(u8); bv.byteLength = u8.length;
}
js.buffers = [{ byteLength: size }];
for (const k of ['extensionsUsed', 'extensionsRequired']) if (js[k]) { js[k] = js[k].filter(e => e !== EXT); if (!js[k].length) delete js[k]; }
const nb = Buffer.alloc(size); let o = 0; for (const p of parts) { nb.set(p, o); o += p.length; }
let jb = Buffer.from(JSON.stringify(js), 'utf8'); if (jb.length % 4) jb = Buffer.concat([jb, Buffer.alloc(4 - jb.length % 4, 0x20)]);
const head = Buffer.alloc(12); head.write('glTF', 0, 'ascii'); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + jb.length + 8 + nb.length, 8);
const ch = (n, kind) => { const b = Buffer.alloc(8); b.writeUInt32LE(n, 0); b.write(kind, 4, 'ascii'); return b; };
writeFileSync(out, Buffer.concat([head, ch(jb.length, 'JSON'), jb, ch(nb.length, 'BIN\0'), nb]));
console.log(`${out}: ${js.bufferViews.length} кусков, ${(size / 1024).toFixed(0)} КБ`);
