#!/usr/bin/env python3
"""Виды машины с линейкой — чтобы настраивать лампы, двери, багажник и табличку по координатам модели.

    python3 tools/carview.py <id> [файл.png] [--mask] [--scale 260]

Читает готовую модель игры (assets/models/<id>.mesh.json и .webp) и рисует пять видов без перспективы: слева (+X), справа,
спереди (+Z), сзади и сверху. Сетка — через 0,5 м, деления по краям — через 0,1 м; координаты те же, что в art/models.json.
Поверх — то, что уже записано для модели: лампы (glow), двери и багажник (parts), полоса стёкол, колёса, табличка (paintKeep).
--mask: лампы из альфа-канала текстуры подсвечены розовым, «не красить» (стёкла, табличка) — голубым.
Нужны numpy и Pillow.
"""
import base64, json, os, struct, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'assets', 'models')


def load(mid):
    j = json.load(open(os.path.join(OUT, mid + '.mesh.json')))
    buf = base64.b64decode(j['data'])
    magic, nv, ni, wide, *bb = struct.unpack_from('<4sIII6f', buf, 0)
    assert magic == b'TXC1'
    pmin, pmax = np.array(bb[:3]), np.array(bb[3:])
    o = struct.calcsize('<4sIII6f')
    qp = np.frombuffer(buf, '<u2', nv * 3, o).reshape(nv, 3); o += nv * 6
    quv = np.frombuffer(buf, '<u2', nv * 2, o).reshape(nv, 2); o += nv * 4
    qn = np.frombuffer(buf, np.int8, nv * 3, o).reshape(nv, 3); o += nv * 3
    o += -o % 4
    idx = np.frombuffer(buf, '<u4' if wide else '<u2', ni, o).reshape(-1, 3).astype(np.int64)
    P = qp / 65535.0 * (pmax - pmin) + pmin
    UV = quv / 65535.0
    N = qn / 127.0
    img = Image.open(os.path.join(OUT, mid + ('.n.webp' if '--normals' in sys.argv else '.webp'))).convert('RGBA')   # --normals: вместо цвета — карта нормалей (виден мелкий рельеф)
    return P, N, UV, idx, np.asarray(img)


