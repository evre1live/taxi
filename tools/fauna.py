#!/usr/bin/env python3
"""Животные, птицы и лодки → файлы для игры (этап 11.9).

    python3 tools/fauna.py [id …]      модели групп fauna и boat из art/models.json, у которых есть сырой файл

Модели этих групп взяты из «Рыбака» (evre1live/rybak, тоже сделаны в Tripo): поле "rybak" — путь к файлу там.
Там они сжаты (EXT_meshopt_compression); сырой файл для этого скрипта готовит tools/unmeshopt.mjs:

    git -C <рыбак> show HEAD:public/models/fauna-delfin.glb > /tmp/x.glb
    node tools/unmeshopt.mjs /tmp/x.glb art/tripo/raw/fa-dolphin.glb

Модель поворачивается носом (головой) к +Z (yaw — на сколько градусов вокруг вертикали), масштабируется
под длину l (по Z после поворота), ширину w (по X) или высоту h, ставится серединой на ось, низом на ноль.
tex — сторона текстуры (по умолчанию 512), рядом кладётся вдвое меньшая — для телефонов. Светящихся мест нет.
Нужны numpy и Pillow.
"""
import base64, json, os, struct, sys
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from cars import read_glb, ROOT, RAW, OUT  # noqa: E402


def rot_y(P, N, deg):
    a = np.radians(deg); c, s = np.cos(a), np.sin(a)
    R = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    return P @ R.T, N @ R.T


def build(m):
    mid = m['id']
    P, N, UV, IDX, img = read_glb(os.path.join(RAW, mid + '.glb'))
    assert img is not None, 'в файле нет текстуры цвета'
    P, N = rot_y(P, N, m.get('yaw', 0))
    ext = P.max(0) - P.min(0)
    k = m['l'] / ext[2] if 'l' in m else m['w'] / ext[0] if 'w' in m else m['h'] / ext[1] if 'h' in m else 1.0
    P = P * k
    c = (P.max(0) + P.min(0)) / 2
    P[:, 0] -= c[0]; P[:, 2] -= c[2]; P[:, 1] -= P[:, 1].min()
    T = int(m.get('tex', 512))
    rgb = img.convert('RGB').resize((T, T), Image.LANCZOS)
    os.makedirs(OUT, exist_ok=True)
    full = Image.merge('RGBA', [*rgb.split(), Image.new('L', (T, T), 255)])  # альфа 255 — ничего не светится вечером
    full.save(os.path.join(OUT, mid + '.webp'), quality=int(m.get('q', 86)), method=6, exact=True)
    small = Image.merge('RGBA', [*rgb.resize((T // 2, T // 2), Image.LANCZOS).split(), Image.new('L', (T // 2, T // 2), 255)])
    small.save(os.path.join(OUT, mid + '.s.webp'), quality=int(m.get('q', 86)), method=6, exact=True)
    pmin, pmax = P.min(0), P.max(0)
    qp = np.round((P - pmin) / (pmax - pmin) * 65535).astype(np.uint16)
    quv = np.round(np.clip(np.stack([UV[:, 0] % 1.0, 1.0 - (UV[:, 1] % 1.0)], 1), 0, 1) * 65535).astype(np.uint16)
    qn = np.round(N / np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9) * 127).astype(np.int8)
    uniq, inv = np.unique(np.concatenate([qp.astype(np.int32), quv.astype(np.int32), qn.astype(np.int32)], 1), axis=0, return_inverse=True)
    idx = inv.reshape(-1)[IDX]; idx = idx[(idx[:, 0] != idx[:, 1]) & (idx[:, 1] != idx[:, 2]) & (idx[:, 0] != idx[:, 2])]
    used, idx = np.unique(idx, return_inverse=True); uniq = uniq[used]; idx = idx.reshape(-1, 3)
    nv, ni = len(uniq), idx.size; wide = nv > 65535
    buf = bytearray(struct.pack('<4sIII6f', b'TXC1', nv, ni, 1 if wide else 0, *pmin, *pmax))
    buf += uniq[:, 0:3].astype('<u2').tobytes() + uniq[:, 3:5].astype('<u2').tobytes() + uniq[:, 5:8].astype(np.int8).tobytes()
    buf += b'\0' * (-len(buf) % 4) + idx.astype('<u4' if wide else '<u2').tobytes()
    json.dump({'format': 'TXC1', 'bytes': len(buf), 'data': base64.b64encode(bytes(buf)).decode('ascii')}, open(os.path.join(OUT, mid + '.mesh.json'), 'w'))
    tb = os.path.getsize(os.path.join(OUT, mid + '.webp')); ts = os.path.getsize(os.path.join(OUT, mid + '.s.webp'))
    L, W, H = float(pmax[2] - pmin[2]), float(pmax[0] - pmin[0]), float(pmax[1] - pmin[1])
    print(f"  {mid}: {len(idx)} треугольников, {nv} вершин, сетка {len(buf) // 1024} КБ, текстура {T}px {tb // 1024} КБ и {T // 2}px {ts // 1024} КБ; "
          f"длина {L:.2f} м, ширина {W:.2f} м, высота {H:.2f} м")
    meta = {'id': mid, 'group': m['group'], 'kind': 'prop', 'tris': int(len(idx)), 'verts': int(nv), 'bin': len(buf), 'tex': T, 'webp': tb, 'webpS': ts,
            'L0': round(float(pmin[2]), 3), 'L1': round(float(pmax[2]), 3), 'W': round(W, 3), 'H': round(H, 3)}
    if 'name' in m: meta['name'] = m['name']
    return meta


def main():
    spec = json.load(open(os.path.join(ROOT, 'art', 'models.json'), encoding='utf8'))
    want = [a for a in sys.argv[1:] if not a.startswith('-')]
    mpath = os.path.join(OUT, 'manifest.json')
    man = json.load(open(mpath, encoding='utf8')) if os.path.exists(mpath) else {'models': {}}
    for m0 in spec['models']:
        if m0['group'] not in ('fauna', 'boat') or (want and m0['id'] not in want): continue
        if not os.path.exists(os.path.join(RAW, m0['id'] + '.glb')): print(f"  {m0['id']}: сырого файла нет — пропуск"); continue
        man['models'][m0['id']] = build({**spec.get('groupDefaults', {}).get(m0['group'], {}), **m0})
    order = [m['id'] for m in spec['models']]
    man['models'] = {k: man['models'][k] for k in order if k in man['models']}
    json.dump(man, open(mpath, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print('манифест:', os.path.relpath(mpath, ROOT), '—', len(man['models']), 'моделей')


if __name__ == '__main__':
    main()
