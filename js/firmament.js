// The sky of the Last Horizon: the dying star as a real thing you can fly round, the fire that circles it, and the whole realm drawn small so you see all of it from anywhere.
import * as T from '../vendor/three.module.min.js';
import { COMMON } from './shaders.js';
import { BLOCKS, H } from './blocks.js';
import { texPx } from './textures.js';
import { STAR } from './horizon.js';
const SIZE = 48, SPAN = 8, { sin, cos, PI, min, max, hypot, exp } = Math;   // the realm is 96 by 96 chunks, drawn in squares of 8 by 8

const VS = COMMON + `
in vec3 position; in uvec2 q; uniform mat4 viewMatrix; uniform mat4 projectionMatrix; uniform sampler2D uMask; out vec3 vW; flat out vec3 vC; flat out float vE; flat out vec3 vN;
void main(){ vec3 c=vec3(float(q.x&511u),float((q.x>>9)&63u),float((q.x>>15)&511u)); uint d=(q.x>>24)&7u; ivec2 k=ivec2(c.xz/4.);
  if(texelFetch(uMask,k,0).r>.5){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec3 p=vec3(position.xy,0.), o; if(d==0u){ o=vec3(1.,p.y,1.-p.x); vN=vec3(1,0,0); } else if(d==1u){ o=vec3(0.,p.y,p.x); vN=vec3(-1,0,0); } else if(d==2u){ o=vec3(p.x,1.,1.-p.y); vN=vec3(0,1,0); } else if(d==3u){ o=vec3(p.x,0.,p.y); vN=vec3(0,-1,0); } else if(d==4u){ o=vec3(p.x,p.y,1.); vN=vec3(0,0,1); } else { o=vec3(1.-p.x,p.y,0.); vN=vec3(0,0,-1); }
  vW=(c+o)*4.-vec3(768.,0.,768.); vC=pow(vec3(float(q.y&255u),float((q.y>>8)&255u),float((q.y>>16)&255u))/255.,vec3(2.2)); vE=float(q.y>>24)/255.; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const FS = COMMON + `
