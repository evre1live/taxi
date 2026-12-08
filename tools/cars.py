#!/usr/bin/env python3
"""Машины из Tripo → файлы для игры.

    python3 tools/cars.py [id …]      все модели из art/models.json (или названные), у которых есть сырой файл

Читает art/tripo/raw/<id>.glb, разворачивает машину носом к +Z, ставит колёсами на землю, подгоняет длину
под кузов из игры и пишет в assets/models/:
    <id>.mesh.json — сетка (вершины в 16 битах, нормали в 8, координаты текстуры в 16; двоичные данные в base64)
    <id>.webp  — текстура цвета; в альфа-канале — маска фар, фонарей и таблички (светятся ночью)
    manifest.json — размеры, колёса, капот: игра читает его при сборке
        wheels — [x, y, z, r, полуширина] × 4 (передние слева и справа, задние); wheelTris — [первый треугольник, сколько]
        у колеса, которое в модели отдельной деталью (треугольники колёс лежат в сетке после кузова), иначе null
Нужны numpy и Pillow.
"""
import base64, io, json, os, struct, sys
import numpy as np
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW = os.path.join(ROOT, 'art', 'tripo', 'raw')
OUT = os.path.join(ROOT, 'assets', 'models')
# кузова из src/js/vehicles.js: зад, нос, ширина
KIND = {'sedan': (-2.25, 2.3, 1.78), 'sedan2': (-2.3, 2.35, 1.82), 'suv': (-2.45, 2.47, 1.94), 'mpv': (-2.52, 2.52, 1.96), 'wagon': (-2.38, 2.37, 1.8), 'van': (-2.45, 2.45, 1.9), 'conv': (-2.3, 2.32, 1.82), 'coupe': (-2.2, 2.26, 1.84), 'hatch': (-1.75, 1.75, 1.6), 'bus': (-4.6, 4.6, 2.5), 'amb': (-2.7, 2.7, 2.05)}  # автобус и скорая — этап 11.9
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def read_glb(path):
    """Все треугольники файла в мировых координатах и картинка цвета."""
    data = open(path, 'rb').read()
    magic, _ver, _total = struct.unpack_from('<4sII', data, 0)
    assert magic == b'glTF', 'не GLB'
    off, js, bins = 12, None, None
    while off < len(data):
        n, kind = struct.unpack_from('<I4s', data, off)
        chunk = data[off + 8: off + 8 + n]
        if kind == b'JSON': js = json.loads(chunk)
        elif kind[:3] == b'BIN': bins = chunk
        off += 8 + n
    for ext in js.get('extensionsRequired', []):
        assert ext in ('KHR_mesh_quantization', 'EXT_texture_webp', 'KHR_materials_emissive_strength', 'KHR_texture_transform'), f'сжатие {ext} не поддержано'

    def view(i):
        v = js['bufferViews'][i]
        return bins[v.get('byteOffset', 0): v.get('byteOffset', 0) + v['byteLength']], v.get('byteStride')

    def acc(i):
        a = js['accessors'][i]
        assert 'sparse' not in a
        raw, stride = view(a['bufferView'])
        dt, nc, cnt = np.dtype(CT[a['componentType']]), NC[a['type']], a['count']
        o = a.get('byteOffset', 0)
        if stride and stride != dt.itemsize * nc:
            arr = np.ndarray((cnt, nc), dt, raw, o, (stride, dt.itemsize)).copy()
        else:
            arr = np.frombuffer(raw, dt, cnt * nc, o).reshape(cnt, nc).copy()
        if a.get('normalized') and dt.kind in 'iu':
            arr = arr.astype(np.float32) / np.iinfo(dt).max
            if dt.kind == 'i': arr = np.maximum(arr, -1)
        return arr

    def local(n):
        if 'matrix' in n: return np.array(n['matrix'], np.float64).reshape(4, 4).T
        m = np.eye(4)
        if 'scale' in n: m = np.diag([*n['scale'], 1.0]) @ m
        if 'rotation' in n:
            x, y, z, w = n['rotation']
            r = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
            rm = np.eye(4); rm[:3, :3] = r; m = rm @ m
        if 'translation' in n: t = np.eye(4); t[:3, 3] = n['translation']; m = t @ m
        return m

    P, N, UV, IDX, img_i, base = [], [], [], [], None, 0

    def walk(i, parent):
        nonlocal base, img_i
        n = js['nodes'][i]; m = parent @ local(n)
        if 'mesh' in n:
            for pr in js['meshes'][n['mesh']]['primitives']:
                assert pr.get('mode', 4) == 4 and 'KHR_draco_mesh_compression' not in pr.get('extensions', {})
                at = pr['attributes']
                p = acc(at['POSITION']).astype(np.float64)
                p = p @ m[:3, :3].T + m[:3, 3]
                nm = acc(at['NORMAL']).astype(np.float64) @ np.linalg.inv(m[:3, :3]) if 'NORMAL' in at else np.zeros_like(p)
                uv = acc(at['TEXCOORD_0']).astype(np.float64) if 'TEXCOORD_0' in at else np.zeros((len(p), 2))
                ix = acc(pr['indices']).reshape(-1).astype(np.int64) if 'indices' in pr else np.arange(len(p))
                P.append(p); N.append(nm); UV.append(uv); IDX.append(ix + base); base += len(p)
                mat = js['materials'][pr['material']] if 'material' in pr else {}
                t = mat.get('pbrMetallicRoughness', {}).get('baseColorTexture')
                if t is not None and img_i is None:
                    tx = js['textures'][t['index']]
                    img_i = tx.get('source', tx.get('extensions', {}).get('EXT_texture_webp', {}).get('source'))
        for c in n.get('children', []): walk(c, m)

    sc = js['scenes'][js.get('scene', 0)]
    for r in sc['nodes']: walk(r, np.eye(4))
    P, N, UV, IDX = np.concatenate(P), np.concatenate(N), np.concatenate(UV), np.concatenate(IDX).reshape(-1, 3)
    N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    img = None
    if img_i is not None:
        im = js['images'][img_i]
        raw, _ = view(im['bufferView'])
        img = Image.open(io.BytesIO(raw)); img.load()
    return P, N, UV, IDX, img


