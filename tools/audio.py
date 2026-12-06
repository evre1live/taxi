#!/usr/bin/env python3
"""Звуки и музыка из ElevenLabs → файлы для игры.

    python3 tools/audio.py split     склейки из art/audio/in разрезать на записи (art/audio/raw) и сверить md5
    python3 tools/audio.py stats     длина, пик и средняя громкость каждой записи
    python3 tools/audio.py build     собрать assets/audio: sfx.mp3, loop-*.mp3, music-*.mp3 и manifest.json
    python3 tools/audio.py fake      записи-заглушки для проверок (тон и шум вместо настоящих звуков)

Список звуков, номера записей на холсте ElevenLabs и настройки обработки — art/audio/sounds.json.
Нужны numpy и ffmpeg с libmp3lame.
"""
import hashlib, json, os, shutil, subprocess, sys
import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
A = os.path.join(ROOT, 'art', 'audio')
OUT = os.path.join(ROOT, 'assets', 'audio')
SR = 44100
db = lambda x: 20 * np.log10(max(float(x), 1e-9))
amp = lambda d: 10 ** (d / 20)


def decode(path, ch=1):
    """Запись целиком: float32, (отсчёты, каналы), 44,1 кГц."""
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', path, '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-'], capture_output=True, check=True)
    return np.frombuffer(r.stdout, np.float32).reshape(-1, ch).copy()


def encode(x, path, kbps, extra=()):
    ch = x.shape[1]
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', str(ch), '-ar', str(SR), '-i', '-', *extra, '-c:a', 'libmp3lame', '-b:a', f'{kbps}k', '-ac', str(ch), path],
                   input=np.clip(x, -1, 1).astype(np.float32).tobytes(), check=True)
    return os.path.getsize(path)


def raw_dir(): return os.path.join(A, 'raw-fake' if '--fake' in sys.argv else 'raw')
def takes(name): return sorted(f for f in os.listdir(raw_dir()) if f.rsplit('-', 1)[0] == name and f.endswith('.mp3'))


def split():
    """Склейки узнаются по содержимому, а не по имени: телефон при скачивании может назвать файл как угодно."""
    idx = json.load(open(os.path.join(A, 'raw-index.json'), encoding='utf8'))
    src_dir = os.path.join(A, 'in')
    os.makedirs(os.path.join(A, 'raw'), exist_ok=True)
    have = {}
    for f in sorted(os.listdir(src_dir)) if os.path.isdir(src_dir) else []:
        data = open(os.path.join(src_dir, f), 'rb').read()
        have[hashlib.md5(data).hexdigest()] = (f, data)
    bad = 0
    for key, b in idx['bundles'].items():
        hit = have.get(b['md5'])
        if not hit:
            same = [f for f, d in have.values() if len(d) == b['bytes']]
            print(f"  {b['file']}: нет файла с такой суммой" + (f" (по размеру похож {same[0]}, но содержимое другое)" if same else '')); bad += 1; continue
        f, data = hit
        print(f"  {b['file']}: {len(data)} байт, сумма сошлась" + ('' if f == b['file'] else f' (файл назван {f})'))
        off = 0
        for p in b['parts']:
            part = data[off: off + p['bytes']]; off += p['bytes']
            if hashlib.md5(part).hexdigest() != p['md5']: bad += 1; print('    НЕ СОШЛАСЬ сумма:', p['name'])
            open(os.path.join(A, 'raw', p['name']), 'wb').write(part)
    print('готово' if not bad else f'ошибок: {bad}')
    return bad


