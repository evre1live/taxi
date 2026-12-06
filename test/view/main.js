// Просмотр моделей машин для проверок: шесть видов одной машины на одном листе.
import * as THREE from 'three';
import { loadModel, repaint, carMat } from '../../src/js/models.js';
import { U } from '../../src/js/gfx.js';

const PI = Math.PI;
window.viewModel = async (id, o = {}) => {
  const W = o.w || 640, H = o.h || 440, cols = 3;
  const m = await loadModel(id); if (!m) return 'нет модели ' + id;
  const cv = document.getElementById('c'); cv.width = cols * W; cv.height = 2 * H;
  const r = window.__r || (window.__r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }));
  r.setSize(cols * W, 2 * H, false); r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setScissorTest(true);
  const sc = new THREE.Scene(); sc.background = new THREE.Color(o.night ? 0x241c30 : 0xcfc6c4);
  const k = o.night ? 0.35 : 1;
  const hm = new THREE.HemisphereLight(0xffffff, 0xffffff, PI); hm.color.setRGB(0.62 * k, 0.5 * k, 0.56 * k); hm.groundColor.setRGB(0.5 * k, 0.4 * k, 0.38 * k); sc.add(hm);
  const d = new THREE.DirectionalLight(0xffffff, PI); d.color.setRGB(0.62 * k, 0.55 * k, 0.45 * k); d.position.set(4, 12, 9); d.castShadow = true; d.shadow.mapSize.set(2048, 2048);
  const s = d.shadow.camera; s.left = -6; s.right = 6; s.top = 6; s.bottom = -6; s.near = 1; s.far = 40; d.shadow.bias = -0.0006; d.shadow.normalBias = 0.03; sc.add(d);
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(40, 40).rotateX(-PI / 2), new THREE.MeshLambertMaterial({ color: 0xb9aeb0 })); gr.receiveShadow = true; sc.add(gr);
  U.uNight.value = o.night ? 1 : 0;
  let mat = m.mat;
  if (o.paint) mat = carMat(repaint(m.tex, m.meta.paint, o.paint));
  if (o.double) { mat = mat.clone(); mat.side = THREE.DoubleSide; mat.onBeforeCompile = m.mat.onBeforeCompile; }
  const car = new THREE.Mesh(m.geo, mat); car.castShadow = true; car.receiveShadow = true; sc.add(car);
  const rings = new THREE.Group(); sc.add(rings);
  for (const w of m.meta.wheels) { const t = new THREE.Mesh(new THREE.TorusGeometry(m.meta.wr, 0.012, 6, 40), new THREE.MeshBasicMaterial({ color: 0x00ff88 })); t.rotation.y = PI / 2; t.position.set(w[0] + Math.sign(w[0]) * 0.16, w[1], w[2]); rings.add(t); }
  const hd = m.meta.hood, hb = new THREE.Mesh(new THREE.BoxGeometry(m.meta.W - 0.3, 0.01, hd.z1 - hd.z0), new THREE.MeshBasicMaterial({ color: 0x00ff88, wireframe: true })); hb.position.set(0, hd.y + 0.05, (hd.z0 + hd.z1) / 2); rings.add(hb);
  // сетка для замеров: линии через 0,1 м (тонкие) и 0,5 м (яркие), ось машины — розовая
  const grid = new THREE.Group(); sc.add(grid);
  if (o.grid) {
    const mk = (pts, col) => { const g = new THREE.BufferGeometry().setFromPoints(pts.map(p => new THREE.Vector3(...p))); grid.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: col, depthTest: false, transparent: true, opacity: 0.9 }))); };
    for (const zz of [m.meta.L1 + 0.02, m.meta.L0 - 0.02]) {
      const a = [], b = [];
      for (let i = -12; i <= 12; i++) { const x = i * 0.1; (i % 5 === 0 ? b : a).push([x, 0, zz], [x, 2.4, zz]); }
      for (let j = 0; j <= 24; j++) { const y = j * 0.1; (j % 5 === 0 ? b : a).push([-1.2, y, zz], [1.2, y, zz]); }
      mk(a, 0x30ffff); mk(b, 0xff3030); mk([[0, 0, zz], [0, 2.4, zz]], 0xff40ff);
    }
    // борта: сетка в плоскости zy, ноль по длине — розовый
    for (const xx of [m.meta.W / 2 + 0.03, -m.meta.W / 2 - 0.03]) {
      const a = [], b = [];
      for (let i = -26; i <= 26; i++) { const z = i * 0.1; (i % 5 === 0 ? b : a).push([xx, 0, z], [xx, 2.4, z]); }
      for (let j = 0; j <= 24; j++) { const y = j * 0.1; (j % 5 === 0 ? b : a).push([xx, y, -2.6], [xx, y, 2.6]); }
      mk(a, 0x30ffff); mk(b, 0xff3030); mk([[xx, 0, 0], [xx, 2.4, 0]], 0xff40ff);
    }
  }
  const persp = new THREE.PerspectiveCamera(30, W / H, 0.5, 100), orto = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  const O = (hh, px, py, pz, ty = 0.75) => { orto.left = -hh * W / H; orto.right = hh * W / H; orto.top = hh; orto.bottom = -hh; orto.position.set(px, py, pz); orto.up.set(0, 1, 0); if (Math.abs(px) < 1e-6 && Math.abs(pz) < 1e-6) orto.up.set(0, 0, 1); orto.lookAt(0, ty, 0); orto.updateProjectionMatrix(); return orto; };
  const Pc = (x, y, z, ty = 0.8) => { persp.position.set(x, y, z); persp.lookAt(0, ty, 0); persp.updateProjectionMatrix(); return persp; };
  const yaw = 33 * PI / 180, pit = 50 * PI / 180, gd = [-Math.sin(yaw) * Math.cos(pit) * 30, Math.sin(pit) * 30, -Math.cos(yaw) * Math.cos(pit) * 30];
  const views = [
    [() => O(2.6, ...gd, 0.5), 0.7, false],          // как в игре
    [() => Pc(6.6, 2.15, 8.2), -0.32, false],         // как в салоне
    [() => O(o.grid ? 1.25 : 1.6, 20, o.grid ? 1.2 : 0.8, 0, o.grid ? 1.2 : 0.75), 0, true], // левый борт + разметка колёс
    [() => Pc(6.6, 2.6, 8.2), PI - 0.5, false],       // сзади
    [() => O(2.6, 0, 20, 0), 0, true],                // сверху (нос вверх)
    [() => O(o.grid ? 1.25 : 1.6, 0, o.grid ? 1.2 : 0.8, 20, o.grid ? 1.2 : 0.75), 0, false], // спереди
    [() => O(2.6, ...gd, 0.5), 3.6, false],           // как в игре, едет «на нас»
    [() => O(o.grid ? 1.25 : 1.6, 0, o.grid ? 1.2 : 0.8, -20, o.grid ? 1.2 : 0.75), 0, false], // сзади ровно
    [() => O(1.6, -20, 0.8, 0), 0, false],            // правый борт
  ];
  const list = o.views || [0, 1, 2, 3, 4, 5];
  list.forEach((vi, i) => {
    const [camF, rot, mark] = views[vi]; car.rotation.y = rot; rings.rotation.y = rot; grid.rotation.y = rot; grid.visible = vi === 5 || vi === 7 || vi === 2 || vi === 8; for (const [gi, g] of grid.children.entries()) g.visible = (vi === 5 && gi < 3) || (vi === 7 && gi >= 3 && gi < 6) || (vi === 2 && gi >= 6 && gi < 9) || (vi === 8 && gi >= 9); rings.visible = mark && !o.clean;
    const x = (i % cols) * W, y = (1 - Math.floor(i / cols)) * H;
    r.setViewport(x, y, W, H); r.setScissor(x, y, W, H); r.render(sc, camF());
  });
  return 'ok';
};