def sample(img_arr, uv):
    """Цвет текстуры в точках uv (v в glTF идёт сверху вниз)."""
    h, w = img_arr.shape[:2]
    x = np.clip((uv[:, 0] % 1.0) * w, 0, w - 1).astype(int); y = np.clip((uv[:, 1] % 1.0) * h, 0, h - 1).astype(int)
    return img_arr[y, x, :3].astype(np.float64) / 255.0


def tri_parts(P, IDX):
    """Связные куски сетки: вершины склеиваются по месту (1 мм), куски — по общим треугольникам. → номер куска у каждого треугольника."""
    key = np.round(P * 1000).astype(np.int64)
    _, wid = np.unique(key, axis=0, return_inverse=True); wid = wid.reshape(-1)
    parent = np.arange(wid.max() + 1)
    def find(a):
        while parent[a] != a:
            parent[a] = parent[parent[a]]; a = parent[a]
        return a
    for a, b, c in wid[IDX]:
        ra = find(a)
        for v in (b, c):
            rv = find(v)
            if rv != ra: parent[rv] = ra
    root = np.array([find(i) for i in range(len(parent))])
    return root[wid[IDX[:, 0]]]


def tread_circle(P, N, sel, cy, cz, r0):
    """Круг протектора в плоскости YZ: точки, у которых нормаль смотрит от оси колеса (кромка крыла и борт так не смотрят).
    Несколько проходов: центр и радиус уточняются, далёкие от круга точки отбрасываются. → (cy, cz, r) или None."""
    res = None
    for _ in range(8):
        dy, dz = P[:, 1] - cy, P[:, 2] - cz; rad = np.hypot(dy, dz) + 1e-9
        out = (N[:, 1] * dy + N[:, 2] * dz) / ((np.hypot(N[:, 1], N[:, 2]) + 1e-9) * rad)
        t = sel & (out > 0.85) & (np.abs(N[:, 0]) < 0.55) & (rad > 0.6 * r0) & (rad < 1.3 * r0)
        if res is not None: t &= np.abs(rad - res[2]) < 0.04
        if t.sum() < 8: break
        y, z = P[t, 1], P[t, 2]
        A = np.c_[y, z, np.ones_like(y)]; s, *_ = np.linalg.lstsq(A, y * y + z * z, rcond=None)
        cy, cz = s[0] / 2, s[1] / 2; r = float(np.sqrt(max(1e-6, s[2] + cy * cy + cz * cz)))
        if res is not None and abs(r - res[2]) < 1e-4 and abs(cy - res[0]) < 1e-4 and abs(cz - res[1]) < 1e-4: res = (cy, cz, r); break
        res = (cy, cz, r)
    return res