in vec3 vW; flat in vec3 vC; flat in float vE; flat in vec3 vN; uniform vec4 uHz; out vec4 oC;
void main(){ vec3 L=normalize(vec3(0.,140.,0.)-vW); float n=max(dot(vN,L),0.), g=hash13(floor(vW*.9-vN*.1)); vec3 c=vC*(.86+.28*g)*(uAmb*(.7+.38*vN.y)+uSunCol*n*.85+uHor*.12); c+=vC*vE*2.6; oC=vec4(safe(applyFog(c,vW)),1.); }`;
// the star itself: crust, and what is left of the fire under it. uHz: x life (1 dying, 0 gone out), y dawn, z heartbeat
const SVS = COMMON + `in vec3 position; uniform vec4 uBall; uniform mat4 viewMatrix; uniform mat4 projectionMatrix; out vec3 vP; out vec3 vW; void main(){ vP=position; vW=uBall.xyz+position*uBall.w; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`;
const N3 = `
float n3(vec3 p){ vec3 a=abs(normalize(p)); a=pow(a,vec3(4.)); a/=a.x+a.y+a.z; return fbmN(p.yz*.13)*a.x+fbmN(p.xz*.13+.31)*a.y+fbmN(p.xy*.13+.67)*a.z; }`;
const SFS = COMMON + N3 + `in vec3 vP; in vec3 vW; uniform vec4 uHz; out vec4 oC;
void main(){ vec3 d=normalize(vP), V=normalize(uCam-vW); float a=uTime*.012; vec3 q=d; q.xz=mat2(cos(a),sin(a),-sin(a),cos(a))*q.xz; vec3 g=floor(q*44.+.5)/44.; float w=n3(g*2.6+vec3(0.,uTime*.006,0.)), n=n3(g*3.4+w*.9), m=n3(g*8.5-w*.7+3.);
  float vein=1.-abs(n-.5)*17., fine=1.-abs(m-.5)*15., hot=smoothstep(.60,.80,n*.7+m*.3+.04*sin(uTime*.6)); float k=max(max(vein,0.)*1.1,max(fine,0.)*.62), pulse=.82+.18*sin(uTime*1.3)+uHz.z*1.6;
  float rim=pow(1.-max(dot(d,V),0.),2.2); vec3 crust=mix(vec3(.028,.016,.022),vec3(.16,.06,.05),m)*(.8+hot); vec3 fire=mix(vec3(2.6,.42,.05),vec3(4.6,2.3,.75),smoothstep(.55,1.,k)); fire=mix(fire,vec3(5.4,4.2,2.6),smoothstep(.9,1.25,k+hot*.5));
  vec3 c=crust+fire*smoothstep(.18,.9,k)*pulse*.8+vec3(3.0,.7,.12)*hot*.5*pulse+vec3(3.0,.62,.16)*rim*.8; c=mix(c,vec3(7.,6.2,4.6)*(.75+.5*n),uHz.y); oC=vec4(safe(c),1.); }`;
// fire that has been pulled into a wide, thin wheel
const DFS = COMMON + `in vec3 vP; in vec3 vW; uniform vec4 uHz; out vec4 oC;
void main(){ float r=length(vP.xz); if(r<.30||r>1.) discard; float a=atan(vP.z,vP.x), t=uTime; vec2 e=vec2(cos(a+2.4/(r+.12)-t*.10/(r+.2)),sin(a+2.4/(r+.12)-t*.10/(r+.2)))*r; float n=fbmN(e*.62), m=fbmN(e*1.9+.3), s=fbmN(vec2(r*2.6,a*.05+t*.002)); float k=smoothstep(.36,.78,n*.55+m*.25+s*.3); float ed=smoothstep(.30,.40,r)*smoothstep(1.,.62,r);
  vec3 c=mix(vec3(2.9,1.25,.34),vec3(.55,.12,.62),smoothstep(.36,.86,r)); c=mix(c,vec3(3.4,2.6,1.5),smoothstep(.72,1.,k)*smoothstep(.7,.3,r)); float near=smoothstep(10.,60.,length(vW-uCam)); float gr=max(abs(normalize(uCam-vW).y),.0); oC=vec4(c*k*ed*(.62+.5*uHz.z)*near*mix(1.3,.8,gr)*uHz.x*.62,1.); }`;
const JFS = COMMON + `in vec3 vP; in vec3 vW; uniform vec4 uHz; uniform vec3 uAx; out vec4 oC;
void main(){ float y=vP.y, w=1.-abs(vP.x); float n=fbmN(vec2(vP.x*.22+y*.05,y*.5-uTime*.10)); float k=pow(max(w,0.),1.7)*(.25+1.3*smoothstep(.35,.75,n))*smoothstep(1.,.12,y)*smoothstep(0.,.02,y); oC=vec4(vec3(2.4,1.35,.7)*k*.55*uHz.x+vec3(3.4,2.8,1.9)*k*uHz.y*.6,1.); }`;
const HVS = COMMON + `in vec3 position; uniform vec4 uBall; uniform mat4 viewMatrix; uniform mat4 projectionMatrix; out vec2 vP; flat out float vS; void main(){ float D=length(uCam-uBall.xyz), Rr=uBall.w; vS=max(D-Rr*1.02,1.)/sqrt(max(D*D-Rr*Rr,1.)); vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), u=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]), f=normalize(uCam-uBall.xyz); vP=position.xy*2.-1.; gl_Position=projectionMatrix*viewMatrix*vec4(uBall.xyz+(r*vP.x+u*vP.y)*uBall.w*3.6+f*uBall.w*1.02,1.); }`;
const HFS = COMMON + `in vec2 vP; flat in float vS; uniform vec4 uHz; out vec4 oC; void main(){ float r=length(vP)*3.6; if(r>3.6) discard; r/=vS; float a=atan(vP.y,vP.x), n=fbmN(vec2(a*.32+uTime*.004,r*.12-uTime*.02)), ray=.5+.9*smoothstep(.35,.75,fbmN(vec2(a*.95,uTime*.006)))*(.6+.8*n); float k=exp(-max(r-1.,0.)*1.9)*ray*smoothstep(3.6,2.2,r*vS); float in1=smoothstep(.985,1.03,r); vec3 c=mix(vec3(2.7,.95,.22),vec3(.9,.16,.5),smoothstep(1.,2.6,r))*k*.72*uHz.x*(.9+.7*uHz.z)+vec3(3.2,2.5,1.5)*exp(-max(r-1.,0.)*1.25)*uHz.y*.8*smoothstep(3.6,2.,r); oC=vec4(c*mix(.16,1.,in1),1.); }`;

// colours of every block as one pixel, for the far view
export function smallColours() { const o = new Uint8Array(BLOCKS.length * 8); for (const b of BLOCKS) { if (!b.id) continue; for (const [s, l] of [[0, 0], [4, 2]]) { const p = texPx.get(b.texNames[l]); if (!p) continue; let r = 0, g = 0, B = 0, e = 0, n = 0; for (let i = 0; i < 256; i++) if (p.c[i * 4 + 3] > 100) { r += p.c[i * 4]; g += p.c[i * 4 + 1]; B += p.c[i * 4 + 2]; e += p.e[i]; n++; } n ||= 1; o.set([r / n, g / n, B / n, min(255, (e / n) * 255 * (b.liquid ? 1.4 : 1))], b.id * 8 + s); } } return o; }

const R = {
  // called while the hero is in the Last Horizon. G gives the world, `dead` says which chains are gone
  firmament(world, dead) {
    let F = this.fmt; if (!F) { F = this.fmt = { on: 0, sect: new Map(), U: { uHz: this.U.uHz, uMask: { value: null }, uBall: { value: new T.Vector4(STAR.x, STAR.y, STAR.z, STAR.r) } }, back: [] };
      F.mask = new Uint8Array(SIZE * 2 * SIZE * 2); const mt = (F.U.uMask.value = new T.DataTexture(F.mask, SIZE * 2, SIZE * 2, T.RedFormat)); mt.magFilter = mt.minFilter = T.NearestFilter; mt.unpackAlignment = 1; mt.needsUpdate = true; F.mat = this.mat(VS, FS, F.U); const g = (F.quad = new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      const add = (geo, vs, fs, u, o, z) => { const m = new T.Mesh(geo, this.mat(vs, fs, { ...F.U, ...u }, o)); m.frustumCulled = false; m.renderOrder = z; m.matrixAutoUpdate = false; m.visible = false; this.scene.add(m); F.back.push(m); return m; }, glow = { transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide };
      F.star = add(new T.SphereGeometry(1, 72, 48), SVS, SFS, {}, {}, 1); F.corona = add(g, HVS, HFS, {}, glow, 61); { const n = 96, p = [], ix = []; for (let i = 0; i <= n; i++) { const a = (i / n) * PI * 2, c = cos(a), s = sin(a), t = 0.16; for (const r of [0.28, 1]) { p.push(c * r, c * r * t + s * r * 0.05, s * r); } if (i < n) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); } } const d = new T.BufferGeometry(); d.setAttribute('position', new T.BufferAttribute(new Float32Array(p), 3)); d.setIndex(ix); F.disc = add(d, SVS.replace('vW=uBall', 'vW=uBall').replace('position*uBall.w', 'position*uBall.w*3.5'), DFS, {}, glow, 62); }
      for (const k of [1, -1]) { const j = add(g, COMMON + `in vec3 position; uniform vec4 uBall; uniform mat4 viewMatrix; uniform mat4 projectionMatrix; out vec3 vP; out vec3 vW; void main(){ vP=vec3(position.x*2.-1.,position.y,0.); vec2 f=normalize(uCam.xz-uBall.xz+.001); vW=uBall.xyz+vec3(-f.y,0.,f.x)*vP.x*(26.+vP.y*90.)+vec3(0.,${k}.*(uBall.w*.7+vP.y*760.),0.); gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`, JFS, {}, glow, 60); F.jets = [...(F.jets ?? []), j]; } }
    this.far6(true); F.on = 1; F.world = world; const key = world.seed + '|' + dead; if (F.key !== key) { F.key = key; F.todo = null; this.farAsk(world.seed, dead); }
  },
  // the lens reaches further out here
  far6(on) { const c = this.cam, f = on ? 1900 : 900; if (c.far === f) return; c.far = f; c.updateProjectionMatrix(); this.pSharp.uniforms.uNF.value.set(c.near, f); },
  farAsk(seed, dead) {
    const F = this.fmt, id = (F.ask = (F.ask ?? 0) + 1), pal = (F.pal ??= smallColours()); const list = []; for (let i = -SIZE / SPAN; i < SIZE / SPAN; i++) for (let j = -SIZE / SPAN; j < SIZE / SPAN; j++) list.push([i, j]); const [px, pz] = [this.cam.position.x / 128, this.cam.position.z / 128]; list.sort((a, b) => hypot(a[0] + 0.5 - px, a[1] + 0.5 - pz) - hypot(b[0] + 0.5 - px, b[1] + 0.5 - pz));
    const got = (d) => { if (id !== F.ask) return; this.farPut(d.i, d.j, d.faces); }, slow = () => import('./worker.js').then((m) => { const step = () => { if (id !== F.ask || !list.length) return; const [i, j] = list.shift(); got(m.run({ t: 'far', seed, avoid: dead, i, j, pal })[0]); setTimeout(step, 60); }; step(); });
    for (const w of F.ws ?? []) w.terminate(); F.ws = []; try { for (let k = 0; k < 2; k++) { const w = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' }), next = () => { const n = list.shift(); if (!n || id !== F.ask) { w.terminate(); return; } w.postMessage({ t: 'far', seed, avoid: dead, i: n[0], j: n[1], pal }); }; w.onmessage = (e) => { if (e.data.t !== 'ready') got(e.data); next(); }; w.onerror = () => { w.terminate(); if (!F.slow) { F.slow = 1; slow(); } }; F.ws.push(w); } } catch { slow(); }
  },
  farPut(i, j, a) { const F = this.fmt, k = i + ',' + j, old = F.sect.get(k); if (old) { this.scene.remove(old); old.geometry.dispose(); F.sect.delete(k); } if (!a.length) return; const g = new T.InstancedBufferGeometry(); g.index = F.quad.index; g.setAttribute('position', F.quad.attributes.position); g.setAttribute('q', new T.InstancedBufferAttribute(a, 2)); g.instanceCount = a.length / 2; g.boundingSphere = new T.Sphere(new T.Vector3((i + 0.5) * 128, 96, (j + 0.5) * 128), 135); const m = new T.Mesh(g, F.mat); m.matrixAutoUpdate = false; m.visible = !!F.on; this.scene.add(m); F.sect.set(k, m); },
  firmOff() { const F = this.fmt; if (!F?.on) return; F.on = 0; F.world = null; for (const m of F.back) m.visible = false; for (const m of F.sect.values()) m.visible = false; this.far6(false); },
  // every frame: which chunks are drawn for real, how the star is doing. S: { life, dawn, beat, r }
  runFirm(dt, S) {
    const F = this.fmt; if (!F?.on) return; F.n = (F.n ?? 0) + 1; const h = F.U.uHz.value; h.set(S.life, S.dawn, S.beat, S.tear ?? 0); const r = S.r; F.U.uBall.value.w = r; F.star.visible = r > 0.5; F.corona.visible = r > 0.5; F.disc.visible = S.life > 0.02; for (const j of F.jets) j.visible = S.life > 0.02 || S.dawn > 0.02; for (const m of F.sect.values()) m.visible = true;
    if (F.n % 3 === 0 && F.world) { const M = F.mask; M.fill(0); for (const c of F.world.chunks.values()) if (c.meshed && c.cx >= -SIZE && c.cx < SIZE && c.cz >= -SIZE && c.cz < SIZE) M[(c.cz + SIZE) * SIZE * 2 + c.cx + SIZE] = 255; F.U.uMask.value.needsUpdate = true; }
  },
};
export const extendFirmament = (C) => Object.defineProperties(C.prototype, Object.getOwnPropertyDescriptors(R));
