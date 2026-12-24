// The renderer: cascaded shadows, HDR scene, water with refraction and reflections, light shafts, bloom, grading.
import * as T from '../vendor/three.module.min.js';
import * as S from './shaders.js';
import { buildTextures } from './textures.js';
import { rng, clamp, lerp, smooth } from './noise.js';

export const QUALITY = {
  low: { name: 'Fast', scale: 0.65, mp: 1.2, shadow: 1024, ssr: 0, rays: 0, view: 6, casc2: 1 },
  medium: { name: 'Balanced', scale: 0.8, mp: 2.4, shadow: 1536, ssr: 1, rays: 1, view: 8, casc2: 1 },
  high: { name: 'Beautiful', scale: 1, mp: 4.2, shadow: 2048, ssr: 1, rays: 1, view: 10, casc2: 1 },
  ultra: { name: 'Ultra', scale: 1.25, mp: 6, shadow: 3072, ssr: 1, rays: 1, view: 13, casc2: 1 },
};
const MAXQ = 60000;
const c3 = (r, g, b) => new T.Vector3(r, g, b);
const mixc = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

const OLY_SKY = [
  { at: 0, sun: [0.62, 0.40, -0.52], col: [3.5, 2.35, 1.25], amb: [0.60, 0.62, 0.86], zen: [0.10, 0.27, 0.68], hor: [1.0, 0.74, 0.50], glow: [1.5, 0.72, 0.24], night: 0, cloud: 0.46, ray: 1.1, exp: 0.84 },
  { at: 420, sun: [0.42, 0.72, 0.30], col: [3.5, 3.05, 2.4], amb: [0.62, 0.74, 1.0], zen: [0.07, 0.25, 0.74], hor: [0.66, 0.78, 0.94], glow: [0.6, 0.42, 0.2], night: 0, cloud: 0.48, ray: 0.6, exp: 0.74 },
  { at: 760, sun: [-0.55, 0.42, -0.2], col: [3.5, 2.5, 1.45], amb: [0.60, 0.62, 0.84], zen: [0.10, 0.26, 0.66], hor: [0.95, 0.76, 0.56], glow: [1.2, 0.62, 0.24], night: 0, cloud: 0.5, ray: 0.9, exp: 0.82 },
  { at: 980, sun: [-0.72, 0.13, -0.66], col: [3.5, 1.35, 0.5], amb: [0.56, 0.42, 0.62], zen: [0.16, 0.13, 0.42], hor: [1.05, 0.44, 0.26], glow: [2.0, 0.75, 0.25], night: 0.06, cloud: 0.52, ray: 1.5, exp: 1.0 },
  { at: 1180, sun: [-0.4, -0.34, 0.5], col: [0.34, 0.44, 0.8], amb: [0.10, 0.12, 0.24], zen: [0.010, 0.014, 0.05], hor: [0.06, 0.07, 0.16], glow: [0.2, 0.1, 0.25], night: 1, cloud: 0.4, ray: 1.0, exp: 1.9 },
  { at: 1400, sun: [0.3, -0.5, 0.5], col: [0.34, 0.40, 0.72], amb: [0.10, 0.12, 0.22], zen: [0.014, 0.017, 0.042], hor: [0.075, 0.08, 0.15], glow: [0.3, 0.25, 0.5], night: 0.8, cloud: 0.3, ray: 0.8, exp: 1.5 },
];
export class Renderer {
  constructor(canvas) {
    this.gl = new T.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', stencil: false, depth: false });
    const g = this.gl; g.setPixelRatio(1); g.autoClear = false; g.info.autoReset = false;
    this.ctx = g.getContext();
    this.cam = new T.PerspectiveCamera(72, 1, 0.06, 900); this.cam.rotation.order = 'YXZ';
    this.scene = new T.Scene(); this.water = new T.Scene(); this.ui = new T.Scene();
    for (const s of [this.scene, this.water, this.ui]) s.matrixWorldAutoUpdate = false;
    const u = (v) => ({ value: v });
    const noise = this.noiseTex();
    const tx = buildTextures(), arr = (d) => { const t = new T.DataArrayTexture(d, 16, 16, tx.n); t.format = T.RGBAFormat; t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.NearestFilter; t.minFilter = T.NearestMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; t.anisotropy = 16; return t; };
    this.U = {
      uTime: u(0), uCam: u(c3(0, 0, 0)), uSunDir: u(c3(0, 1, 0)), uLightDir: u(c3(0, 1, 0)), uSunCol: u(c3(3, 3, 3)), uAmb: u(c3(1, 1, 1)), uZen: u(c3(0.1, 0.3, 0.8)), uHor: u(c3(0.6, 0.7, 0.9)), uGlow: u(c3(1, 0.5, 0.2)),
      uNight: u(0), uFogD: u(0.006), uOly: u(new T.Vector4()), uOfl: u(new T.Vector4()), uHz: u(new T.Vector4(1, 0, 0, 0)), uDim: u(0), uUnder: u(0), uCave: u(0), uNoise: u(noise), uCloud: u(0.5), uAurora: u(0), uHeld: u(0), uStorm: u(0), uWet: u(0), uSnow: u(0), uBlood: u(0),
      uTex: u(arr(tx.color)), uMat: u(arr(tx.mat)), uSh0: u(null), uSh1: u(null), uSM0: u(new T.Matrix4()), uSM1: u(new T.Matrix4()), uShOn: u(1), uShTexel: u(1 / 2048), uLVP: u(new T.Matrix4()), uShadowPass: u(0),
      uScene: u(null), uDepth: u(null), uInvVP: u(new T.Matrix4()), uVP: u(new T.Matrix4()), uRes: u(new T.Vector2()), uSSR: u(1), uRayAmt: u(1),
    };
    const U = this.U;
    this.mTerrain = this.mat(S.TERRAIN_VS, S.TERRAIN_FS, {});
    this.mTerrainSh = this.mat(S.TERRAIN_SH_VS, S.TERRAIN_SH_FS, {}, { side: T.DoubleSide, colorWrite: false });
    this.mWater = this.mat(S.WATER_VS, S.WATER_FS, {}, { side: T.DoubleSide });
    // sky
    this.quadGeo = new T.BufferGeometry(); this.quadGeo.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    const sky = new T.Mesh(this.quadGeo, this.mat(S.FS_VS, S.SKY_FS, {}, { depthWrite: false, depthFunc: T.LessEqualDepth })); sky.frustumCulled = false; sky.renderOrder = 50; this.scene.add(sky); this.sky = sky;
    // fullscreen passes
    const post = (fs, un) => this.mat(S.FS_VS, fs, un, { depthTest: false, depthWrite: false }, true);
    this.pCopy = post(S.COPY_FS, { uA: u(null) });
    this.pRays = post(S.RAYS_FS, U);
    this.pDown = post(S.DOWN_FS, { uA: u(null), uPx: u(new T.Vector2()), uTh: u(0) });
    this.pUp = post(S.UP_FS, { uA: u(null), uB: u(null), uPx: u(new T.Vector2()), uK: u(1) });
    this.pFinal = post(S.FINAL_FS, { uA: u(null), uBloom: u(null), uRays: u(null), uExp: u(1), uFlash: u(c3(0, 0, 0)), uHurt: u(0), uDesat: u(0), uTime: U.uTime, uRes: U.uRes, uWob: u(0), uGam: u(1), uGl: u(0.03) });
    this.pSharp = post(S.SHARP_FS, { uA: u(null), uDepth: U.uDepth, uPx: u(new T.Vector2()), uNF: u(new T.Vector2(this.cam.near, this.cam.far)), uUp: u(1) });
    this.fsq = new T.Mesh(this.quadGeo, this.pCopy); this.fsq.frustumCulled = false; this.fsScene = new T.Scene(); this.fsScene.add(this.fsq); this.fsCam = new T.Camera();
    // shared quad index
    const ix = new Uint32Array(MAXQ * 6); for (let i = 0; i < MAXQ; i++) ix.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    this.quadIx = new T.BufferAttribute(ix, 1);
    this.lightCam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.exposure = 1; this.caveAmt = 0;
    this.particles(); this.rings = []; this.crackMesh();
    this.setQuality('high');
  }
  mat(vs, fs, un = {}, o = {}, bare = false) {
    return new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: bare ? un : { ...this.U, ...un }, side: T.FrontSide, ...o });
  }
  noiseTex() {
    const N = 256, d = new Uint8Array(N * N), r = rng(99), g = [];
    for (const cells of [8, 16, 32]) g.push([cells, Float32Array.from({ length: cells * cells }, () => r())]);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let v = 0, w = 0;
      g.forEach(([c, a], k) => { const u = (x / N) * c, q = (y / N) * c, i = u | 0, j = q | 0; let s = u - i, t = q - j; s = s * s * (3 - 2 * s); t = t * t * (3 - 2 * t); const G = (p, z) => a[(z % c) * c + (p % c)], m = [1, 0.5, 0.25][k]; v += m * lerp(lerp(G(i, j), G(i + 1, j), s), lerp(G(i, j + 1), G(i + 1, j + 1), s), t); w += m; });
      d[y * N + x] = clamp((v / w - 0.5) * 1.5 + 0.5, 0, 1) * 255;
    }
    const t = new T.DataTexture(d, N, N, T.RedFormat, T.UnsignedByteType); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
  }
  setQuality(k) {
    this.q = QUALITY[k] ?? QUALITY.high; this.qKey = k;
    const n = this.q.shadow;
    for (const s of this.sh ?? []) { s.depthTexture.dispose(); s.dispose(); }
    this.sh = [0, 1].map(() => { const d = new T.DepthTexture(n, n, T.UnsignedIntType); d.compareFunction = T.LessEqualCompare; d.minFilter = d.magFilter = T.LinearFilter; return new T.WebGLRenderTarget(n, n, { depthTexture: d, minFilter: T.NearestFilter, magFilter: T.NearestFilter, generateMipmaps: false }); });
    this.U.uSh0.value = this.sh[0].depthTexture; this.U.uSh1.value = this.sh[1].depthTexture; this.U.uShTexel.value = 1 / n; this.U.uSSR.value = this.q.ssr;
    for (const t of this.sh) { this.gl.setRenderTarget(t); this.gl.clear(true, true, false); } this.gl.setRenderTarget(null); this.smReady = false;
    if (this.cw) this.resize(this.cw, this.ch, true);
  }
  // The canvas always has the real pixels of the screen (up to 6 million). The 3D picture may be drawn smaller; the last pass enlarges and sharpens it.
  native(w, h) { return Math.min(3, Math.max(1, window.devicePixelRatio || 1), Math.sqrt(6e6 / Math.max(1, w * h))); }
  // How many pixels to draw per css pixel. Phones and tablets pack 2 or 3 real pixels into each css pixel, so
  // drawing one per css pixel looks blurry. `mp` caps the total in megapixels, `dyn` is the automatic slowdown guard.
  sharp(w, h) { const d = Math.min(3, Math.max(1, window.devicePixelRatio || 1)), top = Math.min(d * this.q.scale, Math.max(d, 1.3), Math.sqrt((this.q.mp * 1e6) / Math.max(1, w * h))); return Math.max(0.55, top * (this.dyn ?? 1)); }
  resize(w, h, force) {   // css pixels
    const s = this.sharp(w, h), W = Math.max(2, Math.round(w * s)), Hh = Math.max(2, Math.round(h * s));
    const n = this.native(w, h), VW = Math.max(2, Math.round(w * n)), VH = Math.max(2, Math.round(h * n));
    if (!force && this.W === W && this.H === Hh && this.VW === VW && this.VH === VH) return;
    this.cw = w; this.ch = h; this.W = W; this.H = Hh;
    if (this.VW !== VW || this.VH !== VH) { this.VW = VW; this.VH = VH; this.gl.setSize(VW, VH, false); } this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.U.uRes.value.set(W, Hh);
    for (const t of this.rts ?? []) { t.depthTexture?.dispose(); t.dispose(); }
    const rt = (a, b, o = {}) => new T.WebGLRenderTarget(Math.max(1, a | 0), Math.max(1, b | 0), { type: T.HalfFloatType, format: T.RGBAFormat, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, depthBuffer: false, ...o });
    const dt = new T.DepthTexture(W, Hh, T.UnsignedIntType); dt.minFilter = dt.magFilter = T.NearestFilter;
    this.rtA = rt(W, Hh, { depthBuffer: true, depthTexture: dt }); this.rtB = rt(W, Hh, { depthBuffer: true }); this.rtR = rt(W / 2, Hh / 2); this.rtL = rt(W, Hh, { type: T.UnsignedByteType });
    this.bl = []; let a = W / 2, b = Hh / 2; const lv = s > 1.4 ? 7 : 6; for (let i = 0; i < lv && Math.min(a, b) > 6; i++) { this.bl.push(rt(a, b)); a /= 2; b /= 2; }
    this.blu = this.bl.slice(0, -1).map((t) => rt(t.width, t.height));
    this.rts = [this.rtA, this.rtB, this.rtR, this.rtL, ...this.bl, ...this.blu];
    this.U.uDepth.value = dt; this.U.uScene.value = this.rtA.texture;
  }
  pass(m, target) { this.fsq.material = m; this.gl.setRenderTarget(target); this.gl.render(this.fsScene, this.fsCam); }

  chunkMesh(data, cx, cz, kind) {
    const n = data.length / 12; if (!n) return null;
    const g = new T.BufferGeometry(); const at = new T.BufferAttribute(data, 3); g.setAttribute('d', at); g.setIndex(this.quadIx); g.setDrawRange(0, Math.min(n, MAXQ) * 6);
    let lo = 4095, hi = 0; for (let i = 0; i < data.length; i += 12) { const y = (data[i] >>> 9) & 4095; if (y < lo) lo = y; if (y > hi) hi = y; }
    lo /= 16; hi /= 16; g.boundingSphere = new T.Sphere(c3(8, (lo + hi) / 2, 8), Math.hypot(12, (hi - lo) / 2 + 1.5));
    const m = new T.Mesh(g, kind === 'water' ? this.mWater : this.mTerrain); m.position.set(cx * 16, 0, cz * 16); m.updateMatrixWorld(); m.matrixAutoUpdate = false;
    at.onUpload(function () { this.array = null; });   // the graphics chip has its own copy now
    m.userData.shadow = kind === 'lit' ? this.mTerrainSh : null; m.userData.cx = cx * 16 + 8; m.userData.cz = cz * 16 + 8;
    (kind === 'water' ? this.water : this.scene).add(m);
    return m;
  }
  freeMesh(m) { if (!m) return; m.parent?.remove(m); m.geometry.setIndex(null); m.geometry.dispose(); }

  particles() {
    const N = this.pMax = 1400, box = new T.BoxGeometry(1, 1, 1), g = new T.InstancedBufferGeometry(); g.index = box.index; g.setAttribute('position', box.attributes.position); g.setAttribute('normal', box.attributes.normal);
    this.iP = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.iC = new T.InstancedBufferAttribute(new Float32Array(N * 4), 4); this.iP.setUsage(T.DynamicDrawUsage); this.iC.setUsage(T.DynamicDrawUsage);
    g.setAttribute('iP', this.iP); g.setAttribute('iC', this.iC); g.instanceCount = 0;
    this.pMesh = new T.Mesh(g, this.mat(S.PART_VS, S.PART_FS)); this.pMesh.frustumCulled = false; this.scene.add(this.pMesh);
  }
  // the streak a blade leaves in the air
  trail(n = 72) {
    const g = new T.BufferGeometry(), p = new T.BufferAttribute(new Float32Array(n * 6), 3), k = new T.BufferAttribute(new Float32Array(n * 4), 2), ix = []; p.usage = k.usage = T.DynamicDrawUsage; g.setAttribute('position', p); g.setAttribute('k', k); for (let i = 0; i < n - 1; i++) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3); g.setIndex(ix);
    const u = { uCol: { value: new T.Vector4(1, 1, 1, 1) }, uFp: { value: 0 } }, m = new T.Mesh(g, this.mat(S.TRAIL_VS, S.TRAIL_FS, u, { transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, blending: T.AdditiveBlending })); m.frustumCulled = false; m.renderOrder = 7; m.visible = false; this.water.add(m); return { m, u, p, k, n };
  }
  ring(x, y, z, r, col = [1, 0.25, 0.1], mode = 0) {
    this.ringGeo ??= (() => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, 0, -1, 1, 0, 1, 1, 0, -1, -1, 0, -1, -1, 0, 1, 1, 0, 1]), 3)); return g; })();
    const u = { uCol: { value: new T.Vector4(...col, 1) }, uT: { value: 0 }, uR: { value: r }, uMode: { value: mode }, uModel: { value: new T.Matrix4() } };
    const m = new T.Mesh(this.ringGeo, this.mat(S.RING_VS, S.RING_FS, u, { transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide })); m.frustumCulled = false; m.renderOrder = 5;
    const o = { m, u, place: (X, Y, Z, R) => { u.uR.value = R; u.uModel.value.makeScale(R, 1, R).setPosition(X, Y + 0.05, Z); }, t: (v) => (u.uT.value = v), free: () => { this.water.remove(m); m.material.dispose(); } };
    o.place(x, y, z, r); this.water.add(m); return o;
  }
  crackMesh() {
    const vs = S.COMMON + `in vec3 position; in vec3 normal; uniform vec3 uPos; uniform vec3 uMin; uniform vec3 uMax; uniform mat4 viewMatrix; uniform mat4 projectionMatrix; out vec3 vP; out vec3 vN; out vec3 vL; void main(){ vec3 p=position+.5; vL=p; vP=mix(uMin,uMax,p); vN=normal; gl_Position=projectionMatrix*viewMatrix*vec4(uPos+vP+normal*.004,1.); }`;
    const fs = S.COMMON + `uniform float uProg; uniform sampler2D uDepth; in vec3 vP; in vec3 vN; in vec3 vL; out vec4 oC; void main(){ float z=texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r; if(gl_FragCoord.z>z+.00001) discard; vec2 u=abs(vN.x)>.5?vP.zy:abs(vN.y)>.5?vP.xz:vP.xy; vec2 g=floor(u*16.); vec2 l=abs(vN.x)>.5?vL.zy:abs(vN.y)>.5?vL.xz:vL.xy; vec2 e=min(l,1.-l); float ed=step(min(e.x,e.y),.012);
      float n=abs(nz(g/16.*.055+.13)-.5)+abs(nz(g.yx/16.*.09+.4)-.5)*.35; float c=step(n,uProg*.17)*step(.01,uProg); if(ed+c<.5) discard; oC=c>.5?vec4(.015,.012,.01,.78):vec4(.9,.95,1.,.5); }`;
    const u = { uPos: { value: c3(0, 0, 0) }, uMin: { value: c3(0, 0, 0) }, uMax: { value: c3(1, 1, 1) }, uProg: { value: 0 } };
    this.crack = new T.Mesh(new T.BoxGeometry(1, 1, 1), this.mat(vs, fs, u, { transparent: true, depthTest: false, depthWrite: false })); this.crack.frustumCulled = false; this.crack.visible = false; this.crack.renderOrder = 6; this.water.add(this.crack); this.crackU = u;
  }

  // what falls from the sky: thousands of drops that the graphics chip moves on its own
  precipMesh() {
    const N = 5200, q = new T.BufferGeometry(), g = new T.InstancedBufferGeometry(), b = new Float32Array(N * 4), r = rng(77); q.setAttribute('position', new T.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); g.setAttribute('position', q.attributes.position); g.setIndex([0, 1, 2, 0, 2, 3]); for (let i = 0; i < b.length; i++) b[i] = r(); g.setAttribute('iB', new T.InstancedBufferAttribute(b, 4)); g.instanceCount = 0;
    const u = (v) => ({ value: v }), rd = this.roof = new Float32Array(64 * 64).fill(-99), rt = this.roofT = new T.DataTexture(rd, 64, 64, T.RedFormat, T.FloatType); rt.magFilter = rt.minFilter = T.NearestFilter; rt.needsUpdate = true; this.roofK = new Float64Array(64 * 64).fill(NaN); this.roofQ = []; this.roofI = 0;
    this.preU = { uRoof: u(rt), uPo: u(c3(0, 0, 0)), uPv: u(c3(0, -20, 0)), uPs: u(new T.Vector4(0.02, 0.6, 0, 0)), uPc: u(new T.Vector4(1, 1, 1, 0.4)), uPb: u(c3(46, 26, 46)) };
    this.pre = new T.Mesh(g, this.mat(S.PRE_VS, S.PRE_FS, this.preU, { transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide })); this.pre.frustumCulled = false; this.pre.visible = false; this.pre.renderOrder = 8; this.water.add(this.pre); this.preN = N;
  }
  precip(dt, D, amt, world, P) {
    if (!this.pre) this.precipMesh(); const m = this.pre, on = amt > 0.02 && !!D.fall; m.visible = on; if (!on || !world) return; const U = this.preU, F = D.fall, v = D.v, B = U.uPb.value, o = U.uPo.value;
    if (this.roofW !== world) { this.roofW = world; this.roofK.fill(NaN); this.roof.fill(999); this.roofQ.length = 0; this.roofC = null; }
    // the columns around you: those that just came into reach first, then all of them again and again, because blocks change
    const X = Math.floor(P.x), Z = Math.floor(P.z), key = X + ',' + Z; if (key !== this.roofC) { this.roofC = key; this.roofQ.length = 0; for (let i = -32; i < 32; i++) for (let k = -32; k < 32; k++) { const x = X + i, z = Z + k, j = (x & 63) + 64 * (z & 63); if (this.roofK[j] !== x * 1e6 + z) this.roofQ.push(x, z, i * i + k * k); } if (this.roofQ.length > 3000) { const a = []; for (let i = 0; i < this.roofQ.length; i += 3) a.push([this.roofQ[i], this.roofQ[i + 1], this.roofQ[i + 2]]); a.sort((p, q) => q[2] - p[2]); this.roofQ = a.flat(); } }
    const top = Math.min(188, Math.floor(P.y) + 34), col = (x, z) => { const j = (x & 63) + 64 * (z & 63); if (!world.ready(x, z)) { this.roof[j] = 999; return; } let y = top; for (; y > 1; y--) { const b = world.block(x, y, z); if (b.solid || b.liquid || b.key.endsWith('_leaves')) break; } this.roof[j] = y + (y > 1 ? 1 : -40); this.roofK[j] = x * 1e6 + z; };
    for (let n = 0; n < 260 && this.roofQ.length; n++) { this.roofQ.pop(); const z = this.roofQ.pop(), x = this.roofQ.pop(); col(x, z); } for (let n = 0; n < 40; n++) { const i = (this.roofI = (this.roofI + 1) & 4095), dx = i & 63, dz = i >> 6; col(X - 32 + dx, Z - 32 + dz); } this.roofT.needsUpdate = true;
    const flat = Math.abs(v[1]) < 2 && v[0] > 9; B.set(flat ? 40 : 42, flat ? 14 : 24, flat ? 40 : 42); o.x = (o.x + v[0] * dt) % (B.x * 4); o.y = (o.y + v[1] * dt) % (B.y * 4); o.z = (o.z + v[2] * dt) % (B.z * 4); U.uPv.value.set(...v); U.uPs.value.set(F.size[0], F.size[1], F.sway, F.kind); U.uPc.value.set(...F.col, F.kind === 0 ? (flat ? 0.7 : 0.5) : 0.95);
    m.geometry.instanceCount = Math.round(this.preN * amt * ({ low: 0.4, medium: 0.65, high: 0.85, ultra: 1 }[this.qKey] ?? 0.8));
  }
  bolt(x, y, z, o = {}) {
    const p = [], k = [], ix = [], seg = (a, b, w, f) => { for (const [i, j] of [[1, 0], [0, 1]]) { const n = p.length / 3; p.push(a[0] - i * w, a[1], a[2] - j * w, a[0] + i * w, a[1], a[2] + j * w, b[0] + i * w, b[1], b[2] + j * w, b[0] - i * w, b[1], b[2] - j * w); k.push(0, f, 1, f, 1, f, 0, f); ix.push(n, n + 1, n + 2, n, n + 2, n + 3); } }, H = o.h ?? 78, W = o.w ?? 0.55;
    const run = (a, dx, dz, len, w, f, lvl) => { let c = a; const n = Math.ceil(len / 3.4); for (let i = 0; i < n; i++) { const e = [c[0] + dx + (Math.random() - 0.5) * 3.2, c[1] - len / n, c[2] + dz + (Math.random() - 0.5) * 3.2]; if (!lvl && i === n - 1) { e[0] = x; e[1] = y; e[2] = z; } seg(c, e, w, f); if (lvl < 2 && Math.random() < 0.2) run(e, (Math.random() - 0.5) * 3.6, (Math.random() - 0.5) * 3.6, len * (0.18 + Math.random() * 0.22), w * 0.5, f * 0.6, lvl + 1); c = e; } };
    const sx = x + (Math.random() - 0.5) * 22, sz = z + (Math.random() - 0.5) * 22; run([sx, y + H, sz], (x - sx) / (H / 3.4), (z - sz) / (H / 3.4), H, W, 1, 0);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); g.setAttribute('k', new T.BufferAttribute(new Float32Array(k), 2)); g.setIndex(ix); const u = { uFade2: { value: 1 }, uCol3: { value: c3(...(o.col ?? [0.62, 0.8, 1])) } }, m = new T.Mesh(g, this.mat(S.BOLT_VS, S.BOLT_FS, u, { transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); m.frustumCulled = false; m.renderOrder = 7; this.water.add(m); (this.bolts ??= []).push({ m, u, t: 0, len: o.len ?? 0.42 });
  }
  // clouds, haze, wet ground and lightning laid over the light of the hour
  weather(A, red) {
    const U = this.U, open = 1 - this.caveAmt, over = A.over * open, L = U.uHor.value, lum = Math.max(0.02, L.x * 0.3 + L.y * 0.5 + L.z * 0.2), haze = clamp(Math.max(A.over * 0.8, A.vis * 26, A.tint ?? 0), 0, 0.94) * open, mixv = (v, c, t) => v.set(lerp(v.x, c[0], t), lerp(v.y, c[1], t), lerp(v.z, c[2], t));
    U.uStorm.value = over; U.uWet.value = A.wet; U.uSnow.value = A.snow; const nt = U.uNight.value; U.uSunCol.value.multiplyScalar(1 - A.dim * open * lerp(0.94, 0.45, nt)); const n = A.col[0] * 0.3 + A.col[1] * 0.5 + A.col[2] * 0.2, bright = lum * Math.min(1.15, 0.35 + n), c = A.col.map((v) => (v / n) * bright);
    mixv(U.uHor.value, c, haze); mixv(U.uZen.value, c.map((v) => v * 0.72), haze); U.uGlow.value.multiplyScalar(1 - haze * 0.9); const a = U.uAmb.value, am = a.x * 0.3 + a.y * 0.5 + a.z * 0.2; mixv(a, [am * 0.95, am * 0.99, am * 1.06], A.over * 0.6 * open); a.multiplyScalar(1 - A.dim * lerp(0.28, -0.35, nt) * open);
    if (A.vis > 0.0005) U.uFogD.value = Math.max(U.uFogD.value, lerp(U.uFogD.value, A.vis, open)); if (A.vis * 26 > 0.6 || A.over > 0.6) U.uRayAmt.value *= 1 - A.dim * 0.9;
    if (red > 0) { const k = red * U.uNight.value; mixv(U.uSunCol.value, [0.46, 0.1, 0.075], k * 0.9); mixv(U.uHor.value, [0.15, 0.022, 0.02], k * 0.85); mixv(U.uZen.value, [0.035, 0.006, 0.012], k * 0.85); mixv(U.uAmb.value, [0.115, 0.05, 0.062], k * 0.8); U.uAurora.value *= 1 - k; } U.uBlood.value = red;
    if (A.flash > 0) { const f = A.flash * open * (U.uDim.value > 4.5 ? 0.3 : 1); U.uAmb.value.addScalar(f * 1.5); U.uHor.value.addScalar(f * 0.55); U.uZen.value.addScalar(f * 0.35); }
  }

  // time: 0..1, 0.25 = noon-ish sunrise offset handled by caller. dim 0 or 1.
  atmosphere(time, dim, dt, env) {
    const U = this.U, a = time * Math.PI * 2, sun = c3(Math.cos(a), Math.sin(a), 0.38).normalize(); let e = sun.y;
    U.uDim.value = dim;
    this.caveAmt = lerp(this.caveAmt, env.cave, Math.min(1, dt * 2.2)); U.uCave.value = this.caveAmt;
    if (dim === 1) {
      const s = c3(0.35, 0.62, -0.5).normalize(); U.uSunDir.value.copy(s); U.uLightDir.value.copy(s);
      U.uSunCol.value.set(2.1, 0.95, 0.5); U.uAmb.value.set(0.5, 0.27, 0.26); U.uZen.value.set(0.07, 0.022, 0.03); U.uHor.value.set(0.72, 0.2, 0.07); U.uGlow.value.set(1.3, 0.45, 0.1); U.uNight.value = 0; U.uCloud.value = 0.55; U.uAurora.value = 0; U.uFogD.value = 0.0098 * Math.min(1, 10 / (env.view ?? 10)); U.uRayAmt.value = 0.55;
      this.exposure = lerp(this.exposure, 1.05 + this.caveAmt * 0.4, Math.min(1, dt)); return;
    }
    if (dim === 3) {
      const s = c3(-0.3, 0.52, -0.62).normalize(); U.uSunDir.value.copy(s); U.uLightDir.value.copy(s);
      U.uSunCol.value.set(1.25, 0.72, 1.5); U.uAmb.value.set(0.3, 0.34, 0.5); U.uZen.value.set(0.016, 0.010, 0.036); U.uHor.value.set(0.13, 0.10, 0.23); U.uGlow.value.set(0.7, 0.2, 0.75); U.uNight.value = 0; U.uCloud.value = 0; U.uAurora.value = 0; U.uFogD.value = 0.0085 * Math.min(1, 10 / (env.view ?? 10)); U.uRayAmt.value = 0.8;
      this.exposure = lerp(this.exposure, 1.35 + this.caveAmt * 0.35, Math.min(1, dt)); return;
    }
    if (dim === 4) { // it is always the first morning here
      const s = c3(0.42, 0.40, -0.70).normalize(); U.uSunDir.value.copy(s); U.uLightDir.value.copy(s);
      U.uSunCol.value.set(2.5, 1.75, 1.12); U.uAmb.value.set(0.50, 0.50, 0.80); U.uZen.value.set(0.035, 0.030, 0.17); U.uHor.value.set(0.30, 0.21, 0.42); U.uGlow.value.set(1.0, 0.50, 0.17); U.uNight.value = 0; U.uCloud.value = 0.36; U.uAurora.value = 0; U.uFogD.value = 0.0032 * (10 / Math.max(5, env.view ?? 10)); U.uRayAmt.value = 1.0;
      this.exposure = lerp(this.exposure, 1.0 + this.caveAmt * 0.6, Math.min(1, dt)); return;
    }
    if (dim === 6) { // everything here is lit by what is left of the star, from wherever you stand
      const p = this.cam.position, s = c3(-p.x, 100 - p.y, -p.z), far = s.length(), S = this.star6 ?? { life: 1, dawn: 0, beat: 0 }, w = S.dawn, m = (a, b) => a.map((v, i) => lerp(v, b[i], w)); s.normalize(); U.uSunDir.value.copy(s); const l = c3(s.x, Math.max(s.y, 0) + 0.52, s.z).normalize(); U.uLightDir.value.copy(l); const k = (0.55 + 0.45 * Math.min(1, 420 / Math.max(120, far))) * lerp(0.28, 1, S.life) * (1 + S.beat * 0.3);
      U.uSunCol.value.set(...m([2.55 * k, 1.42 * k, 0.86 * k], [3.3, 2.6, 1.9])); U.uAmb.value.set(...m([0.36, 0.32, 0.56], [0.66, 0.66, 0.86])); U.uZen.value.set(...m([0.006, 0.006, 0.026], [0.16, 0.34, 0.78])); U.uHor.value.set(...m([0.070, 0.036, 0.088], [1.0, 0.68, 0.46])); U.uGlow.value.set(...m([0.50, 0.17, 0.07].map((v) => v * S.life), [1.1, 0.7, 0.35])); U.uNight.value = 0; U.uCloud.value = 0; U.uAurora.value = 0; U.uFogD.value = 0.00088; U.uRayAmt.value = 0.5; U.uOly.value.set(0, 0, 0, 0);
      this.exposure = lerp(this.exposure, lerp(1.22, 1, w) + this.caveAmt * 0.6, Math.min(1, dt)); return;
    }
    if (dim !== 5) U.uOly.value.set(0, 0, 0, 0); else { const z = -(env.z ?? 0), b = (a, c, e, f) => smooth(a, c, z) * (1 - smooth(e, f, z)), F = U.uOfl.value; U.uOly.value.set(lerp(0.24, 1, smooth(860, 1330, z)), b(340, 410, 600, 700), b(-80, 330, 640, 900), 0); F.z = Math.max(0, F.z - dt * (F.z > 0.6 ? 7 : 2.4)); if (F.z <= 0) F.w = 0; }
    if (dim === 5) { // the day passes as you walk: morning at the gate, sunset, night over Hades, a storm at the throne
      const K = OLY_SKY, z = -(env.z ?? 0); let i = 0; while (i < K.length - 2 && z > K[i + 1].at) i++; const A = K[i], C = K[i + 1], t = smooth(0, 1, clamp((z - A.at) / (C.at - A.at), 0, 1)), m = (k) => mixc(A[k], C[k], t), f = (k) => lerp(A[k], C[k], t), S = m('sun'), s = c3(...S).normalize(), night = f('night');
      U.uSunDir.value.copy(s); U.uLightDir.value.copy(s.y < 0.03 ? s.clone().negate() : s); U.uSunCol.value.set(...m('col')); U.uAmb.value.set(...m('amb')); U.uZen.value.set(...m('zen')); U.uHor.value.set(...m('hor')); U.uGlow.value.set(...m('glow')); U.uNight.value = night; U.uCloud.value = f('cloud'); U.uAurora.value = 0; U.uFogD.value = 0.0019 * (10 / Math.max(5, env.view ?? 10)); U.uRayAmt.value = f('ray'); this.exposure = lerp(this.exposure, f('exp') + this.caveAmt * 0.5, Math.min(1, dt)); return;
    }
    const day = smooth(-0.1, 0.22, e), low = Math.exp(-Math.pow((e - 0.04) / 0.17, 2)), night = 1 - smooth(-0.2, 0.02, e);
    let zen = mixc([0.006, 0.010, 0.030], [0.085, 0.25, 0.70], day), hor = mixc([0.022, 0.034, 0.075], [0.52, 0.70, 0.92], day);
    hor = mixc(hor, [0.95, 0.46, 0.24], low * 0.72); zen = mixc(zen, [0.16, 0.16, 0.42], low * 0.5);
    if (dim === 2) { zen = mixc(zen, [0.05, 0.2, 0.78], day * 0.7); hor = mixc(hor, [0.98, 0.84, 0.62], day * 0.45); }
    U.uZen.value.set(...zen); U.uHor.value.set(...hor); U.uSunDir.value.copy(sun); U.uNight.value = night;
    const moon = e < -0.03, k = moon ? smooth(-0.03, -0.16, e) : smooth(-0.03, 0.14, e);
    U.uLightDir.value.copy(moon ? sun.clone().negate() : sun);
    const sc = moon ? [0.17, 0.24, 0.42] : mixc([3.3, 1.45, 0.55], [3.35, 3.0, 2.5], smooth(0.05, 0.5, e));
    U.uSunCol.value.set(...sc.map((v) => v * k));
    U.uAmb.value.set(...mixc([0.045, 0.062, 0.12], mixc([0.62, 0.78, 1.05], [0.62, 0.5, 0.62], low * 0.7), Math.max(day, low * 0.55)));
    U.uGlow.value.set(1.5 * low + 0.15 * day, 0.62 * low + 0.14 * day, 0.2 * low + 0.12 * day); U.uCloud.value = env.cloud ?? 0.5; U.uAurora.value = lerp(U.uAurora.value, env.aurora ?? 0, Math.min(1, dt * 0.5));
    U.uFogD.value = lerp(0.0043, 0.0060, low) * (env.fog ?? 1) * (dim === 2 ? 0.7 : 1) * (10 / Math.max(5, env.view ?? 10)); U.uRayAmt.value = (0.42 + low * 1.0) * (moon ? 1.4 : 1);
    const target = lerp(lerp(1.0, 2.5, night), 1.7, this.caveAmt);
    this.exposure = lerp(this.exposure, target, Math.min(1, dt * 1.6));
  }

  shadows(center) {
    const U = this.U, g = this.gl, L = U.uLightDir.value, on = this.q.shadow > 0 && Math.max(U.uSunCol.value.x, U.uSunCol.value.z) > 0.02 && this.caveAmt < 0.98;
    U.uShOn.value = on ? 1 : 0; if (!on) return;
    U.uShadowPass.value = 1;
    const list = this.scene.children, saved = this.saved ??= []; let ns = 0;
    for (const o of list) { const s = saved[ns] ?? (saved[ns] = [null, null, false]); ns++; s[0] = o; s[1] = o.material; s[2] = o.visible; const D = o.userData; if (D.shadow && (D.cx === undefined || Math.abs(D.cx - center.x) + Math.abs(D.cz - center.z) < 330)) { o.material = o.userData.shadow; if (o.userData.shadowOnly) o.visible = true; } else o.visible = false; }
    this.frame = (this.frame ?? 0) + 1;
    const ext = [26, 112], m = [U.uSM0, U.uSM1], c = this.lightCam, n = this.q.shadow;
    for (let i = 0; i < 2; i++) {
      if (i === 1 && this.frame % 2 && this.smReady) continue;     // far cascade every other frame
      const e = ext[i]; c.left = c.bottom = -e; c.right = c.top = e; c.near = 0; c.far = 420; c.up.set(0, 0, 1); c.updateProjectionMatrix();
      // snap to texels so edges do not crawl
      c.position.set(0, 0, 0); c.lookAt(-L.x, -L.y, -L.z); c.updateMatrixWorld(); const inv = c.matrixWorld.clone().invert(), p = center.clone().applyMatrix4(inv), t = (2 * e) / n;
      p.x = Math.round(p.x / t) * t; p.y = Math.round(p.y / t) * t; p.applyMatrix4(c.matrixWorld);
      c.position.copy(p).addScaledVector(L, 210); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
      m[i].value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse); U.uLVP.value.copy(m[i].value);
      g.setRenderTarget(this.sh[i]); g.clear(false, true, false); g.render(this.scene, c);
    }
    this.smReady = true;
    for (let i = 0; i < ns; i++) { const s = saved[i]; s[0].material = s[1]; s[0].visible = s[2]; s[0] = s[1] = null; }
    U.uShadowPass.value = 0;
  }

  render(dt) {
    const g = this.gl, U = this.U, cam = this.cam; g.info.reset();
    if (this.bolts?.length) this.bolts = this.bolts.filter((b) => { b.t += dt; const q = b.t / b.len; if (q < 1) { b.u.uFade2.value = q < 0.18 ? 1 : q < 0.3 ? 0.35 : q < 0.42 ? 0.95 : (1 - q) * 1.2; return true; } this.water.remove(b.m); b.m.geometry.dispose(); b.m.material.dispose(); return false; });
    U.uTime.value += dt; cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert(); U.uCam.value.setFromMatrixPosition(cam.matrixWorld);
    U.uVP.value.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); U.uInvVP.value.copy(U.uVP.value).invert();
    const f = c3(0, 0, -1).applyQuaternion(cam.quaternion); this.shadows(U.uCam.value.clone().addScaledVector(c3(f.x, 0, f.z), 12));
    g.setRenderTarget(this.rtA); g.setClearColor(0, 1); g.clear(true, true, false); g.render(this.scene, cam);
    this.pCopy.uniforms.uA.value = this.rtA.texture; g.setRenderTarget(this.rtB); g.clear(false, true, false); this.pass(this.pCopy, this.rtB); g.render(this.water, cam);
    if (this.q.rays && U.uShOn.value > 0.5 && U.uUnder.value < 1.5) this.pass(this.pRays, this.rtR); else { g.setRenderTarget(this.rtR); g.clear(true, false, false); }
    let src = this.rtB.texture, w = this.W, h = this.H; const D = this.pDown.uniforms;
    this.bl.forEach((t, i) => { D.uA.value = src; D.uPx.value.set(1 / w, 1 / h); D.uTh.value = i ? 0 : 2.2 / Math.max(0.5, this.exposure); this.pass(this.pDown, t); src = t.texture; w = t.width; h = t.height; });
    const P = this.pUp.uniforms; let up = this.bl[this.bl.length - 1];
    for (let i = this.blu.length - 1; i >= 0; i--) { P.uA.value = up.texture; P.uB.value = this.bl[i].texture; P.uPx.value.set(1 / up.width, 1 / up.height); P.uK.value = 0.82; this.pass(this.pUp, this.blu[i]); up = this.blu[i]; }
    const F = this.pFinal.uniforms; F.uA.value = this.rtB.texture; F.uBloom.value = up.texture; F.uRays.value = this.rtR.texture; F.uExp.value = this.exposure; F.uGam.value = this.gamma ?? 1; F.uGl.value = 0.03 * (this.glow ?? 1); F.uWob.value = U.uUnder.value > 0.5 ? 1 : 0;
    this.pass(this.pFinal, this.rtL); const Q = this.pSharp.uniforms; Q.uA.value = this.rtL.texture; Q.uPx.value.set(1 / this.W, 1 / this.H); Q.uUp.value = this.VW / this.W; this.pass(this.pSharp, null); if (this.portrait) this.portrait(dt);
  }
}
export { T };
