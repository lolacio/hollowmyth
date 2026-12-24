// Flying the way heroes do: head first, where you look, with the air tearing open behind you.
import * as T from '../vendor/three.module.min.js';
import * as S from './shaders.js';
import { clamp, lerp } from './noise.js';
import { wrap } from './entities.js';
const { sin, cos, PI, hypot, abs, min, max, random, floor, atan2 } = Math, TAU = PI * 2;
export const CRUISE = 40, BOOST = 70;

// ---- the hero
const P = {
  soarOn(up = 13) {
    const G = this.G; if (this.soar || this.dead || !G.canSoar) return false; if (this.ride) this.dismount(); this.stand(); this.flying = false; this.gliding = false; this.pull = null; document.body.classList.remove('flying'); this.soar = { v: [this.vx, this.ground ? up : max(this.vy, 3), this.vz], push: 0, boost: 0, t: 0, was: 0 }; this.jumps = 9;
    G.sfx('jump', null, 0.7, 0.6); G.sfx('swing', null, 0.6, 0.5); if (this.ground) for (let i = 0; i < 34; i++) { const a = (i / 34) * TAU; G.parts.add(this.x + cos(a) * 0.6, this.y + 0.1, this.z + sin(a) * 0.6, cos(a) * 7, 0.5, sin(a) * 7, 0.16, 0.6, [0.95, 0.95, 1], 0, 0); } if (!G.log.flew) { G.log.flew = 1; G.ui.toast('Look where you want to go and push the stick. Push it all the way for full speed', 6); } document.body.classList.add('soaring'); return true;
  },
  soarOff() { if (!this.soar) return; this.soar = null; this.soft = 1; this.wind = 0; document.body.classList.remove('soaring'); this.G.R.streaks(0, null, 0); },
  soarMove(dt, I, mx, mz, ml) {
    const s = this.soar, G = this.G, W = G.world; if (!G.canSoar) return void this.soarOff(); s.t += dt; this.fall = 0; this.sprint = false; const L = this.lock, fwd = -mz, d = this.dir(), sy = sin(this.yaw), cy = cos(this.yaw); let to = d;
    if (L) { const c = { x: L.x - this.x, y: L.y + L.h * 0.3 - this.y, z: L.z - this.z }, l = hypot(c.x, c.y, c.z) || 1; to = { x: c.x / l, y: c.y / l, z: c.z / l }; }
    s.push = fwd > 0.85 && ml > 0.95 ? s.push + dt : 0; const fast = !L && fwd > 0.3 && (I.sprint || I.auto || s.push > 0.7), top = this.stun > 0 ? 0 : L ? 17 : fast ? BOOST : CRUISE * min(1, ml * 1.05), slow = this.guard > 0 || this.eat > 0 || this.drawing ? 0.45 : 1; s.boost = lerp(s.boost, fast ? 1 : 0, min(1, dt * (fast ? 2.6 : 1.6)));
    const n = max(ml, 0.01), f = (fwd / n) * top * (L ? ml : 1) * slow * (fwd < 0 && !L ? 0.35 : 1), r = (mx / n) * top * (L ? ml : 1) * slow * (L ? 1 : 0.55), t = [to.x * f + cy * r, to.y * f, to.z * f - sy * r]; t[1] += ((I.jump ? 1 : 0) - (I.held.has('crouch') ? 1 : 0)) * (L ? 11 : 15);
    // close the last few steps when you strike
    if (L && this.atk && this.atk.phase !== 'rec') { const g = hypot(L.x - this.x, L.z - this.z) - L.w / 2; if (g > 1.4 && g < 11) { t[0] = to.x * 25; t[1] = to.y * 25; t[2] = to.z * 25; } else if (g <= 1.4) { t[0] *= 0.2; t[2] *= 0.2; t[1] = (L.y + L.h * 0.3 - this.y) * 4; } }
    const k = min(1, dt * (ml > 0.1 || L ? (fast ? 1.9 : 3.4) : 2.6)); for (let i = 0; i < 3; i++) s.v[i] = lerp(s.v[i], t[i], k); if (ml < 0.1 && !L) s.v[1] += sin(s.t * 1.7) * 0.02;
    if (this.y > (G.dim === 6 ? 214 : 236)) s.v[1] = min(s.v[1], ((G.dim === 6 ? 216 : 238) - this.y) * 2); if (this.y > 236) s.v[1] = min(s.v[1], (238 - this.y) * 2); const low = G.dim === 2 ? 13 : G.dim === 5 ? 17 : G.dim === 6 ? -24 : -99; if (this.y < low + 3) s.v[1] = max(s.v[1], (low + 3 - this.y) * 3);
    // the world has to keep up
    const v = hypot(...s.v), ax = this.x + s.v[0] * 0.55, az = this.z + s.v[2] * 0.55; if (v > 9 && !W.ready(floor(ax), floor(az))) for (let i = 0; i < 3; i++) s.v[i] *= max(0, 1 - dt * 5);
    if (this.roll >= 0) { s.v[0] = this.vx * 1.7; s.v[2] = this.vz * 1.7; } this.vx = s.v[0]; this.vy = s.v[1]; this.vz = s.v[2]; s.sp = v;
    if (fast && !s.was && v > 26) { s.was = 1; this.shock(s.v, v); } if (!fast) s.was = 0; this.wind = clamp((v - 8) / 50, 0, 1); this.soarFx(dt, s, v);
  },
  // after the body has moved: walls, water and the ground
  soarHit(v0) {
    const s = this.soar, G = this.G; if (!s) return; const v = hypot(...v0); if (this.hitX) s.v[0] *= 0.1; if (this.hitZ) s.v[2] *= 0.1; if ((this.hitX || this.hitZ) && v > 34) { G.shake(0.5); G.sfx('land', null, 1, 0.6); G.puff(this.x, this.y + 0.9, this.z, [0.8, 0.8, 0.8], 26); }
    if (!this.ground) return; s.v[1] = max(0, s.v[1]); if (v0[1] < -21) { this.slam(-v0[1]); return this.soarOff(); } if (s.t > 0.5 && !(v > 7) && v0[1] < 0.4 && !this.G.input.jump) { this.soarOff(); this.soft = 0; G.sfx('land', null, 0.5); }
  },
  // from the clouds into the ground
  slam(v) {
    const G = this.G, k = clamp(v / 60, 0.4, 1), r = 5 + k * 5; G.shake(0.7 + k * 0.6); G.stop = 0.09; G.playerBlast(this.x, this.y, this.z, r, this.power() * (1.6 + k * 2.4), [1, 0.86, 0.55]); G.sfx('boom', null, 1.2, 0.5); const ring = G.R.ring(this.x, this.y, this.z, r, [1, 0.8, 0.4], 1); let t = 0; const step = () => { t += 0.03; ring.place(this.x, this.y, this.z, r * (0.3 + t * 2)); ring.t(1 - t / 0.5); if (t < 0.5) G.later(0.03, step); else ring.free(); }; step(); this.iframe = max(this.iframe, 0.5);
    for (let i = 0; i < 70; i++) { const a = random() * TAU, q = random() * r * 0.5; G.parts.add(this.x + cos(a) * q, this.y + 0.2, this.z + sin(a) * q, cos(a) * (4 + random() * 8), 4 + random() * 9 * k, sin(a) * (4 + random() * 8), 0.1 + random() * 0.18, 1.1, i % 3 ? [0.55, 0.5, 0.45] : [1, 0.8, 0.4], i % 3 ? 0 : 1, 22); }
  },
  // the moment the air gives up
  shock(v, l) {
    const G = this.G, d = v.map((q) => q / l), a = abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], u = [d[1] * a[2] - d[2] * a[1], d[2] * a[0] - d[0] * a[2], d[0] * a[1] - d[1] * a[0]], m = hypot(...u); for (let i = 0; i < 3; i++) u[i] /= m; const w = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
    for (let i = 0; i < 90; i++) { const q = (i / 90) * TAU, c = cos(q), s = sin(q), r = 11 + (i % 3) * 3; G.parts.add(this.x + (u[0] * c + w[0] * s) * 0.6, this.y + 0.9 + (u[1] * c + w[1] * s) * 0.6, this.z + (u[2] * c + w[2] * s) * 0.6, (u[0] * c + w[0] * s) * r + v[0] * 0.25, (u[1] * c + w[1] * s) * r + v[1] * 0.25, (u[2] * c + w[2] * s) * r + v[2] * 0.25, 0.2, 0.55, [0.95, 0.97, 1], i % 3 ? 0 : 1, 0); } G.sfx('boom', null, 0.9, 1.3); G.audio?.thunder?.(60); G.shake(0.6); this.kick = 1;
  },
  soarFx(dt, s, v) {
    const G = this.G; this.kick = max(0, (this.kick ?? 0) - dt * 2.4); G.R.streaks(dt, s.v, clamp((v - 14) / 40, 0, 1)); if (v > 20) {
      const k = clamp((v - 20) / 40, 0.15, 1), cy = cos(this.yaw), sy = sin(this.yaw); for (const q of [-1, 1]) for (let i = 0; i < 4; i++) { const b = random() * dt; G.parts.add(this.x + cy * q * 0.55 - s.v[0] * b, this.y + 0.7 - s.v[1] * b, this.z - sy * q * 0.55 - s.v[2] * b, (random() - 0.5) * 0.5, (random() - 0.5) * 0.5, (random() - 0.5) * 0.5, 0.05 + k * 0.06, 0.6 + k * 0.7, G.dim === 1 ? [1, 0.6, 0.3] : [0.95, 0.97, 1], 0, -0.05); } if (v > 55) G.shake(0.05);
      // low over water it stands up behind you
      const X = floor(this.x), Z = floor(this.z), Y = floor(this.y); for (let y = Y; y > Y - 6; y--) if (G.world.block(X, y, Z).liquid) { for (let i = 0; i < 5; i++) { const q = i & 1 ? 1 : -1; G.parts.add(this.x + cy * q * (0.4 + random()), y + 1, this.z - sy * q * (0.4 + random()), cy * q * (2 + random() * 4) + s.v[0] * 0.12, 3 + random() * 5 * k, -sy * q * (2 + random() * 4) + s.v[2] * 0.12, 0.12 + random() * 0.1, 0.9, G.world.block(X, y, Z).key === 'lava' ? [1, 0.5, 0.1] : [0.85, 0.95, 1], 0, 14); } break; } }
  },
  // lying in the air: fist first
  soarPose(h, dt) {
    const s = this.soar; this.lay = lerp(this.lay ?? 0, s && !this.atk && !(this.guard > 0) && !this.lock ? clamp((s.sp ?? 0) / 24, 0, 1) : 0, min(1, dt * 7)); if (!s && this.lay < 0.02) return false; const k = this.lay, v = s?.v ?? [0, 0, 0], l = hypot(...v) || 1, el = Math.asin(clamp(v[1] / l, -1, 1)) * k, tilt = -(PI / 2 - el) * k + (s ? -0.12 * (1 - k) : 0), I = h.model.ix, p = h.pose, set = (n, x, y = 0, z = 0) => { const i = I[n] * 3; if (I[n] === undefined) return; p[i] = lerp(p[i], x, k); p[i + 1] = lerp(p[i + 1], y, k); p[i + 2] = lerp(p[i + 2], z, k); };
    set('armR', 3.02, 0, 0.06); set('foreR', 0.06); set('armL', -0.12, 0, -0.16); set('foreL', 0.2); set('legR', -0.06 + sin(this.t * 6) * 0.04); set('legL', -0.16 - sin(this.t * 6) * 0.04); set('shinR', -0.12); set('shinL', -0.3); set('head', 1.05 * (1 - abs(el) * 0.3)); set('chest', 0.08); set('hips', 0); const c = I.cape; if (c !== undefined) { p[c * 3] = lerp(p[c * 3], -0.14 - sin(this.t * 21) * 0.05, k); p[c * 3 + 2] = sin(this.t * 13) * 0.05 * k; } h.off[1] *= 1 - k; h.apply();
    const e = PI / 2 + tilt, q = 0.9 * k, y = this.bodyYaw; h.place(this.x + sin(y) * cos(e) * q, this.y + 0.9 * k - sin(e) * q + (1 - k) * (s ? 0.1 : 0), this.z + cos(y) * cos(e) * q, y, 0.95, tilt); return true;
  },
};
const M = {
  get canSoar() { return !this.dying && !this.host && !!(this.log?.bosses?.zeus || this.creative || this.lent); },
  soarToggle() { const p = this.player; p.soar ? p.soarOff() : p.soarOn(); },
  runSoar() { const on = this.canSoar; if (this.soarB !== on) { this.soarB = on; document.body.classList.toggle('cansoar', on); } document.querySelector('[data-act=soar]')?.classList.toggle('lit', !!this.player.soar); },
};
// ---- the air you fly through: long thin streaks that stand still while you do not
const VS = S.COMMON + `in vec3 position; in vec3 iB; uniform mat4 viewMatrix; uniform mat4 projectionMatrix; uniform vec3 uV; uniform float uA; out vec2 vK; out float vA;
void main(){ vec3 B=vec3(26.,18.,26.), p=mod(iB*B*7.-uCam,B)-B*.5; float l=length(uV); vec3 d=uV/max(l,.01); vec3 q=p-d*dot(p,d); float r=length(q); vec3 s=normalize(cross(d,p+vec3(.001,.002,.003))); vK=position.xy+.5; vA=uA*smoothstep(1.6,4.2,r)*(1.-smoothstep(8.,12.,r))*(.25+.75*fract(iB.x*37.));
  p+=d*position.y*(1.2+l*.075)+s*position.x*.03*(1.+r*.12); gl_Position=projectionMatrix*viewMatrix*vec4(uCam+p,1.); }`;