def wheels_of(P, N, IDX, hw):
    """Колёса: [x, y, z, r, hw] × 4 (передние, потом задние; слева — +X), средний радиус и треугольники колёс-деталей.
    Сначала грубо — по пятнам касания и хордам у земли. Потом, если колесо в модели отдельным куском сетки (обычно так),
    берётся этот кусок: он крутится целиком, без кусочков крыла. Центр и радиус — по кругу протектора, середина — по ширине
    колеса. Колесо, слитое с кузовом, вырезается в игре цилиндром по тем же меркам."""
    rough = []
    for sz in (1, -1):
        for sx in (1, -1):
            q = (P[:, 0] * sx > hw * 0.45) & (P[:, 2] * sz > 0.5)
            low = q & (P[:, 1] < 0.035)
            if low.sum() < 3: low = q & (P[:, 1] < 0.08)
            cz, cx = np.median(P[low, 2]), np.median(P[low, 0])
            est = []
            for ym in (0.08, 0.12, 0.16, 0.2):
                b = q & (np.abs(P[:, 0] - cx) < 0.14) & (np.abs(P[:, 2] - cz) < 0.6) & (np.abs(P[:, 1] - ym) < 0.025)
                if b.sum() >= 2:
                    wz = (P[b, 2].max() - P[b, 2].min()) / 2
                    est.append((wz * wz + ym * ym) / (2 * ym))
            rough.append([float(cx), float(np.median(est)) if est else 0.33, float(cz)])
    r0 = float(np.clip(np.median([w[1] for w in rough]), 0.26, 0.48))
    part = tri_parts(P, IDX); cen = P[IDX].mean(1)
    us, cnt = np.unique(part, return_counts=True); size = dict(zip(us.tolist(), cnt.tolist())); main = int(us[np.argmax(cnt)])
    got = []
    for k, (cx, _, cz) in enumerate(rough):
        # круг протектора по всей области колеса — чтобы искать деталь уже по точному кругу (грубая оценка бывает мала)
        f0 = tread_circle(P, N, np.abs(P[:, 0] - cx) < 0.3, r0, cz, r0)
        ccy, ccz, cr = f0 if f0 else (r0, cz, r0)
        inside = (np.abs(cen[:, 0] - cx) < 0.32) & (np.hypot(cen[:, 1] - ccy, cen[:, 2] - ccz) < cr + 0.08)
        own = [int(c) for c in np.unique(part[inside]) if c != main and size[int(c)] >= 30 and (inside & (part == c)).sum() >= 0.85 * size[int(c)]]
        if own:
            tri = np.flatnonzero(np.isin(part, own)); vi = np.unique(IDX[tri])
            sel = np.zeros(len(P), bool); sel[vi] = True
            xs = (float(P[vi, 0].min()), float(P[vi, 0].max()))
        else:
            tri = None; sel = (np.abs(P[:, 0] - cx) < 0.3); xs = None
        if own:
            # деталь целиком — её рамка и есть круг колеса (низ шины бывает приплюснут — тогда центр от верха)
            V = P[vi]; ey, ez = float(V[:, 1].max() - V[:, 1].min()), float(V[:, 2].max() - V[:, 2].min())
            r = max(ey, ez) / 2; cz2 = float(V[:, 2].min() + V[:, 2].max()) / 2
            cy = float(V[:, 1].min() + V[:, 1].max()) / 2 if abs(ey - ez) < 0.02 else float(V[:, 1].max()) - r
            fit = (cy, cz2, r)
        else:
            fit = f0
            cy, cz2, r = fit if fit else (r0, cz, r0)
        got.append([cx, tri, sel, xs, float(cy), float(cz2), float(r), fit is not None])
    # проверка слитых: колесо стоит на земле (центр на высоте радиуса), радиус как у остальных; иначе — как у колеса напротив
    good = [g for g in got if g[1] is not None] or [g for g in got if g[7] and abs(g[4] - g[6]) < 0.04]
    if good:
        rm = float(np.median([g[6] for g in good]))
        for k, g in enumerate(got):
            if g[1] is None and not (g[7] and abs(g[4] - g[6]) < 0.04 and 0.85 * rm < g[6] < 1.15 * rm):
                m_ = got[k ^ 1]
                if m_[1] is not None or (m_[7] and abs(m_[4] - m_[6]) < 0.04 and 0.85 * rm < m_[6] < 1.15 * rm): g[4], g[5], g[6] = m_[4], m_[5], m_[6]
                else: g[4], g[6] = rm, rm
                g[7] = False
    # ширина слитого колеса: как у колёс-деталей этой же модели (или 25 см); внешняя сторона — по ободу и боковине
    # в нижней половине колеса, нормали которых смотрят наружу (крыло — выше оси, его не берём)
    hws = [(g[3][1] - g[3][0]) / 2 for g in got if g[3]]
    hwr = float(np.median(hws)) if hws else 0.125
    out, pieces = [], []
    for k, (cx, tri, sel, xs, cy, cz2, r, ok) in enumerate(got):  # noqa: B007
        if xs is None:
            sg = 1.0 if cx > 0 else -1.0
            rr = np.hypot(P[:, 1] - cy, P[:, 2] - cz2)
            t = sel & (rr < 0.95 * r) & (P[:, 1] < cy + 0.05) & (sg * N[:, 0] > 0.6)
            xo = float(np.percentile(sg * P[t, 0], 90)) if t.sum() > 10 else abs(cx) + hwr
            xs = tuple(sorted((sg * (xo - 2 * hwr), sg * xo)))
        out.append([round((xs[0] + xs[1]) / 2, 3), round(cy, 3), round(cz2, 3), round(r, 3), round((xs[1] - xs[0]) / 2, 3)])
        pieces.append(tri)
        print(f"  колесо {k}: {'деталь' if tri is not None else 'слито с кузовом'}, центр ({out[-1][0]:+.3f}, {out[-1][1]:.3f}, {out[-1][2]:+.3f}), r {out[-1][3]:.3f}, полуширина {out[-1][4]:.3f}"
              f"{'' if ok or tri is not None else ' — круг не нашёлся или не сходится, взят как у соседнего колеса'}")
    wr = round(float(np.mean([w[3] for w in out])), 3)
    return out, wr, pieces


