// The enemy you are fighting, top left: a living portrait in an iron frame, its health, its stance.
import { T } from './render.js';
import * as S from './shaders.js';
import { clamp } from './noise.js';
const $ = (id) => document.getElementById(id), A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3();
const RANK = (m) => (m.D.boss ? ['boss', 'Boss'] : m.D.terror ? ['terror', 'Terror'] : m.D.elite ? ['elite', 'Guardian'] : m.champ > 1 ? ['champ', 'Champion'] : m.D.passive ? ['calm', 'Peaceful'] : m.D.neutral ? ['calm', 'Wary'] : ['', 'Hostile']);
const FS = `precision highp float; uniform sampler2D uA; uniform vec3 uCol; uniform float uT; uniform float uHit; uniform float uDead; in vec2 vUV; out vec4 o;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec2 p=vUV*2.-1.; vec2 q=abs(p); if(q.x+q.y>1.50) discard;
  vec2 g=floor(vUV*40.)/20.-1.; float r=length(g), a=atan(g.y,g.x); float ray=.5+.5*sin(a*7.+uT*.35)*sin(a*4.-uT*.22);
  vec3 c=uCol*(.05+.55*exp(-r*1.5)*(.45+.55*ray))+vec3(.012,.016,.02); c*=1.-.45*uDead;
  vec4 t=texture(uA,vUV); vec3 m=max(vec3(0.),t.rgb); m=pow(aces(m*.75),vec3(1./2.2)); m=mix(vec3(dot(m,vec3(.3,.59,.11))),m,1.12-uDead); c=mix(pow(c,vec3(1./2.2)),m,clamp(t.a,0.,1.));
  c*=1.-.5*smoothstep(.75,1.5,q.x+q.y); c+=vec3(.75,.12,.08)*uHit*(.35+.65*smoothstep(.3,1.3,r)); o=vec4(c,1.); }`;

// Draws the creature a second time with its own light and camera, straight into the frame's window.
function portrait(R, m, el, dt, hit) {
  const g = R.gl, U = R.U, P = (R.foe ??= { cam: new T.PerspectiveCamera(26, 1, 0.05, 200), u: { uA: { value: null }, uCol: { value: new T.Vector3() }, uT: { value: 0 }, uHit: { value: 0 }, uDead: { value: 0 } } });
  P.rt ??= new T.WebGLRenderTarget(224, 224, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter, generateMipmaps: false, depthBuffer: true }); P.mat ??= R.mat(S.FS_VS, FS, P.u, { depthTest: false, depthWrite: false }, true);
  P.age = (P.age ?? 1) + dt; if (!P.box || P.age > 0.3 || el.parentElement.parentElement.classList.contains('in')) { P.age = 0; P.box = el.getBoundingClientRect(); } const b = P.box; if (!b.width) return;
  // look at the face from slightly to one side
  const M = m.rig.u.uModel.value.elements, D = m.D, hum = D.anim === 'human' || D.anim === 'ghost' || D.anim === 'fly' || D.anim === 'naga' || D.anim === 'centaur', mid = A.set(m.x, m.y + m.h * 0.52, m.z), hd = 'head' in m.rig.model.ix ? m.rig.at('head', B) : 'h2' in m.rig.model.ix ? m.rig.at('h2', B) : B.copy(mid);
  if (Math.abs(hd.x - m.x) + Math.abs(hd.z - m.z) > 30) hd.copy(mid); mid.lerp(hd, hum ? 0.86 : 0.6); const E = hum ? m.h * 0.62 : Math.max(m.h, m.w) * 0.98, dist = E / 2 / Math.tan((13 * Math.PI) / 180) + m.w * 0.35;
  const fl = Math.hypot(M[8], M[10]) || 1, fx = -M[8] / fl, fz = -M[10] / fl, an = 0.52 + Math.sin(U.uTime.value * 0.5) * 0.1, ca = Math.cos(an), sa = Math.sin(an), dx = fx * ca - fz * sa, dz = fx * sa + fz * ca, cam = P.cam; C.set(dx, 0.16, dz).normalize();
  cam.position.copy(mid).addScaledVector(C, dist); cam.lookAt(mid); cam.updateMatrixWorld(); cam.matrixWorldInverse.copy(cam.matrixWorld).invert();
  const vec = ['uCam', 'uLightDir', 'uSunDir', 'uSunCol', 'uAmb', 'uHor', 'uZen', 'uGlow'], num = ['uNight', 'uFogD', 'uDim', 'uUnder', 'uCave', 'uShOn', 'uHeld'], keep = (P.keep ??= vec.map(() => new T.Vector3())), kn = num.map((k) => U[k].value); vec.forEach((k, i) => keep[i].copy(U[k].value)); for (const k of num) U[k].value = 0;
  U.uCam.value.copy(cam.position); U.uLightDir.value.set(dx * 0.6 + dz * 0.65, 0.75, dz * 0.6 - dx * 0.65).normalize(); U.uSunDir.value.copy(U.uLightDir.value); U.uSunCol.value.set(2.5, 2.25, 1.95); U.uAmb.value.set(0.62, 0.68, 0.86); U.uHor.value.set(0.35, 0.4, 0.5); U.uZen.value.set(0.1, 0.16, 0.3); U.uGlow.value.set(0, 0, 0);
  const mesh = m.rig.mesh, vis = mesh.visible, L = m.rig.u.uLt.value, lx = L.x, ly = L.y, lz = L.z, lw = L.w, rim = m.rig.u.uRim.value; L.set(0.22, 0.2, 0.2, 1); m.rig.u.uRim.value = 1.5; mesh.visible = true;
  g.setRenderTarget(P.rt); g.setClearColor(0, 0); g.clear(true, true, false); g.render(mesh, cam);
  L.set(lx, ly, lz, lw); m.rig.u.uRim.value = rim; mesh.visible = vis; vec.forEach((k, i) => U[k].value.copy(keep[i])); num.forEach((k, i) => (U[k].value = kn[i]));
  const col = D.col ?? (D.fire ? [1, 0.4, 0.12] : D.undead ? [0.35, 0.8, 0.85] : D.passive ? [0.5, 0.8, 0.35] : D.fx === 'venom' ? [0.5, 0.85, 0.25] : [0.75, 0.55, 0.32]); P.u.uCol.value.set(...col); P.u.uT.value = U.uTime.value; P.u.uHit.value = hit; P.u.uDead.value = m.dead ? 1 : 0; P.u.uA.value = P.rt.texture;
  const k = R.VW / R.cw, w = Math.round(b.width * k), h = Math.round(b.height * k); g.setRenderTarget(null); g.setViewport(Math.round(b.left * k), Math.round((R.ch - b.bottom) * k), w, h); R.fsq.material = P.mat; g.render(R.fsScene, R.fsCam); g.setViewport(0, 0, R.VW, R.VH);
}