const FS = S.COMMON + `uniform sampler2D uDepth; in vec2 vK; in float vA; out vec4 oC; void main(){ if(gl_FragCoord.z>texelFetch(uDepth,ivec2(gl_FragCoord.xy),0).r) discard; float a=vA*(1.-abs(vK.y*2.-1.))*.5; if(a<.01) discard; oC=vec4(vec3(.75,.82,.95)*(uAmb*1.4+uHor*.8+vec3(.12))*2.,a); }`;
const R = {
  streaks(dt, v, amt) {
    if (!this.strk) { if (!(amt > 0)) return; const q = new T.InstancedBufferGeometry(), n = 260, b = new Float32Array(n * 3); q.setAttribute('position', new T.BufferAttribute(new Float32Array([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0]), 3)); q.setIndex([0, 1, 2, 0, 2, 3]); for (let i = 0; i < b.length; i++) b[i] = random(); q.setAttribute('iB', new T.InstancedBufferAttribute(b, 3)); q.instanceCount = n; const u = { uV: { value: new T.Vector3() }, uA: { value: 0 } }, m = new T.Mesh(q, this.mat(VS, FS, u, { transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide })); m.frustumCulled = false; m.renderOrder = 8; this.water.add(m); this.strk = { m, u }; }
    const k = this.strk; k.m.visible = amt > 0.01; if (v) k.u.uV.value.set(...v); k.u.uA.value = amt;
  },
  // a bar of light between two points. set() moves it, free() takes it away
  beam(col, n = 1) {
    const g = new T.BufferGeometry(), p = new T.BufferAttribute(new Float32Array(24), 3), k = new T.BufferAttribute(new Float32Array([0, 1, 1, 1, 1, 1, 0, 1, 0, 1, 1, 1, 1, 1, 0, 1]), 2); g.setAttribute('position', p); g.setAttribute('k', k); g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]); const u = { uFade2: { value: n }, uCol3: { value: new T.Vector3(...col) } }, m = new T.Mesh(g, this.mat(S.BOLT_VS, S.BOLT_FS, u, { transparent: true, depthTest: false, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending })); m.frustumCulled = false; m.renderOrder = 7; this.water.add(m);
    return { m, u, set: (a, b, w, f = 1) => { const x = b[0] - a[0], z = b[2] - a[2], l = hypot(x, z) || 1, ox = (-z / l) * w, oz = (x / l) * w; p.array.set([a[0] - ox, a[1], a[2] - oz, a[0] + ox, a[1], a[2] + oz, b[0] + ox, b[1], b[2] + oz, b[0] - ox, b[1], b[2] - oz, a[0], a[1] - w, a[2], a[0], a[1] + w, a[2], b[0], b[1] + w, b[2], b[0], b[1] - w, b[2]]); p.needsUpdate = true; u.uFade2.value = f; }, free: () => { this.water.remove(m); g.dispose(); m.material.dispose(); } };
  },
};
const put = (C, m) => Object.defineProperties(C.prototype, Object.getOwnPropertyDescriptors(m));
export const extendFlight = (Player, Game, Renderer) => { put(Player, P); put(Game, M); put(Renderer, R); };
