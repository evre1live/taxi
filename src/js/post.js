// Обработка кадра: настоящее свечение ярких огней, мягкое плечо у пересвета, закатные цвета, затемнение по краям.
// Сцена рисуется в буфер с запасом по яркости (огни там ярче белого), из него берётся свечение и собирается итог.
import * as THREE from 'three';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const HEAD = 'precision highp float; varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel; vec3 s(vec2 o){ return texture2D(tSrc, vUv + o * uTexel).rgb; }\n';
// первый шаг: уменьшить вдвое и оставить только то, что ярче порога (огни, неон, фары)
const FS_PRE = HEAD + `uniform float uThr; uniform float uKnee;
void main(){
  vec3 c = (s(vec2(-1.0,-1.0)) + s(vec2(1.0,-1.0)) + s(vec2(-1.0,1.0)) + s(vec2(1.0,1.0))) * 0.25;
  c = min(c, vec3(24.0));
  float br = max(c.r, max(c.g, c.b));
  float soft = clamp(br - uThr + uKnee, 0.0, 2.0 * uKnee); soft = soft * soft / (4.0 * uKnee + 1e-4);
  c *= max(soft, br - uThr) / max(br, 1e-4);
  gl_FragColor = vec4(c, 1.0);
}`;
// уменьшение и увеличение «двойным фильтром»: широкое мягкое пятно за малое число выборок
const FS_DOWN = HEAD + 'void main(){ vec3 c = texture2D(tSrc, vUv).rgb * 4.0 + s(vec2(-1.0,-1.0)) + s(vec2(1.0,-1.0)) + s(vec2(-1.0,1.0)) + s(vec2(1.0,1.0)); gl_FragColor = vec4(c * 0.125, 1.0); }';
const FS_UP = HEAD + `uniform float uGain;
void main(){
  vec3 c = s(vec2(-2.0,0.0)) + s(vec2(2.0,0.0)) + s(vec2(0.0,-2.0)) + s(vec2(0.0,2.0)) + (s(vec2(-1.0,1.0)) + s(vec2(1.0,1.0)) + s(vec2(-1.0,-1.0)) + s(vec2(1.0,-1.0))) * 2.0;
  gl_FragColor = vec4(c * (uGain / 12.0), 1.0);
}`;
// сборка кадра
const FS_OUT = `precision highp float; varying vec2 vUv;
uniform sampler2D tScene; uniform sampler2D tBloom; uniform float uBloom; uniform float uNight; uniform float uAspect; uniform float uVig; uniform float uGrade; uniform float uTime;
vec3 toS(vec3 c){ c = max(c, vec3(0.0)); return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), c)); }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
void main(){
  vec3 c = texture2D(tScene, vUv).rgb;
  vec3 b = texture2D(tBloom, vUv).rgb;
  c += b * uBloom;
  // плечо: всё, что ярче 0,8, плавно подходит к белому, а не срезается
  vec3 o = max(c - 0.8, vec3(0.0)); c = min(c, vec3(0.8)) + 0.2 * (1.0 - exp(-o * 5.0));
  c = toS(c);
  // цвет: тени — в бирюзу (вечером в сирень), света — в тёплое; чуть контраста и насыщенности
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 sh = mix(vec3(0.955, 1.0, 1.045), vec3(0.99, 0.955, 1.07), uNight), hi = vec3(1.035, 1.0, 0.955);
  c *= mix(vec3(1.0), mix(sh, hi, smoothstep(0.08, 0.78, l)), uGrade);
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.14 * uGrade);
  l = dot(c, vec3(0.299, 0.587, 0.114)); c = mix(vec3(l), c, 1.0 + 0.09 * uGrade);
  vec2 d = (vUv - 0.5) * vec2(clamp(uAspect, 0.6, 1.9), 1.0) / max(1.0, clamp(uAspect, 0.6, 1.9));
  c *= 1.0 - uVig * smoothstep(0.34, 0.74, length(d));
  c += (hash(gl_FragCoord.xy + fract(uTime) * 61.0) - 0.5) / 255.0; // от полос на плавных переходах
  gl_FragColor = vec4(c, 1.0);
}`;

