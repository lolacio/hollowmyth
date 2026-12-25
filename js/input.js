// Touch controls first. Mouse and keyboard also work.
export class Input {
  constructor(G) {
    this.G = G; this.mx = this.mz = 0; this.lookX = this.lookY = 0; this.held = new Set(); this.pressed = new Set(); this.keys = new Set(); this.touch = false; this.stick = null; this.looks = new Map(); this.pads = new Map(); this.sens = 1;
    const $ = (id) => document.getElementById(id); this.zone = $('touch'); this.sEl = $('stick'); this.kEl = $('knob');
    const o = { passive: false };
    this.zone.addEventListener('pointerdown', (e) => this.down(e), o); addEventListener('pointermove', (e) => this.move(e), o); for (const t of ['pointerup', 'pointercancel']) addEventListener(t, (e) => this.up(e));
    for (const b of document.querySelectorAll('[data-act]')) b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.press(b.dataset.act); b.classList.add('on'); this.pads.set(e.pointerId, { b, a: b.dataset.act, x: e.clientX, y: e.clientY }); try { b.releasePointerCapture(e.pointerId); } catch {} }, o);
    addEventListener('touchmove', (e) => { if (G.ui?.dragging || !e.target.closest?.('.scroll')) e.preventDefault(); }, o); for (const t of ['gesturestart', 'dblclick', 'contextmenu']) addEventListener(t, (e) => e.preventDefault(), o);
    addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT' || e.repeat) return; const k = e.code; this.keys.add(k); if (!G.playing) { if (k === 'Escape' || k === 'KeyE') G.ui.back(); return; } const a = { KeyF: 'use', KeyQ: 'flask', KeyR: 'lock', KeyC: 'dodge', KeyV: 'view', KeyZ: 'scope', KeyB: 'run', KeyT: 'crouch', KeyH: 'soar' }[k]; if (a) this.press(a); if (k === 'Space') { e.preventDefault(); this.pressed.add('jump'); } if (k === 'KeyE') G.ui.open('bag'); if (k === 'KeyO') G.toOff(G.player.sel); if (k === 'KeyG') G.ui.open('guide'); if (k === 'KeyJ') G.ui.open('journal'); if (k === 'KeyM') G.ui.open('map'); if (k === 'Escape') G.ui.open('pause'); if (/^Digit[1-8]$/.test(k)) G.select(+k[5] - 1); });
    addEventListener('keyup', (e) => { this.keys.delete(e.code); }); addEventListener('blur', () => this.reset()); addEventListener('wheel', (e) => { if (G.playing) G.select((G.player.sel + (e.deltaY > 0 ? 1 : 7)) % 8); });
    document.addEventListener('mousemove', (e) => { if (document.pointerLockElement && G.playing) { this.lookX += e.movementX * 0.0024 * this.sens; this.lookY += e.movementY * 0.0024 * this.sens; } });
    document.addEventListener('mousedown', (e) => { if (!document.pointerLockElement || !G.playing) return; if (e.button === 0) this.press('attack'); if (e.button === 2) { this.press('use'); this.held.add('guardM'); } }); document.addEventListener('mouseup', (e) => { if (e.button === 0) this.held.delete('attack'); if (e.button === 2) this.held.delete('guardM'); });
  }
  press(a) { this.G.audio.wake(); this.held.add(a); this.pressed.add(a); }
  take(a) { return this.pressed.delete(a); }
  get attack() { return this.held.has('attack') || this.held.has('mine'); }
  get jump() { return this.held.has('jump') || this.keys.has('Space'); }
  get guard() { return this.held.has('guard') || this.keys.has('KeyX') || (this.held.has('guardM') && !!this.G.player?.item && 'cls' in this.G.player.def); }
  get sprint() { return this.keys.has('ShiftLeft'); }
  down(e) {
    e.preventDefault(); this.G.audio.wake(); if (!this.G.playing) return;
    if (e.pointerType === 'mouse') { if (!document.pointerLockElement) { try { this.zone.requestPointerLock()?.catch?.(() => this.drag(e)); } catch { this.drag(e); } } return; }
    this.touch = true; document.body.classList.add('touching');
    if (e.clientX < innerWidth * 0.42 && e.clientY > innerHeight * 0.25 && !this.stick) { this.stick = { id: e.pointerId, x: e.clientX, y: e.clientY }; this.sEl.style.transform = `translate(${e.clientX - 64}px,${e.clientY - 64}px)`; this.sEl.classList.add('on'); this.kEl.style.transform = ''; return; }
    this.drag(e);
  }
  drag(e) { const l = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, t: performance.now(), far: 0 }; l.timer = setTimeout(() => { if (l.far < 12) { l.mine = true; this.held.add('mine'); } }, 260); this.looks.set(e.pointerId, l); }
  move(e) {
    const s = this.stick; if (s && s.id === e.pointerId) { let x = e.clientX - s.x, y = e.clientY - s.y; const l = Math.hypot(x, y), R = 56; if (l > R) { x *= R / l; y *= R / l; } this.kEl.style.transform = `translate(${x}px,${y}px)`; const k = Math.max(0, Math.min(1, (l - 7) / 48)) / (l || 1); this.mx = (e.clientX - s.x) * k; this.mz = (e.clientY - s.y) * k; return; }
    const p = this.looks.get(e.pointerId) ?? this.pads.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY; if (p.far !== undefined) p.far = Math.max(p.far, Math.hypot(e.clientX - p.sx, e.clientY - p.sy)); this.lookX += dx * 0.0052 * this.sens; this.lookY += dy * 0.0046 * this.sens;
  }
  up(e) {
    if (this.stick?.id === e.pointerId) { this.stick = null; this.mx = this.mz = 0; this.sEl.classList.remove('on'); }
    const p = this.pads.get(e.pointerId); if (p) { this.held.delete(p.a); p.b.classList.remove('on'); this.pads.delete(e.pointerId); }
    const l = this.looks.get(e.pointerId); if (l) { clearTimeout(l.timer); this.looks.delete(e.pointerId); if (l.mine) { if (![...this.looks.values()].some((q) => q.mine)) this.held.delete('mine'); } else if (l.far < 12 && this.G.playing) { const P = this.G.player; if (P && P.def?.kind !== 'egg' && P.foeAhead(3.4, 0.6)) { this.pressed.add('attack'); } else this.pressed.add('use'); } }
  }
  poll() { if (this.stick) { if (Math.hypot(this.mx, this.mz) > 0.3) this.auto = false; return; } if (!this.G.playing && this.G.state !== 'play') this.auto = false; const k = this.keys; this.mx = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0); this.mz = (k.has('KeyS') ? 1 : 0) - (k.has('KeyW') ? 1 : 0); if (this.auto) { if (k.has('KeyS')) this.auto = false; else this.mz = -1; } }
  reset() { this.auto = false; this.held.clear(); this.pressed.clear(); this.keys.clear(); this.stick = null; this.mx = this.mz = this.lookX = this.lookY = 0; for (const l of this.looks.values()) clearTimeout(l.timer); this.looks.clear(); for (const p of this.pads.values()) p.b.classList.remove('on'); this.pads.clear(); this.sEl.classList.remove('on'); }
}
