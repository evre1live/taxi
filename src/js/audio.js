// Звук: записи из ElevenLabs — короткие звуки одной дорожкой, петли мотора, шин и города, музыка «по радио».
// Пока записи грузятся или если браузер их не прочёл, звучит прежний синтез: мотор, сигналы, касса и музыка из кода.
import MAN from '../../assets/audio/manifest.json';
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const BASE = 'audio/';
// громкость записей относительно друг друга
const VOL = { ui_click: 0.45, ui_deny: 0.5, offer: 0.7, accept: 0.6, cash: 0.7, fanfare: 0.55, upgrade: 0.7, door_open: 0.7, door_close: 0.8, trunk_open: 0.7, trunk_close: 0.8, horn: 0.8, honk: 0.6, crash_light: 0.8, crash_heavy: 0.9, curb: 0.7, hey_man: 0.6, hey_woman: 0.6, splash: 0.9, engine_start: 0.6 };
const FIRST = ['engine_idle', 'engine_run', 'skid', 'amb_day']; // эти петли нужны сразу, остальные догружаются

export class Sound {
  constructor() {
    this.ctx = null; this.mv = 0.45; this.sv = 0.8; this.step = 0; this.next = 0; this.musicOn = true; this.muted = false;
    this.raw = {}; this.bank = null; this.shift = 0; this.L = {}; this.scene = null; this.wantScene = 'menu'; this.nightK = 0; this.track = null; this.recMusic = !!(MAN.music && MAN.music.menu); this.ambNext = 0; this.dayFlip = 0;
  }
  // ---------- записи ----------
  // файлы качаются заранее (пока строится город), раскодируются после первого нажатия, когда браузер разрешит звук
  load() {
    if (this.loading || typeof fetch !== 'function') return; this.loading = true;
    const get = (f) => fetch(BASE + f).then(r => { if (!r.ok) throw new Error(f + ' ' + r.status); return r.arrayBuffer(); }).catch(e => { console.warn('Звук ' + f + ' не загрузился — играет синтез.', e && e.message); return null; });
    this.raw.sfx = get('sfx.mp3');
    for (const k of FIRST) if (MAN.loops[k]) this.raw[k] = get(MAN.loops[k].file);
    // фоны ночи, моря и гаража — следом, чтобы не мешать старту
    Promise.all(Object.values(this.raw)).then(() => { for (const [k, l] of Object.entries(MAN.loops)) if (!this.raw[k]) { this.raw[k] = get(l.file); if (this.ctx) this.decode(k); } });
  }
  decode(k) {
    const c = this.ctx, p = this.raw[k]; if (!c || !p || p.done) return; p.done = true;
    p.then(buf => buf && new Promise((res, rej) => { const r = c.decodeAudioData(buf, res, rej); if (r && r.catch) r.catch(() => {}); })).then(ab => {
      if (!ab) return;
      if (k === 'sfx') { // щелчок-метка в начале дорожки показывает, на сколько раскодировщик сдвинул звук
        const d = ab.getChannelData(0), n = Math.min(d.length, Math.floor(ab.sampleRate * 0.3)); let mi = 0, mv = 0; for (let i = 0; i < n; i++) { const v = Math.abs(d[i]); if (v > mv) { mv = v; mi = i; } }
        this.shift = mv > 0.08 ? mi / ab.sampleRate - MAN.sync : 0; this.syncPeak = mv; this.bank = ab;
        if (this.wantStart != null && c.currentTime - this.wantStart < 2.5) this.one('engine_start'); this.wantStart = null; // «Играть» нажали раньше, чем звук раскодировался
      } else this.startLoop(k, ab);
    }).catch(e => console.warn('Звук ' + k + ' не раскодирован — играет синтез.', e && e.message));
  }
  startLoop(k, ab) {
    const c = this.ctx, l = MAN.loops[k], s = c.createBufferSource(), g = c.createGain(); s.buffer = ab; s.loop = true; s.loopStart = l.start; s.loopEnd = Math.min(l.end, ab.duration - 0.02); g.gain.value = 0; s.connect(g); g.connect(this.sfx); s.start(0, l.start);
    this.L[k] = { s, g };
  }
  // одна запись из дорожки коротких звуков; false — записи нет, нужен синтез
  one(name, vol = 1, rate = 1, pan = 0) {
    const v = this.bank && MAN.sfx[name]; if (!v) return false;
    const c = this.ctx, [o, d] = v[(Math.random() * v.length) | 0], s = c.createBufferSource(), g = c.createGain(); s.buffer = this.bank; s.playbackRate.value = rate; g.gain.value = (VOL[name] || 0.7) * vol; s.connect(g);
    if (pan && c.createStereoPanner) { const sp = c.createStereoPanner(); sp.pan.value = Math.max(-1, Math.min(1, pan)); g.connect(sp); sp.connect(this.sfx); } else g.connect(this.sfx); // звук со стороны — в своё ухо
    s.start(0, Math.max(0, o + this.shift), d);
    return true;
  }
  // фон: город днём и ночью, море рядом, гараж. night 0…1, sea 0…1, place: 'city' | 'garage' | 'shop'
  ambient(night, sea, place) {
    this.nightK = night; const c = this.ctx; if (!c || c.currentTime < this.ambNext) return; this.ambNext = c.currentTime + 0.2;
    const t = c.currentTime, L = this.L, city = place === 'city' ? 1 : 0, set = (k, v) => { if (L[k]) L[k].g.gain.setTargetAtTime(v, t, 0.5); };
    set('amb_day', city * (1 - night) * 0.3); set('amb_night', city * night * 0.32); set('sea', city * sea * 0.4); set('garage', place === 'garage' ? 0.4 : 0);
    if (this.ag) this.ag.gain.setTargetAtTime(L.amb_day || L.sea ? 0 : 0.02, t, 0.5); // синтезированное море — только пока нет записей
  }
  // музыка: в меню, салоне и гараже — своя тема, за рулём — «радио»: дневные темы по очереди, ночью — ночная.
  // Записи играет обычный плеер браузера (файл не держим в памяти целиком), а громкость ведёт общий микшер.
  setScene(scene) {
    this.wantScene = scene; if (!this.ctx || !this.recMusic || scene === this.scene) return; this.scene = scene;
    if (!this.mel) {
      const c = this.ctx, a = this.mel = new Audio(); a.preload = 'auto';
      this.mfade = c.createGain(); this.mfade.gain.value = 0; this.mfade.connect(this.mus);
      try { c.createMediaElementSource(a).connect(this.mfade); } catch (e) { this.recMusic = false; return; }
      a.addEventListener('ended', () => this.nextTrack());
      a.addEventListener('timeupdate', () => this.musicTime());
      a.addEventListener('loadedmetadata', () => { const m = this.tm; if (m && m.start > 0.3 && a.currentTime < m.start) { try { a.currentTime = m.start; } catch (e) { /* начнём с нуля */ } } });
      a.addEventListener('error', () => this.musicError());
      this.nextTrack(); return;
    }
    this.fadeTo(0, 0.12); clearTimeout(this.sw); this.sw = setTimeout(() => this.nextTrack(), 450);
  }
  fadeTo(v, tau) { const g = this.mfade.gain, t = this.ctx.currentTime; g.cancelScheduledValues(t); g.setTargetAtTime(v, t, tau); }
  nextTrack() {
    const a = this.mel; if (!a || !this.recMusic) return; clearTimeout(this.sw);
    let name = 'menu';
    if (this.scene === 'drive') name = this.nightK > 0.5 && MAN.music.radio_night ? 'radio_night' : (this.dayFlip++ % 2 && MAN.music.radio_day_2 ? 'radio_day_2' : 'radio_day_1');
    const m = MAN.music[name] || MAN.music.menu; if (!m) { this.recMusic = false; return; }
    this.track = name; this.tm = m; this.viaBlob = false; this.setSrc(BASE + m.file);
  }
  setSrc(url) {
    const a = this.mel, g = this.mfade.gain, t = this.ctx.currentTime; this.ending = false;
    a.src = url; g.cancelScheduledValues(t); g.setValueAtTime(0.0001, t); g.setTargetAtTime(this.tm.gain || 1, t, 0.25);
    this.playMusic();
  }
  playMusic() { const a = this.mel; if (!a || !this.recMusic || !this.musicOn || this.muted || document.hidden) return; const p = a.play(); if (p && p.catch) p.catch(() => {}); }
  // за секунду с небольшим до конца записи — плавный уход и следующая тема
  musicTime() {
    const a = this.mel, m = this.tm; if (!m || this.ending || !(m.end > 2) || a.currentTime < m.end - 1.3) return;
    this.ending = true; this.fadeTo(0, 0.35); clearTimeout(this.sw); this.sw = setTimeout(() => this.nextTrack(), 1300);
  }
  // плеер не взял файл напрямую (так бывает, если сервер не отдаёт его по частям) — качаем целиком и играем из памяти
  musicError() {
    const m = this.tm; if (!this.recMusic || !m) return;
    if (this.viaBlob || typeof fetch !== 'function') { this.musicOff(); return; }
    this.viaBlob = true; const tok = m;
    fetch(BASE + m.file).then(r => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then(buf => {
      if (this.tm !== tok || !this.recMusic) return;
      if (this.blobUrl) URL.revokeObjectURL(this.blobUrl);
      this.blobUrl = URL.createObjectURL(new Blob([buf], { type: 'audio/mpeg' })); this.setSrc(this.blobUrl);
    }).catch(() => { if (this.tm === tok) this.musicOff(); });
  }
  musicOff() { if (this.recMusic) { this.recMusic = false; console.warn('Музыка не загрузилась — играет музыка из кода.'); } }
  // вкладку свернули — тишина; вернулись или нажали что-нибудь — звук продолжается
  watch() {
    document.addEventListener('visibilitychange', () => {
      const c = this.ctx; if (!c) return;
      if (document.hidden) { if (this.mel) this.mel.pause(); try { const p = c.suspend(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* */ } } else this.wake();
    });
    for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, () => this.wake(), { passive: true, capture: true });
  }
  wake() {
    const c = this.ctx; if (!c || document.hidden) return;
    if (c.state !== 'running') { try { const p = c.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* звук запрещён — играем молча */ } }
    if (this.mel && this.mel.paused && this.mel.currentSrc) this.playMusic();
  }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') { try { const p = this.ctx.resume(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* звук запрещён — играем молча */ } } return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try {
      const c = this.ctx = new AC();
      this.master = c.createDynamicsCompressor(); this.master.threshold.value = -14; this.master.ratio.value = 4; this.master.connect(c.destination);
      this.sfx = c.createGain(); this.sfx.gain.value = this.sv; this.sfx.connect(this.master);
      this.mus = c.createGain(); this.mus.gain.value = this.mv * 0.6; this.mus.connect(this.master);
      // эхо для музыки
      this.delay = c.createDelay(1.5); this.delay.delayTime.value = 0.45; this.fb = c.createGain(); this.fb.gain.value = 0.33; const dl = c.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 2600;
      this.delay.connect(dl); dl.connect(this.fb); this.fb.connect(this.delay); const dw = c.createGain(); dw.gain.value = 0.3; dl.connect(dw); dw.connect(this.mus);
      // шум
      const nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = nb;
      // мотор
      this.eo1 = c.createOscillator(); this.eo1.type = 'sawtooth'; this.eo2 = c.createOscillator(); this.eo2.type = 'square';
      this.ef = c.createBiquadFilter(); this.ef.type = 'lowpass'; this.ef.frequency.value = 500; this.eg = c.createGain(); this.eg.gain.value = 0;
      const g2 = c.createGain(); g2.gain.value = 0.5; this.eo1.connect(this.ef); this.eo2.connect(g2); g2.connect(this.ef); this.ef.connect(this.eg); this.eg.connect(this.sfx);
      this.eo1.frequency.value = 50; this.eo2.frequency.value = 25; this.eo1.start(); this.eo2.start();
      // визг шин
      const ns = c.createBufferSource(); ns.buffer = nb; ns.loop = true; this.sf = c.createBiquadFilter(); this.sf.type = 'bandpass'; this.sf.frequency.value = 1900; this.sf.Q.value = 2.4; this.sg = c.createGain(); this.sg.gain.value = 0;
      ns.connect(this.sf); this.sf.connect(this.sg); this.sg.connect(this.sfx); ns.start();
      // море вдалеке
      const as = c.createBufferSource(); as.buffer = nb; as.loop = true; const af = c.createBiquadFilter(); af.type = 'lowpass'; af.frequency.value = 520; this.ag = c.createGain(); this.ag.gain.value = 0.02;
      const lfo = c.createOscillator(); lfo.frequency.value = 0.13; const lg = c.createGain(); lg.gain.value = 0.012; lfo.connect(lg); lg.connect(this.ag.gain); lfo.start();
      as.connect(af); af.connect(this.ag); this.ag.connect(this.sfx); as.start();
      this.next = c.currentTime + 0.3;
      for (const k of Object.keys(this.raw)) this.decode(k);
      this.setScene(this.wantScene); this.watch();
    } catch (e) { this.ctx = null; }
  }
  setVol(m, s) { this.mv = m; this.sv = s; if (!this.ctx) return; this.sfx.gain.setTargetAtTime(this.muted ? 0 : s, this.ctx.currentTime, 0.05); this.mus.gain.setTargetAtTime(this.muted || !this.musicOn ? 0 : m * 0.6, this.ctx.currentTime, 0.05); }
  toggleMusic() {
    this.musicOn = !this.musicOn; this.setVol(this.mv, this.sv);
    if (this.mel && this.recMusic) { if (this.musicOn) this.playMusic(); else this.mel.pause(); }
    return this.musicOn;
  }
  pause(p) {
    if (!this.ctx) return; const t = this.ctx.currentTime;
    this.eg.gain.setTargetAtTime(0, t, 0.05); this.sg.gain.setTargetAtTime(0, t, 0.05);
    for (const k of ['engine_idle', 'engine_run', 'skid']) if (this.L[k]) this.L[k].g.gain.setTargetAtTime(0, t, 0.08);
    this.paused = p;
  }
  engine(sf, thr, skid, on) {
    const c = this.ctx; if (!c || this.paused) return; const t = c.currentTime;
    const L = this.L, run = L.engine_run, idle = L.engine_idle, sk = L.skid;
    if (!on) { this.eg.gain.setTargetAtTime(0, t, 0.1); this.sg.gain.setTargetAtTime(0, t, 0.1); for (const x of [run, idle, sk]) if (x) x.g.gain.setTargetAtTime(0, t, 0.1); return; }
    const s = Math.min(0.999, Math.max(0, sf)), gear = Math.floor(s * 4), g = s * 4 - gear, rpm = gear === 0 ? 0.18 + 0.82 * g : 0.42 + 0.58 * g;
    const skv = Math.max(0, Math.min(1, (skid - 2.4) / 5));
    if (sk) { sk.g.gain.setTargetAtTime(skv * 0.4, t, 0.05); this.sg.gain.setTargetAtTime(0, t, 0.05); } else this.sg.gain.setTargetAtTime(skv * 0.13, t, 0.05);
    if (run) { // записанный мотор: холостые плавно сменяются ходом, высота — по оборотам
      const mix = Math.min(1, s * 6 + Math.max(0, thr) * 0.6);
      run.s.playbackRate.setTargetAtTime(0.7 + rpm * 0.85 + gear * 0.05, t, 0.07);
      run.g.gain.setTargetAtTime(mix * (0.14 + Math.max(0, thr) * 0.14 + s * 0.05), t, 0.08);
      if (idle) { idle.g.gain.setTargetAtTime((1 - mix) * 0.22, t, 0.1); idle.s.playbackRate.setTargetAtTime(1 + mix * 0.3, t, 0.1); } // трогаемся — холостые чуть подхватывают обороты
      this.eg.gain.setTargetAtTime(0, t, 0.05); return;
    }
    const f = 44 + rpm * 78 + gear * 5;
    this.eo1.frequency.setTargetAtTime(f, t, 0.06); this.eo2.frequency.setTargetAtTime(f * 0.5, t, 0.06);
    this.ef.frequency.setTargetAtTime(380 + rpm * 700 + Math.max(0, thr) * 700, t, 0.08);
    this.eg.gain.setTargetAtTime(0.028 + Math.max(0, thr) * 0.04 + s * 0.012, t, 0.08);
  }
  env(g, t, a, d, peak) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
  tone(type, f0, f1, t, dur, peak, out, a = 0.005) { const c = this.ctx, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur); this.env(g, t, a, dur, peak); o.connect(g); g.connect(out || this.sfx); o.start(t); o.stop(t + dur + a + 0.05); return g; }
  noise(t, dur, peak, type, freq, q, out) { const c = this.ctx, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noiseBuf; s.loop = true; f.type = type; f.frequency.value = freq; f.Q.value = q || 0.7; this.env(g, t, 0.002, dur, peak); s.connect(f); f.connect(g); g.connect(out || this.sfx); s.start(t, Math.random()); s.stop(t + dur + 0.05); }
  play(name, k = 1, pan = 0) {
    const c = this.ctx; if (!c) return; const t = c.currentTime + 0.005;
    const R = (n, v, r, p) => this.one(n, v, r, p), jit = (a) => 1 - a / 2 + Math.random() * a;
    switch (name) { // запись; если её нет — ниже синтез
      case 'click': if (R('ui_click')) return; break;
      case 'deny': if (R('ui_deny')) return; break;
      case 'offer': case 'accept': case 'cash': case 'horn': if (R(name)) return; break;
      case 'buy': if (R('cash')) { R('fanfare'); return; } break;
      case 'upgrade': if (R('upgrade')) return; name = 'buy'; break;
      case 'door_open': case 'door_close': case 'trunk_open': case 'trunk_close': if (R(name, 1, jit(0.1))) return; name = 'door'; break;
      case 'curb': if (R('curb', Math.min(1.2, 0.5 + k * 0.6), jit(0.12))) return; break;
      case 'crash': if (R(k > 0.5 ? 'crash_heavy' : 'crash_light', Math.min(1.2, 0.5 + k * 0.6), jit(0.14))) return; break;
      case 'honk': if (R('honk', Math.min(1, 0.25 + k), 0.9 + Math.random() * 0.25, pan)) return; break;
      case 'eh': if (R(Math.random() < 0.5 ? 'hey_man' : 'hey_woman', 1, jit(0.1), pan)) return; break;
      case 'splash': if (R('splash')) return; this.noise(t, 0.5, 0.3, 'lowpass', 900); return;
      case 'engine_start': if (!R('engine_start') && !this.bank && this.raw.sfx) this.wantStart = c.currentTime; return;
    }
    switch (name) {
      case 'click': this.tone('sine', 900, 620, t, 0.05, 0.12); break;
      case 'deny': this.tone('square', 170, 120, t, 0.14, 0.09); break;
      case 'offer': this.tone('triangle', 880, 880, t, 0.22, 0.2); this.tone('triangle', 1174.7, 1174.7, t + 0.13, 0.32, 0.2); this.tone('sine', 1760, 1760, t + 0.13, 0.4, 0.06); break;
      case 'accept': [659.3, 880, 1318.5].forEach((f, i) => this.tone('triangle', f, f, t + i * 0.07, 0.12, 0.16)); break;
      case 'cash': this.noise(t, 0.04, 0.3, 'highpass', 5000); this.tone('sine', 1568, 1568, t + 0.03, 0.5, 0.2); this.tone('sine', 2093, 2093, t + 0.1, 0.6, 0.18); this.tone('triangle', 1046.5, 1046.5, t + 0.1, 0.35, 0.08); this.noise(t + 0.16, 0.05, 0.12, 'bandpass', 3200, 3); break;
      case 'buy': [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => this.tone('triangle', f, f, t + i * 0.08, 0.3, 0.16)); this.tone('sine', 2093, 2093, t + 0.4, 0.7, 0.1); break;
      case 'door': this.tone('sine', 130, 60, t, 0.09, 0.3); this.noise(t, 0.03, 0.12, 'lowpass', 1400); break;
      case 'curb': this.tone('sine', 95, 50, t, 0.07, 0.22 * k); break;
      case 'crash': this.noise(t, 0.26, 0.5 * k, 'lowpass', 700); this.tone('sine', 90, 38, t, 0.22, 0.5 * k); this.noise(t, 0.08, 0.2 * k, 'bandpass', 2600, 1.5); break;
      case 'horn': { const g = this.tone('sawtooth', 392, 392, t, 0.34, 0.11, null, 0.02); void g; this.tone('sawtooth', 494, 494, t, 0.34, 0.1, null, 0.02); break; }
      case 'honk': this.tone('sawtooth', 349, 349, t, 0.26, 0.07 * k, null, 0.02); this.tone('sawtooth', 440, 440, t, 0.26, 0.06 * k, null, 0.02); break;
      case 'eh': this.tone('triangle', 520, 380, t, 0.16, 0.1); break;
    }
  }
  // ---------- музыка ----------
  tick() {
    const c = this.ctx; if (!c || this.recMusic || !this.musicOn || this.muted || this.mv <= 0.001 || c.state !== 'running') { if (c) this.next = Math.max(this.next, c.currentTime + 0.1); return; }
    const S16 = 60 / 100 / 4;
    if (this.next < c.currentTime - 0.5) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.3) { this.seq(this.step, this.next, S16); this.step++; this.next += S16; }
  }
  seq(st, t, S) {
    const CH = [[41, [65, 69, 72, 76]], [43, [67, 71, 74, 79]], [40, [64, 67, 71, 74]], [45, [64, 69, 72, 76]]]; // Fmaj7 G Em7 Am7
    const bar = Math.floor(st / 16), s = st % 16, ch = CH[Math.floor(bar / 2) % 4], sect = Math.floor(bar / 8) % 4;
    const M = this.mus, drums = bar >= 4 && !(sect === 3 && bar % 8 >= 6), full = bar >= 8;
    // пэд
    if (s === 0 && bar % 2 === 0) for (const n of ch[1].slice(0, 3)) for (const det of [-6, 7]) { const o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = mtof(n - 12); o.detune.value = det; f.type = 'lowpass'; f.frequency.value = 900; const L = S * 32; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.028, t + 0.5); g.gain.setValueAtTime(0.028, t + L - 0.6); g.gain.linearRampToValueAtTime(0.0001, t + L); o.connect(f); f.connect(g); g.connect(M); o.start(t); o.stop(t + L + 0.05); }
    // бас восьмыми
    if (s % 2 === 0) { const n = ch[0] + (s === 14 ? 12 : 0), o = this.ctx.createOscillator(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); o.type = 'sawtooth'; o.frequency.value = mtof(n); f.type = 'lowpass'; f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(260, t + S * 1.6); this.env(g, t, 0.005, S * 1.7, 0.2); o.connect(f); f.connect(g); g.connect(M); o.start(t); o.stop(t + S * 2); }
    // арпеджио
    if (bar >= 2) { const pat = [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 3, 2, 1, 2], n = ch[1][pat[s]] + (s >= 8 && sect % 2 ? 12 : 0); if (s % 2 === 0 || full) { const g = this.tone('triangle', mtof(n), mtof(n), t, 0.13, s % 4 === 0 ? 0.07 : 0.045, M); g.connect(this.delay); } }
    // ударные
    if (drums) {
      if (s === 0 || s === 8 || (s === 10 && bar % 2)) { this.tone('sine', 150, 44, t, 0.2, 0.55, M); }
      if (s === 4 || s === 12) { this.noise(t, 0.16, 0.3, 'bandpass', 1900, 0.8, M); this.tone('triangle', 200, 150, t, 0.1, 0.16, M); }
      if (s % 2 === 0) this.noise(t, s % 4 === 2 ? 0.07 : 0.03, s % 4 === 2 ? 0.07 : 0.045, 'highpass', 7800, 0.7, M);
    }
    // мелодия
    if (full && sect % 2 === 1) { const mel = [[76, 0], [79, 3], [81, 6], [79, 8], [76, 11], [74, 14]], tr = [0, 2, -1, 0][Math.floor(bar / 2) % 4]; for (const [n, at] of mel) if (at === s && (bar % 2 === 0 || at < 9)) { const g = this.tone('sine', mtof(n + tr), mtof(n + tr), t, 0.34, 0.085, M, 0.02); g.connect(this.delay); this.tone('triangle', mtof(n + tr + 12), mtof(n + tr + 12), t, 0.2, 0.02, M, 0.02); } }
  }
}
