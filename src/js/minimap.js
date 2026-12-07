// Мини-карта: заранее нарисованный план города + маршрут, цель и стрелка игрока.
import { MAIN, EAST, BEACH, CANAL, BRIDGES, VX, HZ, RT, VT, HT, blocks, pois } from './map.js';
import { CAM } from './config.js';

const PX = 2, X0 = -230, Z0 = -190, W = 660, H = 380;

export class Minimap {
  constructor(canvas) {
    this.c = canvas; this.g = canvas.getContext('2d');
    const m = this.map = document.createElement('canvas'); m.width = W * PX; m.height = H * PX;
    const g = m.getContext('2d');
    const R = (x0, z0, x1, z1) => g.fillRect((x0 - X0) * PX, (z0 - Z0) * PX, (x1 - x0) * PX, (z1 - z0) * PX);
    g.fillStyle = '#3d5b63'; g.fillRect(0, 0, m.width, m.height);
    g.fillStyle = '#d9c9a0'; R(BEACH.x0, BEACH.z0, BEACH.x1 - 4, BEACH.z1);
    g.fillStyle = '#6b3a4c'; R(MAIN.x0, MAIN.z0, MAIN.x1, MAIN.z1); R(EAST.x0, EAST.z0, EAST.x1, EAST.z1);
    g.fillStyle = '#efcdb0';
    const hv = i => RT[VT[i]].hw + 1.2, hh = j => RT[HT[j]].hw + 1.2;
    for (let i = 0; i < 8; i++) R(VX[i] - hv(i), HZ[0] - hh(0), VX[i] + hv(i), HZ[3] + hh(3));
    for (let j = 0; j < 4; j++) { if (j === 1 || j === 2) R(VX[0] - hv(0), HZ[j] - hh(j), VX[7] + hv(7), HZ[j] + hh(j)); else { R(VX[0] - hv(0), HZ[j] - hh(j), VX[4] + hv(4), HZ[j] + hh(j)); R(VX[5] - hv(5), HZ[j] - hh(j), VX[7] + hv(7), HZ[j] + hh(j)); } }
    for (const b of blocks) {
      g.fillStyle = b.id === 'M21' ? '#4f7257' : '#4a2236';
      const rr = 5 * PX, x = (b.x0 + 1.5 - X0) * PX, y = (b.z0 + 1.5 - Z0) * PX, w = (b.w - 3) * PX, h = (b.d - 3) * PX;
      g.beginPath(); g.moveTo(x + rr, y); g.arcTo(x + w, y, x + w, y + h, rr); g.arcTo(x + w, y + h, x, y + h, rr); g.arcTo(x, y + h, x, y, rr); g.arcTo(x, y, x + w, y, rr); g.fill();
    }
    void CANAL; void BRIDGES;
  }
  // extra: { fuel: [остановки заправок], low: мало топлива, cops: [{ x, z, hot }], nav: маршрут к заправке, zone: зона спроса { x, z, r } }
  draw(car, route, pickup, dest, rotate, t, extra) {
    const g = this.g, c = this.c, w = c.width, h = c.height;
    const view = 150, k = w / (view * PX);
    const th = rotate ? car.a - Math.PI : CAM.yaw;
    g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#3d5b63'; g.fillRect(0, 0, w, h);
    g.translate(w / 2, h * 0.56); g.rotate(th); g.scale(k, k); g.translate(-(car.x - X0) * PX, -(car.z - Z0) * PX);
    g.drawImage(this.map, 0, 0);
    if (route && route.pts.length > 1) {
      g.strokeStyle = '#62eeae'; g.lineWidth = 5.5 / k * 1.4; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath();
      route.pts.forEach((p, i) => { const x = (p[0] - X0) * PX, y = (p[1] - Z0) * PX; if (i) g.lineTo(x, y); else g.moveTo(x, y); }); g.stroke();
    }
    if (extra) {
      const P = (x, z) => [(x - X0) * PX, (z - Z0) * PX];
      if (extra.zone) { // зона спроса: золотое пятно с пульсирующим краем
        const Z = extra.zone, q = P(Z.x, Z.z), r = Z.r * PX, pulse = 1 + Math.sin(t * 3.2) * 0.05;
        g.fillStyle = 'rgba(255,194,74,.26)'; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill();
        g.strokeStyle = 'rgba(255,214,107,.95)'; g.lineWidth = 5 / k; g.setLineDash([14 / k, 10 / k]); g.beginPath(); g.arc(q[0], q[1], r * pulse, 0, 7); g.stroke(); g.setLineDash([]);
      }
      if (extra.nav && extra.nav.pts.length > 1 && !(route && route.pts.length > 1)) { // маршрут к заправке — янтарный
        g.strokeStyle = '#ffc24a'; g.lineWidth = 5.5 / k * 1.4; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath();
        extra.nav.pts.forEach((p, i) => { const q = P(p[0], p[1]); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.stroke();
      }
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
    }
    // цель: если за краем — прижать к рамке
    const tgt = dest || pickup;
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (tgt) {
      const dx = (tgt.x - car.x) * PX * k, dy = (tgt.z - car.z) * PX * k;
      let x = dx * Math.cos(th) - dy * Math.sin(th), y = dx * Math.sin(th) + dy * Math.cos(th);
      const mx = w / 2 - 26, myT = h * 0.56 - 26, myB = h * 0.44 - 26;
      const f = Math.max(Math.abs(x) / mx, y < 0 ? -y / myT : y / myB, 1); x /= f; y /= f;
      const px = w / 2 + x, py = h * 0.56 + y, pulse = 1 + Math.sin(t * 5) * 0.12;
      if (dest) {
        g.fillStyle = '#ff5f8a'; g.strokeStyle = '#441c2c'; g.lineWidth = 3; g.beginPath(); g.moveTo(px, py + 4); g.bezierCurveTo(px - 22 * pulse, py - 18, px - 14, py - 40 * pulse, px, py - 40 * pulse); g.bezierCurveTo(px + 14, py - 40 * pulse, px + 22 * pulse, py - 18, px, py + 4); g.fill(); g.stroke();
        g.fillStyle = '#fff3dc'; g.beginPath(); g.arc(px, py - 24 * pulse, 6, 0, 7); g.fill();
      } else { g.fillStyle = '#62eeae'; g.strokeStyle = '#441c2c'; g.lineWidth = 4; g.beginPath(); g.arc(px, py, 13 * pulse, 0, 7); g.fill(); g.stroke(); }
    }
    // стрелка игрока
    g.translate(w / 2, h * 0.56); g.rotate(Math.PI - (car.a - th));
    g.fillStyle = '#62eeae'; g.strokeStyle = '#3a1728'; g.lineWidth = 4; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(0, -22); g.lineTo(16, 16); g.lineTo(0, 7); g.lineTo(-16, 16); g.closePath(); g.stroke(); g.fill();
  }
}
void pois;