def raster(pos_map, hit, uv3, p3):
    """Записывает в карту положений (h×w×3) точки треугольника: uv3 — в пикселях текстуры, p3 — вершины в метрах."""
    h, w = hit.shape
    x0, y0 = np.floor(uv3.min(0)).astype(int); x1, y1 = np.ceil(uv3.max(0)).astype(int)
    x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, w - 1), min(y1, h - 1)
    if x1 < x0 or y1 < y0: return
    xs, ys = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
    (ax, ay), (bx, by), (cx, cy) = uv3
    d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
    if abs(d) < 1e-12: return
    l1 = ((by - cy) * (xs - cx) + (cx - bx) * (ys - cy)) / d; l2 = ((cy - ay) * (xs - cx) + (ax - cx) * (ys - cy)) / d; l3 = 1 - l1 - l2
    e = -0.6 / max(1.0, np.sqrt(abs(d)))  # чуть шире — без щелей между треугольниками
    inside = (l1 >= e) & (l2 >= e) & (l3 >= e)
    sub = pos_map[y0:y1 + 1, x0:x1 + 1]
    sub[inside] = (l1[..., None] * p3[0] + l2[..., None] * p3[1] + l3[..., None] * p3[2])[inside]
    hit[y0:y1 + 1, x0:x1 + 1][inside] = True


def glass_band(P, N, UV, IDX, img, hoodY, H, L0, L1, opts):
    """Где у машины стёкла: полоса по высоте и по длине, в которой тёмные точки текстуры — это окна (стекло в текстуре
    тёмное, кузов и стойки — в цвет краски). Низ полосы — чуть выше капота, верх — где на бортах кончается тёмное (крыша).
    → {y: [низ, верх], z: [зад, перёд], lum: порог яркости}. Поправки в art/models.json: "glass": {"y": […], "z": […], "lum": 0.3, "up": 0.03}."""
    T = 256
    rgb = np.asarray(img.convert('RGB').resize((T, T), Image.LANCZOS)).astype(np.float32) / 255
    lum = 0.3 * rgb[:, :, 0] + 0.59 * rgb[:, :, 1] + 0.11 * rgb[:, :, 2]
    pm = np.zeros((T, T, 3), np.float32); nm = np.zeros((T, T, 3), np.float32); hit = np.zeros((T, T), bool)
    fn = np.cross(P[IDX[:, 1]] - P[IDX[:, 0]], P[IDX[:, 2]] - P[IDX[:, 0]]); fn /= np.maximum(np.linalg.norm(fn, axis=1, keepdims=True), 1e-12)
    for i, tri in enumerate(IDX):
        if P[tri, 1].max() < hoodY - 0.25: continue
        h0 = hit.copy(); raster(pm, hit, UV[tri] % 1.0 * T, P[tri]); nm[hit & ~h0] = fn[i]
    lim = float(opts.get('lum', 0.3))
    side = hit & (nm[:, :, 1] < 0.86) & (nm[:, :, 1] > -0.3)   # борта, лобовое и заднее стекло; крыша и днище не в счёт
    dark = side & (lum < lim)
    y0 = hoodY + float(opts.get('up', 0.03))
    ys = np.arange(y0, H, 0.02); y1 = y0
    miss = 0
    for y in ys:
        q = side & (pm[:, :, 1] >= y) & (pm[:, :, 1] < y + 0.02)
        if q.sum() > 12 and dark[q].mean() > 0.12: y1 = float(y + 0.02); miss = 0
        else:
            miss += 1
            if miss > 4: break
    if 'y' in opts: y0, y1 = opts['y']
    if y1 - y0 < 0.15: return None
    g = dark & (pm[:, :, 1] >= y0 + 0.04) & (pm[:, :, 1] <= y1)
    if g.sum() < 30: return None
    z0, z1 = float(np.percentile(pm[g][:, 2], 0.5) - 0.03), float(np.percentile(pm[g][:, 2], 99.5) + 0.03)
    if 'z' in opts: z0, z1 = opts['z']
    return {'y': [round(y0, 3), round(y1, 3)], 'z': [round(z0, 3), round(z1, 3)], 'lum': lim}


