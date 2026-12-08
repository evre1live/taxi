// Мини-карта: заранее нарисованный план города + маршрут, цель и стрелка игрока.
import { ISLANDS, BEACH, CANAL, BRIDGES, VBRIDGES, ANHOR, VX, HZ, RT, VT, HT, blocks, pois, HWY, WB, WBRIDGES, edges, VIA, PORT, AIR, SPURS } from './map.js';
import { AIRPLAN } from './portair.js';
import { CAM } from './config.js';

const PX = 1.6, X0 = -610, Z0 = -362, W = 1080, H = 955; // с Приморским шоссе (этап 10.2), Западным берегом (10.3), портом и аэропортом (10.5)

export class Minimap {
  constructor(canvas) {
    this.c = canvas; this.g = canvas.getContext('2d');
    const m = this.map = document.createElement('canvas'); m.width = W * PX; m.height = H * PX;
    const g = m.getContext('2d');
    const R = (x0, z0, x1, z1) => g.fillRect((x0 - X0) * PX, (z0 - Z0) * PX, (x1 - x0) * PX, (z1 - z0) * PX);
    g.fillStyle = '#3d5b63'; g.fillRect(0, 0, m.width, m.height);
    g.fillStyle = '#d9c9a0'; R(BEACH.x0, BEACH.z0, BEACH.x1 - 4, BEACH.z1);
    g.fillStyle = '#6b3a4c'; for (const I of ISLANDS) R(I.x0, I.z0, I.x1, I.z1);
    g.fillStyle = '#efcdb0';
    const hv = i => RT[VT[i]].hw + 1.2, hh = j => RT[HT[j]].hw + 1.2;
    for (const I of ISLANDS) {
      for (let i = I.i0; i <= I.i1; i++) R(VX[i] - hv(i), HZ[I.j0] - hh(I.j0), VX[i] + hv(i), HZ[I.j1] + hh(I.j1));
      for (let j = I.j0; j <= I.j1; j++) R(VX[I.i0] - hv(I.i0), HZ[j] - hh(j), VX[I.i1] + hv(I.i1), HZ[j] + hh(j));
    }
    for (const B of BRIDGES) R(CANAL.x0 - 2, B.z - B.hw - 1.2, CANAL.x1 + 2, B.z + B.hw + 1.2);
    for (const B of VBRIDGES) R(B.x - B.hw - 1.2, ANHOR.z0 - 2, B.x + B.hw + 1.2, ANHOR.z1 + 2);
    for (const b of blocks) {
      g.fillStyle = b.id === 'M21' ? '#4f7257' : '#4a2236';
      const rr = 5 * PX, x = (b.x0 + 1.5 - X0) * PX, y = (b.z0 + 1.5 - Z0) * PX, w = (b.w - 3) * PX, h = (b.d - 3) * PX;
      g.beginPath(); g.moveTo(x + rr, y); g.arcTo(x + w, y, x + w, y + h, rr); g.arcTo(x + w, y + h, x, y + h, rr); g.arcTo(x, y + h, x, y, rr); g.arcTo(x, y, x + w, y, rr); g.fill();
    }
    // шоссе и съезды — светлые ленты над водой
    g.strokeStyle = '#efcdb0'; g.lineJoin = 'round'; g.lineCap = 'round';
    for (const e of [...HWY.edges, ...HWY.ramps, ...VIA.edges, ...VIA.loops]) { g.lineWidth = (e.hw * 2 + 1.2) * PX; g.beginPath(); e.pts.forEach((p, i) => { const x = (p[0] - X0) * PX, y = (p[1] - Z0) * PX; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke(); }
    // Западный берег: суша, улицы лентами, кварталы
    const poly = (P) => { g.beginPath(); P.forEach((p, i) => { const x = (p[0] - X0) * PX, y = (p[1] - Z0) * PX; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.closePath(); };
    g.fillStyle = '#6b3a4c'; poly(WB.land); g.fill();
    for (const B of WBRIDGES) { g.fillStyle = '#efcdb0'; R(B.x0, B.z - B.hw - 1.2, B.xs + 2, B.z + B.hw + 1.2); }
    g.fillStyle = '#efcdb0'; poly(WB.ringCurb); g.fill();
    for (const b of WB.blocks) if (b.curb) { g.fillStyle = b.park ? '#4f7257' : '#4a2236'; poly(b.curb); g.fill(); }
    // порт и аэропорт (этап 10.5): суша, мостики, улицы, лётное поле, полоса, терминал
    const { RW, TW, TERM } = AIRPLAN;
    g.fillStyle = '#6b3a4c'; R(PORT.x0, PORT.z0, PORT.x1, PORT.z1); R(AIR.x0, AIR.z0, AIR.x1, AIR.z1);
    g.fillStyle = '#efcdb0'; for (const S of SPURS) R(S.x - S.hw - 1.2, S.z0, S.x + S.hw + 1.2, S.z1);
    R(PORT.x0, PORT.PN.z - RT.st.hw - 1.2, PORT.x1, PORT.PN.z + RT.st.hw + 1.2); R(AIR.x0, AIR.z0, AIR.x1, AIR.curbZ + RT.ave.hw + 1.2);
    g.fillStyle = '#4f7257'; R(AIR.x0, TERM.z0, AIR.x1, AIR.z1);
    g.fillStyle = '#8f7f86'; R(RW.x0, RW.z - RW.hw, RW.x1, RW.z + RW.hw); R(TW.x0, TW.z - TW.hw, TW.x1, TW.z + TW.hw);
    g.fillStyle = '#4a2236'; R(TERM.x0, TERM.z0, TERM.x1, TERM.z1);
    void CANAL; void BRIDGES; void edges;
  }
  // снимок города в 2,5D (citymap.js): когда готов, мини-карта рисуется из него, до того — плоский план
  setBake(b) { this.bake = b; }
  // extra: { fuel: [остановки заправок], low: мало топлива, cops: [{ x, z, hot }], nav: маршрут к заправке, zone: зона спроса { x, z, r },
  //          way: своя точка (адрес), wayRoute: путь к ней }
  draw(car, route, pickup, dest, rotate, t, extra) {
    const g = this.g, c = this.c, w = c.width, h = c.height, B = this.bake && this.bake.ready ? this.bake : null;
    // пространство картинки: P(x, z) — пиксель, ppm — пикселей на метр, hd — направление езды в картинке (угол от «вверх»)
    const P = B ? (x, z) => B.px(x, 0, z, [0, 0]) : (x, z) => [(x - X0) * PX, (z - Z0) * PX], ppm = B ? B.pxm : PX;
    const hp = P(car.x + Math.sin(car.a), car.z + Math.cos(car.a)), cp = P(car.x, car.z), hd = Math.atan2(hp[0] - cp[0], -(hp[1] - cp[1]));
    // в видах «следом», «сзади» и «сверху» вверху мини-карты — то, куда смотрит камера (extra.viewF — её «вверх» на земле)
    const vf = extra && extra.viewF, fp = vf ? P(car.x + vf.x, car.z + vf.z) : null, hf = fp ? Math.atan2(fp[0] - cp[0], -(fp[1] - cp[1])) : 0;
    const view = 150, k = w / (view * ppm), th = vf ? -hf : rotate ? -hd : B ? 0 : CAM.yaw;
    // снимок в 2,5D: днём светлый, ночью тёмный — смешиваются по времени суток (как мини-карта GTA 6)
    const nk = B ? Math.max(0, Math.min(1, (extra && extra.night) || 0)) : 0;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = B ? mixHex('#98cdea', '#241a52', nk) : '#3d5b63'; g.fillRect(0, 0, w, h);
    g.translate(w / 2, h * 0.56); g.rotate(th); g.scale(k, k); g.translate(-cp[0], -cp[1]);
    if (B) {
      if (nk < 0.99) g.drawImage(B.canvas, 0, 0); if (nk > 0.01) { g.globalAlpha = nk; g.drawImage(B.canvasN, 0, 0); g.globalAlpha = 1; }
      const dusk = 1 - Math.abs(nk * 2 - 1); // вечером — тёплый свет поверх
      if (dusk > 0.05) { g.save(); g.globalCompositeOperation = 'soft-light'; g.fillStyle = `rgba(255,140,70,${(0.55 * dusk).toFixed(3)})`; g.fillRect(cp[0] - 3000, cp[1] - 3000, 6000, 6000); g.restore(); }
    }
    else g.drawImage(this.map, 0, 0);
    // маршрут: розовый (заказ), янтарный (к заправке), сиреневый (своя точка); ночью — со свечением
    const poly = (r, col) => { g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath(); r.pts.forEach((p, i) => { const q = P(p[0], p[1]); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); });
      if (!B) { g.strokeStyle = col; g.lineWidth = 5.5 * 1.4 / k; g.stroke(); return; }
      if (nk > 0.2) { g.strokeStyle = col; g.globalAlpha = 0.32 * nk; g.lineWidth = 17 / k; g.stroke(); g.globalAlpha = 1; }
      g.strokeStyle = `rgba(40,14,50,${0.4 - 0.2 * nk})`; g.lineWidth = 10 / k; g.stroke(); g.strokeStyle = col; g.lineWidth = 6.5 / k; g.stroke(); };
    const hasRoute = route && route.pts.length > 1;
    if (extra && extra.wayRoute && extra.wayRoute.pts.length > 1 && !hasRoute && !(extra.nav && extra.nav.pts.length > 1)) poly(extra.wayRoute, '#a98bff'); // путь к своей точке — сиреневый
    if (hasRoute) poly(route, B ? '#ff4fc4' : '#62eeae');
    if (extra) {
      if (extra.zone) { // зона спроса: золотое пятно с пульсирующим краем
        const Z = extra.zone, q = P(Z.x, Z.z), r = Z.r * ppm, ry = B ? r * Math.sin(CAM.pitch) : r, pulse = 1 + Math.sin(t * 3.2) * 0.05;
        g.fillStyle = 'rgba(255,194,74,.26)'; g.beginPath(); g.ellipse(q[0], q[1], r, ry, 0, 0, 7); g.fill();
        g.strokeStyle = 'rgba(255,214,107,.95)'; g.lineWidth = 5 / k; g.setLineDash([14 / k, 10 / k]); g.beginPath(); g.ellipse(q[0], q[1], r * pulse, ry * pulse, 0, 0, 7); g.stroke(); g.setLineDash([]);
      }
      if (extra.nav && extra.nav.pts.length > 1 && !hasRoute) poly(extra.nav, '#ffc24a'); // маршрут к заправке — янтарный
      if (extra.gig) { // концерт: розовый кружок с нотой у театра; пока играет музыка — пульсирует
        const G = extra.gig, q = P(G.x, G.z), r = (G.show ? 13 + Math.sin(t * 6.5) * 2.5 : 11.5) / k;
        g.fillStyle = '#ff8fd0'; g.strokeStyle = '#441c2c'; g.lineWidth = 3 / k; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#441c2c'; g.strokeStyle = '#441c2c'; g.lineWidth = r * 0.17; g.beginPath(); g.ellipse(q[0] - r * 0.22, q[1] + r * 0.36, r * 0.24, r * 0.18, 0, 0, 7); g.fill();
        g.beginPath(); g.moveTo(q[0] - r * 0.02, q[1] + r * 0.36); g.lineTo(q[0] - r * 0.02, q[1] - r * 0.5); g.lineTo(q[0] + r * 0.4, q[1] - r * 0.34); g.stroke();
      }
      // заправки: янтарный кружок с каплей; когда топлива мало — пульсирует
      for (const st of extra.fuel || []) {
        const q = P(st.x, st.z), r = (extra.low === 'fuel' || extra.low === true ? 12 + Math.sin(t * 6) * 2.5 : 10) / k;
        g.fillStyle = '#ffc24a'; g.strokeStyle = '#441c2c'; g.lineWidth = 3 / k; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#441c2c'; g.beginPath(); g.arc(q[0], q[1] + r * 0.12, r * 0.4, 0, 7); g.fill();
      }
      // зарядные станции: мятный кружок с молнией; когда батарея садится — пульсирует
      for (const st of extra.charge || []) {
        const q = P(st.x, st.z), r = (extra.low === 'charge' ? 12 + Math.sin(t * 6) * 2.5 : 10) / k;
        g.fillStyle = '#62eeae'; g.strokeStyle = '#441c2c'; g.lineWidth = 3 / k; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#441c2c'; g.beginPath(); g.moveTo(q[0] + r * 0.12, q[1] - r * 0.62); g.lineTo(q[0] - r * 0.38, q[1] + r * 0.1); g.lineTo(q[0] - r * 0.02, q[1] + r * 0.1); g.lineTo(q[0] - r * 0.14, q[1] + r * 0.62); g.lineTo(q[0] + r * 0.38, q[1] - r * 0.12); g.lineTo(q[0] + r * 0.02, q[1] - r * 0.12); g.closePath(); g.fill();
      }
      // патрульные машины: синие точки; та, что гонится, мигает красным и синим
      for (const c of extra.cops || []) {
        const q = P(c.x, c.z), hot = c.hot, r = (hot ? 9 : 6.5) / k;
        g.fillStyle = hot ? (Math.floor(t * 4) % 2 ? '#ff5a4a' : '#5a9aff') : '#6fa8ff'; g.strokeStyle = '#f6e6cf'; g.lineWidth = 2.5 / k; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); g.stroke();
      }
      // свой автопарк (этап 11.7): жёлтые точки
      for (const c of extra.fleet || []) { const q = P(c.x, c.z), rr = 6 / k; g.fillStyle = '#ffc94a'; g.strokeStyle = '#3a1428'; g.lineWidth = 2.5 / k; g.beginPath(); g.arc(q[0], q[1], rr, 0, 7); g.fill(); g.stroke(); }
      // соперники-таксисты (этап 11.6): точки цвета их фирм; кто едет к пассажиру — крупнее
      for (const r of extra.rivals || []) { const q = P(r.c.x, r.c.z), rr = (r.st === 'go' ? 8 + Math.sin(t * 6) * 1.5 : 6) / k; g.fillStyle = r.col; g.strokeStyle = '#3a1428'; g.lineWidth = 2.5 / k; g.beginPath(); g.arc(q[0], q[1], rr, 0, 7); g.fill(); g.stroke(); }
      // автобусы (этап 11.9): скруглённые квадратики цвета маршрута; скорая на вызове — белая точка с красным крестом, мигает
      // этап 12.2: голосующий у тротуара — мятный кружок, ненайденные фламинго рядом — розовые точки
      for (const f of extra.flams || []) { const q = P(f.x, f.z), rr = 4.5 / k; g.fillStyle = '#ff6fa8'; g.strokeStyle = '#3a1428'; g.lineWidth = 2 / k; g.beginPath(); g.arc(q[0], q[1], rr, 0, 7); g.fill(); g.stroke(); }
      if (extra.hail) { const q = P(extra.hail.x, extra.hail.z), rr = (8 + Math.sin(t * 7) * 1.8) / k; g.fillStyle = '#62eeae'; g.strokeStyle = '#3a1428'; g.lineWidth = 2.5 / k; g.beginPath(); g.arc(q[0], q[1], rr, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#3a1428'; g.beginPath(); g.arc(q[0], q[1], rr * 0.35, 0, 7); g.fill(); }
      for (const B of extra.buses || []) { const q = P(B.c.x, B.c.z), rr = 5.5 / k; g.fillStyle = B.r.css; g.strokeStyle = '#3a1428'; g.lineWidth = 2.2 / k; g.beginPath(); g.rect(q[0] - rr, q[1] - rr, rr * 2, rr * 2); g.fill(); g.stroke(); }
      if (extra.amb) { const q = P(extra.amb.x, extra.amb.z), r = (8 + (extra.amb.em ? Math.sin(t * 9) * 1.5 : 0)) / k; g.fillStyle = '#fdfaf6'; g.strokeStyle = Math.floor(t * 4) % 2 && extra.amb.em ? '#ff3a2a' : '#3a1428'; g.lineWidth = 2.5 / k; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); g.stroke();
        g.fillStyle = '#e8322a'; g.fillRect(q[0] - r * 0.6, q[1] - r * 0.18, r * 1.2, r * 0.36); g.fillRect(q[0] - r * 0.18, q[1] - r * 0.6, r * 0.36, r * 1.2); }
      // машина, за которой едем (заказ «За той машиной!», этап 11.4): красная точка с пульсом
      if (extra.chase) { const q = P(extra.chase.x, extra.chase.z), r = (8.5 + Math.sin(t * 8) * 2) / k; g.fillStyle = '#ff4f6a'; g.strokeStyle = '#f6e6cf'; g.lineWidth = 2.5 / k; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); g.stroke(); }
    }
    // цель: если за краем — прижать к рамке; своя точка — когда нет заказа
    const way = extra && extra.way ? extra.way.stop : null, tgt = dest || pickup || way;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (tgt) {
      const q = P(tgt.x, tgt.z), dx = (q[0] - cp[0]) * k, dy = (q[1] - cp[1]) * k;
      let x = dx * Math.cos(th) - dy * Math.sin(th), y = dx * Math.sin(th) + dy * Math.cos(th);
      const mx = w / 2 - 26, myT = h * 0.56 - 26, myB = h * 0.44 - 26;
      const f = Math.max(Math.abs(x) / mx, y < 0 ? -y / myT : y / myB, 1); x /= f; y /= f;
      const px = w / 2 + x, py = h * 0.56 + y, pulse = 1 + Math.sin(t * 5) * 0.12;
      if (dest || (!pickup && way)) {
        g.fillStyle = dest ? '#ff5f8a' : '#a98bff'; g.strokeStyle = '#441c2c'; g.lineWidth = 3; g.beginPath(); g.moveTo(px, py + 4); g.bezierCurveTo(px - 22 * pulse, py - 18, px - 14, py - 40 * pulse, px, py - 40 * pulse); g.bezierCurveTo(px + 14, py - 40 * pulse, px + 22 * pulse, py - 18, px, py + 4); g.fill(); g.stroke();
        g.fillStyle = '#fff3dc'; g.beginPath(); g.arc(px, py - 24 * pulse, 6, 0, 7); g.fill();
      } else { g.fillStyle = '#62eeae'; g.strokeStyle = '#441c2c'; g.lineWidth = 4; g.beginPath(); g.arc(px, py, 13 * pulse, 0, 7); g.fill(); g.stroke(); }
    }
    if (B) {
      // север: буква «С» на краю мини-карты, в той стороне, где север (−z)
      const np = P(car.x, car.z - 10), ax = (np[0] - cp[0]) * k, ay = (np[1] - cp[1]) * k, ux = ax * Math.cos(th) - ay * Math.sin(th), uy = ax * Math.sin(th) + ay * Math.cos(th);
      const L = Math.hypot(ux, uy) || 1, R0 = Math.min(w, h) * 0.5 - 24, nx = w / 2 + ux / L * R0, ny = h * 0.56 + uy / L * R0 * 0.94;
      g.fillStyle = 'rgba(30,14,40,.82)'; g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 2.5; g.beginPath(); g.arc(nx, Math.max(20, Math.min(h - 20, ny)), 15, 0, 7); g.fill(); g.stroke();
      g.fillStyle = '#fff'; g.font = '800 19px "Fira Sans", system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('С', nx, Math.max(20, Math.min(h - 20, ny)) + 1);
      // сколько осталось ехать — в левом верхнем углу
      if (extra && extra.dist) { g.font = '800 26px "Fira Sans", system-ui, sans-serif'; g.textAlign = 'left'; const tw = g.measureText(extra.dist).width; g.fillStyle = 'rgba(30,14,40,.8)'; rr2(g, 14, 14, tw + 24, 40, 14); g.fill(); g.fillStyle = '#fff'; g.fillText(extra.dist, 26, 35); }
    }
    // стрелка игрока
    g.translate(w / 2, h * 0.56); g.rotate(hd + th);
    g.fillStyle = '#62eeae'; g.strokeStyle = '#3a1728'; g.lineWidth = 4; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(0, -22); g.lineTo(16, 16); g.lineTo(0, 7); g.lineTo(-16, 16); g.closePath(); g.stroke(); g.fill();
  }
}
void pois;
function rr2(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
// смешать два цвета '#rrggbb' в долях (1 − k) и k
function mixHex(a, b, k) { const p = (h, i) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16), c = [0, 1, 2].map(i => Math.round(p(a, i) + (p(b, i) - p(a, i)) * k)); return `rgb(${c.join(',')})`; }