def view(P, N, UV, IDX, tex, right, up, back, S, box, mask=False):
    """Вид без перспективы: right, up — оси экрана, back — направление от камеры. → картинка и функция «точка модели → экран»."""
    (u0, u1), (v0, v1) = box
    W, H = int((u1 - u0) * S) + 1, int((v1 - v0) * S) + 1
    tri = P[IDX]
    fn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]); ar = np.linalg.norm(fn, axis=1); fn /= np.maximum(ar[:, None], 1e-12)
    vis = fn @ back < -0.02
    tri, tuv, fnv = tri[vis], UV[IDX[vis]], fn[vis]
    sc = np.stack([tri @ right, tri @ up], -1); e1, e2 = sc[:, 1] - sc[:, 0], sc[:, 2] - sc[:, 0]
    a2 = np.abs(e1[:, 0] * e2[:, 1] - e1[:, 1] * e2[:, 0]) * S * S / 2   # площадь треугольника на экране, в точках
    n = np.clip(np.ceil(a2 * 5).astype(int) + 4, 4, 20000)
    rep = np.repeat(np.arange(len(tri)), n)
    rng = np.random.default_rng(1)
    r1, r2 = rng.random(len(rep)), rng.random(len(rep)); f = r1 + r2 > 1; r1[f], r2[f] = 1 - r1[f], 1 - r2[f]
    w = np.stack([1 - r1 - r2, r1, r2], 1)
    pts = (tri[rep] * w[:, :, None]).sum(1); uv = (tuv[rep] * w[:, :, None]).sum(1)
    px = ((pts @ right - u0) * S).astype(int); py = ((v1 - pts @ up) * S).astype(int); dep = pts @ back
    ok = (px >= 0) & (px < W) & (py >= 0) & (py < H)
    px, py, dep, uv, rep = px[ok], py[ok], dep[ok], uv[ok], rep[ok]
    th, tw = tex.shape[:2]
    tc = tex[np.clip(((1 - uv[:, 1]) * th).astype(int), 0, th - 1), np.clip((uv[:, 0] * tw).astype(int), 0, tw - 1)].astype(np.float32)  # v в файле игры перевёрнут
    col = tc[:, :3]
    light = np.array([0.35, 0.8, 0.5]); light /= np.linalg.norm(light)
    sh = 0.62 + 0.38 * np.clip(fnv[rep] @ (light - back * 0.6), 0, 1)
    col = col * sh[:, None]
    if mask:
        a = tc[:, 3]
        lamp = a < 200; keep = (a >= 200) & (a < 253)
        col[lamp] = col[lamp] * 0.35 + np.array([255, 40, 200]) * 0.65
        col[keep] = col[keep] * 0.45 + np.array([40, 200, 255]) * 0.55
    order = np.argsort(-dep, kind='stable')  # дальние раньше — ближние пишутся поверх
    im = np.full((H, W, 3), 236, np.float32); done = np.zeros((H, W), bool)
    im[py[order], px[order]] = col[order]; done[py, px] = True
    # дырочки между точками: пустая точка, у которой закрашено больше половины соседей, берёт их средний цвет
    for _ in range(2):
        acc = np.zeros_like(im); cnt = np.zeros((H, W), np.float32)
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dy or dx:
                    sh_ = np.roll(np.roll(done, dy, 0), dx, 1); acc += np.roll(np.roll(im, dy, 0), dx, 1) * sh_[..., None]; cnt += sh_
        fill = ~done & (cnt >= 5)
        im[fill] = acc[fill] / cnt[fill][:, None]; done |= fill
    to = lambda p: ((np.dot(p, right) - u0) * S, (v1 - np.dot(p, up)) * S)
    return Image.fromarray(np.clip(im, 0, 255).astype(np.uint8)), to


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    mid = args[0]; out = args[1] if len(args) > 1 else f'{mid}-view.png'
    mask = '--mask' in sys.argv; clean = '--clean' in sys.argv
    S = int(sys.argv[sys.argv.index('--scale') + 1]) if '--scale' in sys.argv else 260
    P, N, UV, IDX, tex = load(mid)
    man = json.load(open(os.path.join(OUT, 'manifest.json'), encoding='utf8'))['models'].get(mid, {})
    spec = json.load(open(os.path.join(ROOT, 'art', 'models.json'), encoding='utf8'))
    m = next((x for x in spec['models'] if x['id'] == mid), {})
    font = ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf', 12)
    L0, L1, hw, Hh = P[:, 2].min() - 0.15, P[:, 2].max() + 0.15, np.abs(P[:, 0]).max() + 0.15, P[:, 1].max() + 0.15
    X, Y, Z = np.eye(3)
    views = [('слева (+X)', -Z, Y, -X, ((-L1, -L0), (-0.05, Hh)), ('−z', 'y'), lambda u: -u),
             ('справа (−X)', Z, Y, X, ((L0, L1), (-0.05, Hh)), ('z', 'y'), lambda u: u),
             ('спереди (+Z)', X, Y, -Z, ((-hw, hw), (-0.05, Hh)), ('x', 'y'), lambda u: u),
             ('сзади (−Z)', -X, Y, Z, ((-hw, hw), (-0.05, Hh)), ('−x', 'y'), lambda u: -u),
             ('сверху', Z, X, -Y, ((L0, L1), (-hw, hw)), ('z', 'x'), lambda u: u)]
    ims = []
    for name, r, u, b, box, names, _ in views:
        im, to = view(P, N, UV, IDX, tex, r, u, b, S, box, mask)
        # подписи на линейке — в координатах модели (у вида слева ось z идёт справа налево)
        (u0, u1), (v0, v1) = box
        if clean: ims.append(im); continue
        d = ImageDraw.Draw(im)
        W, H = im.size
        sgn = -1 if names[0].startswith('−') else 1
        for k in range(int(np.floor(u0 * 10)), int(np.ceil(u1 * 10)) + 1):
            x = (k / 10 - u0) * S
            if k % 5 == 0:
                d.line([(x, 0), (x, H)], fill=(120, 120, 140), width=1)
                d.text((x + 3, 2), f'{names[0][-1]} {sgn * k / 10:+.1f}', fill=(30, 30, 60), font=font)
            else: d.line([(x, 0), (x, 7)], fill=(90, 90, 110)); d.line([(x, H - 7), (x, H)], fill=(90, 90, 110))
        for k in range(int(np.floor(v0 * 10)), int(np.ceil(v1 * 10)) + 1):
            y = (v1 - k / 10) * S
            if k % 5 == 0:
                d.line([(0, y), (W, y)], fill=(120, 120, 140), width=1)
                d.text((3, y + 2), f'{names[1]} {k / 10:+.1f}', fill=(30, 30, 60), font=font)
            else: d.line([(0, y), (7, y)], fill=(90, 90, 110)); d.line([(W - 7, y), (W, y)], fill=(90, 90, 110))
        d.text((W - 150, H - 18), name, fill=(20, 20, 20), font=font)
        rect = lambda a, c, col, wd=2: d.rectangle([min(to(a)[0], to(c)[0]), min(to(a)[1], to(c)[1]), max(to(a)[0], to(c)[0]), max(to(a)[1], to(c)[1])], outline=col, width=wd)
        side = name.startswith('слева') or name.startswith('справа'); sx = 1 if name.startswith('слева') else -1
        fr = name.startswith('спереди') or name.startswith('сзади')
        top = name == 'сверху'
        # лампы
        for g in m.get('glow', []):
            ax_, y_, z_ = g.get('ax', [0, hw]), g.get('y', [0, Hh]), g.get('z', [L0, L1])
            z_ = [max(z_[0], L0), min(z_[1], L1)]; y_ = [y_[0], min(y_[1], Hh)]; ax_ = [ax_[0], min(ax_[1], hw)]
            col = (255, 0, 160)
            if side: rect((sx * hw, y_[0], z_[0]), (sx * hw, y_[1], z_[1]), col)
            if fr and ((g.get('face') == 'front') == name.startswith('спереди') or 'face' not in g):
                for s2 in (1, -1): rect((s2 * ax_[0], y_[0], 0), (s2 * ax_[1], y_[1], 0), col)
            if top:
                for s2 in (1, -1): rect((s2 * ax_[0], 0, z_[0]), (s2 * ax_[1], 0, z_[1]), col, 1)
        pr = m.get('parts') or {}
        if 'door' in pr:
            dd = pr['door']
            if side: rect((sx * hw, dd['y'][0], dd['z'][0]), (sx * hw, dd['y'][1], dd['z'][1]), (0, 120, 255))
            if top:
                for s2 in (1, -1): rect((s2 * (hw - 0.15 - dd['in']), 0, dd['z'][0]), (s2 * (hw - 0.15), 0, dd['z'][1]), (0, 120, 255), 1)
        if 'lid' in pr:
            l = pr['lid']
            if side:
                rect((sx * hw, l['y'][0], l['z'][0]), (sx * hw, l['y'][1], l['z'][1]), (0, 170, 60))
                hx, hy = to((sx * hw, l['hinge'][0], l['hinge'][1])); d.ellipse([hx - 4, hy - 4, hx + 4, hy + 4], outline=(0, 170, 60), width=2)
            if top or name.startswith('сзади'): rect((-l['ax'], l['y'][0], l['z'][0]), (l['ax'], l['y'][1], l['z'][1]), (0, 170, 60))
        gb = man.get('glass')
        if gb and side:
            rect((sx * hw, gb['y'][0], gb['z'][0]), (sx * hw, gb['y'][1], gb['z'][1]), (0, 200, 220), 1)
        for wv in man.get('wheels', []):
            if side and wv[0] * sx > 0:
                cx, cy = to((wv[0], wv[1], wv[2])); r = wv[3] * S
                d.ellipse([cx - r, cy - r, cx + r, cy + r], outline=(255, 140, 0), width=1)
        kb = m.get('paintKeep')
        if kb:
            if side: rect((sx * hw, kb[3], kb[1]), (sx * hw, Hh, kb[2]), (150, 0, 255))
            if top: rect((-kb[0], 0, kb[1]), (kb[0], 0, kb[2]), (150, 0, 255))
        for s3 in man.get('seats3d', []) if side else []:
            cx, cy = to((sx * 0.37, s3[1], s3[0])); d.line([(cx - 14, cy), (cx + 14, cy)], fill=(255, 220, 0), width=3)
        ims.append(im)
    if '--only' in sys.argv:
        k = ['left', 'right', 'front', 'back', 'top'].index(sys.argv[sys.argv.index('--only') + 1])
        ims[k].save(out); print(out, ims[k].size); return
    Wt = max(ims[0].width + ims[2].width, ims[1].width + ims[3].width, ims[4].width) + 30
    Ht = ims[0].height + ims[1].height + ims[4].height + 30
    sheet = Image.new('RGB', (Wt, Ht), (255, 255, 255))
    sheet.paste(ims[0], (5, 5)); sheet.paste(ims[2], (ims[0].width + 15, 5))
    sheet.paste(ims[1], (5, ims[0].height + 15)); sheet.paste(ims[3], (ims[1].width + 15, ims[0].height + 15))
    sheet.paste(ims[4], (5, ims[0].height + ims[1].height + 25))
    sheet.save(out)
    print(out, sheet.size, f'{len(IDX)} треугольников')


if __name__ == '__main__':
    main()