def glass_shell(P, gb, W, opts):
    """Стёкла: у моделей Tripo окна — проёмы, стекла в них нет. Стеклом служит выпуклая оболочка кабины выше пояса, утопленная
    на пару сантиметров: там, где кузов (стойки, крыша), её не видно за ним, а в проёмах она и есть стекло.
    → (точки n×3, треугольники m×3) или None."""
    from scipy.spatial import ConvexHull
    y0, y1 = gb['y']; z0, z1 = gb['z']
    q = (P[:, 1] >= y0) & (P[:, 1] <= y1 + float(opts.get('top', 0.03))) & (np.abs(P[:, 0]) <= W / 2 + 0.005) & (P[:, 2] >= z0 - 0.02) & (P[:, 2] <= z1 + 0.02)
    pts = P[q]
    if len(pts) < 20: return None
    pts = np.unique(np.round(pts / 0.03) * 0.03, axis=0)   # грубая сетка: оболочка из сотни граней, а не из тысяч
    pts[:, 0] = np.clip(pts[:, 0], -W / 2, W / 2); pts[:, 1] = np.clip(pts[:, 1], y0, None)
    pts = np.concatenate([pts, pts * [-1, 1, 1]])            # машина симметрична — и стёкла тоже
    hull = ConvexHull(pts)
    V = pts[hull.vertices]; remap = {v: i for i, v in enumerate(hull.vertices)}
    tris = []; cen = V.mean(0); vn = np.zeros_like(V)
    for simp, eq in zip(hull.simplices, hull.equations):
        n = eq[:3]
        a, b, c = [remap[i] for i in simp]
        if np.dot(np.cross(V[b] - V[a], V[c] - V[a]), n) < 0: b, c = c, b
        for k in (a, b, c): vn[k] += n
        if n[1] < -0.5 or n[1] > 0.93: continue              # дно и потолок оболочки не нужны
        tris.append([a, b, c])
    # внутрь: каждая точка — по своей нормали, только по горизонтали
    vn[:, 1] = 0; ln = np.linalg.norm(vn, axis=1, keepdims=True); vn = np.where(ln > 1e-6, vn / np.maximum(ln, 1e-6), 0)
    V = V - vn * float(opts.get('inset', 0.022))
    tris = np.array(tris); used = np.unique(tris); V = V[used]; tris = np.searchsorted(used, tris)
    return V, tris


def cabin_height(P, IDX, belt, L0, L1, W, step=0.025):
    """Салон сверху: для каждой клетки (x, z) — высота самой верхней поверхности ниже пояса (сиденья, пол, панель)."""
    nx, nz = int(W / step) + 1, int((L1 - L0) / step) + 1
    hm = np.full((nz, nx), -1.0, np.float32)
    x0 = -W / 2
    tri = P[IDX]; keep = tri[:, :, 1].min(1) < belt
    for a, b, c in tri[keep]:
        e1, e2 = b - a, c - a
        n = max(2, int(max(np.abs(e1[[0, 2]]).max(), np.abs(e2[[0, 2]]).max()) / (step * 0.6)) + 1)
        u, v = np.meshgrid(np.linspace(0, 1, n), np.linspace(0, 1, n)); q = (u + v) <= 1.0
        pts = a + u[q][:, None] * e1 + v[q][:, None] * e2
        pts = pts[pts[:, 1] <= belt]
        if not len(pts): continue
        ix = np.clip(((pts[:, 0] - x0) / step).astype(int), 0, nx - 1); iz = np.clip(((pts[:, 2] - L0) / step).astype(int), 0, nz - 1)
        np.maximum.at(hm, (iz, ix), pts[:, 1])
    return hm, x0, step


