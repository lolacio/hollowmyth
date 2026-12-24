// Where your world is saved, shown honestly, and a backup you can keep yourself.
import * as Save from './save.js';
const $ = (i) => document.getElementById(i), esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const since = (t) => { const s = Math.max(0, Math.round((Date.now() - t) / 1000)); return s < 5 ? 'just now' : s < 90 ? `${s} seconds ago` : `${Math.round(s / 60)} minutes ago`; };

const K = {
  // one line for the pause menu
  saveLine() { const S = Save.status, d = Math.max(S.fail ? 0 : S.local, S.spare), o = [d && `on this device ${since(d)}`, S.cloud && `in your account ${since(S.cloud)}`].filter(Boolean); return o.length ? `<p class="done" id="sline">Saved ${o.join(', and ')}.</p>` : '<p class="lack" id="sline">Not saved yet. Open Save and backup to see why.</p>'; },
  saveRows() {
    const S = Save.status, d = Math.max(S.fail ? 0 : S.local, S.spare), row = (n, ok, t) => `<div class="item sv ${ok ? 'ok' : ''}"><i></i><div><b>${n}</b><p>${t}</p></div></div>`;
    return row('This device', d, d ? `Saved ${since(d)}. It saves by itself every few seconds.` : S.fail ? 'This app does not let the game keep anything here. Use one of the other two.' : 'Not saved yet.')
      + row('Your Claude account', S.cloud, S.cloud ? `Saved ${since(S.cloud)}. You can play on from any device.` : Save.cloud.ready ? S.cloudFail ? 'The last try did not go through. The game tries again by itself.' : 'Connected. The first copy follows in a moment.' : window.claude?.use ? 'Not connected yet. The game keeps trying.' : 'Only in the Claude version of the game.');
  },
  backup() {
    const G = this.G, play = G.state === 'play'; this.view = 'backup'; if (play && this.bkc?.id !== G.meta.id) this.bkc = null;
    this.win('Save and backup', `<div class="body scroll">${play ? `<div class="list" id="svr">${this.saveRows()}</div><div class="row" style="margin:12px 0 22px"><button class="btn go" data-do="bksave" id="bks">Save now</button></div><h3>Backup code</h3><p style="margin:6px 0 10px">Your whole world as one long text. Copy it, paste it into Notes, and you can bring the world back anywhere, even in another app.</p><div class="row"><button class="btn" data-do="bkcopy" id="bkcp" ${this.bkc ? '' : 'disabled'}>${this.bkc ? 'Copy backup code' : 'Making the code'}</button>${window.claude?.use ? '' : `<button class="btn" data-do="bkfile" id="bkf" ${this.bkc ? '' : 'disabled'}>Save as a file</button>`}</div><p class="dim" style="margin-top:12px">To load a backup: Save and exit to the title, then tap Backup.</p>`
      : `<p style="margin-bottom:14px">Paste a backup code, or choose a backup file. The world is added to your list. Nothing you have is replaced.</p><label class="field"><span>Backup code</span><textarea id="bkt" rows="4" placeholder="Paste it here" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false"></textarea></label><div class="row"><button class="btn go" data-do="bkload">Load this code</button><label class="btn fpick">Choose a file<input type="file" id="bki" accept=".txt,.hollowmyth,text/plain"></label></div><p class="lack" id="bke" role="status"></p>`}</div>`, '', 'small');
    if (play && !this.bkc) this.bkMake(); const f = $('bki'); if (f) f.onchange = async () => { if (f.files[0]) this.bkLoad(await f.files[0].text()); };
  },
  // made ahead of the tap: an iPad only lets a page copy in the very moment of the tap
  async bkMake() { const G = this.G; if (this.bkBusy) return; this.bkBusy = 1; try { const s = await Save.wrap({ ...G.meta }, G.snapshot(), G.everyChunk()); this.bkc = { id: G.meta.id, s, name: G.meta.name }; } catch (e) { console.warn(e); } this.bkBusy = 0; if (this.panel === 'backup') this.backup(); },
  async bkLoad(text) {
    const say = (t) => { const e = $('bke'); if (e) e.textContent = t; }; if (!text.trim()) return say('Paste a backup code first.'); say('Reading the backup'); let w; try { w = await Save.unwrap(text.replace(/\s+/g, '')); } catch { return say('This is not a complete backup code. Copy all of it and try again.'); }
    const all = [...(await Save.listLocal()), ...(await Save.cloud.list()).map((q) => q.meta)]; if (all.some((q) => q.id === w.meta.id)) { w.meta.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6); w.meta.name = (w.meta.name + ' (backup)').slice(0, 40); } await Save.saveWorld(w.meta, w.state, w.chunks).catch(() => {}); try { Save.putSpare(w.meta, await Save.wrap(w.meta, w.state, w.chunks)); } catch { /* the first copy is enough */ } await this.title(); this.toast(`${w.meta.name} is back in your list`);
  },
  bkAct(a) {
    const G = this.G; switch (a) {
      case 'bkopen': if (G.state === 'play') this.panel = 'backup'; this.bkc = null; this.backup(); return true;
      case 'bksave': { const b = $('bks'); b.disabled = true; b.textContent = 'Saving'; G.save(true).then((ok) => { this.bkc = null; if (this.panel === 'backup') this.backup(); this.toast(ok ? 'Your world is saved' : 'It could not be saved here. Copy the backup code'); }); return true; }
      case 'bkcopy': { const t = this.bkc?.s; if (!t) return true; const old = () => { const e = document.createElement('textarea'); e.value = t; e.style.cssText = 'position:fixed;top:40%;left:0;width:10px;height:10px;opacity:.01'; document.body.append(e); e.focus(); e.select(); e.setSelectionRange(0, t.length); let ok = false; try { ok = document.execCommand('copy'); } catch { /* refused */ } e.remove(); return ok; }, done = (ok) => this.toast(ok ? 'Copied. Paste it into Notes to keep it' : 'This app did not allow copying'); try { navigator.clipboard.writeText(t).then(() => done(true), () => done(old())); } catch { done(old()); } return true; }
      case 'bkfile': { const u = URL.createObjectURL(new Blob([this.bkc.s], { type: 'text/plain' })), l = document.createElement('a'); l.href = u; l.download = `${esc(this.bkc.name).replace(/[^\w -]/g, '') || 'world'}.hollowmyth.txt`; document.body.append(l); l.click(); l.remove(); setTimeout(() => URL.revokeObjectURL(u), 20000); return true; }
      case 'bkload': this.bkLoad($('bkt').value); return true;
    } return false;
  },
};
export const extendBackup = (UI) => Object.assign(UI.prototype, K);