def active(m, rel_db, floor_db=-60.0):
    """Границы звучащей части моно-сигнала: (начало, конец) в отсчётах."""
    w = max(1, SR // 500)
    n = len(m) // w
    env = np.abs(m[: n * w]).reshape(n, w).max(1)
    th = max(env.max() * amp(rel_db), amp(floor_db))
    on = np.nonzero(env > th)[0]
    if not len(on): return 0, len(m)
    return int(on[0] * w), int(min(len(m), (on[-1] + 1) * w))


def stats():
    d = raw_dir()
    for f in sorted(os.listdir(d)):
        if not f.endswith('.mp3'): continue
        x = decode(os.path.join(d, f), 1)[:, 0]
        a, b = active(x, -40)
        seg = x[a:b] if b > a else x
        spec = np.abs(np.fft.rfft(seg * np.hanning(len(seg)))) if len(seg) > 64 else np.ones(2)
        fr = np.fft.rfftfreq(len(seg), 1 / SR) if len(seg) > 64 else np.ones(2)
        cen = float((spec * fr).sum() / max(spec.sum(), 1e-9))
        print(f"{f:22s} {len(x) / SR:6.2f} с  звучит {a / SR:5.2f}–{b / SR:5.2f}  пик {db(np.abs(x).max()):6.1f}  средн. {db(np.sqrt((seg ** 2).mean())):6.1f}  центр спектра {cen:6.0f} Гц")


def fade(x, n_in, n_out):
    x = x.copy()
    if n_in > 0: x[:n_in] *= np.linspace(0, 1, n_in)[:, None]
    if n_out > 0: x[-n_out:] *= np.linspace(1, 0, n_out)[:, None]
    return x


def build():
    cfg = json.load(open(os.path.join(A, 'sounds.json'), encoding='utf8'))
    os.makedirs(OUT, exist_ok=True)
    man = {'sync': 0.05, 'sfx': {}, 'loops': {}, 'music': {}}
    if '--fake' in sys.argv: man['fake'] = True
    # ---- короткие звуки: одна дорожка, в начале — щелчок-метка для сверки смещения после раскодирования
    gap = int(0.16 * SR)
    track = [np.zeros((int(0.3 * SR), 1), np.float32)]
    n0 = int(man['sync'] * SR); mk = np.arange(-22, 23)
    track[0][n0 - 22: n0 + 23, 0] = 0.9 * np.cos(2 * np.pi * 4000 * mk / SR) * np.hanning(45)  # метка: 1 мс тона, пик ровно в отметке
    pos = len(track[0])
    for s in cfg['sfx']:
        files = takes(s['name'])
        use = s.get('use')
        var = []
        for f in files:
            k = int(f.rsplit('-', 1)[1].split('.')[0])
            if use and k not in use: continue
            x = decode(os.path.join(raw_dir(), f), 1)
            pk = np.abs(x).max()
            if not use and db(pk) < -30: print(f"  {f}: почти тишина (пик {db(pk):.1f} дБ) — не берём"); continue
            a, b = active(x[:, 0], s.get('trim', -42))
            a = max(0, a - int(0.004 * SR)); b = min(len(x), b + int(s.get('tail', 0.05) * SR))
            if s.get('maxDur'): b = min(b, a + int(s['maxDur'] * SR))
            x = fade(x[a:b], int(0.002 * SR), int(s.get('fade', 0.03) * SR))
            x *= amp(s.get('peak', -2.0)) / max(np.abs(x).max(), 1e-6)
            track.append(x); track.append(np.zeros((gap, 1), np.float32))
            var.append([round(pos / SR, 4), round(len(x) / SR, 4)]); pos += len(x) + gap
        if var: man['sfx'][s['name']] = var
        else: print(f"  {s['name']}: нет записей")
    tr = np.concatenate(track)
    n = encode(tr, os.path.join(OUT, 'sfx.mp3'), 128)
    print(f"  sfx.mp3: {len(man['sfx'])} звуков, {sum(len(v) for v in man['sfx'].values())} записей, {len(tr) / SR:.1f} с, {n // 1024} КБ")
    # ---- петли: шов с перекрёстным затуханием, по краям запас из другого конца петли
    pad = int(0.25 * SR)
    for s in cfg['loops']:
        files = takes(s['name'])
        if not files: print(f"  {s['name']}: нет записи"); continue
        ch = s.get('ch', 2)
        x = decode(os.path.join(raw_dir(), files[(s.get('use') or [1])[0] - 1]), ch)
        nom = int(round(s['sec'] * SR))
        if len(x) > nom: x = x[:nom]
        jump = float(np.abs(x[0] - x[-1]).max() / max(np.abs(np.diff(x, axis=0)).mean(), 1e-9))
        xf = int(s.get('xfade', 0.04) * SR)
        y = x[xf:].copy(); t = np.linspace(0, np.pi / 2, xf)[:, None]
        y[-xf:] = y[-xf:] * np.cos(t) + x[:xf] * np.sin(t)
        y *= amp(s.get('rms', -22.0)) / max(np.sqrt((y ** 2).mean()), 1e-6)
        pk = np.abs(y).max()
        if pk > 0.95: y *= 0.95 / pk
        z = np.concatenate([y[-pad:], y, y[:pad]])
        n = encode(z, os.path.join(OUT, f"loop-{s['name']}.mp3"), s.get('kbps', 128 if ch == 2 else 96))
        man['loops'][s['name']] = {'file': f"loop-{s['name']}.mp3", 'start': round(pad / SR, 4), 'end': round((pad + len(y)) / SR, 4)}
        print(f"  loop-{s['name']}.mp3: {len(y) / SR:.2f} с, шов до склейки {jump:.1f}, пик {db(np.abs(y).max()):.1f} дБ, {n // 1024} КБ")
    # ---- музыка: запись кладётся как есть, без второго сжатия; игра сама пропускает тишину в начале,
    #      выравнивает громкость (gain) и плавно уводит звук перед концом (end)
    for s in cfg['music']:
        files = takes(s['name'])
        if not files: print(f"  {s['name']}: нет записи"); continue
        src = os.path.join(raw_dir(), files[(s.get('use') or [1])[0] - 1])
        x = decode(src, 2); m = x.mean(1)
        a, b = active(m, -50)
        if s.get('end'): b = min(b, int(s['end'] * SR))
        rms = db(np.sqrt((x[a:b] ** 2).mean()))
        gain = float(np.clip(amp(s.get('rms', -17.0) - rms), 0.4, 2.0))
        f = f"music-{s['name']}.mp3"
        shutil.copyfile(src, os.path.join(OUT, f)); n = os.path.getsize(os.path.join(OUT, f))
        man['music'][s['name']] = {'file': f, 'dur': round(len(x) / SR, 2), 'start': round(max(0, a / SR - 0.02), 2), 'end': round(min(len(x), b + int(0.25 * SR)) / SR, 2), 'gain': round(gain, 3)}
        print(f"  {f}: {len(x) / SR:.1f} с, звучит {a / SR:.2f}–{b / SR:.2f}, средн. {rms:.1f} дБ → усиление {gain:.2f}, {n // 1024} КБ")
    json.dump(man, open(os.path.join(OUT, 'manifest.json'), 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    tot = sum(os.path.getsize(os.path.join(OUT, f)) for f in os.listdir(OUT) if f.endswith('.mp3'))
    print(f"манифест: assets/audio/manifest.json; всего {tot / 1e6:.2f} МБ")


def fake():
    """Заглушки той же длины, что настоящие записи: тон своей высоты у каждого звука."""
    cfg = json.load(open(os.path.join(A, 'sounds.json'), encoding='utf8'))
    d = os.path.join(A, 'raw-fake'); os.makedirs(d, exist_ok=True)
    k = 0
    for grp in ('sfx', 'loops', 'music'):
        for s in cfg[grp]:
            for t in range(1, s.get('takes', 1) + 1):
                n = int(s['sec'] * SR); tt = np.arange(n) / SR; f0 = 220 * 2 ** ((k % 24) / 12); k += 1
                x = 0.5 * np.sin(2 * np.pi * f0 * tt)
                if grp == 'sfx': x *= np.exp(-tt * 6); x[: int(0.05 * SR)] = 0
                x = np.stack([x, x], 1).astype(np.float32)
                encode(x, os.path.join(d, f"{s['name']}-{t}.mp3"), 96)
    print('заглушки:', len(os.listdir(d)), 'файлов в art/audio/raw-fake')


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'split': sys.exit(1 if split() else 0)
    elif cmd == 'stats': stats()
    elif cmd == 'build': build()
    elif cmd == 'fake': fake()
    else: print(__doc__)
