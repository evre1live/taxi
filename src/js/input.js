// Управление: клавиатура, сенсорный стик и кнопки, геймпад.
import { VIEW } from './config.js'; // стик и геймпад — по экрану: «вверх» — туда, куда смотрит камера

export class Input {
  constructor() {
    this.keys = new Set(); this.thr = 0; this.steer = 0; this.hand = false; this.abs = null;
    this.touch = false; this.mode = 'stick';
    this.stick = { on: false, id: -1, x0: 0, y0: 0, x: 0, y: 0 }; this.btn = { gas: false, brake: false, left: false, right: false, hand: false };
    this.on = {}; // события: accept, pause, horn
    this.enabled = true;
    addEventListener('keydown', e => {
      if (e.repeat) return;
      const k = e.code; this.keys.add(k);
      if (k === 'KeyE' || k === 'Enter') this.fire('accept');
      if (k === 'Escape' || k === 'KeyP') this.fire('pause');
      if (k === 'KeyH') this.fire('horn');
      if (k === 'KeyM') this.fire('mute');
      if (k === 'KeyC') this.fire('cam'); // сменить вид камеры
      if (k === 'KeyR') this.fire('replay'); // повтор лучшего момента (этап 11.11)
      if (k === 'KeyF') this.fire('photo'); // фоторежим; в нём — снять (этап 11.11)
      { const m = /^(?:Digit|Numpad)([1-3])$/.exec(k); if (m) { this.replyN = +m[1]; this.fire('reply'); } } // ответ пассажиру: 1–3 (этап 11.5)
      if (k === 'KeyK' || k === 'Tab') { this.fire('map'); if (k === 'Tab') e.preventDefault(); } // карта
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(k)) e.preventDefault();
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => { this.keys.clear(); this.stick.on = false; for (const k in this.btn) this.btn[k] = false; });
  }
  fire(n) { if (this.on[n]) this.on[n](); }
  // подключить сенсорные элементы
  bindTouch(zone, knob, base, buttons) {
    const st = this.stick;
    const R = () => Math.max(44, Math.min(innerWidth, innerHeight) * 0.11);
    const draw = () => {
      if (!st.on) { base.classList.add('rest'); base.style.opacity = ''; base.style.left = ''; base.style.top = ''; knob.style.transform = ''; return; }
      base.classList.remove('rest'); base.style.opacity = '1'; base.style.left = st.x0 + 'px'; base.style.top = st.y0 + 'px';
      const r = R(); let dx = st.x - st.x0, dy = st.y - st.y0; const l = Math.hypot(dx, dy); if (l > r) { dx *= r / l; dy *= r / l; }
      knob.style.transform = `translate(${dx}px,${dy}px)`;
    };
    zone.addEventListener('pointerdown', e => { if (st.on) return; this.touch = true; st.on = true; st.id = e.pointerId; st.x0 = st.x = e.clientX; st.y0 = st.y = e.clientY; try { zone.setPointerCapture(e.pointerId); } catch (er) { /* */ } draw(); e.preventDefault(); });
    zone.addEventListener('pointermove', e => { if (!st.on || e.pointerId !== st.id) return; st.x = e.clientX; st.y = e.clientY; const r = R(), dx = st.x - st.x0, dy = st.y - st.y0, l = Math.hypot(dx, dy); if (l > r * 1.6) { st.x0 += dx * (1 - r * 1.6 / l); st.y0 += dy * (1 - r * 1.6 / l); } draw(); });
    const end = e => { if (e.pointerId !== st.id) return; st.on = false; st.id = -1; draw(); };
    zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end);
    this._R = R; draw();
    for (const [el, name] of buttons) {
      const dn = e => { this.touch = true; this.btn[name] = true; el.classList.add('on'); e.preventDefault(); try { el.setPointerCapture(e.pointerId); } catch (er) { /* */ } if (name === 'horn') this.fire('horn'); };
      const up = () => { this.btn[name] = false; el.classList.remove('on'); };
      el.addEventListener('pointerdown', dn); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('lostpointercapture', up);
    }
  }
  poll() {
    const K = this.keys;
    let thr = 0, steer = 0, hand = false; this.abs = null;
    if (!this.enabled) { this.thr = 0; this.steer = 0; this.hand = false; return this; }
    if (K.has('KeyW') || K.has('ArrowUp')) thr += 1;
    if (K.has('KeyS') || K.has('ArrowDown')) thr -= 1;
    if (K.has('KeyD') || K.has('ArrowRight')) steer += 1;
    if (K.has('KeyA') || K.has('ArrowLeft')) steer -= 1;
    if (K.has('Space')) hand = true;
    // сенсор
    const st = this.stick, b = this.btn;
    if (this.mode === 'stick') {
      if (st.on) {
        const r = this._R ? this._R() : 60; let dx = (st.x - st.x0) / r, dy = (st.y - st.y0) / r; const l = Math.hypot(dx, dy);
        if (l > 0.14) { const m = Math.min(1, l), F = VIEW.f, Rr = VIEW.r; dx /= l; dy /= l; this.abs = { x: Rr.x * dx + F.x * -dy, z: Rr.z * dx + F.z * -dy, mag: m }; }
      }
      if (b.brake) { thr = -1; this.abs = null; }
    } else {
      if (b.gas) thr += 1; if (b.brake) thr -= 1; if (b.right) steer += 1; if (b.left) steer -= 1;
    }
    if (b.hand) hand = true;
    // геймпад
    // во встроенном окне доступ к геймпаду может быть запрещён — тогда больше не спрашиваем
    let gp = null; if (!this.noPad) { try { gp = navigator.getGamepads ? [...navigator.getGamepads()].find(g => g && g.connected) : null; } catch (e) { this.noPad = true; } }
    if (gp) {
      const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, l = Math.hypot(ax, ay);
      const rt = gp.buttons[7] ? gp.buttons[7].value : 0, lt = gp.buttons[6] ? gp.buttons[6].value : 0;
      if (rt > 0.05 || lt > 0.05) { thr += rt - lt; if (Math.abs(ax) > 0.15) steer += ax; }
      else if (l > 0.25) { const F = VIEW.f, Rr = VIEW.r; this.abs = { x: Rr.x * ax / l + F.x * -ay / l, z: Rr.z * ax / l + F.z * -ay / l, mag: Math.min(1, l) }; }
      if (gp.buttons[0] && gp.buttons[0].pressed) { if (!this._gpA) this.fire('accept'); this._gpA = true; } else this._gpA = false;
      if (gp.buttons[9] && gp.buttons[9].pressed) { if (!this._gpS) this.fire('pause'); this._gpS = true; } else this._gpS = false;
      if (gp.buttons[1] && gp.buttons[1].pressed) hand = true;
    }
    this.thr = Math.max(-1, Math.min(1, thr)); this.steer = Math.max(-1, Math.min(1, steer)); this.hand = hand;
    return this;
  }
}