export class Post {
  constructor(renderer) {
    this.r = renderer;
    const x = renderer.extensions;
    this.ok = !!(renderer.capabilities.isWebGL2 !== false && (x.has('EXT_color_buffer_float') || x.has('EXT_color_buffer_half_float')));
    this.on = false; this.levels = 5; this.w = 0; this.h = 0; this.samples = 4;
    this.bloom = 0.2; this.thr = 1.5; this.knee = 0.35; this.vig = 0.16; this.grade = 1;
    this.cam = new THREE.Camera();
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 2, 0, 0, 2]), 2));
    this.tri = new THREE.Mesh(g, null); this.tri.frustumCulled = false;
    const mk = (fs, uni, add) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: fs, uniforms: { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, ...uni }, depthTest: false, depthWrite: false, toneMapped: false,
      ...(add ? { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation, transparent: true } : { blending: THREE.NoBlending }) });
    this.mPre = mk(FS_PRE, { uThr: { value: 1.5 }, uKnee: { value: 0.35 } });
    this.mDown = mk(FS_DOWN, {});
    this.mUp = mk(FS_UP, { uGain: { value: 1 } }, true);
    this.mOut = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS_OUT, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending,
      uniforms: { tScene: { value: null }, tBloom: { value: null }, uBloom: { value: 0.2 }, uNight: { value: 0 }, uAspect: { value: 1 }, uVig: { value: 0.16 }, uGrade: { value: 1 }, uTime: { value: 0 } } });
    this.rt = null; this.chain = [];
  }
  dispose() { if (this.rt) this.rt.dispose(); for (const t of this.chain) t.dispose(); this.rt = null; this.chain = []; this.w = this.h = 0; }
  // true — буферы готовы; false — видеокарта не умеет такие буферы, обработку надо выключить
  size(w, h) {
    if (w === this.w && h === this.h && this.rt && this.rt.samples === this.samples) return true;
    this.dispose(); this.w = w; this.h = h;
    const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false };
    this.rt = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, stencilBuffer: true, samples: this.samples });
    let cw = w, ch = h;
    for (let i = 0; i < this.levels; i++) { cw = Math.max(2, cw >> 1); ch = Math.max(2, ch >> 1); this.chain.push(new THREE.WebGLRenderTarget(cw, ch, { ...o, depthBuffer: false, stencilBuffer: false })); if (cw <= 8 || ch <= 8) break; }
    // проверка: браузер должен принять такие буферы, иначе вместо игры будет чёрный экран
    const r = this.r, gl = r.getContext(), good = (t) => { r.setRenderTarget(t); return gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE; };
    let ok = good(this.chain[0]) && good(this.rt);
    if (!ok && this.samples > 0 && good(this.chain[0])) { // без сглаживания в буфере — попробуем так
      this.rt.dispose(); this.samples = 0; this.rt = new THREE.WebGLRenderTarget(w, h, { ...o, depthBuffer: true, stencilBuffer: true, samples: 0 }); ok = good(this.rt);
    }
    r.setRenderTarget(null);
    if (!ok) { this.dispose(); this.ok = false; this.on = false; }
    return ok;
  }
  pass(mat, src, dst, tw, th) { mat.uniforms.tSrc.value = src.texture; mat.uniforms.uTexel.value.set(tw / src.width, th / src.height); this.tri.material = mat; this.r.setRenderTarget(dst); this.r.render(this.tri, this.cam); }
  // сцена → буфер → свечение → экран (vp — окно на экране в CSS-пикселях или null)
  render(scene, camera, vp, W, H, dpr, night, time) {
    const r = this.r, w = Math.max(4, Math.round((vp ? vp.w : W) * dpr)), h = Math.max(4, Math.round((vp ? vp.h : H) * dpr));
    if (!this.size(w, h)) return false;
    const ac = r.autoClear;
    r.setRenderTarget(this.rt); r.setScissorTest(false); r.autoClear = true; r.render(scene, camera);
    const sm = r.shadowMap.autoUpdate, nu = r.shadowMap.needsUpdate; r.autoClear = false; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false;
    const C = this.chain;
    this.mPre.uniforms.uThr.value = this.thr; this.mPre.uniforms.uKnee.value = this.knee;
    this.pass(this.mPre, this.rt, C[0], 1, 1);
    for (let i = 1; i < C.length; i++) this.pass(this.mDown, C[i - 1], C[i], 1, 1);
    for (let i = C.length - 1; i > 0; i--) this.pass(this.mUp, C[i], C[i - 1], 0.5, 0.5);
    const u = this.mOut.uniforms; u.tScene.value = this.rt.texture; u.tBloom.value = C[0].texture; u.uBloom.value = this.bloom; u.uNight.value = night; u.uAspect.value = w / h; u.uVig.value = this.vig; u.uGrade.value = this.grade; u.uTime.value = time || 0;
    r.setRenderTarget(null);
    if (vp) { const y = H - vp.y - vp.h; r.setScissorTest(true); r.setViewport(vp.x, y, vp.w, vp.h); r.setScissor(vp.x, y, vp.w, vp.h); } else { r.setScissorTest(false); r.setViewport(0, 0, W, H); }
    this.tri.material = this.mOut; r.render(this.tri, this.cam);
    r.autoClear = ac; r.shadowMap.autoUpdate = sm; r.shadowMap.needsUpdate = nu;
  }
}