def seats_of(P, IDX, belt, roof, L0, L1, W, hood_z0, show=False):
    """Сиденья в салоне модели: подушки — ровные площадки высотой между полом и поясом. → ряды [[z подушки, высота], …] от переднего,
    x водителя (левый руль: +X) и место руля."""
    hm, x0, st = cabin_height(P, IDX, belt, L0, L1, W)
    rows = []
    prof = {}
    for sx in (0.36, -0.36):
        ix = int((sx - x0) / st); col = hm[:, max(0, ix - 3): ix + 4]
        h = np.where(col > 0, col, np.nan); h = np.nanmedian(h, axis=1)  # высота вдоль машины на этой полосе
        prof[sx] = h
    h = np.nanmean(np.stack([prof[0.36], prof[-0.36]]), 0)
    zs = L0 + (np.arange(len(h)) + 0.5) * st
    if show: print('   салон (высота вдоль машины, от носа к хвосту, шаг 5 см, дм):', ' '.join('--' if not np.isfinite(v) else '%02d' % int(round(v * 10)) for v in h[::-1][::2]))
    # подушка: участок длиной от 25 см, где высота почти не меняется и лежит ниже пояса на 25–60 см
    lo, hi = belt - 0.52, belt - 0.2
    i = len(h) - 1; zmax = hood_z0 + 0.1
    while i > 0:
        if np.isfinite(h[i]) and lo < h[i] < hi and zs[i] < zmax:
            j = i
            while j > 0 and np.isfinite(h[j - 1]) and abs(h[j - 1] - h[i]) < 0.06: j -= 1
            hh = float(np.nanmedian(h[j:i + 1]))
            if (i - j) * st >= 0.25 and (not rows or abs(hh - rows[0][1]) < 0.13):
                rows.append([round(float(zs[(i + j) // 2]), 3), round(hh, 3)]); i = j - int(0.35 / st); continue
        i -= 1
    return rows[:3], prof


def paint_of(rgb):
    """Главный насыщенный цвет текстуры — краска кузова: [тон в градусах, насыщенность, яркость]."""
    a = rgb.reshape(-1, 3).astype(np.float32) / 255
    mx, mn = a.max(1), a.min(1); d = mx - mn
    sat = d / np.maximum(mx, 1e-3)
    dd = np.maximum(d, 1e-6)
    h = np.where(mx == a[:, 0], ((a[:, 1] - a[:, 2]) / dd) % 6, np.where(mx == a[:, 1], (a[:, 2] - a[:, 0]) / dd + 2, (a[:, 0] - a[:, 1]) / dd + 4)) * 60
    q = (sat > 0.45) & (mx > 0.25)
    hist = np.bincount((h[q] // 4).astype(int) % 90, minlength=90)
    peak = float(hist.argmax() * 4 + 2)
    sel = q & (np.abs((h - peak + 180) % 360 - 180) < 14)
    return [round(float(np.median(h[sel])), 1), round(float(np.median(sat[sel])), 3), round(float(np.median(mx[sel])), 3)]


def build(m, spec):
    mid = m['id']; src = os.path.join(RAW, mid + '.glb')
    P, N, UV, IDX, img = read_glb(src)
    assert img is not None, 'в файле нет текстуры цвета'
    tex0 = np.asarray(img.convert('RGB'))
    kind = m['kind']; L0, L1, W = KIND[kind]
    # ось длины и где нос
    ext = P.max(0) - P.min(0)
    ax = 0 if ext[0] > ext[2] else 2
    front = m.get('front')
    if not front:
        # сзади красные фонари: считаем красные вершины у обоих концов
        col = sample(tex0, UV); red = (col[:, 0] > 0.5) & (col[:, 1] < 0.3) & (col[:, 2] < 0.3)
        t = (P[:, ax] - P[:, ax].min()) / ext[ax]
        lo, hi = red[t < 0.05].sum(), red[t > 0.95].sum()
        front = ('+' if lo >= hi else '-') + 'xz'[ax // 2]
        print(f'  нос: {front} (красных вершин у концов: {lo} и {hi})')
    ang = {'+z': 0.0, '-z': np.pi, '+x': -np.pi / 2, '-x': np.pi / 2}[front]
    c, s = np.cos(ang), np.sin(ang)
    R = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
    P = P @ R.T; N = N @ R.T
    # масштаб по длине, колёса на землю, середина по ширине
    k = (L1 - L0) / (P[:, 2].max() - P[:, 2].min())
    P *= k
    P[:, 1] -= np.percentile(P[:, 1], 0.15)
    H = float(P[:, 1].max())
    bodyq = P[:, 1] < H * 0.5
    xs = P[bodyq, 0]; P[:, 0] -= (np.percentile(xs, 0.3) + np.percentile(xs, 99.7)) / 2
    xs = P[bodyq, 0]; Wm = float(np.percentile(xs, 99.7) - np.percentile(xs, 0.3))
    fit = float(np.clip(W / Wm, 0.93, 1.07)) if m.get('fitW', True) else 1.0
    P[:, 0] *= fit
    N[:, 0] /= fit; N /= np.maximum(np.linalg.norm(N, axis=1, keepdims=True), 1e-9)
    P[:, 2] += L0 - P[:, 2].min()
    wheels, wr, pieces = wheels_of(P, N, IDX, Wm * fit / 2)
    # капот: высота и где начинается стекло
    midq = np.abs(P[:, 0]) < 0.35
    hoodY = float(np.percentile(P[midq & (P[:, 2] > L1 - 1.0) & (P[:, 2] < L1 - 0.45), 1], 98))
    zf = L1 - 0.5
    for z in np.arange(L1 - 0.5, 0.0, -0.05):
        sl = midq & (np.abs(P[:, 2] - z) < 0.05)
        if sl.sum() and P[sl, 1].max() > hoodY + 0.1: zf = float(z + 0.05); break
    # текстура
    T = int(m.get('tex', spec.get('groupDefaults', {}).get(m['group'], {}).get('tex', 1024)))
    rgb = np.asarray(img.convert('RGB').resize((T, T), Image.LANCZOS)).copy()
    glow = np.zeros((T, T), np.uint8)
    rules = m.get('glow', [])
    if not rules and m['group'] == 'traffic':
        # синяя краска не путается с лампами: фары и поворотники — светлое и тёплое спереди, фонари — красное сзади
        rules = [{'z': [L1 - 0.35, 9], 'y': [0.35, 1.25], 'face': 'front', 'lum': 0.58, 'warm': 0.08, 'k': 1.0}, {'z': [-9, L0 + 0.35], 'y': [0.35, 1.35], 'face': 'back', 'hot': True, 'k': 0.85}]
    if rules:
        # где на текстуре какая точка машины: только для треугольников возле ламп
        cen = P[IDX].mean(1); fn = N[IDX].mean(1)
        near = np.zeros(len(IDX), bool)
        for g in rules:
            ax_, y_, z_ = g.get('ax', [0, 9]), g.get('y', [0, 9]), g.get('z', [-9, 9])
            q = (np.abs(cen[:, 0]) > ax_[0] - 0.12) & (np.abs(cen[:, 0]) < ax_[1] + 0.12) & (cen[:, 1] > y_[0] - 0.12) & (cen[:, 1] < y_[1] + 0.12) & (cen[:, 2] > z_[0] - 0.12) & (cen[:, 2] < z_[1] + 0.12)
            if g.get('face') == 'front': q &= fn[:, 2] > 0.15
            if g.get('face') == 'back': q &= fn[:, 2] < -0.15
            near |= q
        pm = np.zeros((T, T, 3), np.float32); hit = np.zeros((T, T), bool)
        for tri in IDX[near]: raster(pm, hit, UV[tri] % 1.0 * T, P[tri])
        r, gg, b = [rgb[:, :, i].astype(np.float32) / 255 for i in range(3)]
        lum = 0.3 * r + 0.59 * gg + 0.11 * b; mx = np.maximum(np.maximum(r, gg), b); sat = (mx - np.minimum(np.minimum(r, gg), b)) / np.maximum(mx, 1e-3)
        for g in rules:
            ax_, y_, z_ = g.get('ax', [0, 9]), g.get('y', [0, 9]), g.get('z', [-9, 9])
            ok = hit & (np.abs(pm[:, :, 0]) >= ax_[0]) & (np.abs(pm[:, :, 0]) <= ax_[1]) & (pm[:, :, 1] >= y_[0]) & (pm[:, :, 1] <= y_[1]) & (pm[:, :, 2] >= z_[0]) & (pm[:, :, 2] <= z_[1])
            if 'lum' in g: ok &= lum > g['lum']
            if 'sat' in g: ok &= sat < g['sat']
            if 'warm' in g: ok &= (r - b) > g['warm']
            if g.get('red'): ok &= (r > 0.42) & (gg < r * 0.4) & (b < r * 0.45)
            if g.get('hot'): ok &= (r > 0.5) & (b < r * 0.42) & (gg < r * 0.7)
            glow[ok] = np.maximum(glow[ok], int(round(127 * g.get('k', 1.0))))
        print(f"  лампы: {int((glow > 0).sum())} точек текстуры")
    rgba = np.dstack([rgb, 255 - glow])
    os.makedirs(OUT, exist_ok=True)
    Image.fromarray(rgba, 'RGBA').save(os.path.join(OUT, mid + '.webp'), quality=int(m.get('q', 88)), method=6, exact=True)
    # сетка: квантуем и склеиваем одинаковые вершины
    pmin, pmax = P.min(0), P.max(0)
    qp = np.round((P - pmin) / (pmax - pmin) * 65535).astype(np.uint16)
    quv = np.round(np.clip(np.stack([UV[:, 0] % 1.0, 1.0 - (UV[:, 1] % 1.0)], 1), 0, 1) * 65535).astype(np.uint16)
    qn = np.round(N * 127).astype(np.int8)
    key = np.concatenate([qp.astype(np.int32), quv.astype(np.int32), qn.astype(np.int32)], 1)
    uniq, inv = np.unique(key, axis=0, return_inverse=True)
    idx = inv.reshape(-1)[IDX]
    good = (idx[:, 0] != idx[:, 1]) & (idx[:, 1] != idx[:, 2]) & (idx[:, 0] != idx[:, 2])
    # порядок треугольников: сначала кузов, потом колёса-детали по одному — игре хватает номеров первых треугольников колёс
    lab = np.full(len(IDX), -1)
    for k, tri in enumerate(pieces):
        if tri is not None: lab[tri] = k
    lab = lab[good]; idx = idx[good]
    order = np.argsort(lab, kind='stable'); idx = idx[order]; lab = lab[order]
    wheel_tris = [[int(np.flatnonzero(lab == k)[0]), int((lab == k).sum())] if (lab == k).any() else None for k in range(4)]
    nv, ni = len(uniq), idx.size
    wide = nv > 65535
    buf = bytearray(struct.pack('<4sIII6f', b'TXC1', nv, ni, 1 if wide else 0, *pmin, *pmax))
    buf += uniq[:, 0:3].astype('<u2').tobytes() + uniq[:, 3:5].astype('<u2').tobytes() + uniq[:, 5:8].astype(np.int8).tobytes()
    buf += b'\0' * (-len(buf) % 4)
    buf += idx.astype('<u4' if wide else '<u2').tobytes()
    # сетка едет в JSON (двоичные данные в base64): такие файлы раздаёт любой хостинг, включая страницу-артефакт
    mesh_out = {'format': 'TXC1', 'bytes': len(buf), 'data': base64.b64encode(bytes(buf)).decode('ascii')}
    old = os.path.join(OUT, mid + '.bin')
    if os.path.exists(old): os.remove(old)
    tb = os.path.getsize(os.path.join(OUT, mid + '.webp'))
    print(f'  {mid}: {len(idx)} треугольников, {nv} вершин, сетка {len(buf) // 1024} КБ, текстура {T}px {tb // 1024} КБ; ширина {Wm:.2f}→{Wm * fit:.2f} (кузов игры {W}), высота {H:.2f}, колесо r={wr}, оси {wheels[2][2]} и {wheels[0][2]}')
    meta = {'id': mid, 'group': m['group'], 'kind': kind, 'tris': int(len(idx)), 'verts': int(nv), 'bin': len(buf), 'tex': T, 'webp': tb,
            'L0': round(float(P[:, 2].min()), 3), 'L1': round(float(P[:, 2].max()), 3), 'W': round(Wm * fit, 3), 'H': round(H, 3),
            'wheels': wheels, 'wr': wr, 'wheelTris': wheel_tris, 'hood': {'y': round(hoodY, 3), 'z0': round(zf, 3), 'z1': round(L1 - 0.14, 3)}}
    if m['group'] == 'traffic': meta['paint'] = paint_of(rgb); print('  краска:', meta['paint'])
    glass3d = None
    gb = glass_band(P, N, UV, IDX, img, hoodY, H, L0, L1, m.get('glass', {})) if m.get('glass', {}) is not False else None
    if gb:
        rows, _ = seats_of(P, IDX, gb['y'][0], gb['y'][1], L0, L1, Wm * fit, zf, show='--cabin' in sys.argv)
        print('  сиденья (z, высота подушки):', rows)
        if rows: meta['seats3d'] = rows
        gs = glass_shell(P, gb, Wm * fit, m.get('glass', {}))
        if gs:
            gb['tris'] = int(len(gs[1])); glass3d = {'p': [round(float(v), 3) for v in gs[0].reshape(-1)], 'i': [int(v) for v in gs[1].reshape(-1)]}
            print(f"  стёкла-оболочка: {len(gs[0])} точек, {len(gs[1])} треугольников")
    if gb: meta['glass'] = gb; print('  стёкла:', gb)
    else: print('  стёкла: не найдены')
    if m.get('seats3d') and not meta.get('seats3d'): meta['seats3d'] = m['seats3d']  # сиденья не нашлись по модели — заданы руками в art/models.json
    for k2 in ('car', 'name', 'seats', 'sign', 'parts'):
        if k2 in m: meta[k2] = m[k2]
    if rules: meta['glow'] = True
    if glass3d: mesh_out['glass'] = glass3d
    json.dump(mesh_out, open(os.path.join(OUT, mid + '.mesh.json'), 'w'))
    return meta


def main():
    spec = json.load(open(os.path.join(ROOT, 'art', 'models.json'), encoding='utf8'))
    want = [a for a in sys.argv[1:] if not a.startswith('-')]
    mpath = os.path.join(OUT, 'manifest.json')
    man = json.load(open(mpath, encoding='utf8')) if os.path.exists(mpath) else {'models': {}}
    for m in spec['models']:
        if m['group'] not in ('taxi', 'traffic') or (want and m['id'] not in want): continue  # здания и предметы собирает tools/props.py
        if not os.path.exists(os.path.join(RAW, m['id'] + '.glb')):
            print(f"  {m['id']}: сырого файла нет — пропуск"); continue
        man['models'][m['id']] = build(m, spec)
    order = [m['id'] for m in spec['models']]
    man['models'] = {k: man['models'][k] for k in order if k in man['models']}
    json.dump(man, open(mpath, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print('манифест:', os.path.relpath(mpath, ROOT), '—', len(man['models']), 'моделей')


if __name__ == '__main__':
    main()
