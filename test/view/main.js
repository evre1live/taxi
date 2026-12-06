// Просмотр моделей для проверок: шесть видов одной машины или одного здания на одном листе.
import * as THREE from 'three';
import { loadModel, repaint, carMat, MODELS, glassMat } from '../../src/js/models.js';
import { U } from '../../src/js/gfx.js';
import { loadFolk, loadClips, clips, sampleClip, blendPose, KEYS } from '../../src/js/folk.js';

const PI = Math.PI;
// здание или предмет: как в игре (вход к нам и от нас), четыре стороны и сверху; клетка на земле — 1 м, красная ось — +X, синяя — +Z (вход)
async function viewProp(m, o) {
  const W = o.w || 640, H = o.h || 440, cols = 3;
  const cv = document.getElementById('c'); cv.width = cols * W; cv.height = 2 * H;
  const r = window.__r || (window.__r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }));
  r.setSize(cols * W, 2 * H, false); r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setScissorTest(true);
  const sc = new THREE.Scene(); sc.background = new THREE.Color(o.night ? 0x241c30 : 0xcfc6c4);
  const k = o.night ? 0.3 : 1;
  const hm = new THREE.HemisphereLight(0xffffff, 0xffffff, PI); hm.color.setRGB(0.62 * k, 0.5 * k, 0.56 * k); hm.groundColor.setRGB(0.5 * k, 0.4 * k, 0.38 * k); sc.add(hm);
  const b = m.meta.box, ext = Math.max(b[2] - b[0], b[3] - b[1], m.meta.H);
  const d = new THREE.DirectionalLight(0xffffff, PI); d.color.setRGB(0.62 * k, 0.55 * k, 0.45 * k); d.position.set(ext * 0.5, ext * 1.4, ext); d.castShadow = true; d.shadow.mapSize.set(2048, 2048);
  const s = d.shadow.camera; s.left = -ext; s.right = ext; s.top = ext; s.bottom = -ext; s.near = 1; s.far = ext * 5; d.shadow.bias = -0.0006; d.shadow.normalBias = 0.05; sc.add(d);
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(ext * 6, ext * 6).rotateX(-PI / 2), new THREE.MeshLambertMaterial({ color: 0xb9aeb0 })); gr.position.y = 0.14; gr.receiveShadow = true; sc.add(gr);
  const gh = new THREE.GridHelper(Math.ceil(ext) * 2, Math.ceil(ext) * 2, 0x806070, 0xa89aa0); gh.position.y = 0.15; sc.add(gh);
  const ax = (x, z, col) => { const g = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.17, 0), new THREE.Vector3(x, 0.17, z)]); sc.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: col }))); };
  ax(ext, 0, 0xff2020); ax(0, ext, 0x2040ff);
  U.uNight.value = o.night ? 1 : 0;
  const mesh = new THREE.Mesh(m.geo, m.mat); mesh.castShadow = true; mesh.receiveShadow = true; sc.add(mesh);
  const orto = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, ext * 12);
  const hh = ext * 0.72, ty = m.meta.H * 0.45;
  const O = (px, py, pz, t = ty, h2 = hh) => { orto.left = -h2 * W / H; orto.right = h2 * W / H; orto.top = h2; orto.bottom = -h2; orto.position.set(px, py, pz); orto.up.set(0, 1, 0); if (Math.abs(px) < 1e-6 && Math.abs(pz) < 1e-6) orto.up.set(0, 0, -1); orto.lookAt(0, t, 0); orto.updateProjectionMatrix(); return orto; };
  const yaw = 33 * PI / 180, pit = 50 * PI / 180, D = ext * 4, gd = [-Math.sin(yaw) * Math.cos(pit) * D, Math.sin(pit) * D, -Math.cos(yaw) * Math.cos(pit) * D];
  // в игре камера смотрит вдоль +X/+Z: здание, чей вход смотрит на −Z (остановка южнее), видно фасадом. Поэтому «как в игре» — с поворотом на 180°
  const views = [[() => O(...gd), PI], [() => O(...gd), PI / 2], [() => O(0, ty, D), 0], [() => O(D, ty, 0), 0], [() => O(0, ty, -D), 0], [() => O(0, D, 0, 0, hh * 0.8), 0]];
  views.forEach(([camF, rot], i) => { mesh.rotation.y = rot; const x = (i % cols) * W, y = (1 - Math.floor(i / cols)) * H; r.setViewport(x, y, W, H); r.setScissor(x, y, W, H); r.render(sc, camF()); });
  return 'ok';
}
// человек: ряд поз из клипов — спереди и «как в игре». o.poses — [[клип, секунда, поворот°], …]; o.tints — цвета [верх, низ, кожа, волосы]
async function viewFolk(id, o) {
  const W = o.w || 1920, H = o.h || 440;
  const cv = document.getElementById('c'); cv.width = W; cv.height = 2 * H;
  const r = window.__r || (window.__r = new THREE.WebGLRenderer({ canvas: cv, antialias: true, preserveDrawingBuffer: true }));
  r.setSize(W, 2 * H, false); r.outputColorSpace = THREE.SRGBColorSpace; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.setScissorTest(true);
  await loadClips('models/mocap.json');
  const T = await loadFolk(id, !!o.small, 64); if (!T || !clips.ready) return 'не загрузилось';
  const sc = new THREE.Scene(); sc.background = new THREE.Color(o.night ? 0x241c30 : 0xcfc6c4);
  const k = o.night ? 0.3 : 1;
  const hm = new THREE.HemisphereLight(0xffffff, 0xffffff, PI); hm.color.setRGB(0.42 * k, 0.36 * k, 0.46 * k); hm.groundColor.setRGB(0.5 * k, 0.36 * k, 0.34 * k); sc.add(hm);
  const d = new THREE.DirectionalLight(0xffffff, PI); d.color.setRGB(0.85 * k, 0.78 * k, 0.425 * k); d.position.set(-6, 9, 12); d.castShadow = true; d.shadow.mapSize.set(2048, 2048);
  const s = d.shadow.camera; s.left = -16; s.right = 16; s.top = 8; s.bottom = -8; s.near = 1; s.far = 60; d.shadow.bias = -0.0006; d.shadow.normalBias = 0.03; sc.add(d);
  const fl = new THREE.DirectionalLight(0xffffff, PI); fl.color.setRGB(0.234 * k, 0.13 * k, 0.161 * k); fl.position.set(0.9, 0.55, 0.25); sc.add(fl);
  const gr = new THREE.Mesh(new THREE.PlaneGeometry(80, 40).rotateX(-PI / 2), new THREE.MeshLambertMaterial({ color: 0xb9aeb0 })); gr.receiveShadow = true; sc.add(gr);
  sc.add(T.mesh);
  const poses = o.poses || [['relax', 0, 0], ['walk', 0, 0], ['walk', 0.29, 0], ['walk', 0.58, 90], ['walk', 0.87, 90], ['sit', 0.5, 30], ['fold', 1, 0], ['talk', 1, -30], ['look', 3, 0], ['clap', 2, 0], ['sad', 2, 180], ['run', 0.2, 90]];
  const tints = o.tints || [T.native, [0xfff6ea, 0x3a4a6a, 0xf2c9a8, 0xe8d090], [0xff5a8a, 0xfff6ea, 0x8f5f42, 0x2a1c1c], [0xffc94a, 0x8a6a4a, 0xd09a74, 0xb8402a], [0x4fa8b8, 0x2a2a3a, 0x6e4630, 0x2a1c1c], [0x9a6aa8, 0xd9c8a8, 0xe6b090, 0xd9d2cc]];
  const q = new Float32Array(KEYS.length * 4), hip = new Float32Array(3), m = new THREE.Matrix4(), e = new THREE.Euler(), qq = new THREE.Quaternion(), n = poses.length, step = o.step || 1.5;
  T.begin();
  poses.forEach(([clip, t, rot, lie], i) => {
    const c = clips.list[clip]; if (!c) return;
    sampleClip(c, t, q, hip);
    e.set(lie ? -PI / 2 + 0.12 : 0, (rot || 0) * PI / 180, 0, 'YXZ'); qq.setFromEuler(e);
    m.compose(new THREE.Vector3((i - (n - 1) / 2) * step, 0, 0), qq, new THREE.Vector3(T.h, T.h, T.h));
    T.put(q, hip, m, tints[i % tints.length]);
  });
  T.end();
  const half = n * step / 2 + 0.4, hh = half * H / W;
  const cam = new THREE.OrthographicCamera(-half, half, hh, -hh, 0.1, 200);
  // спереди
  cam.position.set(0, hh * 0.92, 40); cam.lookAt(0, hh * 0.92, 0); cam.updateMatrixWorld(); r.setViewport(0, H, W, H); r.setScissor(0, H, W, H); r.render(sc, cam);
  // как в игре
  const yaw = 33 * PI / 180, pit = 50 * PI / 180, D = 60;
  // тот же наклон камеры, что в игре (50°), но без поворота: ряд остаётся рядом
  void yaw; cam.position.set(0, Math.sin(pit) * D + 0.8, Math.cos(pit) * D); cam.lookAt(0, 0.8, 0); cam.updateMatrixWorld();
  r.setViewport(0, 0, W, H); r.setScissor(0, 0, W, H); r.render(sc, cam);
  return 'ok ' + T.geo.index.count / 3 + ' треугольников';
}
window.viewModel = async (id, o = {}) => {
  const W = o.w || 640, H = o.h || 440, cols = 3;
  if (MODELS[id] && MODELS[id].kind === 'folk') return viewFolk(id, o);
  const m = await loadModel(id); if (!m) return 'нет модели ' + id;
  if (m.meta.kind === 'prop') return viewProp(m, o);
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
  // стёкла — оболочка кабины; o.glass === 'mark' — залита зелёным и непрозрачна (видно, где она торчит из кузова)
  if (o.glass && m.glassGeo) { const gm = new THREE.Mesh(m.glassGeo, o.glass === 'mark' ? new THREE.MeshBasicMaterial({ color: 0x00ff40 }) : glassMat()); gm.renderOrder = 3; car.add(gm); }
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
  r.clippingPlanes = [...(o.cut ? [new THREE.Plane(new THREE.Vector3(0, -1, 0), o.cut)] : []), ...(o.cutx != null ? [new THREE.Plane(new THREE.Vector3(-1, 0, 0), o.cutx)] : [])];
  list.forEach((vi, i) => {
    const [camF, rot, mark] = views[vi]; car.rotation.y = rot; rings.rotation.y = rot; grid.rotation.y = rot; grid.visible = vi === 5 || vi === 7 || vi === 2 || vi === 8; for (const [gi, g] of grid.children.entries()) g.visible = (vi === 5 && gi < 3) || (vi === 7 && gi >= 3 && gi < 6) || (vi === 2 && gi >= 6 && gi < 9) || (vi === 8 && gi >= 9); rings.visible = mark && !o.clean;
    const x = (i % cols) * W, y = (1 - Math.floor(i / cols)) * H;
    r.setViewport(x, y, W, H); r.setScissor(x, y, W, H); r.render(sc, camF());
  });
  return 'ok';
};