export const extendFoe = (UI) => Object.assign(UI.prototype, {
  // who counts: your lock-on, then whoever traded a blow with you last, then what stands right in front of you
  foePick(dt) {
    const G = this.G, P = G.player, ok = (m) => m && m.rig && !m.gone && m.hp !== undefined && !m.D.folk && Math.hypot(m.x - P.x, m.z - P.z) < 46; this.foeT = (this.foeT ?? 0) - dt; const F = G.fought; if (F) { F.t -= dt; if (F.t <= 0 || F.m.gone) G.fought = null; }
    if (G.scope) return this.scopePick();
    const cur = this.foeM; if (cur?.dead && !cur.gone && this.foeEnd > 0) { this.foeEnd -= dt; if (!ok(P.lock) && !(G.fought && !G.fought.m.dead && G.fought.m !== cur)) return cur; }
    if (ok(P.lock) && !P.lock.dead) return P.lock; if (G.fought && ok(G.fought.m) && !G.fought.m.dead) return G.fought.m;
    if (this.foeT <= 0) { this.foeT = 0.25; const m = P.foeAhead(11, 0.93); this.foeA = m && !m.D.sleeper && G.world.clear(P.eye(), m.center()) ? m : null; } return ok(this.foeA) && !this.foeA.dead && !this.foeA.gone ? this.foeA : null;
  },
  // through the scope: whatever is closest to the middle of the glass, as far as you can see
  scopePick() {
    const G = this.G, P = G.player, e = P.eye(), d = P.dir(); let best = null, bs = 1; for (const m of G.mobs) { if (m.dead || m.gone || m.D.folk || !m.rig || (m.D.sleeper && !m.woke)) continue; const c = m.center(), x = c.x - e.x, y = c.y - e.y, z = c.z - e.z, l = Math.hypot(x, y, z); if (l > 220) continue; const a = Math.acos(clamp((x * d.x + y * d.y + z * d.z) / l, -1, 1)), s = a / (Math.atan(Math.max(m.w, m.h) * 0.6 / l) + 0.16 / G.scope); if (s < bs && (G.world.clear(e, c) || G.world.clear(e, { x: c.x, y: m.y + m.h * 0.95, z: c.z }))) { bs = s; best = m; } } return best;
  },
  scoped() { const z = this.G.scope; $('scopen').textContent = z ? z + 'x' : 'Scope'; $('scopez').textContent = z ? z + 'x' : ''; document.querySelector('[data-act=scope]').classList.toggle('lit', !!z); this.scanT = 0; if (!z) $('scan').innerHTML = ''; },
  // what you would be getting into, worked out from your own armour, health and the weapon in your hand
  scan(m) {
    const G = this.G, P = G.player, D = m.D, C = P.cls, w = P.def?.cls, hits = D.atk?.map((a) => a.d).filter((x) => x > 0) ?? [], k = G.diff.dmg * G.mythDmg * (1 - P.defence), lo = Math.round((D.dmg ?? 0) * k), hi = Math.round((D.dmg ?? 0) * Math.max(1, ...hits) * k), mine = P.power() * C.mul * P.mastery(m) * (1 - (D.armor ?? 0)), kill = Math.ceil(m.hp / Math.max(1, mine)), die = lo > 0 ? Math.max(1, Math.ceil(P.maxHp / lo)) : 99, far = Math.round(Math.hypot(m.x - P.x, m.y - P.y, m.z - P.z));
    const [t, c] = D.passive || !D.dmg ? ['Harmless', 'g'] : die <= 1 ? ['Kills you in one hit', 'x'] : die <= 3 || kill > 60 ? ['Deadly', 'x'] : die <= 5 || kill > 22 ? ['Dangerous', 'r'] : die <= 9 || kill > 10 ? ['Fair fight', 'y'] : ['Easy', 'g'], FX = { fire: 'Burns', venom: 'Poisons', frost: 'Slows', root: 'Roots', storm: 'Drains stamina', void: 'Hexes', soul: 'Drains focus', sun: 'Burns' };
    const row = (a, b) => `<span>${a}</span><b>${b}</b>`, sp = D.speed ?? 3, tr = [D.undead && 'Weak to moonsilver', FX[D.fx], D.fly && 'Flies', D.neutral && !m.aggro && 'Leaves you alone', m.aggro && !D.passive && 'Has seen you'].filter(Boolean);
    return `<h4 class="${c}">${t}</h4><div>${row('Distance', far + ' m')}${D.dmg && !D.passive ? row('Hits you for', hi > lo * 1.15 ? `${lo} to ${hi}` : lo) + row('You survive', die > 1 ? `${die - 1} hit${die > 2 ? 's' : ''}` : 'no hit') : ''}${row('You need', `${kill.toLocaleString('en')} hit${kill > 1 ? 's' : ''}`)}${D.armor ? row('Armour', Math.round(D.armor * 100) + '%') : ''}${row('Speed', sp > 6.4 ? 'Outruns you' : sp > 4.6 ? 'Fast' : sp > 3 ? 'Normal' : 'Slow')}${D.echoes ? `<span class="ec">Echoes</span><b class="ec">${D.echoes.toLocaleString('en')}</b>` : ''}</div>${tr.length ? `<p>${tr.join(', ')}</p>` : ''}`;
  },
  foeHUD(dt) {
    const G = this.G, R = G.R, el = $('foe'); if (this.panel === 'layout') { if (!el.classList.contains('on')) { el.className = 'on'; $('foen').textContent = 'Enemy'; $('foek').textContent = 'Hostile'; $('foeh').textContent = '40 / 60'; $('foeb').style.transform = $('foeg').style.transform = 'scaleX(.66)'; } R.portrait = null; return; }
    const m = this.foePick(dt); if (G.scope) this.text('scopeh', m ? '' : 'Point at a creature'); if (!m) { if (G.scope) $('scan').innerHTML = ''; if (this.foeM || el.classList.contains('on')) { this.foeM = null; el.className = ''; } R.portrait = null; return; }
    if (G.scope) { this.scanT = (m === this.foeM ? this.scanT ?? 0 : 0) - dt; if (this.scanT <= 0) { this.scanT = 0.3; $('scan').innerHTML = this.scan(m); el.classList.toggle('up', el.getBoundingClientRect().top > innerHeight * 0.55); } }
    if (m !== this.foeM) { this.foeM = m; this.foeEnd = 1.5; this.foeHp = m.hp; this.foeHit = 0; const [c, n] = RANK(m); this.foeC = c; const nm = m.D.name; $('foen').textContent = nm; $('foen').className = nm.length > 22 ? 'long' : ''; $('foek').textContent = n; el.className = 'on in ' + c; clearTimeout(this.foeI); this.foeI = setTimeout(() => { el.classList.remove('in'); if (R.foe) R.foe.box = null; }, 380); if (R.foe) R.foe.box = null; }
    if (m.hp < this.foeHp - 0.5) { this.foeHit = 1; el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); } this.foeHp = m.hp; this.foeHit = Math.max(0, this.foeHit - dt * 4);
    const f = clamp(m.hp / m.maxHp, 0, 1), s = `scaleX(${f.toFixed(3)})`; this.put('foeb', 'transform', s); this.put('foeg', 'transform', s); this.text('foeh', m.dead ? 'Slain' : `${Math.max(1, Math.ceil(m.hp)).toLocaleString('en')} / ${m.maxHp.toLocaleString('en')}`);
    const st = m.state === 'stagger' && !m.dead; this.put('foep', 'transform', `scaleX(${clamp(st ? 1 : m.poise / (m.D.poise || 8), 0, 1).toFixed(3)})`); el.classList.toggle('open', st); el.classList.toggle('low', f < 0.3 && !m.dead); el.classList.toggle('slain', !!m.dead); this.text('foek', m.dead ? 'Slain' : st ? 'Open: strike now' : RANK(m)[1]);
    R.portrait = (d) => portrait(R, m, $('foev'), d, this.foeHit);
  },
});
